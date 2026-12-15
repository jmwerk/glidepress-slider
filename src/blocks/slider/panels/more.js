/**
 * The More settings panel: looping, order, links and input, the slider's name,
 * and resetting every setting.
 */
import { __ } from '@wordpress/i18n';

import { ResetSettings } from '../controls';
import { DEFAULTS } from '../inspector';
import { MULTIPLE } from '../slider-type';
import { isSlideEffect, notTicker, typeIs, unlessOn } from './conditions';

/** @type {import('../inspector').ControlDescriptor[]} */
export const MORE = [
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
		attribute: 'freeMode',
		type: 'toggle',
		label: __( 'Glide freely', 'glidepress-slider' ),
		hint: __(
			'A swipe carries on with its momentum and can come to rest between slides.',
			'glidepress-slider',
		),
		showIf: unlessOn(
			'freeMode',
			( attributes ) => isSlideEffect( attributes ) && notTicker( attributes ),
		),
	},
	{
		attribute: 'keyboard',
		type: 'toggle',
		label: __( 'Arrow keys move the slides', 'glidepress-slider' ),
		showIf: unlessOn( 'keyboard', notTicker ),
	},
	{
		attribute: 'mousewheel',
		type: 'toggle',
		label: __( 'Trackpad and mouse wheel move the slides', 'glidepress-slider' ),
		hint: __(
			'A sideways swipe on a trackpad pages through, and scrolling up and down still scrolls the page. If the slider slides up and down, scrolling over it pages through instead.',
			'glidepress-slider',
		),
		showIf: unlessOn( 'mousewheel', notTicker ),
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
];

/**
 * @param {Object}                               panel
 * @param {Object}                               panel.context See renderControl().
 * @param {import('../inspector').RenderControl} panel.render  Renders one descriptor.
 * @return {Object} The panel, keyed `advanced` as in 2.x.
 */
export function morePanel( { context, render } ) {
	// Every setting back to its default; the slides and the slider's name stay.
	const resetSettings = () =>
		context.update(
			Object.fromEntries(
				Object.entries( DEFAULTS ).filter( ( [ name ] ) => name !== 'ariaLabel' ),
			),
		);

	return {
		key: 'advanced',
		title: __( 'More settings', 'glidepress-slider' ),
		slots: [ 'general', 'advanced' ],
		children: [
			...MORE.map( render ),
			<ResetSettings key="reset" onReset={ resetSettings } />,
		],
	};
}
