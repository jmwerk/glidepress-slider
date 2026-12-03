/**
 * The editor shows timings in seconds and as named presets; the attributes keep
 * the milliseconds they have always stored. Everything here converts one way or
 * the other and never invents a value: a stored timing that matches no preset
 * shows as Custom, exactly as saved.
 */
import { RANGES } from './schema';

/** Transition speed presets, in ms. */
export const SPEED_PRESETS = { fast: 200, normal: RANGES.speed.default, slow: 600 };

/** Ticker presets: the time each slide takes to glide past, so lower is faster. */
export const MARQUEE_PRESETS = {
	slow: 8000,
	normal: RANGES.marqueeSpeed.default,
	fast: 2000,
};

export const CUSTOM = 'custom';

/**
 * The preset a stored value matches.
 *
 * @param {number}                 ms      Stored milliseconds.
 * @param {Object<string, number>} presets Preset name to milliseconds.
 * @return {string} Preset name, or 'custom'.
 */
export function presetOf( ms, presets ) {
	return (
		Object.keys( presets ).find( ( name ) => presets[ name ] === ms ) ?? CUSTOM
	);
}

/**
 * Milliseconds as seconds, to the tenth or hundredth the ranges step in.
 *
 * @param {number} ms Milliseconds.
 * @return {number} Seconds.
 */
export function toSeconds( ms ) {
	return Math.round( Number( ms ) / 10 ) / 100;
}

/**
 * Seconds back to milliseconds, held inside an option's range.
 *
 * @param {number} seconds Seconds.
 * @param {string} option  Key in RANGES.
 * @return {number} Milliseconds.
 */
export function toMs( seconds, option ) {
	const { min, max, default: fallback } = RANGES[ option ];
	const ms = Math.round( Number( seconds ) * 1000 );

	return Number.isFinite( ms ) ? Math.min( max, Math.max( min, ms ) ) : fallback;
}

/**
 * RangeControl props for an option, in seconds.
 *
 * @param {string} option Key in RANGES.
 * @return {{min: number, max: number, step: number}} Control props.
 */
export function secondsRange( option ) {
	const { min, max, step = 100 } = RANGES[ option ];

	return { min: min / 1000, max: max / 1000, step: step / 1000 };
}
