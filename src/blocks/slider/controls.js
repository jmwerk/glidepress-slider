/**
 * The slider sidebar's own controls: the ones no single WordPress component
 * covers. Each is built from core components and writes plain attribute values,
 * so none of them can store anything the slider did not already accept.
 */
import { __, _n, sprintf } from '@wordpress/i18n';
import { BaseControl, Button, Notice, RangeControl, TextControl } from '@wordpress/components';
import { useState } from '@wordpress/element';

import { ARROW_STYLES } from './arrow-styles';
import { toLength } from './config';
import { DEVICE_ICONS } from './show-on';
import { MULTIPLE, SINGLE, TICKER, TIERS, tierAttribute } from './slider-type';
import { CUSTOM, presetOf, secondsRange, toMs, toSeconds } from './units';
import {
	NumberControl,
	ToggleGroupControl,
	ToggleGroupControlOption,
	UnitControl,
} from './wp';

export const TIER_LABELS = {
	Mobile: __( 'Mobile', 'glidepress-slider' ),
	Tablet: __( 'Tablet', 'glidepress-slider' ),
	Desktop: __( 'Desktop', 'glidepress-slider' ),
};

// Where each tier applies, as the frontend media queries draw the lines.
const TIER_RANGES = {
	Mobile: __( 'below 768px', 'glidepress-slider' ),
	Tablet: __( '768px to 1023px', 'glidepress-slider' ),
	Desktop: __( '1024px and up', 'glidepress-slider' ),
};

const HEIGHT_UNITS = [
	{ value: 'px', label: 'px', default: 480 },
	{ value: 'vh', label: 'vh', default: 60 },
	{ value: 'rem', label: 'rem', default: 30 },
	{ value: '%', label: '%', default: 100 },
];

/**
 * A control label with an info icon that shows its explanation on hover or
 * focus. The icon is a real Button, so it has its own tooltip and focus; a
 * click on it does not activate the labelled control.
 *
 * @param {Object} props
 * @param {string} props.text   Label.
 * @param {string} [props.hint] Explanation; no icon without one.
 * @return {Element} Label content.
 */
export function HintLabel( { text, hint } ) {
	return (
		<span className="glidepress-hint">
			{ text }
			{ hint && (
				<Button
					className="glidepress-hint__icon"
					icon="info-outline"
					iconSize={ 16 }
					label={ hint }
					showTooltip
					tooltipPosition="top center"
				/>
			) }
		</span>
	);
}

/**
 * A control that also uses its `label` as an `aria-label`, where HintLabel's
 * element would read "[object Object]": the control gets the plain text, hidden,
 * and the hint sits in a visible label above it.
 *
 * @param {Object}   props        Anything else goes to the control.
 * @param {Function} props.as     RangeControl or ToggleGroupControl.
 * @param {string}   props.label  Label.
 * @param {string}   [props.hint] Explanation.
 * @return {Element} The control.
 */
export function HintedControl( { as: Control, label, hint, ...props } ) {
	return (
		<BaseControl __nextHasNoMarginBottom>
			<BaseControl.VisualLabel>
				<HintLabel text={ label } hint={ hint } />
			</BaseControl.VisualLabel>
			<Control label={ label } hideLabelFromVision { ...props } />
		</BaseControl>
	);
}

/**
 * The field one device's value is typed into.
 *
 * @param {Object}                   props
 * @param {string}                   props.label       Accessible label.
 * @param {unknown}                  props.value       Current value.
 * @param {string}                   props.input       'number' or 'length'.
 * @param {string}                   [props.inherited] Placeholder for an empty length.
 * @param {Object}                   props.limits      {min, max} for a number.
 * @param {(value: unknown) => void} props.onChange    Given the new value.
 * @return {Element} The field.
 */
