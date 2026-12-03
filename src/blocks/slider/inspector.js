/**
 * The sidebar's settings as data: every control that is no more than an
 * attribute, a label and a hint, the renderer that turns one into its control,
 * and the filters other plugins extend the panels and choices through.
 */
import { __, sprintf } from '@wordpress/i18n';
import { ColorPalette } from '@wordpress/block-editor';
import {
	BaseControl,
	RangeControl,
	SelectControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { Fragment } from '@wordpress/element';
import { applyFilters } from '@wordpress/hooks';

import metadata from './block.json';
import { DeviceRow, HintLabel, TIER_LABELS, TimingControl } from './controls';
import { COLOR_FALLBACKS, RANGES, rangeProps } from './schema';
import {
	MULTIPLE,
	SINGLE,
	TICKER,
	TIERS,
	sliderTypeOf,
	tierAttribute,
} from './slider-type';
import {
	MARQUEE_PRESETS,
	SPEED_PRESETS,
	secondsRange,
	toMs,
	toSeconds,
} from './units';
import {
	ToggleGroupControl,
	ToggleGroupControlOption,
	ToolsPanelItem,
} from './wp';

/** Every attribute's block.json default: what a reset puts back. */
export const DEFAULTS = Object.fromEntries(
	Object.entries( metadata.attributes ).map( ( [ name, { default: value } ] ) => [
		name,
		value,
	] ),
);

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
export const slot = ( panel, props ) =>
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

export const DEVICES = TIERS.map( ( value ) => ( { value, label: TIER_LABELS[ value ] } ) );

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

// Effects other than 'slide' show exactly one slide at a time.
const isSlideEffect = ( { effect } ) => effect === 'slide';

const typeIs =
	( ...types ) =>
		( attributes ) =>
			types.includes( sliderTypeOf( attributes ) );

export const isTicker = typeIs( TICKER );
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
export const CONTROLS = {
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
export function renderControl( control, context, panelId ) {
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
							? { min, max: Math.max( 1, attributes[ tierAttribute( 'slidesPerView', tier ) ] ) }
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
