import { __ } from '@wordpress/i18n';
import {
	BlockControls,
	InspectorControls,
	InnerBlocks,
	MediaUpload,
	MediaUploadCheck,
	useBlockProps,
	ColorPalette,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	PanelBody,
	ToggleControl,
	RangeControl,
	SelectControl,
	TextControl,
	ToolbarButton,
	ToolbarDropdownMenu,
	ToolbarGroup,
	/* eslint-disable @wordpress/no-unsafe-wp-apis -- no stable equivalents exist; core's own tools use these controls. */
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalToolsPanelItem as ToolsPanelItem,
	/* eslint-enable @wordpress/no-unsafe-wp-apis */
} from '@wordpress/components';
import { useEffect, useMemo, useState } from '@wordpress/element';
import { cloneBlock, parse } from '@wordpress/blocks';
import { useDispatch, useSelect } from '@wordpress/data';

import metadata from './block.json';
import { slidesFromMedia } from './media-slides';
import SliderPreview from './preview';
import { COLOR_FALLBACKS, rangeProps } from './schema';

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
	{ label: __( 'Creative', 'glidepress-slider' ), value: 'creative' },
];

const PAGINATION_TYPE_OPTIONS = [
	{ label: __( 'Bullets', 'glidepress-slider' ), value: 'bullets' },
	{ label: __( 'Fraction', 'glidepress-slider' ), value: 'fraction' },
	{ label: __( 'Progress', 'glidepress-slider' ), value: 'progressbar' },
];