function DeviceField( { label, value, input, inherited, limits, onChange } ) {
	if ( input === 'length' && value && ! toLength( value ) ) {
		// A saved value no unit control can show: kept, and editable as text.
		return (
			<TextControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				hideLabelFromVision
				label={ label }
				value={ value }
				onChange={ onChange }
			/>
		);
	}
	if ( input === 'length' ) {
		return (
			<UnitControl
				__next40pxDefaultSize
				hideLabelFromVision
				label={ label }
				value={ value }
				units={ HEIGHT_UNITS }
				min={ 0 }
				placeholder={ inherited ?? __( 'Auto', 'glidepress-slider' ) }
				onChange={ ( next ) => onChange( next ?? '' ) }
			/>
		);
	}
	const { min = 0, max } = limits;
	return (
		<NumberControl
			__next40pxDefaultSize
			hideLabelFromVision
			label={ label }
			value={ value }
			min={ min }
			max={ max }
			spinControls="none"
			onChange={ ( next ) => {
				const number = Number( next );
				if ( next !== '' && Number.isFinite( number ) ) {
					onChange( Math.min( max ?? number, Math.max( min, number ) ) );
				}
			} }
		/>
	);
}

/**
 * One setting for every device. While all devices share a value it is a
 * single field; "Set per device" opens one field per device, side by side,
 * and a row whose devices differ always shows all three. The device names
 * double as buttons that switch the editor's preview.
 *
 * Whether the row is split is worked out from the values, plus a local flag
 * for a split the author asked for: nothing about it is saved.
 *
 * @param {Object}                    props
 * @param {string}                    props.label      Setting name.
 * @param {string}                    [props.hint]     Explanation.
 * @param {string}                    props.attribute  Attribute prefix, completed by the tier.
 * @param {Object}                    props.attributes Block attributes.
 * @param {(changes: Object) => void} props.onChange   Given { attribute: value } changes.
 * @param {string}                    props.device     Device being previewed.
 * @param {(device: string) => void}  props.onDevice   Previews a device.
 * @param {string}                    [props.input]    'number' or 'length'.
 * @param {(tier: string) => Object}  [props.limits]   Given a tier, {min, max} for a number.
 * @return {Element} The control.
 */
export function DeviceRow( {
	label,
	hint,
	attribute,
	attributes,
	onChange,
	device,
	onDevice,
	input = 'number',
	limits = () => ( {} ),
} ) {
	const [ wantsSplit, setWantsSplit ] = useState( false );
	const nameOf = ( tier ) => tierAttribute( attribute, tier );
	const values = TIERS.map( ( tier ) => attributes[ nameOf( tier ) ] );
	const allSame = values.every( ( value ) => value === values[ 0 ] );
	const isSplit = wantsSplit || ! allSame;

	const setAll = ( value ) =>
		onChange(
			Object.fromEntries( TIERS.map( ( tier ) => [ nameOf( tier ), value ] ) ),
		);

	const toggle = (
		<Button
			className="glidepress-device-row__toggle"
			variant="link"
			onClick={ () => {
				if ( isSplit ) {
					// Join on the value of the device being previewed.
					setAll( attributes[ nameOf( device ) ] ?? values[ 0 ] );
					setWantsSplit( false );
				} else {
					setWantsSplit( true );
				}
			} }
		>
			{ isSplit
				? __( 'Same on every device', 'glidepress-slider' )
				: __( 'Set per device', 'glidepress-slider' ) }
		</Button>
	);

	if ( ! isSplit ) {
		const shared = TIERS.map( limits ).reduce(
			( all, { min, max } ) => ( {
				min: Math.max( all.min ?? 0, min ?? 0 ),
				max: max === undefined ? all.max : Math.min( all.max ?? max, max ),
			} ),
			{},
		);
		return (
			<BaseControl __nextHasNoMarginBottom className="glidepress-device-row">
				<div className="glidepress-device-row__head">
					<BaseControl.VisualLabel>
						<HintLabel text={ label } hint={ hint } />
					</BaseControl.VisualLabel>
					{ toggle }
				</div>
				<DeviceField
					label={ label }
					value={ values[ 0 ] }
					input={ input }
					limits={ shared }
					onChange={ setAll }
				/>
			</BaseControl>
		);
	}

	return (
		<BaseControl __nextHasNoMarginBottom className="glidepress-device-row">
			<div className="glidepress-device-row__head">
				<BaseControl.VisualLabel>
					<HintLabel text={ label } hint={ hint } />
				</BaseControl.VisualLabel>
				{ toggle }
			</div>
			<div className="glidepress-device-row__cells">
				{ TIERS.map( ( tier, i ) => (
					<div
						key={ tier }
						className={ [
							'glidepress-device-row__cell',
							tier === device && 'is-previewed',
						]
							.filter( Boolean )
							.join( ' ' ) }
					>
						<Button
							className="glidepress-device-row__device"
							size="small"
							icon={ DEVICE_ICONS[ tier ] }
							iconSize={ 16 }
							isPressed={ tier === device }
							onClick={ () => onDevice( tier ) }
							label={ sprintf(
								/* translators: 1: device name, like "Tablet", 2: its screen widths */
								__( 'Preview on %1$s (%2$s)', 'glidepress-slider' ),
								TIER_LABELS[ tier ],
								TIER_RANGES[ tier ],
							) }
							showTooltip
						>
							{ TIER_LABELS[ tier ] }
						</Button>
						<DeviceField
							label={ sprintf(
								/* translators: 1: setting name, 2: device name, like "Tablet" */
								__( '%1$s (%2$s)', 'glidepress-slider' ),
								label,
								TIER_LABELS[ tier ],
							) }
							value={ values[ i ] }
							input={ input }
							// An empty length follows the next smaller device, so say what that is.
							inherited={ values.slice( 0, i ).filter( Boolean ).pop() }
							limits={ limits( tier ) }
							onChange={ ( value ) => onChange( { [ nameOf( tier ) ]: value } ) }
						/>
					</div>
				) ) }
			</div>
		</BaseControl>
	);
}

