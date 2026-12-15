/**
 * Data PHP enforces and the editor mirrors. Each side needs its own copy (the
 * zip ships no sources for PHP to read), so these keep the copies equal.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { OFFSET, PER_PAGE } from '../query/limits';
import queryMetadata from '../query/block.json';
import { DIVIDER_PATHS } from '../slide/dividers';
import { RANGES } from '../slider/schema';

const INCLUDES = join( __dirname, '..', '..', '..', 'includes' );

/**
 * @param {string} file PHP file under includes/.
 * @param {string} name A `private const NAME = [ ... ];` in it.
 * @return {string} The array's body.
 */
function phpConstant( file, name ) {
	const source = readFileSync( join( INCLUDES, file ), 'utf8' );
	const match = source.match(
		new RegExp( `const ${ name } = \\[([\\s\\S]*?)\\r?\\n\\t\\];` ),
	);
	if ( ! match ) {
		throw new Error( `${ name } not found in ${ file }` );
	}
	return match[ 1 ];
}

it( 'draws the same divider shapes as Slides.php', () => {
	const php = Object.fromEntries(
		[
			...phpConstant( 'Slides.php', 'DIVIDERS' ).matchAll(
				/'(\w+)'\s*=>\s*'([^']+)'/g,
			),
		].map( ( [ , key, path ] ) => [ key, path ] ),
	);

	expect( php ).toEqual( DIVIDER_PATHS );
} );

it( 'bounds the query controls as QuerySlides.php does', () => {
	const php = Object.fromEntries(
		[
			...phpConstant( 'QuerySlides.php', 'LIMITS' ).matchAll(
				/'(\w+)'\s*=>\s*\[\s*(\d+),\s*(\d+)\s*\]/g,
			),
		].map( ( [ , key, min, max ] ) => [
			key,
			{ min: Number( min ), max: Number( max ) },
		] ),
	);

	expect( php ).toEqual( { perPage: PER_PAGE, offset: OFFSET } );
} );

it( 'bounds a slide’s own autoplay time as the slider’s', () => {
	const [ min, max ] = [
		...phpConstant( 'Slides.php', 'AUTOPLAY_DELAY' ).matchAll( /(\d+)/g ),
	].map( ( [ value ] ) => Number( value ) );

	expect( { min, max } ).toEqual( {
		min: RANGES.autoplayDelay.min,
		max: RANGES.autoplayDelay.max,
	} );
} );

it( 'orders Query Slides by the values block.json allows', () => {
	const php = [
		...phpConstant( 'QuerySlides.php', 'ORDER_BY' ).matchAll( /'(\w+)'/g ),
	].map( ( [ , value ] ) => value );

	expect( php ).toEqual( queryMetadata.attributes.orderBy.enum );
} );
