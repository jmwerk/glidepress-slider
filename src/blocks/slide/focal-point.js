/**
 * A slide background's focal point, stored as core's Background support stores
 * it: a `backgroundPosition` of two percentages ("25% 70%"). Slides.php carries
 * the same value onto the `<img>` it draws as `object-position`.
 */

const PERCENT = /^\s*(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%\s*$/;

const clamp = ( value ) => Math.min( 1, Math.max( 0, value ) );

/**
 * @param {string|undefined} position A CSS background position.
 * @return {{x: number, y: number}} FocalPointPicker coordinates; the centre for anything else.
 */
export function focalPointFromPosition( position ) {
	const match = PERCENT.exec( position ?? '' );

	if ( ! match ) {
		return { x: 0.5, y: 0.5 };
	}

	return { x: clamp( match[ 1 ] / 100 ), y: clamp( match[ 2 ] / 100 ) };
}

/**
 * @param {{x: number, y: number}} point FocalPointPicker coordinates.
 * @return {string} The background position, rounded to whole percent.
 */
export function positionFromFocalPoint( { x, y } ) {
	const percent = ( value ) => `${ Math.round( clamp( value ) * 100 ) }%`;

	return `${ percent( x ) } ${ percent( y ) }`;
}

/**
 * Whether the focal point decides anything: only a cropped (cover) image has a
 * part to keep in view. Core treats an unset size on an uploaded image as cover.
 *
 * @param {Object|undefined} background The slide's `style.background`.
 * @return {boolean} Whether to offer the picker.
 */
export function hasFocalPoint( background ) {
	const size = background?.backgroundSize;

	return !! background?.backgroundImage?.url && ( ! size || size === 'cover' );
}
