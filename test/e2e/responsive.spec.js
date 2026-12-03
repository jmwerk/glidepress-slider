/**
 * Per-slide responsive visibility.
 *
 * A hidden slide has to actually leave the DOM rather than be display:none —
 * Swiper counts a hidden slide, so it would still take a pagination bullet,
 * occupy a per-view slot and skew the loop maths. Swiper cannot add or remove
 * slides through its own breakpoint system either, so crossing a breakpoint
 * tears the instance down and rebuilds it from the refiltered DOM. That rebuild
 * is the part worth testing: it has to restore inline styles, avoid stacking
 * duplicate listeners, and leave the pagination counting the right slides.
 */

const { test, expect } = require( '@playwright/test' );

const { activeSlideText, gotoKitchenSink, slider, slides } = require( './support/helpers' );

const LABEL = 'Responsive visibility';

/**
 * The fixture's five slides, and where each is meant to disappear.
 * Mirrors the `slide-responsive-visibility` entry in the fixture corpus.
 */
const EXPECTED = {
	mobile: [ 'Always visible', 'Hidden on tablet', 'Hidden on desktop' ],
	tablet: [ 'Always visible', 'Hidden on mobile', 'Hidden on desktop' ],
	desktop: [ 'Always visible', 'Hidden on mobile', 'Hidden on tablet' ],
};

const VIEWPORTS = {
	mobile: { width: 375, height: 800 },
	tablet: { width: 800, height: 900 },
	desktop: { width: 1280, height: 900 },
};

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<string[]>} Heading text of each slide still in the DOM.
 */
function slideTitles( sliderEl ) {
	return slides( sliderEl ).evaluateAll( ( nodes ) =>
		nodes
			// Loop mode clones slides; only the real ones carry content we set.
			.map( ( node ) => node.querySelector( 'h3' )?.textContent?.trim() )
			.filter( Boolean ),
	);
}