const PAGINATION_PLACEMENT_OPTIONS = [
	{ label: __( 'Over slides', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Below slides', 'glidepress-slider' ), value: 'below' },
];

const ARROW_PLACEMENT_OPTIONS = [
	{ label: __( 'Overlay', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Inset', 'glidepress-slider' ), value: 'inset' },
	{ label: __( 'Gutter', 'glidepress-slider' ), value: 'gutter' },
];

const RESPONSIVE_DEVICE_OPTIONS = [
	{ label: __( 'Mobile', 'glidepress-slider' ), value: 'Mobile' },
	{ label: __( 'Tablet', 'glidepress-slider' ), value: 'Tablet' },
	{ label: __( 'Desktop', 'glidepress-slider' ), value: 'Desktop' },
];

// The breakpoint each device covers, shown under the switcher so the two
// controls below it always say which screens they affect.
const DEVICE_RANGE_HELP = {
	Mobile: __( 'Applies below 768px.', 'glidepress-slider' ),
	Tablet: __( 'Applies from 768px to 1023px.', 'glidepress-slider' ),
	Desktop: __( 'Applies at 1024px and up.', 'glidepress-slider' ),
};

const PER_VIEW_ATTRIBUTE = {
	Mobile: 'slidesPerViewMobile',
	Tablet: 'slidesPerViewTablet',
	Desktop: 'slidesPerViewDesktop',
};

const PER_GROUP_ATTRIBUTE = {
	Mobile: 'slidesPerGroupMobile',
	Tablet: 'slidesPerGroupTablet',
	Desktop: 'slidesPerGroupDesktop',
};

const SPACE_BETWEEN_ATTRIBUTE = {
	Mobile: 'spaceBetweenMobile',
	Tablet: 'spaceBetweenTablet',
	Desktop: 'spaceBetweenDesktop',
};

const ARROW_PATHS = {
	prev: 'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z',
	next: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
};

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

// A control label with a trailing info icon that reveals its explanation on
// hover or focus, replacing the help text that used to sit beneath each
// setting. The trigger is a real Button, so it carries its own accessible
// tooltip and keyboard focus; per the HTML spec, clicking an interactive
// element inside a <label> does not activate the labelled control, so the
// icon can live inside the label without toggling it.
function HintLabel( { text, hint } ) {
	return (
		<span className="glidepress-hint">
			{ text }
			<Button
				className="glidepress-hint__icon"
				icon="info-outline"
				iconSize={ 16 }
				label={ hint }
				showTooltip
				tooltipPosition="top center"
			/>
		</span>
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

// Effects other than 'slide' show exactly one slide at a time, so the settings
// that only mean something across several slides are disabled under them.
const slideEffectOnly = ( { effect } ) => effect !== 'slide';

// The autoplay panel's three detail settings only apply once it is switched on.
const whenAutoplay = ( { autoplay } ) => autoplay;

// A marquee is a sliding row that never stops on a slide: it takes over autoplay and drops the
// controls that step between slides.
const isMarquee = ( { marquee, effect } ) => marquee && effect === 'slide';

/**
 * Every inspector control that is no more than an attribute, a label and a hint.
 *
 * These are descriptors rather than JSX because the controls were, almost to the
 * last one, the same ten lines with two strings changed: the wrapper each label
 * needs made a one-attribute setting cost a dozen lines, and buried the few
 * controls that genuinely differ among the ones that do not. `renderControl()`
 * turns one entry into its control. The escape hatches — `showIf`, `disabled`,
 * `onChange`, `props` — cover the settings that need a little more; anything
 * beyond them stays written out by hand in `Edit`.
 *
 * @typedef {Object} ControlDescriptor
 * @property {string}   attribute  Block attribute the control reads and writes.
 * @property {string}   type       text, toggle, select, range, choice or color.
 * @property {string}   label      Visible label.
 * @property {string}   hint       Tooltip shown by the label's info icon.
 * @property {Array}    [options]  Choices, for `select` and `choice`.
 * @property {string}   [range]    Key in `RANGES`, where it is not `attribute`.
 * @property {Function} [showIf]   Given the attributes, whether to render at all.
 * @property {Function} [disabled] Given the attributes, whether to disable.
 * @property {Function} [onChange] Replaces the default single-attribute write.
 * @property {Object}   [props]    Extra props, applied last so they win.
 */

/** @type {Object<string, ControlDescriptor[]>} */
const CONTROLS = {
	general: [
		{
			attribute: 'ariaLabel',
			type: 'text',
			label: __( 'ARIA Label', 'glidepress-slider' ),
			hint: __(
				'The accessible name announced to screen readers for the whole slider.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'loop',
			type: 'toggle',
			label: __( 'Loop', 'glidepress-slider' ),
			hint: __(
				'Continue from the last slide back to the first instead of stopping at the end.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'randomOrder',
			type: 'toggle',
			label: __( 'Random order', 'glidepress-slider' ),
			hint: __(
				'Show the slides in a new order on every visit, cached pages included.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'equalHeight',
			type: 'toggle',
			label: __( 'Equal height slides', 'glidepress-slider' ),
			hint: __(
				'Stretch every slide to match the tallest one. Slide effect only.',
				'glidepress-slider',
			),
			disabled: slideEffectOnly,
		},
		{
			attribute: 'overflow',
			type: 'toggle',
			label: __( 'Overflow / peek effect', 'glidepress-slider' ),
			hint: __(
				'Reveal a sliver of the neighbouring slides on each side. Slide effect only.',
				'glidepress-slider',
			),
			disabled: slideEffectOnly,
		},
	],

	transition: [
		{
			attribute: 'effect',
			type: 'select',
			label: __( 'Effect', 'glidepress-slider' ),
			hint: __(
				'The animation used when moving from one slide to the next.',
				'glidepress-slider',
			),
			options: EFFECT_OPTIONS,
		},
		{
			attribute: 'speed',
			type: 'range',
			label: __( 'Duration (ms)', 'glidepress-slider' ),
			hint: __(
				'How long each slide transition takes, in milliseconds.',
				'glidepress-slider',
			),
		},
	],

	autoplay: [
		{
			attribute: 'autoplay',
			type: 'toggle',
			label: __( 'Enable autoplay', 'glidepress-slider' ),
			hint: __(
				'Advance the slides automatically without visitor interaction.',
				'glidepress-slider',
			),
			disabled: isMarquee,
		},
		{
			attribute: 'marquee',
			type: 'toggle',
			label: __( 'Continuous scroll (marquee)', 'glidepress-slider' ),
			hint: __(
				'Glide the slides past without stopping, as in a logo strip. Always loops and always shows a pause button. Slide effect only.',
				'glidepress-slider',
			),
			disabled: slideEffectOnly,
		},
		{
			attribute: 'marqueeSpeed',
			type: 'range',
			label: __( 'Time per slide (ms)', 'glidepress-slider' ),
			hint: __(
				'How long each slide takes to glide past; higher is slower.',
				'glidepress-slider',
			),
			showIf: isMarquee,
		},
		{
			attribute: 'autoplayDelay',
			type: 'range',
			label: __( 'Delay (ms)', 'glidepress-slider' ),
			hint: __(
				'How long each slide stays on screen before the next advances.',
				'glidepress-slider',
			),
			showIf: ( attrs ) => whenAutoplay( attrs ) && ! isMarquee( attrs ),
		},
		{
			attribute: 'autoplayPauseOnHover',
			type: 'toggle',
			label: __( 'Pause on hover', 'glidepress-slider' ),
			hint: __(
				'Pause autoplay while the pointer is over the slider.',
				'glidepress-slider',
			),
			showIf: ( attrs ) => whenAutoplay( attrs ) || isMarquee( attrs ),
		},
		{
			attribute: 'autoplayShowPauseButton',
			type: 'toggle',
			label: __( 'Show pause button', 'glidepress-slider' ),
			hint: __(
				'Show a visible pause/play button so visitors can stop the slideshow (WCAG 2.2.2).',
				'glidepress-slider',
			),
			// A marquee always shows it, so there is nothing to choose.
			showIf: ( attrs ) => whenAutoplay( attrs ) && ! isMarquee( attrs ),
		},
		{
			attribute: 'autoplayReducedMotion',
			type: 'toggle',
			label: __( 'Autoplay for reduced motion', 'glidepress-slider' ),
			hint: __(
				'Keep autoplay running for visitors whose system asks for less motion; the slides fade instead of moving. Off by default.',
				'glidepress-slider',
			),
			showIf: ( attrs ) => whenAutoplay( attrs ) && ! isMarquee( attrs ),
		},
	],

	navigation: [
		{
			attribute: 'arrows',
			type: 'toggle',
			label: __( 'Show arrows', 'glidepress-slider' ),
			hint: __(
				'Display the previous and next arrow buttons. Not used in marquee mode.',
				'glidepress-slider',
			),
			disabled: isMarquee,
		},
		{
			attribute: 'pagination',
			type: 'toggle',
			label: __( 'Show pagination', 'glidepress-slider' ),
			hint: __(
				'Display the slide-position indicator (bullets, fraction or progress bar). Not used in marquee mode.',
				'glidepress-slider',
			),
			disabled: isMarquee,
		},
		{
			attribute: 'hashNavigation',
			type: 'toggle',
			label: __( 'Link to each slide', 'glidepress-slider' ),
			hint: __(
				'Give every slide an address a link can open, such as #hero-2. The slider’s HTML anchor (Advanced) starts it; without one, its ARIA label does.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'keyboard',
			type: 'toggle',
			label: __( 'Keyboard navigation', 'glidepress-slider' ),
			hint: __(
				'Let visitors move between slides with the left and right arrow keys.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'draggable',
			type: 'toggle',
			label: __( 'Drag and swipe', 'glidepress-slider' ),
			hint: __(
				'Let visitors change slides by dragging with the mouse or swiping on touch.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'thumbnails',
			type: 'toggle',
			label: __( 'Show thumbnails', 'glidepress-slider' ),
			hint: __(
				'Show a row of slide thumbnails under the slider, built from each slide’s first image or its background.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'thumbnailSize',
			type: 'range',
			label: __( 'Thumbnail size (px)', 'glidepress-slider' ),
			hint: __(
				'Width and height of each thumbnail.',
				'glidepress-slider',
			),
			showIf: ( { thumbnails } ) => thumbnails,
		},
	],

	arrows: [
		{
			attribute: 'arrowPlacement',
			type: 'choice',
			label: __( 'Placement', 'glidepress-slider' ),
			hint: __(
				'Overlay: arrows sit on top of the slides and can cover edge content. Inset: slides stay full width and their content is padded inward so the arrows clear it. Gutter: the slides are narrowed so the arrows sit in the gutters to either side. Inset and Gutter keep the arrows on screen at any width.',
				'glidepress-slider',
			),
			options: ARROW_PLACEMENT_OPTIONS,
		},
		{
			attribute: 'arrowSize',
			type: 'range',
			label: __( 'Size (px)', 'glidepress-slider' ),
			hint: __(
				'Width and height of the round arrow buttons.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'arrowBorderRadius',
			type: 'range',
			label: __( 'Border radius (%)', 'glidepress-slider' ),
			hint: __(
				'Corner rounding of the arrow buttons; 50% makes a full circle.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'arrowColor',
			type: 'color',
			label: __( 'Icon color', 'glidepress-slider' ),
			hint: __( 'Colour of the arrow glyph.', 'glidepress-slider' ),
		},
		{
			attribute: 'arrowBackground',
			type: 'color',
			label: __( 'Background color', 'glidepress-slider' ),
			hint: __(
				'Colour of the circle behind each arrow.',
				'glidepress-slider',
			),
		},
	],

	pagination: [
		{
			attribute: 'paginationType',
			type: 'choice',
			label: __( 'Type', 'glidepress-slider' ),
			hint: __(
				'Show bullets, a “1 / N” fraction, or a progress bar.',
				'glidepress-slider',
			),
			options: PAGINATION_TYPE_OPTIONS,
		},
		{
			attribute: 'paginationPlacement',
			type: 'choice',
			label: __( 'Placement', 'glidepress-slider' ),
			hint: __(
				'Overlay the indicator on the slides or place it in flow below them.',
				'glidepress-slider',
			),
			options: PAGINATION_PLACEMENT_OPTIONS,
			// The progress bar always hugs the bottom edge of the slider, so it
			// has no placement choice.
			showIf: ( { paginationType } ) => paginationType !== 'progressbar',
		},
		{
			attribute: 'paginationSize',
			type: 'range',
			label: __( 'Dot size (px)', 'glidepress-slider' ),
			hint: __(
				'Diameter of each pagination bullet.',
				'glidepress-slider',
			),
			showIf: ( { paginationType } ) => paginationType === 'bullets',
		},
		{
			attribute: 'paginationColor',
			type: 'color',
			label: __( 'Active dot color', 'glidepress-slider' ),
			hint: __(
				'Colour of the indicator for the current slide.',
				'glidepress-slider',
			),
		},
		{
			attribute: 'paginationColorInactive',
			type: 'color',
			label: __( 'Inactive dot color', 'glidepress-slider' ),
			hint: __(
				'Colour of the indicator for the other slides.',
				'glidepress-slider',
			),
		},
	],
};

/**
 * Renders one {@link ControlDescriptor} as its control.
 *
 * @param {ControlDescriptor} control       The descriptor to render.
 * @param {Object}            attributes    The block's attributes.
 * @param {Function}          setAttributes The block's attribute setter.
 * @param {string}            [panelId]     Set inside a ToolsPanel, which then
 *                                          offers to reset the control.
 * @return {Element|null} The control, or null where `showIf` rules it out.
 */
function renderControl( control, attributes, setAttributes, panelId ) {
	const element = renderField( control, attributes, setAttributes );

	if ( ! element || ! panelId ) {
		return element;
	}

	const { attribute, label } = control;

	return (
		<ToolsPanelItem
			key={ attribute }
			panelId={ panelId }
			label={ label }
			isShownByDefault
			hasValue={ () => attributes[ attribute ] !== DEFAULTS[ attribute ] }
			onDeselect={ () =>
				setAttributes( { [ attribute ]: DEFAULTS[ attribute ] } )
			}
		>
			{ element }
		</ToolsPanelItem>
	);
}

/**
 * The bare control for a descriptor, without any panel wrapping.
 *
 * @param {ControlDescriptor} control       The descriptor to render.
 * @param {Object}            attributes    The block's attributes.
 * @param {Function}          setAttributes The block's attribute setter.
 * @return {Element|null} The control, or null where `showIf` rules it out.
 */
function renderField( control, attributes, setAttributes ) {
	const { attribute, type, label, hint, options, range, showIf, props } =
		control;

	if ( showIf && ! showIf( attributes ) ) {
		return null;
	}

	const value = attributes[ attribute ];
	const onChange =
		control.onChange ??
		( ( val ) => setAttributes( { [ attribute ]: val } ) );

	// `props` lands last so a descriptor can override anything above it — which
	// is how 'slidesPerGroup' narrows the max its range key supplies. `key`
	// stays out of here and off every spread: React reads it before props, and
	// a spread `key` is a warning today and dropped outright in React 19.
	const shared = {
		label: <HintLabel text={ label } hint={ hint } />,
		disabled: control.disabled?.( attributes ),
		...props,
	};

	switch ( type ) {
		case 'text':
			return (
				<TextControl
					key={ attribute }
					__nextHasNoMarginBottom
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
					{ ...shared }
					value={ value }
					options={ options }
					onChange={ onChange }
				/>
			);

		case 'range':
			return (
				<RangeControl
					key={ attribute }
					__nextHasNoMarginBottom
					{ ...rangeProps( range ?? attribute ) }
					{ ...shared }
					value={ value }
					onChange={ onChange }
				/>
			);

		case 'choice':
			return (
				<ToggleGroupControl
					key={ attribute }
					__nextHasNoMarginBottom
					isBlock
					{ ...shared }
					value={ value }
					onChange={ onChange }
				>
					{ options.map( ( option ) => (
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

export default function Edit( { attributes, setAttributes, clientId } ) {
	// Only what this component reads for itself: the previews, the canvas and
	// the panels it opens or closes. Everything a control needs, it reads from
	// `attributes` through its descriptor.
	const {
		effect,
		arrows,
		arrowPlacement,
		pagination,
		paginationType,
		paginationPlacement,
		equalHeight,
		slidesPerViewMobile,
		slidesPerViewTablet,
		slidesPerViewDesktop,
		slidesPerGroupMobile,
		slidesPerGroupTablet,
		slidesPerGroupDesktop,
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

	const isSlideEffect = effect === 'slide';

	// Number of slides, used to mirror the pagination dots in the preview.
	const slideCount = useSelect(
		( select ) =>
			( select( 'core/block-editor' ).getBlocks?.( clientId ) ?? [] ).filter(
				( { name } ) => name !== 'glidepress/overlay',
			).length,
		[ clientId ],
	);

	// The patterns built for this block, offered while the slider is untouched.
	const { patterns, untouched } = useSelect(
		( select ) => {
			const editor = select( 'core/block-editor' );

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
	const { insertBlocks, replaceBlocks, replaceInnerBlocks } =
		useDispatch( 'core/block-editor' );

	// Picked images replace an untouched slider's template slides, else join the end.
	const addSlidesFromMedia = ( media ) => {
		const slides = slidesFromMedia( media );

		if ( slides.length === 0 ) {
			return;
		}

		if ( untouched ) {
			replaceInnerBlocks( clientId, slides );
		} else {
			insertBlocks( slides, undefined, clientId );
		}
	};

	// The editor's device-preview toggle; the canvas mirrors the responsive
	// slides-per-view value for whichever device is being previewed. The
	// store/selector is absent in some editors (widgets), hence the fallback.
	const deviceType = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.() ?? 'Desktop',
		[],
	);

	// Which device the Responsive panel is editing. It follows the editor's
	// device preview, so previewing Mobile edits the Mobile values the canvas
	// is showing, but never dispatches setDeviceType: picking a tier here to
	// adjust leaves the canvas preview alone.
	const [ responsiveDevice, setResponsiveDevice ] = useState( deviceType );
	useEffect( () => setResponsiveDevice( deviceType ), [ deviceType ] );

	// Editor-only state, deliberately not a block attribute. Attributes are
	// serialised into post content, so a preview flag kept there would change
	// the saved markup of every post and need a deprecation to go with it — for
	// something that describes how one author is looking at the block right
	// now. Local state also scopes it: previewing one slider leaves the others
	// editable.
	const [ isPreviewing, setIsPreviewing ] = useState( false );

	const perViewByDevice = {
		Mobile: slidesPerViewMobile,
		Tablet: slidesPerViewTablet,
		Desktop: slidesPerViewDesktop,
	};
	const perGroupByDevice = {
		Mobile: slidesPerGroupMobile,
		Tablet: slidesPerGroupTablet,
		Desktop: slidesPerGroupDesktop,
	};
	const gapByDevice = {
		Mobile: spaceBetweenMobile,
		Tablet: spaceBetweenTablet,
		Desktop: spaceBetweenDesktop,
	};

	const selectedPerView = perViewByDevice[ responsiveDevice ];

	// Lowering slides per view drags the group down with it: advancing by more
	// than a screenful would step over slides nobody ever sees.
	const onPerViewChange = ( val ) =>
		setAttributes( {
			[ PER_VIEW_ATTRIBUTE[ responsiveDevice ] ]: val,
			...( perGroupByDevice[ responsiveDevice ] > val && {
				[ PER_GROUP_ATTRIBUTE[ responsiveDevice ] ]: val,
			} ),
		} );

	const render = ( control ) =>
		renderControl( control, attributes, setAttributes );

	// The appearance panels sit in the Styles tab as ToolsPanels, as core's own
	// style tools do, so every value there can go back to its default.
	const stylePanelId = clientId;
	const renderStyle = ( control ) =>
		renderControl( control, attributes, setAttributes, stylePanelId );
	const resetAll = ( controls ) => () =>
		setAttributes(
			Object.fromEntries(
				controls.map( ( { attribute } ) => [
					attribute,
					DEFAULTS[ attribute ],
				] ),
			),
		);

	// The three responsive settings write to whichever tier the switcher above
	// them has selected, so their descriptors are built here rather than in
	// CONTROLS — the attribute they target is not known until render.
	const responsiveControls = [
		{
			attribute: PER_VIEW_ATTRIBUTE[ responsiveDevice ],
			type: 'range',
			range: 'slidesPerView',
			label: __( 'Slides per view', 'glidepress-slider' ),
			hint: __(
				'How many slides are visible at once on the selected device. Slide effect only.',
				'glidepress-slider',
			),
			onChange: onPerViewChange,
			disabled: () => ! isSlideEffect,
		},
		{
			attribute: PER_GROUP_ATTRIBUTE[ responsiveDevice ],
			type: 'range',
			range: 'slidesPerGroup',
			label: __( 'Slides to advance', 'glidepress-slider' ),
			hint: __(
				'How many slides each arrow, swipe or keyboard step moves. Never more than are on screen, so it needs more than one slide per view.',
				'glidepress-slider',
			),
			// Capped at this tier's slides per view, so a step can never jump
			// over a slide nobody has seen.
			props: { max: Math.max( selectedPerView, 1 ) },
			disabled: () => ! isSlideEffect || selectedPerView < 2,
		},
		{
			attribute: SPACE_BETWEEN_ATTRIBUTE[ responsiveDevice ],
			type: 'range',
			range: 'spaceBetween',
			label: __( 'Space between (px)', 'glidepress-slider' ),
			hint: __(
				'Gap between slides on the selected device.',
				'glidepress-slider',
			),
		},
		{
			attribute: `minHeight${ responsiveDevice }`,
			type: 'text',
			label: __( 'Minimum height', 'glidepress-slider' ),
			hint: __(
				'The least height of every slide on the selected device, such as 60vh or 480px. Left empty, it follows the next smaller device.',
				'glidepress-slider',
			),
			props: { placeholder: __( 'Auto', 'glidepress-slider' ) },
		},
		{
			attribute: `hideArrows${ responsiveDevice }`,
			type: 'toggle',
			label: __( 'Hide arrows', 'glidepress-slider' ),
			hint: __(
				'Swiping and the keyboard still move the slider.',
				'glidepress-slider',
			),
			showIf: ( attrs ) => attrs.arrows && ! isMarquee( attrs ),
		},
		{
			attribute: `hidePagination${ responsiveDevice }`,
			type: 'toggle',
			label: __( 'Hide pagination', 'glidepress-slider' ),
			showIf: ( attrs ) => attrs.pagination && ! isMarquee( attrs ),
		},
	];

	// Non-slide effects always render one slide per view on the frontend.
	const perView = isSlideEffect
		? perViewByDevice[ deviceType ] ?? slidesPerViewDesktop
		: 1;
	const perViewGap = gapByDevice[ deviceType ] ?? spaceBetweenDesktop;

	const cssVars = useMemo(
		() => ( {
			'--arrow-color': arrowColor,
			'--arrow-bg': arrowBackground,
			'--arrow-radius': `${ arrowBorderRadius }%`,
			'--arrow-size': `${ arrowSize }px`,
			'--pagination-color': paginationColor,
			'--pagination-color-inactive': paginationColorInactive,
			'--pagination-size': `${ paginationSize }px`,
			'--gp-editor-per-view': perView,
			'--gp-editor-gap': `${ perViewGap }px`,
		} ),
		[
			arrowColor,
			arrowBackground,
			arrowBorderRadius,
			arrowSize,
			paginationColor,
			paginationColorInactive,
			paginationSize,
			perView,
			perViewGap,
		],
	);

	const blockProps = useBlockProps( {
		// Mirrors save.js, which keys the frontend classes off `equalHeight`
		// and `paginationPlacement`, so the canvas and the published page
		// always agree.
		className: [
			'glidepress-slider-editor',
			isPreviewing && 'glidepress-slider-editor--previewing',
			equalHeight && 'glidepress-slider-editor--equal-height',
			paginationPlacement === 'below' &&
				'glidepress-slider-editor--pagination-below',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: cssVars,
	} );

	return (
		<>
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
						<ToolbarDropdownMenu
							icon="layout"
							label={ __( 'Start from a pattern', 'glidepress-slider' ) }
							controls={ patterns.map( ( pattern ) => ( {
								title: pattern.title,
								onClick: () =>
									replaceBlocks(
										clientId,
										( pattern.blocks ?? parse( pattern.content ) ).map(
											( block ) => cloneBlock( block ),
										),
									),
							} ) ) }
						/>
					</ToolbarGroup>
				) }
			</BlockControls>

			<InspectorControls>
				<PanelBody
					title={ __( 'General', 'glidepress-slider' ) }
					initialOpen
				>
					{ CONTROLS.general.map( render ) }
				</PanelBody>

				<PanelBody
					title={ __( 'Transition', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					{ CONTROLS.transition.map( render ) }
				</PanelBody>

				<PanelBody
					title={ __( 'Autoplay', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					{ CONTROLS.autoplay.map( render ) }
				</PanelBody>

				<PanelBody
					title={ __( 'Navigation', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					{ CONTROLS.navigation.map( render ) }
				</PanelBody>

				<PanelBody
					title={ __( 'Responsive', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<ToggleGroupControl
						__nextHasNoMarginBottom
						isBlock
						label={
							<HintLabel
								text={ __( 'Device', 'glidepress-slider' ) }
								hint={ __(
									'Choose which breakpoint the settings below apply to. Follows the editor’s device preview, but choosing here does not change it.',
									'glidepress-slider',
								) }
							/>
						}
						value={ responsiveDevice }
						onChange={ setResponsiveDevice }
					>
						{ RESPONSIVE_DEVICE_OPTIONS.map( ( option ) => (
							<ToggleGroupControlOption
								key={ option.value }
								value={ option.value }
								label={ option.label }
							/>
						) ) }
					</ToggleGroupControl>
					{ /* Visible rather than a tooltip: it reflects the current
					     selection, so it has to change with it. */ }
					<p className="components-base-control__help">
						{ DEVICE_RANGE_HELP[ responsiveDevice ] }
					</p>
					{ responsiveControls.map( render ) }
				</PanelBody>
			</InspectorControls>

			<InspectorControls group="styles">
				{ arrows && ! isMarquee( attributes ) && (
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
						{ CONTROLS.arrows.map( renderStyle ) }
					</ToolsPanel>
				) }

				{ pagination && ! isMarquee( attributes ) && (
					<ToolsPanel
						label={ __( 'Pagination', 'glidepress-slider' ) }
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
				{ isPreviewing ? (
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
				) : (
					<>
						<span className="glidepress-slider-editor__label">
							{ __( 'GlidePress Slider', 'glidepress-slider' ) }
						</span>
						<InnerBlocks
							allowedBlocks={ ALLOWED_BLOCKS }
							template={ TEMPLATE }
							orientation="horizontal"
						/>
					</>
				) }
			</div>
		</>
	);
}
