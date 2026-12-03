/**
 * A row of device buttons, one per screen-size tier, each pressed while the
 * thing it controls shows on that tier.
 *
 * Holds no strings of its own: the slider and the slide bundles both use it,
 * and a translated string can only be mapped to one bundle (bin/i18n-map.json),
 * so the labels arrive from the caller.
 */

import { BaseControl, Button } from '@wordpress/components';

/** Dashicons per tier: no icon package to bundle for three glyphs. */
export const DEVICE_ICONS = {
	Mobile: 'smartphone',
	Tablet: 'tablet',
	Desktop: 'desktop',
};

/**
 * @param {Object}                             props
 * @param {string}                             props.label    Visible label for the row.
 * @param {Array<{value:string,label:string}>} props.devices  Tiers, in display order.
 * @param {Function}                           props.isShown  Given a tier, whether it is on.
 * @param {Function}                           props.onToggle Given a tier, flips it.
 * @param {string}                             [props.help]   Help under the row.
 * @return {Element} The control.
 */
export default function ShowOn( { label, devices, isShown, onToggle, help } ) {
	return (
		<BaseControl
			__nextHasNoMarginBottom
			className="glidepress-show-on"
			help={ help }
		>
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<div
				className="glidepress-show-on__buttons"
				role="group"
				aria-label={ label }
			>
				{ devices.map( ( device ) => (
					<Button
						key={ device.value }
						__next40pxDefaultSize
						icon={ DEVICE_ICONS[ device.value ] }
						label={ device.label }
						showTooltip
						isPressed={ isShown( device.value ) }
						onClick={ () => onToggle( device.value ) }
					/>
				) ) }
			</div>
		</BaseControl>
	);
}
