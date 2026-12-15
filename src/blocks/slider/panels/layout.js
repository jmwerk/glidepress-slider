/**
 * The Layout panel: the slider type, how many slides show and how tall they are.
 */
import { __ } from '@wordpress/i18n';

import { FirstRunTip, SliderCheck, SliderTypeControl } from '../controls';
import { MULTIPLE, TICKER, attributesForType, sliderTypeOf } from '../slider-type';
import { isSlideEffect, notTicker, typeIs, unlessOn } from './conditions';

/** @type {import('../inspector').ControlDescriptor[]} */
export const LAYOUT = [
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
		attribute: 'centeredSlides',
		type: 'toggle',
		label: __( 'Centre the current slide', 'glidepress-slider' ),
		hint: __(
			'Keeps the slide being read in the middle, with its neighbours either side.',
			'glidepress-slider',
		),
		showIf: unlessOn( 'centeredSlides', typeIs( MULTIPLE ) ),
	},
	{
		attribute: 'overflow',
		type: 'toggle',
		label: __( 'Show edges of the next slides', 'glidepress-slider' ),
		hint: __(
			'A sliver of the slides on either side peeks in, hinting there is more.',
			'glidepress-slider',
		),
		showIf: unlessOn( 'overflow', ( attributes ) => isSlideEffect( attributes ) && ! attributes.vertical ),
	},
	{
		attribute: 'vertical',
		type: 'toggle',
		label: __( 'Slide up and down', 'glidepress-slider' ),
		hint: __(
			'Each slide is as tall as the minimum height below, or 480px if that is empty.',
			'glidepress-slider',
		),
		showIf: unlessOn( 'vertical', ( attributes ) => isSlideEffect( attributes ) && notTicker( attributes ) ),
	},
	{
		attribute: 'minHeight',
		type: 'devices',
		input: 'length',
		label: __( 'Minimum height', 'glidepress-slider' ),
		hint: ( attributes ) =>
			attributes.vertical
				? __(
					'The height of every slide, such as 60vh or 480px. Left empty, a device uses the next smaller one’s, or 480px.',
					'glidepress-slider',
				)
				: __(
					'The least height of every slide, such as 60vh or 480px. Left empty, a device uses the next smaller one’s.',
					'glidepress-slider',
				),
	},
];

/**
 * @param {Object}                               panel
 * @param {Object}                               panel.context      See renderControl().
 * @param {import('../inspector').RenderControl} panel.render       Renders one descriptor.
 * @param {boolean}                              panel.tipDismissed Whether the first-run tip is gone, or cannot be stored.
 * @param {() => void}                           panel.onDismissTip Hides the tip for good.
 * @param {Object[]}                             panel.checks       Slider check results.
 * @param {Object}                               panel.handlers     Fixes the check offers, by action.
 * @return {Object} The panel.
 */
export function layoutPanel( { context, render, tipDismissed, onDismissTip, checks, handlers } ) {
	const { attributes, update } = context;

	return {
		key: 'layout',
		title: __( 'Layout', 'glidepress-slider' ),
		slots: [ 'responsive', 'layout' ],
		children: [
			<FirstRunTip key="tip" isDismissed={ tipDismissed } onDismiss={ onDismissTip } />,
			<SliderTypeControl
				key="type"
				value={ sliderTypeOf( attributes ) }
				onChange={ ( type ) => update( attributesForType( type, attributes ) ) }
			/>,
			...LAYOUT.map( render ),
			<SliderCheck
				key="check"
				checks={ checks }
				handlers={ handlers }
				dismissed={ attributes.dismissedChecks }
				onDismiss={ ( id ) =>
					update( {
						dismissedChecks: [ ...( attributes.dismissedChecks ?? [] ), id ],
					} )
				}
				// Undefined, not [], so a slider with none dismissed saves no trace of it.
				onRestore={ () => update( { dismissedChecks: undefined } ) }
			/>,
		],
	};
}