/**
 * A timing as named presets, with Custom opening a slider in seconds. The
 * attribute keeps its milliseconds; a saved value matching no preset opens on
 * Custom, unchanged.
 *
 * @param {Object}                 props
 * @param {string}                 props.label    Setting name.
 * @param {string}                 [props.hint]   Explanation.
 * @param {number}                 props.value    Milliseconds.
 * @param {string}                 props.option   Key in RANGES.
 * @param {Object<string, number>} props.presets  Preset name to milliseconds.
 * @param {Object<string, string>} props.names    Preset name to label.
 * @param {(ms: number) => void}   props.onChange Given milliseconds.
 * @return {Element} The control.
 */
export function TimingControl( { label, hint, value, option, presets, names, onChange } ) {
	const saved = presetOf( value, presets );
	const [ isCustom, setIsCustom ] = useState( saved === CUSTOM );
	const selected = isCustom ? CUSTOM : saved;

	return (
		<>
			<HintedControl
				as={ ToggleGroupControl }
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				isBlock
				label={ label }
				hint={ hint }
				value={ selected }
				onChange={ ( name ) => {
					setIsCustom( name === CUSTOM );
					if ( name !== CUSTOM ) {
						onChange( presets[ name ] );
					}
				} }
			>
				{ Object.keys( presets ).map( ( name ) => (
					<ToggleGroupControlOption key={ name } value={ name } label={ names[ name ] } />
				) ) }
				<ToggleGroupControlOption
					value={ CUSTOM }
					label={ __( 'Custom', 'glidepress-slider' ) }
				/>
			</HintedControl>
			{ selected === CUSTOM && (
				<RangeControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					label={ sprintf(
						/* translators: %s: setting name */
						__( '%s in seconds', 'glidepress-slider' ),
						label,
					) }
					hideLabelFromVision
					{ ...secondsRange( option ) }
					value={ toSeconds( value ) }
					onChange={ ( seconds ) => onChange( toMs( seconds, option ) ) }
				/>
			) }
		</>
	);
}

