/**
 * Arrow style presets: one click for the size, shape and backdrop settings an
 * author would otherwise set one by one. A preset writes ordinary arrow
 * attributes, and a slider whose settings match none simply shows none chosen.
 */
import { COLOR_FALLBACKS } from './schema';

// Transparent, spelled the way the colour sanitiser accepts.
export const CLEAR = 'rgba(0,0,0,0)';

export const ARROW_STYLES = [ 'circle', 'square', 'minimal' ];

/**
 * The preset an arrow setup matches.
 *
 * @param {Object} attributes                   Slider attributes.
 * @param {string} attributes.arrowBackground   Backdrop colour.
 * @param {number} attributes.arrowBorderRadius Corner rounding, in %.
 * @return {string|undefined} Preset name, if any.
 */
export function arrowStyleOf( { arrowBackground, arrowBorderRadius } ) {
	if ( arrowBackground === CLEAR ) {
		return 'minimal';
	}
	if ( arrowBorderRadius === 50 ) {
		return 'circle';
	}
	return arrowBorderRadius === 0 ? 'square' : undefined;
}

/**
 * The attribute changes for a preset. A backdrop colour the author chose is kept
 * when moving between the shapes that have one.
 *
 * @param {string} style                      Preset name.
 * @param {Object} attributes                 Slider attributes.
 * @param {string} attributes.arrowBackground Backdrop colour.
 * @return {Object} Attribute changes.
 */
export function arrowStyleAttributes( style, { arrowBackground } ) {
	if ( style === 'minimal' ) {
		return { arrowBackground: CLEAR };
	}

	return {
		arrowBorderRadius: style === 'square' ? 0 : 50,
		...( arrowBackground === CLEAR && {
			arrowBackground: COLOR_FALLBACKS.arrowBackground,
		} ),
	};
}
