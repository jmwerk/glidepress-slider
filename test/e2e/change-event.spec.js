/**
 * `glidepress-slider:change` on a real looping slider: one event per slide the
 * visitor lands on, counted as the original slide however many copies a loop
 * (or, on a wide screen, track.js) keeps of it.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

for ( const [ name, label, width, tracked ] of [
	[ 'a plain loop', 'Fixed content', 1280, false ],
	[ 'a loop track.js repeats', 'Peek loop', 3840, true ],
] ) {
	test.describe( name, () => {
		test.use( { viewport: { width, height: 1200 } } );

		test( 'reports each slide landed on by its original index', async ( { page } ) => {
			await gotoKitchenSink( page );
			const el = slider( page, label );
			await el.scrollIntoViewIfNeeded();
			await expect( el ).toHaveAttribute( 'data-glidepress-slider-ready', 'true' );

			const { real, rendered } = await el.evaluate( ( node ) => {
				window.changes = [];
				node.addEventListener( 'glidepress-slider:change', ( event ) => {
					const { index, previousIndex, swiper } = event.detail;
					window.changes.push( {
						index,
						previousIndex,
						ownSlider: swiper === node.querySelector( '.swiper' ).swiper,
					} );
				} );
				const slides = [ ...node.querySelectorAll( '.swiper-wrapper > .swiper-slide' ) ];
				return {
					real: new Set( slides.map( ( s ) => s.dataset.swiperSlideIndex ) ).size,
					rendered: slides.length,
				};
			} );
			// Swiper's loop moves the slides it has; copies are track.js at work.
			expect( rendered > real ).toBe( tracked );

			const steps = [ ...Array( real + 1 ).fill( 'next' ), ...Array( real + 1 ).fill( 'prev' ) ];
			const expected = [];
			let at = 0;
			for ( const direction of steps ) {
				const to = ( at + ( direction === 'next' ? 1 : -1 ) + real ) % real;
				expected.push( { index: to, previousIndex: at, ownSlider: true } );
				at = to;

				await el.locator( `.glidepress-slider__${ direction }` ).click();
				await expect
					.poll( () => page.evaluate( () => window.changes.length ) )
					.toBe( expected.length );
				// Swiper drops a move asked for while a loop is still animating.
				await page.waitForTimeout( 400 );
			}

			expect( await page.evaluate( () => window.changes ) ).toEqual( expected );
		} );
	} );
}

test( 'a ticker reports each slide as it glides past', async ( { page } ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Marquee' );
	await el.scrollIntoViewIfNeeded();
	await el.evaluate( ( node ) => {
		window.changes = [];
		node.addEventListener( 'glidepress-slider:change', ( event ) =>
			window.changes.push( event.detail.index ),
		);
	} );
	// Off the slider, or pause-on-hover would hold it.
	await page.mouse.move( 0, 0 );

	await expect
		.poll( () => page.evaluate( () => window.changes.length ), { timeout: 15_000 } )
		.toBeGreaterThan( 1 );
	const [ first, second ] = await page.evaluate( () => window.changes );
	expect( second ).not.toBe( first );
} );
