/**
 * The Controls panel: arrows, the position indicator and thumbnails, each with
 * the devices it shows on straight under its toggle.
 */
import { __ } from '@wordpress/i18n';

import { DEVICES } from '../inspector';
import ShowOn from '../show-on';
import { tierAttribute } from '../slider-type';
import { isTicker, notTicker, unlessOn } from './conditions';

/** @type {import('../inspector').ControlDescriptor[]} */
export const CONTROLS = [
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
];

/**
 * @param {Object}                               panel
 * @param {Object}                               panel.context See renderControl().
 * @param {import('../inspector').RenderControl} panel.render  Renders one descriptor.
 * @return {Object} The panel.
 */
export function controlsPanel( { context, render } ) {
	const { attributes, update } = context;

	const showOnRow = ( key, label ) => {
		const attributeOf = ( tier ) => tierAttribute( `hide${ key }`, tier );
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

	return {
		key: 'controls',
		title: __( 'Controls', 'glidepress-slider' ),
		slots: [ 'navigation', 'controls' ],
		children: CONTROLS.flatMap( ( control ) => {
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
		} ),
	};
}