/**
 * The slider's problems, each with its fix where there is one. Each notice goes
 * once its problem does; a warning can also be dismissed for this slider, an
 * error (a WCAG failure) cannot.
 *
 * @param {Object}               props
 * @param {Object[]}             props.checks      From sliderChecks().
 * @param {Object}               props.handlers    Action name to handler; given the check.
 * @param {string[]}             [props.dismissed] Ids of the warnings dismissed.
 * @param {(id: string) => void} [props.onDismiss] Given a check's id.
 * @param {() => void}           [props.onRestore] Brings every dismissed warning back.
 * @return {Element|null} The notices.
 */
export function SliderCheck( { checks, handlers, dismissed = [], onDismiss, onRestore } ) {
	const isHidden = ( check ) => check.status !== 'error' && dismissed.includes( check.id );
	const shown = checks.filter( ( check ) => ! isHidden( check ) );
	const hidden = checks.length - shown.length;

	if ( ! checks.length ) {
		return null;
	}

	const actionLabels = {
		'add-slide': __( 'Add slide', 'glidepress-slider' ),
		'pause-button': __( 'Show pause button', 'glidepress-slider' ),
		'slow-autoplay': __( 'Use 5 seconds', 'glidepress-slider' ),
		select: __( 'Show me', 'glidepress-slider' ),
	};

	return (
		<div className="glidepress-slider-check" aria-live="polite">
			{ shown.map( ( check ) => (
				<Notice
					key={ check.id }
					status={ check.status }
					isDismissible={ Boolean( onDismiss ) && check.status !== 'error' }
					onRemove={ () => onDismiss?.( check.id ) }
					actions={
						check.action && handlers[ check.action ]
							? [
								{
									label: actionLabels[ check.action ],
									onClick: () => handlers[ check.action ]( check ),
									variant: 'link',
								},
							]
							: []
					}
				>
					{ check.message }
				</Notice>
			) ) }
			{ hidden > 0 && onRestore && (
				<Button variant="link" onClick={ onRestore }>
					{ sprintf(
						/* translators: %d: number of dismissed Slider check warnings */
						_n( 'Show %d dismissed warning', 'Show %d dismissed warnings', hidden, 'glidepress-slider' ),
						hidden,
					) }
				</Button>
			) }
		</div>
	);
}

/**
 * What kind of slider this is: the first choice, and the one that decides which
 * other settings are worth showing.
 *
 * @param {Object}                 props
 * @param {string}                 props.value    SINGLE, MULTIPLE or TICKER.
 * @param {(type: string) => void} props.onChange Given the chosen type.
 * @return {Element} The control.
 */
export function SliderTypeControl( { value, onChange } ) {
	const types = [
		{
			value: SINGLE,
			label: __( 'Single', 'glidepress-slider' ),
			help: __( 'One slide at a time.', 'glidepress-slider' ),
		},
		{
			value: MULTIPLE,
			label: __( 'Carousel', 'glidepress-slider' ),
			help: __( 'Several slides side by side.', 'glidepress-slider' ),
		},
		{
			value: TICKER,
			label: __( 'Ticker', 'glidepress-slider' ),
			help: __(
				'A row that glides past without stopping, like a logo strip.',
				'glidepress-slider',
			),
		},
	];

	return (
		<ToggleGroupControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			isBlock
			label={ __( 'Slider type', 'glidepress-slider' ) }
			help={ types.find( ( type ) => type.value === value )?.help }
			value={ value }
			onChange={ onChange }
		>
			{ types.map( ( type ) => (
				<ToggleGroupControlOption
					key={ type.value }
					value={ type.value }
					label={ type.label }
				/>
			) ) }
		</ToggleGroupControl>
	);
}

/**
 * The arrow presets, above the settings they set. Nothing is selected while
 * the arrows match none of them.
 *
 * @param {Object}                   props
 * @param {string}                   [props.value]  Preset name.
 * @param {(preset: string) => void} props.onChange Given the chosen preset.
 * @return {Element} The control.
 */
