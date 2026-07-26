/**
 * Block pattern validity.
 *
 * A pattern is markup shipped in the plugin rather than markup an author saved,
 * so it has no deprecation to fall back on: if it does not match what `save.js`
 * emits, every insertion greets the author with "unexpected or invalid content".
 * These tests keep the shipped patterns matched to the blocks in three ways —
 * the block trees round-trip valid, the committed PHP still matches what the
 * generator produces, and the slugs registered by PHP agree with the source of
 * truth the generator reads.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { parse, serialize } from '@wordpress/blocks';

import { buildPattern, patternFileName } from './support/build-patterns';
import { PATTERNS } from './support/patterns';
import { registerBlocks, unregisterAllBlocks } from './support/register';

registerBlocks();

afterAll( unregisterAllBlocks );

const ROOT = join( __dirname, '..', '..', '..' );
const PATTERN_DIR = join( ROOT, 'patterns' );

/**
 * @param {Object[]} blocks
 * @return {Object[]} Every block in the tree, parents before children.
 */
function flatten( blocks ) {
	return blocks.flatMap( ( block ) => [
		block,
		...flatten( block.innerBlocks ),
	] );
}

describe.each( PATTERNS.map( ( pattern ) => [ pattern.slug, pattern ] ) )(
	'%s',
	( slug, pattern ) => {
		const markup = serialize( buildPattern( pattern ) );
		const parsed = parse( markup );

		it( 'parses as a single valid slider', () => {
			expect( parsed ).toHaveLength( 1 );
			expect( parsed[ 0 ].name ).toBe( 'glidepress/slider' );
			expect( parsed[ 0 ].isValid ).toBe( true );
			expect( parsed[ 0 ].validationIssues ).toEqual( [] );
		} );

		it( 'has no invalid block anywhere in the tree', () => {
			const invalid = flatten( parsed )
				.filter( ( block ) => ! block.isValid )
				.map( ( block ) => block.name );

			expect( invalid ).toEqual( [] );
		} );

		it( 're-serializes to identical markup', () => {
			expect( serialize( parsed ) ).toBe( markup );
		} );

		it( 'ships a markup file whose blocks match', () => {
			// The committed PHP with its `esc_html__()` calls collapsed back to
			// the plain strings they render. If the generator has not been run
			// since patterns.js or save.js changed, the two diverge here.
			const file = readFileSync(
				join( PATTERN_DIR, patternFileName( pattern ) ),
				'utf8',
			);
			const shipped = file
				.slice( file.indexOf( '?>' ) + 2 )
				.replace(
					/<\?php echo esc_html__\( '((?:[^'\\]|\\.)*)', 'glidepress-slider' \); \?>/g,
					( _match, text ) => text.replace( /\\'/g, "'" ),
				)
				.trim();

			expect( shipped ).toBe( markup );
		} );
	},
);

describe( 'shipped pattern files', () => {
	it( 'exist for every definition and nothing else', () => {
		const onDisk = readdirSync( PATTERN_DIR )
			.filter( ( name ) => name.endsWith( '.php' ) )
			.sort();
		const expected = PATTERNS.map( patternFileName ).sort();

		expect( onDisk ).toEqual( expected );
	} );

	it( 'are registered by Patterns.php under the same slugs', () => {
		// PHP holds the translatable titles and descriptions, so the slug list
		// is duplicated there by necessity. This is the check that keeps the
		// duplicate honest.
		const php = readFileSync(
			join( ROOT, 'includes', 'Patterns.php' ),
			'utf8',
		);
		const registered = [ ...php.matchAll( /'slug'\s*=>\s*'([^']+)'/g ) ]
			.map( ( match ) => match[ 1 ] )
			.sort();

		expect( registered ).toEqual(
			PATTERNS.map( ( pattern ) => pattern.slug ).sort(),
		);
	} );

	it( 'reference no remote assets', () => {
		// A pattern that hotlinks an image breaks when the host goes away and
		// leaks a request to it in the meantime.
		for ( const pattern of PATTERNS ) {
			const file = readFileSync(
				join( PATTERN_DIR, patternFileName( pattern ) ),
				'utf8',
			);

			expect( file ).not.toMatch( /https?:\/\/(?!www\.w3\.org)/ );
		}
	} );
} );
