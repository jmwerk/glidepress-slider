import { __, sprintf } from '@wordpress/i18n';
import {
	BlockControls,
	BlockSettingsMenuControls,
	InspectorControls,
	InnerBlocks,
	MediaPlaceholder,
	MediaUpload,
	MediaUploadCheck,
	useBlockProps,
	ColorPalette,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	MenuItem,
	Modal,
	PanelBody,
	Placeholder,
	Spinner,
	ToggleControl,
	RangeControl,
	SelectControl,
	TextControl,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import {
	Fragment,
	useEffect,
	useMemo,
	useRef,
	useState,
} from '@wordpress/element';
import { cloneBlock, createBlock, parse } from '@wordpress/blocks';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
import { applyFilters } from '@wordpress/hooks';

import metadata from './block.json';
import {
	ARROW_PATHS,
	CanvasArrows,
	CanvasPagination,
	CanvasPause,
	CanvasThumbs,
	EditorBar,
	OVERLAY,
	canvasOffset,
	minHeightFor,
	peekStyle,
	revealOffset,
	selectedChildOf,
	stepOffset,
} from './canvas';
import SlidesPanel from './slides-panel';
import { SLIDE_LAYOUTS, slideInLayout } from './slide-layouts';
import { slidesFromMedia, unplacedMedia } from './media-slides';
import SliderPreview from './preview';
import { arrowStyleAttributes, arrowStyleOf } from './arrow-styles';
import { sliderChecks } from './checks';
import { colorSchemeAttributes, colorSchemeOf } from './color-schemes';
import {
	ArrowStyleControl,
	ColorSchemeControl,
	DeviceRow,
	FirstRunTip,
	HintLabel,
	ResetSettings,
	SliderCheck,
	SliderTypeControl,
	TIER_LABELS,
	TimingControl,
} from './controls';
import { correct } from './corrections';
import { COLOR_FALLBACKS, RANGES, rangeProps } from './schema';
import ShowOn from './show-on';
import {
	MULTIPLE,
	SINGLE,
	TICKER,
	TIERS,
	attributesForType,
	sliderTypeOf,
} from './slider-type';
import {
	MARQUEE_PRESETS,
	SPEED_PRESETS,
	secondsRange,
	toMs,
	toSeconds,
} from './units';
import {
	BlockAlignmentMatrixControl,
	BlockPatternsList,
	ToggleGroupControl,
	ToggleGroupControlOption,
	ToolsPanel,
	ToolsPanelItem,
	useMarkNotPersistent,
} from './wp';

const ALLOWED_BLOCKS = [
	'glidepress/slide',
	'glidepress/query',
	'glidepress/overlay',
];

/**
 * Whether a slider still holds only what inserting it created: template slides
 * with an empty image and an empty paragraph. Only then is offering to replace
 * it with a pattern safe — there is nothing of the author's to lose.
 *
 * @param {Object[]} blocks The slider's inner blocks.
 * @return {boolean} Whether nothing has been added or changed.
 */
export function isUntouchedSlider( blocks ) {
	const isEmpty = ( block ) => {
		if ( block.name === 'core/image' ) {
			return ! block.attributes.url && ! block.attributes.id;
		}
		if ( block.name === 'core/paragraph' ) {
			return ! String( block.attributes.content ?? '' ).trim();
		}
		return false;
	};

	return (
		blocks.length > 0 &&
		blocks.every(
			( slide ) =>
				slide.name === 'glidepress/slide' &&
				! slide.attributes.style &&
				slide.innerBlocks.every( isEmpty ),
		)
	);
}

/** Every attribute's block.json default: what a reset puts back. */
const DEFAULTS = Object.fromEntries(
	Object.entries( metadata.attributes ).map( ( [ name, { default: value } ] ) => [
		name,
		value,
	] ),
);

const TEMPLATE = [
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
];

const EFFECT_OPTIONS = [
	{ label: __( 'Slide', 'glidepress-slider' ), value: 'slide' },
	{ label: __( 'Fade', 'glidepress-slider' ), value: 'fade' },
	{ label: __( 'Flip', 'glidepress-slider' ), value: 'flip' },
	{ label: __( 'Push back', 'glidepress-slider' ), value: 'creative' },
];

const PAGINATION_TYPE_OPTIONS = [
	{ label: __( 'Dots', 'glidepress-slider' ), value: 'bullets' },
	{ label: __( 'Numbers', 'glidepress-slider' ), value: 'fraction' },
	{ label: __( 'Progress bar', 'glidepress-slider' ), value: 'progressbar' },
];

const PAGINATION_PLACEMENT_OPTIONS = [
	{ label: __( 'Over slides', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Below slides', 'glidepress-slider' ), value: 'below' },
];

const ARROW_PLACEMENT_OPTIONS = [
	{ label: __( 'Over', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Inset', 'glidepress-slider' ), value: 'inset' },
	{ label: __( 'Outside', 'glidepress-slider' ), value: 'gutter' },
];

/**
 * Elements other plugins add at the end of a sidebar panel, through the
 * `glidepress-slider.inspector.<panel>` filter.
 *
 * @param {string} panel Panel key: layout, motion, controls or advanced, or one of
 *                       the 2.x names each of those still renders: responsive
 *                       (layout), transition and autoplay (motion), navigation
 *                       (controls), general (advanced).
 * @param {Object} props The block's edit props, plus `device`.
 * @return {Element[]} Keyed elements.
 */
const slot = ( panel, props ) =>
	[].concat( applyFilters( `glidepress-slider.inspector.${ panel }`, [], props ) ?? [] )
		.filter( Boolean )
		.map( ( element, i ) => <Fragment key={ `slot-${ i }` }>{ element }</Fragment> );

/**
 * A select's choices as extended through `glidepress-slider.options.<attribute>`.
 * A saved value no option offers stays listed, so the control shows what the
 * block holds instead of silently presenting the first choice.
 *
 * @param {string}   attribute Attribute the control writes.
 * @param {Object[]} options   Built-in choices.
 * @param {*}        value     Current value.
 * @return {Object[]} Choices.
 */
export function slotOptions( attribute, options, value ) {
	const all = applyFilters(
		`glidepress-slider.options.${ attribute }`,
		options,
	);
	if (
		value === undefined ||
		value === '' ||
		all.some( ( option ) => option.value === value )
	) {
		return all;
	}
	return [
		...all,
		{
			value,
			label: sprintf(
				/* translators: %s: a saved setting value */
				__( '%s (saved value)', 'glidepress-slider' ),
				value,
			),
		},
	];
}

const DEVICES = TIERS.map( ( value ) => ( { value, label: TIER_LABELS[ value ] } ) );

// Checkerboard backdrop so both light and dark colors stay visible.
const PREVIEW_STYLE = {
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	gap: '12px',
	padding: '16px',
	marginBottom: '16px',
	borderRadius: '4px',
	border: '1px solid #ddd',
	background:
		'repeating-conic-gradient(#e8e8e8 0% 25%, #f8f8f8 0% 50%) 0 0 / 16px 16px',
};

// A mini slider showing where the arrows land for the chosen placement, and
// what they look like (size, radius, colour). Placement is the setting that
// most needs seeing, and drawing the arrows styled lets this double as the
// appearance preview. A grey bar stands in for the slide's content: under the
// arrows for 'overlay', pushed clear for 'inset', filling a narrowed slide for
// 'gutter'.
function ArrowPreview( { placement, size, radius, color, background } ) {
	const isGutter = placement === 'gutter';
	const isInset = placement === 'inset';

	// The room a 'gutter' arrow reserves beside the slides, and the distance an
	// 'inset' slide's content is pushed in: the button plus a little breathing
	// space, echoing the stylesheet's --gp-arrow-clearance.
	const clearance = size + 12;

	const arrowStyle = {
		position: 'absolute',
		top: '50%',
		transform: 'translateY(-50%)',
		zIndex: 2,
		display: 'inline-flex',
		alignItems: 'center',
		justifyContent: 'center',
		width: `${ size }px`,
		height: `${ size }px`,
		borderRadius: `${ radius }%`,
		background,
		color,
	};

	const svgStyle = {
		width: '55%',
		height: '55%',
		fill: 'currentColor',
		display: 'block',
	};

	return (
		<div style={ { ...PREVIEW_STYLE, display: 'block' } } aria-hidden="true">
			<div
				style={ {
					position: 'relative',
					display: 'flex',
					alignItems: 'center',
					minHeight: `${ size + 8 }px`,
				} }
			>
				<span
					style={ {
						...arrowStyle,
						insetInlineStart: isGutter ? '0' : '4px',
					} }
				>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ svgStyle }
					>
						<path d={ ARROW_PATHS.prev } />
					</svg>
				</span>

				<div
					style={ {
						flex: '1 1 auto',
						height: `${ size }px`,
						borderRadius: '4px',
						background: '#dfe4ec',
						overflow: 'hidden',
						display: 'flex',
						alignItems: 'center',
						marginInline: isGutter ? `${ clearance }px` : 0,
					} }
				>
					<div
						style={ {
							flex: '1 1 auto',
							height: '8px',
							borderRadius: '4px',
							background: '#9aa7ba',
							marginInline: isInset ? `${ clearance }px` : '8px',
						} }
					/>
				</div>

				<span
					style={ {
						...arrowStyle,
						insetInlineEnd: isGutter ? '0' : '4px',
					} }
				>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ svgStyle }
					>
						<path d={ ARROW_PATHS.next } />
					</svg>
				</span>
			</div>
		</div>
	);
}

// BaseControl's `label` prop needs an `id` pointing at a single labellable
// element, but ColorPalette renders a group of swatch buttons — so label the
// group itself via `aria-label` and render the visible text separately.
function LabeledColorPalette( { label, value, onChange } ) {
	return (
		<BaseControl __nextHasNoMarginBottom>
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<ColorPalette
				aria-label={ label }
				value={ value }
				onChange={ onChange }
			/>
		</BaseControl>
	);
}

// Mirrors the three frontend pagination types so the sidebar preview matches
// what publishes: dots, a "1 / N" fraction, or a part-filled progress bar.
function PaginationPreview( { type, size, color, colorInactive, count } ) {
	if ( type === 'fraction' ) {
		return (
			<div style={ PREVIEW_STYLE } aria-hidden="true">
				<span style={ { fontSize: '16px', fontWeight: 600 } }>
					<span style={ { color } }>1</span>
					<span style={ { color: colorInactive } }>
						{ ` / ${ count }` }
					</span>
				</span>
			</div>
		);
	}

	if ( type === 'progressbar' ) {
		return (
			<div style={ PREVIEW_STYLE } aria-hidden="true">
				<span
					style={ {
						position: 'relative',
						width: '80%',
						height: '4px',
						borderRadius: '2px',
						overflow: 'hidden',
						background: colorInactive,
					} }
				>
					<span
						style={ {
							position: 'absolute',
							inset: 0,
							width: `${ 100 / Math.max( count, 1 ) }%`,
							background: color,
						} }
					/>
				</span>
			</div>
		);
	}

	return (
		<div style={ { ...PREVIEW_STYLE, gap: '6px' } } aria-hidden="true">
			{ Array.from( { length: count }, ( _, i ) => (
				<span
					key={ i }
					style={ {
						display: 'block',
						width: `${ size }px`,
						height: `${ size }px`,
						borderRadius: '50%',
						background: i === 0 ? color : colorInactive,
						transform: i === 0 ? 'scale(1.25)' : undefined,
					} }
				/>
			) ) }
		</div>
	);
}

// Effects other than 'slide' show exactly one slide at a time.
const isSlideEffect = ( { effect } ) => effect === 'slide';

const typeIs =
	( ...types ) =>
		( attributes ) =>
			types.includes( sliderTypeOf( attributes ) );

const isTicker = typeIs( TICKER );
const notTicker = ( attributes ) => ! isTicker( attributes );
const whenAutoplay = ( attributes ) => attributes.autoplay && notTicker( attributes );

// Kept visible while on, so a setting the current type does not use can still be turned off.
const unlessOn =
	( attribute, test ) =>
		( attributes ) =>
			test( attributes ) || !! attributes[ attribute ];

/**
 * Every inspector control that is no more than an attribute, a label and a hint.
 *
 * Descriptors rather than JSX, so a one-attribute setting costs one entry and
 * the few controls that genuinely differ stand out. `renderControl()` turns an
 * entry into its control. A setting the slider's current type has no use for
 * is not rendered at all (`showIf`) rather than shown greyed out.
 *
 * @typedef {Object} ControlDescriptor
 * @property {string}   attribute  Attribute, or its prefix for `devices`.
 * @property {string}   type       text, toggle, select, range, choice, color,
 *                                 timing (presets in ms), seconds or devices.
 * @property {string}   label      Visible label.
 * @property {string}   [hint]     Tooltip shown by the label's info icon.
 * @property {Array}    [options]  Choices, for `select` and `choice`.
 * @property {string}   [range]    Key in `RANGES`, where it is not `attribute`.
 * @property {Function} [showIf]   Given the attributes, whether to render at all.
 * @property {Function} [onChange] Replaces the default single-attribute write.
 * @property {Object}   [props]    Extra props, applied last so they win.
 */

/** @type {Object<string, ControlDescriptor[]>} */
const CONTROLS = {
	layout: [
		{
			attribute: 'slidesPerView',
			type: 'devices',
			range: 'slidesPerView',
			label: __( 'Slides on screen', 'glidepress-slider' ),
			showIf: typeIs( MULTIPLE, TICKER ),
		},
		{
			attribute: 'spaceBetween',
			type: 'devices',
			range: 'spaceBetween',
			label: __( 'Space between (px)', 'glidepress-slider' ),
			showIf: typeIs( MULTIPLE, TICKER ),
		},
		{
			attribute: 'overflow',
			type: 'toggle',
			label: __( 'Show edges of the next slides', 'glidepress-slider' ),
			hint: __(
				'A sliver of the slides on either side peeks in, hinting there is more.',
				'glidepress-slider',
			),
			showIf: unlessOn( 'overflow', isSlideEffect ),
		},
		{
			attribute: 'minHeight',
			type: 'devices',
			input: 'length',
			label: __( 'Minimum height', 'glidepress-slider' ),
			hint: __(
				'The least height of every slide, such as 60vh or 480px. Left empty, a device uses the next smaller one’s.',
				'glidepress-slider',
			),
		},
	],

	motion: [
		{
			attribute: 'effect',
			type: 'select',
			label: __( 'Transition', 'glidepress-slider' ),
			options: EFFECT_OPTIONS,
			showIf: typeIs( SINGLE ),
		},
		{
			attribute: 'speed',
			type: 'timing',
			presets: SPEED_PRESETS,
			names: {
				fast: __( 'Fast', 'glidepress-slider' ),
				normal: __( 'Normal', 'glidepress-slider' ),
				slow: __( 'Slow', 'glidepress-slider' ),
			},
			label: __( 'Transition speed', 'glidepress-slider' ),
			showIf: notTicker,
		},
		{
			attribute: 'marqueeSpeed',
			type: 'timing',
			presets: MARQUEE_PRESETS,
			names: {
				slow: __( 'Slow', 'glidepress-slider' ),
				normal: __( 'Normal', 'glidepress-slider' ),
				fast: __( 'Fast', 'glidepress-slider' ),
			},
			label: __( 'Speed', 'glidepress-slider' ),
			hint: __(
				'Custom sets how long each slide takes to glide past.',
				'glidepress-slider',
			),
			showIf: isTicker,
		},
		{
			attribute: 'marqueeReverse',
			type: 'toggle',
			label: __( 'Reverse direction', 'glidepress-slider' ),
			hint: __( 'Glides the slides the other way.', 'glidepress-slider' ),
			showIf: isTicker,
		},
		{
			attribute: 'autoplay',
			type: 'toggle',
			label: __( 'Play automatically', 'glidepress-slider' ),
			showIf: notTicker,
		},
		{
			attribute: 'autoplayDelay',
			type: 'seconds',
			label: __( 'Time on each slide (seconds)', 'glidepress-slider' ),
			showIf: whenAutoplay,
		},
		{
			attribute: 'autoplayPauseOnHover',
			type: 'toggle',
			label: __( 'Pause on hover', 'glidepress-slider' ),
			showIf: ( attributes ) =>
				whenAutoplay( attributes ) || isTicker( attributes ),
		},
		{
			attribute: 'autoplayShowPauseButton',
			type: 'toggle',
			label: __( 'Show pause button', 'glidepress-slider' ),
			hint: __(
				'Lets visitors stop the slides moving. Needed for accessibility (WCAG 2.2.2).',
				'glidepress-slider',
			),
			showIf: ( attributes ) =>
				whenAutoplay( attributes ) || isTicker( attributes ),
		},
		{
			attribute: 'autoplayReducedMotion',
			type: 'toggle',
			label: __( 'Play for visitors who prefer less motion', 'glidepress-slider' ),
			hint: __(
				'Off by default. When on, the slides fade for these visitors instead of moving.',
				'glidepress-slider',
			),
			showIf: whenAutoplay,
		},
	],

	controls: [
		{
			attribute: 'arrows',
			type: 'toggle',
			label: __( 'Show arrows', 'glidepress-slider' ),
			// A ticker never stops on a slide, so it saves none.
			showIf: notTicker,
		},
		{
			attribute: 'pagination',
			type: 'toggle',
			label: __( 'Show position indicator', 'glidepress-slider' ),
			hint: __(
				'Dots, numbers or a progress bar showing which slide is on screen. Style it in the Styles tab.',
				'glidepress-slider',
			),
			showIf: notTicker,
		},
		{
			attribute: 'thumbnails',
			type: 'toggle',
			label: __( 'Show thumbnails', 'glidepress-slider' ),
			hint: __(
				'A row of small previews under the slider, from each slide’s first image or background.',
				'glidepress-slider',
			),
			showIf: unlessOn( 'thumbnails', notTicker ),
		},
		{
			attribute: 'thumbnailSize',
			type: 'range',
			label: __( 'Thumbnail size (px)', 'glidepress-slider' ),
			showIf: ( { thumbnails } ) => thumbnails,
		},
	],

	advanced: [
		{
			attribute: 'loop',
			type: 'toggle',
			label: __( 'Loop', 'glidepress-slider' ),
			hint: __(
				'Go from the last slide back to the first instead of stopping.',
				'glidepress-slider',
			),
			// A ticker always loops.
			showIf: notTicker,
		},
		{
			attribute: 'randomOrder',
			type: 'toggle',
			label: __( 'Random order', 'glidepress-slider' ),
			hint: __(
				'Shuffle the slides on every visit, cached pages included.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'hashNavigation',
			type: 'toggle',
			label: __( 'Link to each slide', 'glidepress-slider' ),
			hint: __(
				'Give every slide an address a link can open, such as #hero-2. It starts with the slider’s HTML anchor (Advanced), or else its name.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'equalHeight',
			type: 'toggle',
			label: __( 'Equal height slides', 'glidepress-slider' ),
			hint: __(
				'Stretch every slide to match the tallest one.',
				'glidepress-slider',
			),
			showIf: unlessOn( 'equalHeight', isSlideEffect ),
		},
		{
			attribute: 'slidesPerGroup',
			type: 'devices',
			range: 'slidesPerGroup',
			label: __( 'Slides to move at a time', 'glidepress-slider' ),
			hint: __(
				'How far each arrow press or swipe moves. Never more than are on screen.',
				'glidepress-slider',
			),
			showIf: typeIs( MULTIPLE ),
		},
		{
			attribute: 'draggable',
			type: 'toggle',
			label: __( 'Drag and swipe', 'glidepress-slider' ),
		},
		{
			attribute: 'keyboard',
			type: 'toggle',
			label: __( 'Arrow keys move the slides', 'glidepress-slider' ),
			showIf: unlessOn( 'keyboard', notTicker ),
		},
		{
			attribute: 'ariaLabel',
			type: 'text',
			label: __( 'Name for screen readers', 'glidepress-slider' ),
			hint: __(
				'Announced for the whole slider, such as “Customer stories”.',
				'glidepress-slider',
			),
		},
	],

	arrows: [
		{
			attribute: 'arrowPlacement',
			type: 'choice',
			label: __( 'Placement', 'glidepress-slider' ),
			hint: __(
				'Over: on top of the slides. Inset: slides stay full width and their content moves in to clear the arrows. Outside: slides narrow so the arrows sit beside them.',
				'glidepress-slider',
			),
			options: ARROW_PLACEMENT_OPTIONS,
		},
		{
			attribute: 'arrowSize',
			type: 'range',
			label: __( 'Size (px)', 'glidepress-slider' ),
		},
		{
			attribute: 'arrowBorderRadius',
			type: 'range',
			label: __( 'Corner rounding (%)', 'glidepress-slider' ),
			hint: __( '50% makes a circle.', 'glidepress-slider' ),
		},
		{
			attribute: 'arrowColor',
			type: 'color',
			label: __( 'Arrow color', 'glidepress-slider' ),
		},
		{
			attribute: 'arrowBackground',
			type: 'color',
			label: __( 'Background color', 'glidepress-slider' ),
		},
	],

	pagination: [
		{
			attribute: 'paginationType',
			type: 'choice',
			label: __( 'Style', 'glidepress-slider' ),
			options: PAGINATION_TYPE_OPTIONS,
		},
		{
			attribute: 'paginationPlacement',
			type: 'choice',
			label: __( 'Placement', 'glidepress-slider' ),
			options: PAGINATION_PLACEMENT_OPTIONS,
			// The progress bar always hugs the bottom edge of the slider, so it
			// has no placement choice.
			showIf: ( { paginationType } ) => paginationType !== 'progressbar',
		},
		{
			attribute: 'paginationSize',
			type: 'range',
			label: __( 'Dot size (px)', 'glidepress-slider' ),
			showIf: ( { paginationType } ) => paginationType === 'bullets',
		},
		{
			attribute: 'paginationColor',
			type: 'color',
			label: __( 'Current slide color', 'glidepress-slider' ),
		},
		{
			attribute: 'paginationColorInactive',
			type: 'color',
			label: __( 'Other slides color', 'glidepress-slider' ),
		},
	],
};

/**
 * Renders one {@link ControlDescriptor} as its control.
 *
 * @param {ControlDescriptor} control   The descriptor to render.
 * @param {Object}            context   attributes, update (the corrected
 *                                      setter), device and onDevice.
 * @param {string}            [panelId] Set inside a ToolsPanel, which then
 *                                      offers to reset the control.
 * @return {Element|null} The control, or null where `showIf` rules it out.
 */
function renderControl( control, context, panelId ) {
	const element = renderField( control, context );

	if ( ! element || ! panelId ) {
		return element;
	}

	const { attributes, update } = context;
	const { attribute, label } = control;

	return (
		<ToolsPanelItem
			key={ attribute }
			panelId={ panelId }
			label={ label }
			isShownByDefault
			hasValue={ () => attributes[ attribute ] !== DEFAULTS[ attribute ] }
			onDeselect={ () => update( { [ attribute ]: DEFAULTS[ attribute ] } ) }
		>
			{ element }
		</ToolsPanelItem>
	);
}

/**
 * The bare control for a descriptor, without any panel wrapping.
 *
 * @param {ControlDescriptor} control The descriptor to render.
 * @param {Object}            context See renderControl().
 * @return {Element|null} The control, or null where `showIf` rules it out.
 */
function renderField( control, context ) {
	const { attributes, update, device, onDevice } = context;
	const { attribute, type, label, hint, options, range, showIf, props } =
		control;

	if ( showIf && ! showIf( attributes ) ) {
		return null;
	}

	const value = attributes[ attribute ];
	const choices = options && slotOptions( attribute, options, value );
	const onChange =
		control.onChange ?? ( ( val ) => update( { [ attribute ]: val } ) );

	// `props` lands last so a descriptor can override anything above it. `key`
	// stays out of here and off every spread: React reads it before props, and
	// a spread `key` is a warning today and dropped outright in React 19.
	const shared = {
		label: <HintLabel text={ label } hint={ hint } />,
		...props,
	};

	switch ( type ) {
		case 'text':
			return (
				<TextControl
					key={ attribute }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					{ ...shared }
					value={ value }
					onChange={ onChange }
				/>
			);

		case 'toggle':
			return (
				<ToggleControl
					key={ attribute }
					__nextHasNoMarginBottom
					{ ...shared }
					checked={ value }
					onChange={ onChange }
				/>
			);

		case 'select':
			return (
				<SelectControl
					key={ attribute }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					{ ...shared }
					value={ value }
					options={ choices }
					onChange={ onChange }
				/>
			);

		case 'range':
			return (
				<RangeControl
					key={ attribute }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					{ ...rangeProps( range ?? attribute ) }
					{ ...shared }
					value={ value }
					onChange={ onChange }
				/>
			);

		case 'seconds':
			return (
				<RangeControl
					key={ attribute }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					{ ...secondsRange( attribute ) }
					{ ...shared }
					value={ toSeconds( value ) }
					onChange={ ( seconds ) => onChange( toMs( seconds, attribute ) ) }
				/>
			);

		case 'timing':
			return (
				<TimingControl
					key={ attribute }
					label={ label }
					hint={ hint }
					value={ value }
					option={ attribute }
					presets={ control.presets }
					names={ control.names }
					onChange={ onChange }
				/>
			);

		case 'devices':
			return (
				<DeviceRow
					key={ attribute }
					label={ label }
					hint={ hint }
					attribute={ attribute }
					attributes={ attributes }
					input={ control.input }
					device={ device }
					onDevice={ onDevice }
					limits={ ( tier ) => {
						if ( ! RANGES[ range ] ) {
							return {};
						}
						const { min, max } = RANGES[ range ];
						// A step can never jump over a slide nobody has seen.
						return attribute === 'slidesPerGroup'
							? { min, max: Math.max( 1, attributes[ `slidesPerView${ tier }` ] ) }
							: { min, max };
					} }
					onChange={ update }
				/>
			);

		case 'choice':
			return (
				<ToggleGroupControl
					key={ attribute }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					isBlock
					{ ...shared }
					value={ value }
					onChange={ onChange }
				>
					{ choices.map( ( option ) => (
						<ToggleGroupControlOption
							key={ option.value }
							value={ option.value }
							label={ option.label }
						/>
					) ) }
				</ToggleGroupControl>
			);

		case 'color':
			// A cleared swatch has to resolve to something: the colour is
			// interpolated into an inline custom property either way.
			return (
				<LabeledColorPalette
					key={ attribute }
					{ ...shared }
					value={ value }
					onChange={ ( val ) =>
						onChange( val || COLOR_FALLBACKS[ attribute ] )
					}
				/>
			);

		default:
			return null;
	}
}

/**
 * The slider's track: every child but fixed content, which floats over it.
 *
 * @param {Object[]} blocks The slider's inner blocks.
 * @return {Object[]} Track items.
 */
const trackOf = ( blocks ) => blocks.filter( ( { name } ) => name !== OVERLAY );

/**
 * The slides a bulk action reaches: the slider's own, and the template slide of
 * each Query Slides block, which stands for every post it renders.
 *
 * @param {Object[]} blocks The slider's inner blocks.
 * @return {Object[]} Slide blocks.
 */
const slidesOf = ( blocks ) =>
	blocks.flatMap( ( block ) => {
		if ( block.name === 'glidepress/slide' ) {
			return [ block ];
		}
		return block.name === 'glidepress/query'
			? block.innerBlocks.filter( ( { name } ) => name === 'glidepress/slide' )
			: [];
	} );

/**
 * The editor's preview device and a setter that switches it, so the Responsive
 * panel and the canvas always show the same tier. Where there is no preview
 * device (the widgets editor) the tier is local state instead.
 *
 * @return {[string, Function]} Device and its setter.
 */
function useDevice() {
	const [ local, setLocal ] = useState( 'Desktop' );
	const editorDevice = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.(),
		[],
	);
	const { setDeviceType } = useDispatch( 'core/editor' ) ?? {};

	return [ editorDevice ?? local, setDeviceType ?? setLocal ];
}

export default function Edit( props ) {
	const { attributes, setAttributes, clientId, isSelected } = props;
	// Only what this component reads for itself: the previews, the canvas and
	// the panels it opens or closes. Everything a control needs, it reads from
	// `attributes` through its descriptor.
	const {
		effect,
		loop,
		arrows,
		arrowPlacement,
		pagination,
		paginationType,
		paginationPlacement,
		equalHeight,
		slidesPerViewMobile,
		slidesPerViewTablet,
		slidesPerViewDesktop,
		spaceBetweenMobile,
		spaceBetweenTablet,
		spaceBetweenDesktop,
		arrowColor,
		arrowBackground,
		arrowBorderRadius,
		arrowSize,
		paginationColor,
		paginationColorInactive,
		paginationSize,
	} = attributes;

	const registry = useRegistry();

	// getBlocks is memoised per parent, so this re-renders only when the
	// slider's own children change.
	const innerBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks?.( clientId ) ?? [],
		[ clientId ],
	);
	const track = useMemo( () => trackOf( innerBlocks ), [ innerBlocks ] );
	const slides = useMemo( () => slidesOf( innerBlocks ), [ innerBlocks ] );
	const hasOverlay = track.length !== innerBlocks.length;

	// Number of slides, used to mirror the pagination dots in the preview.
	const slideCount = track.length;

	const { selectedChild, childSelected, isDragging } = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );
			const selected = editor.getSelectedBlockClientId?.();
			return {
				selectedChild: selected
					? selectedChildOf(
						[ ...( editor.getBlockParents?.( selected ) ?? [] ), selected ],
						clientId,
					)
					: null,
				childSelected: !! editor.hasSelectedInnerBlock?.( clientId, true ),
				isDragging: !! editor.isDraggingBlocks?.(),
			};
		},
		[ clientId ],
	);

	// The patterns built for this block, offered while the slider is untouched.
	const { patterns, untouched } = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );

			return {
				patterns:
					editor.getPatternsByBlockTypes?.(
						'glidepress/slider',
						editor.getBlockRootClientId?.( clientId ),
					) ?? [],
				untouched: isUntouchedSlider(
					editor.getBlocks?.( clientId ) ?? [],
				),
			};
		},
		[ clientId ],
	);
	const {
		insertBlocks,
		replaceBlocks,
		replaceInnerBlocks,
		selectBlock,
		updateBlockAttributes,
		moveBlocksUp,
		moveBlocksDown,
		moveBlocksToPosition,
		duplicateBlocks,
		removeBlock,
	} = useDispatch( blockEditorStore );
	const markNotPersistent = useMarkNotPersistent();
	const { createErrorNotice, createSuccessNotice } =
		useDispatch( 'core/notices' ) ?? {};

	// The first-run tip, dismissed once per user (core/preferences, WP 6.0+).
	const tipDismissed = useSelect( ( select ) => {
		const preferences = select( 'core/preferences' );
		return preferences?.get
			? !! preferences.get( 'glidepress-slider', 'firstRunTipDismissed' )
			: true;
	}, [] );
	const { set: setPreference } = useDispatch( 'core/preferences' ) ?? {};

	// Settings copied from one slider, for pasting onto another in any post.
	// Kept in the user's preferences: no clipboard permission, and it survives
	// moving between posts. The slider's name is its own, so it never travels.
	const copiedSettings = useSelect(
		( select ) =>
			select( 'core/preferences' )?.get?.( 'glidepress-slider', 'copiedSettings' ),
		[],
	);
	const copySettings = () => {
		setPreference(
			'glidepress-slider',
			'copiedSettings',
			Object.fromEntries(
				Object.keys( DEFAULTS )
					.filter( ( name ) => name !== 'ariaLabel' )
					.map( ( name ) => [ name, attributes[ name ] ] ),
			),
		);
		createSuccessNotice?.( __( 'Slider settings copied.', 'glidepress-slider' ), {
			type: 'snackbar',
		} );
	};
	const pasteSettings = () => {
		// Only attributes this version knows, so an older copy cannot add strays.
		setAttributes(
			Object.fromEntries(
				Object.entries( copiedSettings ).filter(
					( [ name ] ) => name in DEFAULTS && name !== 'ariaLabel',
				),
			),
		);
		createSuccessNotice?.( __( 'Slider settings pasted.', 'glidepress-slider' ), {
			type: 'snackbar',
		} );
	};

	const [ isChoosingPattern, setIsChoosingPattern ] = useState( false );
	const applyPattern = ( pattern ) =>
		replaceBlocks(
			clientId,
			( pattern.blocks ?? parse( pattern.content ) ).map( ( block ) =>
				cloneBlock( block ),
			),
		);

	// Picked images replace an untouched slider's template slides, else join the end.
	const addSlidesFromMedia = ( media ) => {
		const picked = slidesFromMedia( media );

		if ( picked.length === 0 ) {
			return;
		}

		if ( untouched ) {
			replaceInnerBlocks( clientId, picked );
		} else {
			insertBlocks( picked, undefined, clientId );
		}
	};

	// The placeholder's media. An upload reports back on every step — the list
	// so far, or file by file — with previews that carry no attachment id yet.
	// So each finished file becomes one slide, once, in the list's order, and
	// the whole upload is one undo step.
	const placed = useRef( new Map() );
	const [ isUploading, setIsUploading ] = useState( false );
	const placeMedia = ( media ) => {
		const { getBlock, getBlockOrder } = registry.select( blockEditorStore );
		const items = ( Array.isArray( media ) ? media : [ media ] ).filter(
			( item ) => item?.id,
		);
		setIsUploading( items.length === 0 );

		const live = ( id ) => {
			const slideId = placed.current.get( id );
			return slideId && getBlock( slideId ) ? slideId : null;
		};
		let first = ! [ ...placed.current.keys() ].some( live );
		let replace = first && untouched;

		unplacedMedia( items, live ).forEach( ( { item, before } ) => {
			const [ slide ] = slidesFromMedia( item );
			if ( ! slide ) {
				return;
			}
			if ( ! first ) {
				markNotPersistent();
			}
			if ( replace ) {
				replaceInnerBlocks( clientId, [ slide ] );
				replace = false;
			} else {
				const order = getBlockOrder( clientId );
				insertBlocks(
					[ slide ],
					before ? order.indexOf( live( before ) ) : order.length,
					clientId,
					false,
				);
			}
			placed.current.set( item.id, slide.clientId );
			first = false;
		} );
	};

	// Local, like the preview flag: a choice about how this author is looking
	// at the block, not something to save into the post.
	const [ startEmpty, setStartEmpty ] = useState( false );
	const showPlaceholder = untouched && ! startEmpty;

	// The canvas shows the editor's preview device; the device names beside
	// each per-device setting switch it.
	const [ deviceType, setDevice ] = useDevice();

	// Editor-only state, deliberately not a block attribute. Attributes are
	// serialised into post content, so a preview flag kept there would change
	// the saved markup of every post and need a deprecation to go with it — for
	// something that describes how one author is looking at the block right
	// now. Local state also scopes it: previewing one slider leaves the others
	// editable.
	const [ isPreviewing, setIsPreviewing ] = useState( false );
	const [ showAll, setShowAll ] = useState( false );
	const [ current, setCurrent ] = useState( 0 );

	const perViewByDevice = {
		Mobile: slidesPerViewMobile,
		Tablet: slidesPerViewTablet,
		Desktop: slidesPerViewDesktop,
	};
	const gapByDevice = {
		Mobile: spaceBetweenMobile,
		Tablet: spaceBetweenTablet,
		Desktop: spaceBetweenDesktop,
	};

	// Non-slide effects always render one slide per view on the frontend.
	const perView = effect === 'slide'
		? perViewByDevice[ deviceType ] ?? slidesPerViewDesktop
		: 1;
	const perViewGap = gapByDevice[ deviceType ] ?? spaceBetweenDesktop;
	const offset = canvasOffset( current, track.length, perView );
	const positions = canvasOffset( Infinity, track.length, perView ) + 1;

	// Selecting a slide, or anything in one — on the canvas, in List View, a
	// slide just added — brings it into view.
	const trackIds = track.map( ( block ) => block.clientId );
	const selectedIndex = trackIds.indexOf( selectedChild );
	useEffect( () => {
		if ( selectedIndex !== -1 ) {
			setCurrent( ( was ) =>
				revealOffset(
					selectedIndex,
					canvasOffset( was, trackIds.length, perView ),
					perView,
				),
			);
		}
	}, [ selectedIndex ] ); // eslint-disable-line react-hooks/exhaustive-deps

	// Paging with a slide selected moves the selection along, so the sidebar
	// keeps showing the settings of the slide on screen.
	const goTo = ( position ) => {
		setCurrent( position );
		if ( selectedIndex !== -1 && trackIds[ position ] ) {
			selectBlock( trackIds[ position ] );
		}
	};
	const step = ( direction ) =>
		goTo( stepOffset( offset, direction, track.length, perView, loop ) );

	// A new slide lands straight after the ones on screen, and is selected, so
	// the effect above pages to it.
	const addSlide = ( layout ) => {
		const after = trackIds[ Math.min( offset + perView, trackIds.length ) - 1 ];
		const index = after
			? innerBlocks.findIndex( ( block ) => block.clientId === after ) + 1
			: innerBlocks.length;
		insertBlocks( slideInLayout( layout ), index, clientId, true );
	};
	const addOverlay = () =>
		insertBlocks( createBlock( OVERLAY ), innerBlocks.length, clientId, true );

	// One content position for every slide; a slide can still set its own after.
	const positionsInUse = [
		...new Set( slides.map( ( slide ) => slide.attributes.contentPosition || '' ) ),
	];
	const sharedPosition =
		positionsInUse.length === 1 ? positionsInUse[ 0 ] : undefined;
	const setPositionOfAll = ( contentPosition ) =>
		updateBlockAttributes(
			slides.map( ( slide ) => slide.clientId ),
			{ contentPosition },
		);

	// Every write goes through the corrections, so a change brings along the
	// settings it implies and an impossible combination is never saved.
	const update = ( change ) => setAttributes( correct( change, attributes ) );
	const context = { attributes, update, device: deviceType, onDevice: setDevice };
	const render = ( control ) => renderControl( control, context );
	const slotProps = { ...props, device: deviceType };
	const sliderType = sliderTypeOf( attributes );

	// The appearance panels sit in the Styles tab as ToolsPanels, as core's own
	// style tools do, so every value there can go back to its default.
	const stylePanelId = clientId;
	const renderStyle = ( control ) =>
		renderControl( control, context, stylePanelId );
	const resetAll = ( controls ) => () =>
		setAttributes(
			Object.fromEntries(
				controls.map( ( { attribute } ) => [
					attribute,
					DEFAULTS[ attribute ],
				] ),
			),
		);

	// Every setting back to its default; the slides and the slider's name stay.
	const resetSettings = () =>
		setAttributes(
			Object.fromEntries(
				Object.entries( DEFAULTS ).filter( ( [ name ] ) => name !== 'ariaLabel' ),
			),
		);

	// Arrows and the indicator per device, each straight under its own toggle.
	const showOnRow = ( key, label ) => {
		const attributeOf = ( tier ) => `hide${ key }${ tier }`;
		return (
			<ShowOn
				key={ `show-on-${ key }` }
				label={ label }
				devices={ DEVICES }
				isShown={ ( tier ) => ! attributes[ attributeOf( tier ) ] }
				onToggle={ ( tier ) =>
					update( {
						[ attributeOf( tier ) ]: ! attributes[ attributeOf( tier ) ],
					} )
				}
			/>
		);
	};
	const controlsPanel = CONTROLS.controls.flatMap( ( control ) => {
		const element = render( control );
		if ( ! element ) {
			return [];
		}
		if ( control.attribute === 'arrows' && attributes.arrows && ! isTicker( attributes ) ) {
			return [ element, showOnRow( 'Arrows', __( 'Arrows on', 'glidepress-slider' ) ) ];
		}
		if ( control.attribute === 'pagination' && attributes.pagination && ! isTicker( attributes ) ) {
			return [ element, showOnRow( 'Pagination', __( 'Indicator on', 'glidepress-slider' ) ) ];
		}
		return [ element ];
	} );

	const checks = useMemo(
		() =>
			showPlaceholder ? [] : sliderChecks( attributes, track, selectedChild ),
		[ attributes, track, showPlaceholder, selectedChild ],
	);
	const checkHandlers = {
		'add-slide': () => addSlide(),
		'pause-button': () => update( { autoplayShowPauseButton: true } ),
		'slow-autoplay': () => update( { autoplayDelay: DEFAULTS.autoplayDelay } ),
		select: ( { target } ) => selectBlock( target ),
	};

	// The Settings panels, each with the 2.x slot names it took over.
	const panels = [
		{
			key: 'layout',
			title: __( 'Layout', 'glidepress-slider' ),
			slots: [ 'responsive', 'layout' ],
			children: [
				<FirstRunTip
					key="tip"
					isDismissed={ tipDismissed || ! setPreference }
					onDismiss={ () =>
						setPreference( 'glidepress-slider', 'firstRunTipDismissed', true )
					}
				/>,
				<SliderTypeControl
					key="type"
					value={ sliderType }
					onChange={ ( type ) => update( attributesForType( type, attributes ) ) }
				/>,
				...CONTROLS.layout.map( render ),
				<SliderCheck key="check" checks={ checks } handlers={ checkHandlers } />,
			],
		},
		{
			key: 'slides',
			title: sprintf(
				/* translators: %d: number of slides */
				__( 'Slides (%d)', 'glidepress-slider' ),
				track.length,
			),
			slots: [],
			children: [
				<SlidesPanel
					key="slides"
					track={ track }
					offset={ offset }
					perView={ perView }
					selected={ selectedChild }
					actions={ {
						select: ( id ) => selectBlock( id ),
						moveUp: ( id ) => moveBlocksUp( [ id ], clientId ),
						moveDown: ( id ) => moveBlocksDown( [ id ], clientId ),
						// Track positions skip fixed content; the block list counts it.
						moveTo: ( id, index ) =>
							moveBlocksToPosition(
								[ id ],
								clientId,
								clientId,
								innerBlocks.findIndex(
									( inner ) => inner.clientId === track[ index ].clientId,
								),
							),
						duplicate: ( id ) => duplicateBlocks( [ id ] ),
						remove: ( id ) => removeBlock( id, false ),
						add: addSlide,
						layouts: SLIDE_LAYOUTS,
						addImages: addSlidesFromMedia,
					} }
				/>,
			],
		},
		{
			key: 'motion',
			title: __( 'Motion', 'glidepress-slider' ),
			slots: [ 'transition', 'autoplay', 'motion' ],
			children: CONTROLS.motion.map( render ),
		},
		{
			key: 'controls',
			title: __( 'Controls', 'glidepress-slider' ),
			slots: [ 'navigation', 'controls' ],
			children: controlsPanel,
		},
		{
			key: 'advanced',
			title: __( 'More settings', 'glidepress-slider' ),
			slots: [ 'general', 'advanced' ],
			children: [
				...CONTROLS.advanced.map( render ),
				<ResetSettings key="reset" onReset={ resetSettings } />,
			],
		},
	]
		.map( ( panel ) => ( {
			...panel,
			children: [
				...panel.children.filter( Boolean ),
				...panel.slots.flatMap( ( name ) =>
					slot( name, slotProps ).map( ( element, i ) => (
						<Fragment key={ `${ name }-${ i }` }>{ element }</Fragment>
					) ),
				),
			],
		} ) )
		.filter( ( panel ) => panel.children.length > 0 );

	const minHeight = minHeightFor( attributes, deviceType );

	const cssVars = useMemo(
		() => ( {
			'--arrow-color': arrowColor,
			'--arrow-bg': arrowBackground,
			'--arrow-radius': `${ arrowBorderRadius }%`,
			'--arrow-size': `${ arrowSize }px`,
			'--pagination-color': paginationColor,
			'--pagination-color-inactive': paginationColorInactive,
			'--pagination-size': `${ paginationSize }px`,
			'--thumb-size': `${ attributes.thumbnailSize }px`,
			'--gp-editor-min-height': minHeight || undefined,
			'--gp-editor-per-view': perView,
			'--gp-editor-gap': `${ perViewGap }px`,
			'--gp-editor-count': Math.max( track.length, 1 ),
			'--gp-editor-offset': offset,
			// Grid lines count from 1.
			'--gp-editor-overlay-start': offset + 1,
		} ),
		[
			arrowColor,
			arrowBackground,
			arrowBorderRadius,
			arrowSize,
			paginationColor,
			paginationColorInactive,
			paginationSize,
			attributes.thumbnailSize,
			minHeight,
			perView,
			perViewGap,
			track.length,
			offset,
		],
	);

	const isCarousel = ! showAll && ! isPreviewing && ! showPlaceholder;

	// The arrows as the previewed device publishes them: their placement decides
	// where the canvas arrows sit and what room the slides give up, as save.js
	// and style-index.scss do. Where the slider has none, the canvas still needs
	// a way to page, so its arrows fall back to sitting over the slide edges.
	const arrowsShown =
		arrows && ! isTicker( attributes ) && ! attributes[ `hideArrows${ deviceType }` ];
	// Everything else the canvas draws, drawn only where the published slider has it.
	const paginationShown =
		pagination && ! isTicker( attributes ) && ! attributes[ `hidePagination${ deviceType }` ];
	const paginationBelow =
		paginationPlacement === 'below' && paginationType !== 'progressbar';
	const pauseShown =
		( isTicker( attributes ) || attributes.autoplay ) &&
		attributes.autoplayShowPauseButton;
	const isPeeking = attributes.overflow && effect === 'slide';

	const blockProps = useBlockProps( {
		// Mirrors save.js, which keys the frontend classes off `equalHeight`
		// and `paginationPlacement`, so the canvas and the published page
		// always agree.
		className: [
			'glidepress-slider-editor',
			isPreviewing && 'glidepress-slider-editor--previewing',
			isCarousel && 'glidepress-slider-editor--carousel',
			showAll && ! isPreviewing && 'glidepress-slider-editor--all',
			arrowsShown &&
				`glidepress-slider-editor--arrows-${ arrowPlacement }`,
			equalHeight && 'glidepress-slider-editor--equal-height',
			paginationPlacement === 'below' &&
				'glidepress-slider-editor--pagination-below',
			isPeeking && 'glidepress-slider-editor--overflow',
			pauseShown && 'glidepress-slider-editor--has-pause',
			attributes.thumbnails && 'glidepress-slider-editor--thumbnails',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: cssVars,
	} );

	const canPrev = stepOffset( offset, -1, track.length, perView, loop ) !== offset;
	const canNext = stepOffset( offset, 1, track.length, perView, loop ) !== offset;

	// Until the slider or something in it is selected, the first click selects
	// the slider rather than whatever block sits under the pointer. Off while
	// blocks are dragged, so the slides stay drop targets, and over the
	// placeholder, whose buttons and file drop zone are the first step anyway.
	const shield = ! isSelected &&
		! childSelected &&
		! isDragging &&
		! showPlaceholder && (
		<div
			className="glidepress-slider-editor__shield"
			aria-hidden="true"
			onMouseDown={ ( event ) => {
				event.preventDefault();
				selectBlock( clientId );
			} }
		/>
	);

	const placeholder = isUploading ? (
		<Placeholder
			icon="images-alt2"
			label={ __( 'GlidePress Slider', 'glidepress-slider' ) }
			instructions={ __( 'Uploading…', 'glidepress-slider' ) }
		>
			<Spinner />
		</Placeholder>
	) : (
		<MediaPlaceholder
			icon="images-alt2"
			labels={ {
				title: __( 'GlidePress Slider', 'glidepress-slider' ),
				instructions: __(
					'Drop images here or choose them: each one becomes a slide. Or start with empty slides and add any blocks to them.',
					'glidepress-slider',
				),
			} }
			accept="image/*"
			allowedTypes={ [ 'image' ] }
			multiple
			onSelect={ placeMedia }
			onError={ ( message ) => {
				setIsUploading( false );
				createErrorNotice?.( message, { type: 'snackbar' } );
			} }
		>
			{ patterns.length > 0 && (
				<Button
					__next40pxDefaultSize
					variant="secondary"
					onClick={ () => setIsChoosingPattern( true ) }
				>
					{ __( 'Start from a pattern', 'glidepress-slider' ) }
				</Button>
			) }
			<Button
				__next40pxDefaultSize
				variant="tertiary"
				onClick={ () => setStartEmpty( true ) }
			>
				{ __( 'Start with empty slides', 'glidepress-slider' ) }
			</Button>
		</MediaPlaceholder>
	);

	return (
		<>
			{ setPreference && (
				<BlockSettingsMenuControls>
					{ ( { selectedClientIds, onClose } ) =>
						selectedClientIds.length === 1 &&
						selectedClientIds[ 0 ] === clientId && (
							<>
								<MenuItem
									onClick={ () => {
										copySettings();
										onClose();
									} }
								>
									{ __( 'Copy slider settings', 'glidepress-slider' ) }
								</MenuItem>
								<MenuItem
									disabled={ ! copiedSettings }
									onClick={ () => {
										pasteSettings();
										onClose();
									} }
								>
									{ __( 'Paste slider settings', 'glidepress-slider' ) }
								</MenuItem>
							</>
						)
					}
				</BlockSettingsMenuControls>
			) }
			<BlockControls group="block">
				{ slides.length > 0 && (
					<BlockAlignmentMatrixControl
						label={ __(
							'Content position of every slide',
							'glidepress-slider',
						) }
						value={ sharedPosition || 'center center' }
						onChange={ setPositionOfAll }
					/>
				) }
			</BlockControls>
			<BlockControls>
				<ToolbarGroup>
					{ /* The text is the accessible name: `label` would
					     override it, and a whole sentence read out as a
					     button's name is worse than the short one it
					     replaced. The explanation goes in the tooltip's
					     description slot instead. */ }
					<ToolbarButton
						isPressed={ isPreviewing }
						onClick={ () => setIsPreviewing( ! isPreviewing ) }
						description={ __(
							'Show this slider as it will appear and behave on the published page. Editing is paused while it runs.',
							'glidepress-slider',
						) }
					>
						{ __( 'Live preview', 'glidepress-slider' ) }
					</ToolbarButton>
					<MediaUploadCheck>
						<MediaUpload
							multiple
							gallery={ false }
							allowedTypes={ [ 'image' ] }
							onSelect={ addSlidesFromMedia }
							render={ ( { open } ) => (
								<ToolbarButton
									icon="images-alt2"
									label={ __(
										'Add slides from images',
										'glidepress-slider',
									) }
									onClick={ open }
								/>
							) }
						/>
					</MediaUploadCheck>
				</ToolbarGroup>
				{ untouched && patterns.length > 0 && (
					<ToolbarGroup>
						<ToolbarButton
							icon="layout"
							label={ __( 'Start from a pattern', 'glidepress-slider' ) }
							onClick={ () => setIsChoosingPattern( true ) }
						/>
					</ToolbarGroup>
				) }
			</BlockControls>

			{ isChoosingPattern && (
				<Modal
					className="glidepress-pattern-modal"
					title={ __( 'Start from a pattern', 'glidepress-slider' ) }
					size="large"
					onRequestClose={ () => setIsChoosingPattern( false ) }
				>
					{ /* shownPatterns: WordPress 6.5 renders only the patterns
					     listed there; later versions ignore it. */ }
					<BlockPatternsList
						blockPatterns={ patterns }
						shownPatterns={ patterns }
						label={ __( 'Slider patterns', 'glidepress-slider' ) }
						onClickPattern={ ( pattern ) => {
							setIsChoosingPattern( false );
							applyPattern( pattern );
						} }
					/>
				</Modal>
			) }

			<InspectorControls>
				{ panels.map( ( panel ) => (
					<PanelBody
						key={ panel.key }
						title={ panel.title }
						initialOpen={ panel.key === 'layout' }
					>
						{ panel.children }
					</PanelBody>
				) ) }
			</InspectorControls>

			<InspectorControls group="styles">
				{ ( arrows || pagination ) && ! isTicker( attributes ) && (
					<PanelBody title={ __( 'Quick style', 'glidepress-slider' ) }>
						<ColorSchemeControl
							value={ colorSchemeOf( attributes ) }
							onChange={ ( scheme ) =>
								update( colorSchemeAttributes( scheme, attributes ) )
							}
						/>
					</PanelBody>
				) }
				{ arrows && ! isTicker( attributes ) && (
					<ToolsPanel
						label={ __( 'Arrows', 'glidepress-slider' ) }
						panelId={ stylePanelId }
						resetAll={ resetAll( CONTROLS.arrows ) }
					>
						<div className="glidepress-slider-editor__panel-preview">
							<ArrowPreview
								placement={ arrowPlacement }
								size={ arrowSize }
								radius={ arrowBorderRadius }
								color={ arrowColor }
								background={ arrowBackground }
							/>
						</div>
						<ArrowStyleControl
							value={ arrowStyleOf( attributes ) }
							onChange={ ( style ) =>
								update( arrowStyleAttributes( style, attributes ) )
							}
						/>
						{ CONTROLS.arrows.map( renderStyle ) }
					</ToolsPanel>
				) }

				{ pagination && ! isTicker( attributes ) && (
					<ToolsPanel
						label={ __( 'Position indicator', 'glidepress-slider' ) }
						panelId={ stylePanelId }
						resetAll={ resetAll( CONTROLS.pagination ) }
					>
						<div className="glidepress-slider-editor__panel-preview">
							<PaginationPreview
								type={ paginationType }
								size={ paginationSize }
								color={ paginationColor }
								colorInactive={ paginationColorInactive }
								count={ slideCount || 3 }
							/>
						</div>
						{ CONTROLS.pagination.map( renderStyle ) }
					</ToolsPanel>
				) }
			</InspectorControls>

			<div { ...blockProps }>
				{ isPreviewing && (
					<>
						{ /* The block's own exit, not just the toolbar's.
						     Clicking inside the frame lands in another
						     document, so it never selects this block — and a
						     click anywhere else deselects it and takes the
						     toolbar away. Without this the preview could be
						     entered and then not left. */ }
						<div className="glidepress-slider-editor__preview-bar">
							<span className="glidepress-slider-editor__label glidepress-slider-editor__label--live">
								{ __( 'Live preview', 'glidepress-slider' ) }
							</span>
							<Button
								variant="secondary"
								size="small"
								onClick={ () => setIsPreviewing( false ) }
							>
								{ __( 'Resume editing', 'glidepress-slider' ) }
							</Button>
						</div>
						<SliderPreview clientId={ clientId } />
					</>
				) }
				{ ! isPreviewing && (
					<>
						<span className="glidepress-slider-editor__label">
							{ __( 'GlidePress Slider', 'glidepress-slider' ) }
						</span>
						{ showPlaceholder && placeholder }
						{ /* Mounted under the placeholder too, hidden: its
						     template is what creates the starter slides the
						     placeholder replaces. */ }
						<div
							className="glidepress-slider-editor__stage"
							hidden={ showPlaceholder }
						>
							<InnerBlocks
								allowedBlocks={ ALLOWED_BLOCKS }
								template={ TEMPLATE }
								orientation="horizontal"
								renderAppender={ isCarousel ? false : undefined }
							/>
							{ isCarousel && arrowsShown && positions > 1 && (
								<CanvasArrows
									canPrev={ canPrev }
									canNext={ canNext }
									onStep={ step }
								/>
							) }
							{ isCarousel && paginationShown && ! paginationBelow && (
								<CanvasPagination
									type={ paginationType }
									positions={ positions }
									offset={ offset }
									onGo={ goTo }
								/>
							) }
							{ isCarousel && pauseShown && <CanvasPause /> }
							{ isCarousel && attributes.thumbnails && (
								<CanvasThumbs
									track={ track }
									offset={ offset }
									onGo={ ( index ) =>
										goTo( canvasOffset( index, track.length, perView ) )
									}
								/>
							) }
						</div>
						{ isCarousel && paginationShown && paginationBelow && (
							<CanvasPagination
								type={ paginationType }
								positions={ positions }
								offset={ offset }
								onGo={ goTo }
							/>
						) }
						{ isCarousel && isPeeking && (
							<style>
								{ peekStyle( `#block-${ clientId }`, offset, perView ) }
							</style>
						) }
						{ ! showPlaceholder && (
							<EditorBar
								offset={ offset }
								count={ track.length }
								perView={ perView }
								showAll={ showAll }
								hasOverlay={ hasOverlay }
								onAddSlide={ () => addSlide() }
								onAddOverlay={ addOverlay }
								onShowAll={ setShowAll }
								onStep={ isCarousel ? step : undefined }
								canPrev={ canPrev }
								canNext={ canNext }
							/>
						) }
					</>
				) }
				{ shield }
			</div>
		</>
	);
}
