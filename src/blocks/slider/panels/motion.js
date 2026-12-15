/**
 * The Motion panel: transitions, autoplay and the ticker's glide.
 */
import { __ } from '@wordpress/i18n';

import { SINGLE } from '../slider-type';
import { MARQUEE_PRESETS, SPEED_PRESETS } from '../units';
import { isTicker, notTicker, typeIs, whenAutoplay } from './conditions';

const EFFECT_OPTIONS = [
	{ label: __( 'Slide', 'glidepress-slider' ), value: 'slide' },
	{ label: __( 'Fade', 'glidepress-slider' ), value: 'fade' },
	{ label: __( 'Flip', 'glidepress-slider' ), value: 'flip' },
	{ label: __( 'Push back', 'glidepress-slider' ), value: 'creative' },
];

/** @type {import('../inspector').ControlDescriptor[]} */
export const MOTION = [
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
		attribute: 'autoplayCountdown',
		type: 'toggle',
		label: __( 'Show countdown', 'glidepress-slider' ),
		hint: __(
			'A thin bar along the top that fills while each slide waits its turn.',
			'glidepress-slider',
		),
		showIf: whenAutoplay,
	},
	{
		attribute: 'slowZoom',
		type: 'toggle',
		label: __( 'Slow zoom', 'glidepress-slider' ),
		hint: __(
			'The background image of the slide on screen grows a little while it waits. Never for visitors who prefer less motion.',
			'glidepress-slider',
		),
		showIf: whenAutoplay,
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
];

/**
 * @param {Object}                               panel
 * @param {import('../inspector').RenderControl} panel.render Renders one descriptor.
 * @return {Object} The panel.
 */
export function motionPanel( { render } ) {
	return {
		key: 'motion',
		title: __( 'Motion', 'glidepress-slider' ),
		slots: [ 'transition', 'autoplay', 'motion' ],
		children: MOTION.map( render ),
	};
}