test.describe( 'responsive visibility', () => {
	for ( const [ device, expected ] of Object.entries( EXPECTED ) ) {
		test( `shows only the ${ device } slides`, async ( { page } ) => {
			await page.setViewportSize( VIEWPORTS[ device ] );
			await gotoKitchenSink( page );

			const el = slider( page, LABEL );
			await el.scrollIntoViewIfNeeded();

			const titles = await slideTitles( el );

			expect( titles.sort() ).toEqual( [ ...expected ].sort() );

			// "Hidden everywhere" must never appear, on any device.
			expect( titles ).not.toContain( 'Hidden everywhere' );
		} );

		test( `pagination counts only the ${ device } slides`, async ( {
			page,
		} ) => {
			await page.setViewportSize( VIEWPORTS[ device ] );
			await gotoKitchenSink( page );

			const el = slider( page, LABEL );
			await el.scrollIntoViewIfNeeded();

			const bullets = el.locator(
				'.glidepress-slider__pagination .swiper-pagination-bullet',
			);

			await expect( bullets ).toHaveCount( expected.length );
		} );
	}

	test( 'rebuilds when the viewport crosses a breakpoint', async ( {
		page,
	} ) => {
		await page.setViewportSize( VIEWPORTS.mobile );
		await gotoKitchenSink( page );

		const el = slider( page, LABEL );
		await el.scrollIntoViewIfNeeded();

		expect( ( await slideTitles( el ) ).sort() ).toEqual(
			[ ...EXPECTED.mobile ].sort(),
		);

		await page.setViewportSize( VIEWPORTS.desktop );
		await expect
			.poll( async () => ( await slideTitles( el ) ).sort().join( '|' ) )
			.toBe( [ ...EXPECTED.desktop ].sort().join( '|' ) );

		// And back, to prove the removed slides are restored rather than lost.
		await page.setViewportSize( VIEWPORTS.mobile );
		await expect
			.poll( async () => ( await slideTitles( el ) ).sort().join( '|' ) )
			.toBe( [ ...EXPECTED.mobile ].sort().join( '|' ) );
	} );

	test( 'a rebuild preserves each slide’s authored inline styles', async ( {
		page,
	} ) => {
		// destroy()'s style cleanup strips the whole style attribute, which
		// would also erase what block supports serialized — the background
		// colour and padding every fixture slide carries.
		await page.setViewportSize( VIEWPORTS.mobile );
		await gotoKitchenSink( page );

		const el = slider( page, LABEL );
		await el.scrollIntoViewIfNeeded();

		/**
		 * @return {Promise<string[]>} Each slide's background colour.
		 */
		const backgrounds = () =>
			slides( el ).evaluateAll( ( nodes ) =>
				nodes.map(
					( node ) => getComputedStyle( node ).backgroundColor,
				),
			);

		const before = await backgrounds();
		expect( before.every( ( colour ) => colour !== 'rgba(0, 0, 0, 0)' ) ).toBe(
			true,
		);

		await page.setViewportSize( VIEWPORTS.desktop );
		await page.waitForTimeout( 600 );
		await page.setViewportSize( VIEWPORTS.mobile );
		await page.waitForTimeout( 600 );

		const after = await backgrounds();
		expect( after.every( ( colour ) => colour !== 'rgba(0, 0, 0, 0)' ) ).toBe(
			true,
		);
	} );

	test( 'a rebuild does not stack duplicate autoplay listeners', async ( {
		page,
	} ) => {
		// Each rebuild recreates the Swiper instance; without the destroy
		// cleanup, every crossing would add another pointer listener to the
		// block root and another click handler to the pause button.
		await page.setViewportSize( VIEWPORTS.mobile );
		await gotoKitchenSink( page );

		const el = slider( page, LABEL );
		await el.scrollIntoViewIfNeeded();

		for ( let i = 0; i < 3; i++ ) {
			await page.setViewportSize( VIEWPORTS.desktop );
			await page.waitForTimeout( 400 );
			await page.setViewportSize( VIEWPORTS.mobile );
			await page.waitForTimeout( 400 );
		}

		// Still exactly one live instance, and still navigable.
		const instances = await el.evaluate(
			( node ) =>
				node.querySelectorAll( ':scope > .swiper.swiper-initialized' )
					.length,
		);
		expect( instances ).toBe( 1 );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect
			.poll( () =>
				el.evaluate(
					( node ) =>
						node.querySelectorAll(
							':scope > .swiper > .swiper-wrapper > .swiper-slide.swiper-slide-active',
						).length,
				),
			)
			.toBe( 1 );
	} );

	test( 'a rebuild reopens on the slide the visitor was on', async ( { page } ) => {
		await page.setViewportSize( VIEWPORTS.desktop );
		await gotoKitchenSink( page );

		const el = slider( page, LABEL );
		await el.scrollIntoViewIfNeeded();
		const next = el.locator( '.glidepress-slider__next' );
		const active = () => activeSlideText( el );

		// Desktop shows: Always visible, Hidden on mobile, Hidden on tablet.
		await next.click();
		await next.click();
		await expect.poll( active ).toBe( 'Hidden on tablet' );

		await page.setViewportSize( VIEWPORTS.mobile );
		await expect.poll( () => slideTitles( el ).then( ( t ) => t.length ) ).toBe( 3 );
		expect( await active() ).toBe( 'Hidden on tablet' );

		// A slide this device hides gives way to the next one it shows.
		await page.setViewportSize( VIEWPORTS.desktop );
		await el.locator( '.glidepress-slider__prev' ).click();
		await expect.poll( active ).toBe( 'Hidden on mobile' );
		await page.setViewportSize( VIEWPORTS.mobile );
		await expect.poll( active ).toBe( 'Hidden on tablet' );
	} );

	test( 'a rebuild keeps a visitor’s pause', async ( { page } ) => {
		await page.setViewportSize( VIEWPORTS.desktop );
		await gotoKitchenSink( page );

		const el = slider( page, 'Responsive autoplay' );
		await el.scrollIntoViewIfNeeded();
		const toggle = el.locator( '.glidepress-slider__autoplay-toggle' );
		const running = () =>
			el.evaluate( ( node ) => node.querySelector( ':scope > .swiper' ).swiper.autoplay.running );

		await toggle.click();
		await page.mouse.move( 0, 0 );
		await expect.poll( running ).toBe( false );

		await page.setViewportSize( VIEWPORTS.mobile );
		await page.waitForTimeout( 800 );

		expect( await running() ).toBe( false );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Play slideshow' );
	} );

	test( 'slides per view follows the breakpoint', async ( { page } ) => {
		// The 'Responsive per view' fixture is 1 / 2 / 3 across the tiers.
		for ( const [ device, expected ] of [
			[ 'mobile', 1 ],
			[ 'tablet', 2 ],
			[ 'desktop', 3 ],
		] ) {
			await page.setViewportSize( VIEWPORTS[ device ] );
			await gotoKitchenSink( page );

			const perView = await slider( page, 'Responsive per view' )
				.locator( '.swiper' )
				.evaluate( ( node ) => node.swiper?.params?.slidesPerView );

			expect( perView, `at ${ device }` ).toBe( expected );
		}
	} );
} );
