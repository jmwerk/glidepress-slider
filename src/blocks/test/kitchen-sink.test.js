/**
 * The seeded dev page must open clean.
 *
 * `bin/kitchen-sink.cjs` serializes this same block tree into the "Slider
 * Kitchen Sink" page that `wp-env start` publishes. If any block on it were
 * invalid, the page would greet whoever opened it with a wall of "unexpected or
 * invalid content" warnings and be useless for eyeballing a change — which used
 * to be a live risk, because the page's markup was written by hand in parallel
 * with save.js.
 */

import { parse, serialize } from '@wordpress/blocks';

import { buildKitchenSinkBlocks } from './support/kitchen-sink-page';
import { FIXTURES } from './support/fixtures';
import { registerBlocks, unregisterAllBlocks } from './support/register';

registerBlocks();

afterAll( unregisterAllBlocks );

const content = serialize( buildKitchenSinkBlocks() );
const parsed = parse( content );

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

describe( 'kitchen sink page', () => {
	it( 'contains no invalid block', () => {
		const invalid = flatten( parsed )
			.filter( ( block ) => ! block.isValid )
			.map( ( block ) => block.name );

		expect( invalid ).toEqual( [] );
	} );

	it( 'contains no unrecognised block', () => {
		// A missing registration parses as core/missing rather than failing, so
		// it would otherwise slip through the validity check above.
		const names = flatten( parsed ).map( ( block ) => block.name );

		expect( names ).not.toContain( 'core/missing' );
		expect( names ).not.toContain( 'core/freeform' );
	} );

	it( 'renders one slider per documented fixture', () => {
		const documented = FIXTURES.filter( ( fixture ) => fixture.heading );
		const topLevelSliders = parsed.filter(
			( block ) => block.name === 'glidepress/slider',
		);

		expect( topLevelSliders ).toHaveLength( documented.length );
	} );

	it( 'is stable across a parse and re-serialize', () => {
		// Opening and saving the page in the editor must not rewrite it.
		expect( serialize( parsed ) ).toBe( content );
	} );
} );
