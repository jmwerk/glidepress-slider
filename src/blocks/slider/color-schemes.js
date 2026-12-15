/**
 * Colour schemes for the controls: arrows and position indicator together,
 * in one click, for slides that are mostly light or mostly dark. A scheme
 * writes the four ordinary colour attributes, and a slider whose colours match
 * none simply shows none chosen. The arrow backdrop is only written when the
 * arrows have one, so a Minimal arrow style stays minimal. A scheme colour the
 * palette holds is written as that preset, as a swatch picked from it would be.
 */
import { CLEAR } from './arrow-styles';
import { fromPresetColor, toPresetColor } from './preset-colors';

export const COLOR_SCHEMES = {
	// The block.json defaults.
	standard: {
		arrowColor: '#ffffff',
		arrowBackground: 'rgba(0,0,0,0.5)',
		paginationColor: '#007aff',
		paginationColorInactive: 'rgba(0,0,0,0.3)',
	},
	// Over dark photos.
	light: {
		arrowColor: '#111111',
		arrowBackground: 'rgba(255,255,255,0.85)',
		paginationColor: '#ffffff',
		paginationColorInactive: 'rgba(255,255,255,0.5)',
	},
	// Over light slides.
	dark: {
		arrowColor: '#ffffff',
		arrowBackground: 'rgba(17,17,17,0.85)',
		paginationColor: '#111111',
		paginationColorInactive: 'rgba(17,17,17,0.25)',
	},
};

const normal = ( value ) => String( value ?? '' ).replace( /\s+/g, '' ).toLowerCase();

/**
 * The scheme a slider's colours match. A minimal arrow's clear backdrop is
 * left out of the comparison, since a scheme never writes it.
 *
 * @param {Object}   attributes Slider attributes.
 * @param {Object[]} [palette]  The editor's palette, to read presets back.
 * @return {string|undefined} Scheme name, if any.
 */
export function colorSchemeOf( attributes, palette = [] ) {
	return Object.keys( COLOR_SCHEMES ).find( ( name ) =>
		Object.entries( COLOR_SCHEMES[ name ] ).every(
			( [ attribute, value ] ) =>
				( attribute === 'arrowBackground' &&
					normal( attributes.arrowBackground ) === CLEAR ) ||
				normal( fromPresetColor( attributes[ attribute ], palette ) ) === normal( value ),
		),
	);
}

/**
 * The attribute changes for a scheme.
 *
 * @param {string}   name       Scheme name.
 * @param {Object}   attributes Slider attributes.
 * @param {Object[]} [palette]  The editor's palette.
 * @return {Object} Attribute changes.
 */
export function colorSchemeAttributes( name, attributes, palette = [] ) {
	const { arrowBackground, ...rest } = Object.fromEntries(
		Object.entries( COLOR_SCHEMES[ name ] ).map( ( [ attribute, value ] ) => [
			attribute,
			toPresetColor( value, palette ),
		] ),
	);
	return normal( attributes.arrowBackground ) === CLEAR
		? rest
		: { ...rest, arrowBackground };
}
