/**
 * Lazy Swiper initialisation for sliders far from the viewport.
 *
 * view.js holds off constructing Swiper until a slider comes within 200px of
 * the viewport (`deferUntilNearViewport` in src/blocks/slider/view.js), so a
 * slider stacked far down a long page should sit un-built until a visitor
 * scrolls towards it. Every other spec drives the kitchen sink through
 * `gotoKitchenSink()`, which deliberately scrolls the whole page through first
 * (see `primeLazySliders` in support/helpers.js) so the rest of the suite can
 * assume every slider is already live — this file is the one place that
 * asserts the deferral itself, so it does not call that helper.
 */

const { test, expect } = require( '@playwright/test' );

const { KITCHEN_SINK, READY, slider } = require( './support/helpers' );

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<boolean>} Whether view.js has marked it ready.
 */
function isReady( sliderEl ) {
	return sliderEl.evaluate(
		( node, attr ) => node.hasAttribute( attr ),
		READY,
	);
}

test.describe( 'lazy initialisation', () => {
	test( 'a slider far below the fold is not built until scrolled into view', async ( {
		page,
	} ) => {
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );

		// Also used by navigation.spec.js's keyboard sweep, which asserts the
		// same premise directly: this sits well past one screenful.
		const el = slider( page, 'Equal height' );
		const viewport = el.locator( ':scope > .swiper' );

		expect( await isReady( el ) ).toBe( false );
		await expect( viewport ).not.toHaveClass( /swiper-initialized/ );

		await el.scrollIntoViewIfNeeded();

		await expect.poll( () => isReady( el ) ).toBe( true );
		await expect( viewport ).toHaveClass( /swiper-initialized/ );
	} );

	test( 'a slider already in the opening viewport builds without scrolling', async ( {
		page,
	} ) => {
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );

		const el = slider( page, 'Defaults' );
		const viewport = el.locator( ':scope > .swiper' );

		await expect.poll( () => isReady( el ) ).toBe( true );
		await expect( viewport ).toHaveClass( /swiper-initialized/ );
	} );
} );