export function ArrowStyleControl( { value, onChange } ) {
	const names = {
		circle: __( 'Circle', 'glidepress-slider' ),
		square: __( 'Square', 'glidepress-slider' ),
		minimal: __( 'Minimal', 'glidepress-slider' ),
	};

	return (
		<div className="glidepress-slider-editor__panel-preview">
			<ToggleGroupControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				isBlock
				label={ __( 'Arrow style', 'glidepress-slider' ) }
				value={ value }
				onChange={ onChange }
			>
				{ ARROW_STYLES.map( ( style ) => (
					<ToggleGroupControlOption key={ style } value={ style } label={ names[ style ] } />
				) ) }
			</ToggleGroupControl>
		</div>
	);
}

/**
 * Colours for the arrows and position indicator together.
 *
 * @param {Object}                   props
 * @param {string}                   [props.value]  Scheme in use, if any.
 * @param {(scheme: string) => void} props.onChange Given the scheme name.
 * @return {Element} The control.
 */
export function ColorSchemeControl( { value, onChange } ) {
	return (
		<ToggleGroupControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			isBlock
			label={ __( 'Control colours', 'glidepress-slider' ) }
			help={ __(
				'Light controls suit dark photos; dark controls suit light slides. Fine-tune below.',
				'glidepress-slider',
			) }
			value={ value }
			onChange={ onChange }
		>
			<ToggleGroupControlOption value="standard" label={ __( 'Standard', 'glidepress-slider' ) } />
			<ToggleGroupControlOption value="light" label={ __( 'Light', 'glidepress-slider' ) } />
			<ToggleGroupControlOption value="dark" label={ __( 'Dark', 'glidepress-slider' ) } />
		</ToggleGroupControl>
	);
}

/**
 * Every setting back to its default, after a second click to confirm: the
 * reset is undoable, but a whole slider's setup is a lot to lose by accident.
 *
 * @param {Object}     props
 * @param {() => void} props.onReset Resets.
 * @return {Element} The button.
 */
export function ResetSettings( { onReset } ) {
	const [ isConfirming, setIsConfirming ] = useState( false );
	return (
		<div className="glidepress-reset-settings">
			<Button
				__next40pxDefaultSize
				variant={ isConfirming ? 'primary' : 'secondary' }
				isDestructive
				onClick={ () => {
					if ( isConfirming ) {
						onReset();
					}
					setIsConfirming( ! isConfirming );
				} }
				onBlur={ () => setIsConfirming( false ) }
			>
				{ isConfirming
					? __( 'Click again to reset', 'glidepress-slider' )
					: __( 'Reset all settings', 'glidepress-slider' ) }
			</Button>
			<p className="components-base-control__help">
				{ __(
					'Puts every slider setting back to its default. Your slides stay as they are.',
					'glidepress-slider',
				) }
			</p>
		</div>
	);
}

/**
 * A first-run tip, until the author dismisses it. Kept in the user's
 * WordPress preferences, so it is dismissed once per person, not per slider.
 *
 * @param {Object}     props
 * @param {boolean}    props.isDismissed Whether it was dismissed.
 * @param {() => void} props.onDismiss   Dismisses it.
 * @return {Element|null} The tip.
 */
export function FirstRunTip( { isDismissed, onDismiss } ) {
	if ( isDismissed ) {
		return null;
	}
	return (
		<Notice className="glidepress-first-run" status="info" onRemove={ onDismiss }>
			<strong>{ __( 'Three steps to a slider', 'glidepress-slider' ) }</strong>
			<ol>
				<li>{ __( 'Pick the slider type below.', 'glidepress-slider' ) }</li>
				<li>
					{ __(
						'Add and arrange slides in the Slides panel, or straight on the canvas.',
						'glidepress-slider',
					) }
				</li>
				<li>
					{ __(
						'Press Live preview in the toolbar to see it move.',
						'glidepress-slider',
					) }
				</li>
			</ol>
		</Notice>
	);
}
