/**
 * Random order: shuffled by the inline script before the first paint.
 */

const { test, expect } = require( '@playwright/test' );

const { KITCHEN_SINK, gotoKitchenSink, slider } = require( './support/helpers' );

const titles = ( el ) =>
	el
		.locator( ':scope > .swiper > .swiper-wrapper > .swiper-slide' )
		.evaluateAll( ( nodes ) =>
			nodes.map( ( node ) => node.textContent.trim().split( '\n' )[ 0 ] ),
		);

test.describe( 'random order', () => {
	test( 'is shuffled before view.js runs, keeping every slide', async ( {
		page,
	} ) => {
		// view.js never arrives, so only the inline script can have shuffled.
		await page.route( /\/view\.js/, ( route ) => route.abort() );
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );

		const el = slider( page, 'Random order' );

		await expect( el ).toHaveAttribute( 'data-gp-shuffled', '' );
		expect( ( await titles( el ) ).sort() ).toEqual(
			[ 1, 2, 3, 4, 5 ].map( ( n ) => `Slide ${ n }` ),
		);
	} );

	test( 'changes order between visits', async ( { page } ) => {
		const seen = new Set();

		// One order in 120 repeats by chance; six visits all alike would be one in 120⁵.
		for ( let visit = 0; visit < 6 && seen.size < 2; visit++ ) {
			await gotoKitchenSink( page );
			seen.add( ( await titles( slider( page, 'Random order' ) ) ).join() );
		}

		expect( seen.size ).toBeGreaterThan( 1 );
	} );
} );
