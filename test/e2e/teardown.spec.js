/**
 * Taking a slider down again.
 *
 * The runtime registers against things that outlive the block — its media
 * queries, the document element, `window` — so a theme that swaps a region out
 * releases none of it, and each registration holds the detached block and its
 * dead Swiper. That is the leak these specs are really about, and it is not
 * directly observable from a page: what is observable is whether the
 * registration still acts. The peek breakout is the one that writes something
 * measurable, so it stands in for the rest here.
 *
 * The other half is what a teardown leaves behind. A slider taken down in
 * place has to be left as the page was served — Swiper's style cleanup strips
 * the author's own inline styles, and responsive visibility takes slides out of
 * the document entirely — so that a later refresh can build it again.
 */

const { test, expect } = require( '@playwright/test' );

const {
	READY,
	gotoKitchenSink,
	slider,
	waitForSlidersReady,
} = require( './support/helpers' );

const MOBILE = { width: 375, height: 800 };

/**
 * Fire a teardown at the document, the way a theme releasing a whole region
 * would.
 *
 * @param {import('@playwright/test').Page} page
 */
function destroyAll( page ) {
	return page.evaluate( () =>
		document.dispatchEvent(
			new CustomEvent( 'glidepress-slider:destroy' ),
		),
	);
}

/**
 * @param {import('@playwright/test').Page} page
 */
function refresh( page ) {
	return page.evaluate( () =>
		document.dispatchEvent(
			new CustomEvent( 'glidepress-slider:refresh' ),
		),
	);
}

/**
 * Heading text of every slide still in a slider's wrapper.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<string[]>} One entry per authored slide.
 */
function slideTitles( sliderEl ) {
	return sliderEl
		.locator( ':scope > .swiper > .swiper-wrapper > .swiper-slide' )
		.evaluateAll( ( nodes ) =>
			nodes
				// Loop mode clones slides; only the real ones carry content.
				.map( ( node ) => node.querySelector( 'h3' )?.textContent?.trim() )
				.filter( Boolean ),
		);
}

test.describe( 'teardown', () => {
	test( 'the destroy event takes every slider down', async ( { page } ) => {
		await gotoKitchenSink( page );

		await destroyAll( page );

		const counts = await page.evaluate( ( attr ) => {
			return {
				sliders: document.querySelectorAll( '.glidepress-slider' ).length,
				ready: document.querySelectorAll(
					`.glidepress-slider[${ attr }]`,
				).length,
				initialized: document.querySelectorAll( '.swiper-initialized' )
					.length,
			};
		}, READY );

		expect( counts.sliders ).toBeGreaterThan( 0 );
		// The flag has to come off too, or the slider could never be built
		// again — which is the point of tearing one down in place.
		expect( counts.ready ).toBe( 0 );
		expect( counts.initialized ).toBe( 0 );
	} );

	test( 'a slider taken down gives its hidden slides back', async ( {
		page,
	} ) => {
		await page.setViewportSize( MOBILE );
		await gotoKitchenSink( page );

		const el = slider( page, 'Responsive visibility' );
		await el.scrollIntoViewIfNeeded();

		const shown = await slideTitles( el );
		expect( shown ).not.toContain( 'Hidden on mobile' );

		await destroyAll( page );

		// Every slide back, in the order they were authored in.
		const restored = await slideTitles( el );
		expect( restored.length ).toBeGreaterThan( shown.length );
		expect( restored ).toContain( 'Hidden on mobile' );
		expect( restored ).toContain( 'Hidden everywhere' );
	} );

	test( 'a slider taken down keeps its authored inline styles', async ( {
		page,
	} ) => {
		// Swiper's own cleanup strips the whole style attribute, which is also
		// where block supports serialized the slide's background and padding.
		await page.setViewportSize( MOBILE );
		await gotoKitchenSink( page );

		const el = slider( page, 'Responsive visibility' );
		await el.scrollIntoViewIfNeeded();

		await destroyAll( page );

		const backgrounds = await el
			.locator( ':scope > .swiper > .swiper-wrapper > .swiper-slide' )
			.evaluateAll( ( nodes ) =>
				nodes.map( ( node ) => getComputedStyle( node ).backgroundColor ),
			);

		expect( backgrounds.length ).toBeGreaterThan( 0 );
		expect(
			backgrounds.every( ( colour ) => colour !== 'rgba(0, 0, 0, 0)' ),
		).toBe( true );
	} );

	test( 'a refresh builds them again, once each', async ( { page } ) => {
		await gotoKitchenSink( page );

		await destroyAll( page );
		await refresh( page );
		await waitForSlidersReady( page );

		const doubled = await page.evaluate(
			() =>
				[ ...document.querySelectorAll( '.glidepress-slider' ) ].filter(
					( el ) =>
						el.querySelectorAll(
							':scope > .glidepress-slider__autoplay-toggle',
						).length > 1,
				).length,
		);
		// The pause button is injected at init, so a teardown that failed to
		// remove it would leave a second one stacked on the block.
		expect( doubled ).toBe( 0 );

		// And the rebuilt instance still drives.
		const el = slider( page, 'Defaults' );
		await el.scrollIntoViewIfNeeded();
		await el.locator( '.glidepress-slider__next' ).click();

		await expect
			.poll( () =>
				el.evaluate(
					( node ) =>
						node.querySelector( ':scope > .swiper' )?.swiper
							?.realIndex ?? -1,
				),
			)
			.toBe( 1 );
	} );

	test( 'stops watching the page for a slider that has left it', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		// The peek breakout is measured against the page and kept in step by an
		// observer on the document element — the one registration that survives
		// its slider most visibly, because it keeps writing to it.
		const before = await page.evaluate( () =>
			document
				.querySelector( '.glidepress-slider--overflow' )
				.style.getPropertyValue( '--gp-peek-start' ),
		);
		expect( before ).not.toBe( '' );

		const after = await page.evaluate( () => {
			const el = document.querySelector( '.glidepress-slider--overflow' );

			// Held so the detached block stays reachable from the spec.
			window.gpDetachedSlider = el;
			el.remove();

			// What a theme swapping its content in fires; the sweep rides along.
			document.dispatchEvent(
				new CustomEvent( 'glidepress-slider:refresh' ),
			);

			return el.style.getPropertyValue( '--gp-peek-start' );
		} );
		expect( after ).toBe( '' );

		// Resizing the page is what the observer answers. A live one would
		// measure the detached block again and write the room straight back.
		await page.setViewportSize( { width: 900, height: 900 } );
		await page.waitForTimeout( 500 );

		const later = await page.evaluate( () =>
			window.gpDetachedSlider.style.getPropertyValue( '--gp-peek-start' ),
		);
		expect( later ).toBe( '' );
	} );
} );
