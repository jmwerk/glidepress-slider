/**
 * The three kinds of slider the editor asks for first. A type is never stored:
 * it is read off the attributes every slider already has, so every slider ever
 * saved has one, and choosing a type writes nothing but those attributes.
 */

export const SINGLE = 'single';
export const MULTIPLE = 'multiple';
export const TICKER = 'ticker';

export const TIERS = [ 'Mobile', 'Tablet', 'Desktop' ];

/**
 * A per-device attribute's name: `tierAttribute( 'slidesPerView', 'Tablet' )`.
 *
 * @param {string} base Attribute name without its tier.
 * @param {string} tier One of TIERS.
 * @return {string} The attribute name.
 */
export const tierAttribute = ( base, tier ) => `${ base }${ tier }`;

/**
 * A per-device attribute's value on one tier. A tier the editor does not know
 * (a device type added later) reads Desktop's, as the widest layout.
 *
 * @param {Object} attributes Slider attributes.
 * @param {string} base       Attribute name without its tier.
 * @param {string} tier       Editor device type.
 * @return {unknown} The value.
 */
export const onTier = ( attributes, base, tier ) =>
	attributes[ tierAttribute( base, TIERS.includes( tier ) ? tier : 'Desktop' ) ];

const perViewOf = ( attributes ) =>
	TIERS.map( ( tier ) => Number( attributes[ tierAttribute( 'slidesPerView', tier ) ] ) || 1 );

/**
 * Which kind of slider a set of attributes describes.
 *
 * A non-slide effect always shows one slide at a time on the frontend, whatever
 * its per-view attributes say, and a marquee only runs under the slide effect.
 *
 * @param {Object} attributes Slider attributes.
 * @return {string} SINGLE, MULTIPLE or TICKER.
 */
export function sliderTypeOf( attributes ) {
	const effect = attributes.effect ?? 'slide';

	if ( effect !== 'slide' ) {
		return SINGLE;
	}
	if ( attributes.marquee ) {
		return TICKER;
	}
	return perViewOf( attributes ).some( ( n ) => n > 1 ) ? MULTIPLE : SINGLE;
}

const tiered = ( prefix, values ) =>
	Object.fromEntries(
		TIERS.map( ( tier, i ) => [ tierAttribute( prefix, tier ), values[ i ] ] ),
	);

/**
 * The attribute changes that turn a slider into another type. Settings the new
 * type also uses are kept where they already make sense: a row of four stays a
 * row of four when it becomes a ticker.
 *
 * @param {string} type       Target type.
 * @param {Object} attributes Current attributes.
 * @return {Object} Attribute changes.
 */
export function attributesForType( type, attributes ) {
	if ( type === SINGLE ) {
		return {
			marquee: false,
			...tiered( 'slidesPerView', [ 1, 1, 1 ] ),
			...tiered( 'slidesPerGroup', [ 1, 1, 1 ] ),
		};
	}

	const isRow = perViewOf( attributes ).some( ( n ) => n > 1 );

	return {
		effect: 'slide',
		marquee: type === TICKER,
		// A ticker glides a slide at a time, and hides the control that would show otherwise.
		...( type === TICKER && tiered( 'slidesPerGroup', [ 1, 1, 1 ] ) ),
		...( ! isRow &&
			tiered( 'slidesPerView', type === TICKER ? [ 2, 4, 5 ] : [ 1, 2, 3 ] ) ),
	};
}
