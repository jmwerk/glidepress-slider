/**
 * What every sidebar panel shares: the renderer that turns a control descriptor
 * into its control, the attribute defaults, and the filters other plugins extend
 * the panels and choices through. Each panel's own descriptors live in panels/.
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
import { DeviceRow, HintLabel, HintedControl, TIER_LABELS, TimingControl } from './controls';
import { fromPresetColor, toPresetColor, usePalette } from './preset-colors';
import { COLOR_FALLBACKS, RANGES, rangeProps } from './schema';
import { TIERS, tierAttribute } from './slider-type';
import { secondsRange, toMs, toSeconds } from './units';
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
 * @param {unknown}  value     Current value.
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
function LabeledColorPalette( { label, ariaLabel, value, onChange } ) {
	const palette = usePalette();

	return (
		<BaseControl __nextHasNoMarginBottom>
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<ColorPalette
				aria-label={ ariaLabel }
				value={ fromPresetColor( value, palette ) }
				onChange={ ( color ) => onChange( color && toPresetColor( color, palette ) ) }
			/>
		</BaseControl>
	);
}

/**
 * An inspector control that is no more than an attribute, a label and a hint.
 *
 * Descriptors rather than JSX, so a one-attribute setting costs one entry and
 * the few controls that genuinely differ stand out. `renderControl()` turns an
 * entry into its control. A setting the slider's current type has no use for
 * is not rendered at all (`showIf`) rather than shown greyed out.
 *
 * @typedef {Object} ControlDescriptor
 * @property {string}                                  attribute  Attribute, or its prefix for `devices`.
 * @property {string}                                  type       text, toggle, select, range, choice, color,
 *                                                                timing (presets in ms), seconds or devices.
 * @property {string}                                  label      Visible label.
 * @property {string|((attributes: Object) => string)} [hint]     Tooltip shown by the label's info icon, or a
 *                                                                function giving it from the attributes.
 * @property {Array}                                   [options]  Choices, for `select` and `choice`.
 * @property {string}                                  [range]    Key in `RANGES`, where it is not `attribute`.
 * @property {(attributes: Object) => boolean}         [showIf]   Given the attributes, whether to render at all.
 * @property {(value: unknown) => void}                [onChange] Replaces the default single-attribute write.
 * @property {Object}                                  [props]    Extra props, applied last so they win.
 */

/**
 * @typedef {(control: ControlDescriptor) => Element} RenderControl
 */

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
	const { attribute, type, label, options, range, showIf, props } = control;

	if ( showIf && ! showIf( attributes ) ) {
		return null;
	}

	const hint = typeof control.hint === 'function' ? control.hint( attributes ) : control.hint;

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
	// For the controls that reuse their label as an `aria-label`.
	const named = { label, hint, ...props };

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
				<HintedControl
					key={ attribute }
					as={ RangeControl }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					{ ...rangeProps( range ?? attribute ) }
					{ ...named }
					value={ value }
					onChange={ onChange }
				/>
			);

		case 'seconds':
			return (
				<HintedControl
					key={ attribute }
					as={ RangeControl }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					{ ...secondsRange( attribute ) }
					{ ...named }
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
				<HintedControl
					key={ attribute }
					as={ ToggleGroupControl }
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					isBlock
					{ ...named }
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
				</HintedControl>
			);

		case 'color':
			// A cleared swatch has to resolve to something: the colour is
			// interpolated into an inline custom property either way.
			return (
				<LabeledColorPalette
					key={ attribute }
					{ ...shared }
					ariaLabel={ label }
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
