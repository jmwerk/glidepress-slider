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

	test( 'pause buttons are named before their sliders are built', async ( {
		page,
	} ) => {
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );

		const waiting = page.locator(
			`.glidepress-slider:not([${ READY }]) > .glidepress-slider__autoplay-toggle`,
		);

		expect( await waiting.count() ).toBeGreaterThan( 0 );
		for ( const button of await waiting.all() ) {
			await expect( button ).toHaveAccessibleName( 'Pause slideshow' );
		}
	} );

	test( 'a multi-up slider has its built layout before Swiper builds it', async ( {
		page,
	} ) => {
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );

		const el = slider( page, 'Responsive per view' );
		const firstSlide = el.locator(
			':scope > .swiper > .swiper-wrapper > .swiper-slide',
		).first();
		const width = () =>
			firstSlide.evaluate( ( node ) => node.getBoundingClientRect().width );

		expect( await isReady( el ) ).toBe( false );
		const before = await width();

		await el.scrollIntoViewIfNeeded();
		await expect.poll( () => isReady( el ) ).toBe( true );

		// Render.php's per-tier properties already gave the slide Swiper's width.
		expect( Math.abs( ( await width() ) - before ) ).toBeLessThan( 1 );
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

	test( 'announces a deferred build with the live Swiper instance', async ( {
		page,
	} ) => {
		// Registered before any page script, as a theme's own script would be.
		await page.addInitScript( () => {
			window.readyLabels = [];
			document.addEventListener( 'glidepress-slider:ready', ( event ) => {
				const viewport = event.target.querySelector( ':scope > .swiper' );
				window.readyLabels.push( {
					label: event.target.getAttribute( 'aria-label' ),
					live: event.detail.swiper === viewport.swiper,
					rebuilt: event.detail.rebuilt,
				} );
			} );
		} );
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );

		const el = slider( page, 'Equal height' );
		const heard = () =>
			page.evaluate( () =>
				window.readyLabels.filter( ( entry ) => entry.label === 'Equal height' ),
			);

		expect( await heard() ).toEqual( [] );

		await el.scrollIntoViewIfNeeded();

		await expect
			.poll( heard )
			.toEqual( [ { label: 'Equal height', live: true, rebuilt: false } ] );
	} );
} );
