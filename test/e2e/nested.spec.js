/**
 * Nested sliders.
 *
 * A slide accepts any block, including another slider, so nothing on the block
 * root can be found with a plain descendant query — and Swiper's Keyboard
 * module listens on the *document*, acting whenever a slider is in the
 * viewport. Without the focus gating, one arrow key would advance both
 * carousels at once. Nesting is limited to one level because the gating only
 * stays unambiguous that deep.
 */

const { test, expect } = require( '@playwright/test' );

const {
	activeSlideText,
	gotoKitchenSink,
	slider,
	slides,
} = require( './support/helpers' );

test.beforeEach( async ( { page } ) => {
	await gotoKitchenSink( page );
} );

test.describe( 'nested sliders', () => {
	test( 'both initialise independently', async ( { page } ) => {
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await expect( outer ).toHaveCount( 1 );
		await expect( inner ).toHaveCount( 1 );

		// The inner slider really is inside the outer one's slide.
		const nested = await inner.evaluate( ( node ) =>
			Boolean( node.parentElement?.closest( '.glidepress-slider' ) ),
		);
		expect( nested ).toBe( true );

		// Swiper is told, so a drag on the inner one does not carry the outer.
		const innerIsNested = await inner
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.nested );
		expect( innerIsNested ).toBe( true );

		const outerIsNested = await outer
			.locator( ':scope > .swiper' )
			.evaluate( ( node ) => node.swiper?.params?.nested );
		expect( outerIsNested ).toBeFalsy();
	} );

	test( 'each slider owns its own arrows and pagination', async ( {
		page,
	} ) => {
		// The saved markup puts the controls *after* the viewport, so in a
		// nesting the inner slider's controls come first in document order — a
		// plain querySelector would hand the outer slider the inner's buttons.
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		const outerNext = await outer
			.locator( ':scope > .swiper' )
			.evaluate( ( node ) =>
				node.swiper?.navigation?.nextEl?.closest(
					'.glidepress-slider',
				)?.getAttribute( 'aria-label' ),
			);
		expect( outerNext ).toBe( 'Outer slider' );

		const innerNext = await inner
			.locator( '.swiper' )
			.evaluate( ( node ) =>
				node.swiper?.navigation?.nextEl?.closest(
					'.glidepress-slider',
				)?.getAttribute( 'aria-label' ),
			);
		expect( innerNext ).toBe( 'Inner slider' );
	} );

	test( 'the inner arrows move only the inner slider', async ( { page } ) => {
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await outer.scrollIntoViewIfNeeded();

		const outerBefore = await activeSlideText( outer );
		expect( await activeSlideText( inner ) ).toBe( 'Inner 1' );

		await inner.locator( '.glidepress-slider__next' ).click();

		await expect.poll( () => activeSlideText( inner ) ).toBe( 'Inner 2' );
		expect( await activeSlideText( outer ) ).toBe( outerBefore );
	} );

	test( 'the outer arrows move only the outer slider', async ( { page } ) => {
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await outer.scrollIntoViewIfNeeded();

		const innerBefore = await activeSlideText( inner );

		await outer
			.locator( ':scope > .glidepress-slider__next' )
			.click();

		await expect
			.poll( () => activeSlideText( outer ) )
			.toBe( 'Plain outer slide' );
		expect( await activeSlideText( inner ) ).toBe( innerBefore );
	} );

	test( 'an arrow key with focus inside the inner slider moves only it', async ( {
		page,
	} ) => {
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await outer.scrollIntoViewIfNeeded();

		const outerBefore = await activeSlideText( outer );

		// Focus inside the inner slider hands it the arrow keys; the outer one
		// must not answer the same keypress.
		await inner.locator( '.glidepress-slider__next' ).focus();
		await page.keyboard.press( 'ArrowRight' );

		await expect.poll( () => activeSlideText( inner ) ).toBe( 'Inner 2' );
		expect( await activeSlideText( outer ) ).toBe( outerBefore );
	} );

	test( 'only one slider holds the keys at a time', async ( { page } ) => {
		// The state behind the behaviour above. Both being live is what let the
		// outer slider win a keypress aimed at the inner one, so assert the
		// handover directly rather than only its visible effect.
		const inner = slider( page, 'Inner slider' );

		/**
		 * @return {Promise<{outer: boolean, inner: boolean}>} Keyboard states.
		 */
		const keyboards = () =>
			page.evaluate( () => {
				const root = ( label ) =>
					document.querySelector(
						`.glidepress-slider[aria-label="${ label }"]`,
					);

				return {
					outer: root( 'Outer slider' ).querySelector(
						':scope > .swiper',
					).swiper.keyboard.enabled,
					inner: root( 'Inner slider' ).querySelector( '.swiper' )
						.swiper.keyboard.enabled,
				};
			} );

		// Unfocused: the outer slider reads as the primary carousel.
		expect( await keyboards() ).toEqual( { outer: true, inner: false } );

		await inner.locator( '.glidepress-slider__next' ).focus();
		await expect.poll( keyboards ).toEqual( { outer: false, inner: true } );

		// And the keys come back on the way out.
		await page.locator( 'h1, h2' ).first().click();
		await expect.poll( keyboards ).toEqual( { outer: true, inner: false } );
	} );

	test( 'the outer slider answers arrow keys again once focus leaves', async ( {
		page,
	} ) => {
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await outer.scrollIntoViewIfNeeded();

		// In, then out again.
		await inner.locator( '.glidepress-slider__next' ).focus();
		await outer.locator( ':scope > .glidepress-slider__next' ).focus();

		const innerBefore = await activeSlideText( inner );
		await page.keyboard.press( 'ArrowRight' );

		await expect
			.poll( () => activeSlideText( outer ) )
			.toBe( 'Plain outer slide' );
		expect( await activeSlideText( inner ) ).toBe( innerBefore );
	} );

	test( 'handing the keys back respects an outer slider with keyboard off', async ( {
		page,
	} ) => {
		// Swiper's `enable()` ignores its own params, so restoring the outer
		// slider's keyboard unconditionally would switch on navigation the
		// author deliberately turned off.
		const outer = slider( page, 'Outer no keyboard' );
		const inner = slider( page, 'Inner keyboard on' );

		await outer.scrollIntoViewIfNeeded();

		await inner.locator( '.glidepress-slider__next' ).focus();
		await expect.poll( () => activeSlideText( inner ) ).toBe( 'Keyed 1' );

		// Leave the inner slider entirely.
		await page.locator( 'h1, h2' ).first().click();

		const outerEnabled = await outer
			.locator( ':scope > .swiper' )
			.evaluate( ( node ) => node.swiper.keyboard.enabled );
		expect( outerEnabled ).toBe( false );

		// And pressing a key really does nothing to either slider.
		const outerBefore = await activeSlideText( outer );
		const innerBefore = await activeSlideText( inner );
		await page.keyboard.press( 'ArrowRight' );
		await page.waitForTimeout( 400 );

		expect( await activeSlideText( outer ) ).toBe( outerBefore );
		expect( await activeSlideText( inner ) ).toBe( innerBefore );
	} );

	test( 'the inner slider keeps the keys across a responsive rebuild', async ( {
		page,
	} ) => {
		// A rebuild recreates the instance while the visitor is still inside it,
		// and no focus event fires for that — the gate has to seed itself from
		// where the focus actually is. The inner slider here hides a slide below
		// 768px, so crossing that width really does destroy and rebuild it.
		await page.setViewportSize( { width: 1280, height: 900 } );
		await gotoKitchenSink( page );

		const inner = slider( page, 'Inner rebuilding' );
		await inner.scrollIntoViewIfNeeded();

		await inner.locator( '.glidepress-slider__next' ).focus();

		await page.setViewportSize( { width: 375, height: 800 } );
		await expect
			.poll( () =>
				slides( inner ).evaluateAll( ( nodes ) => nodes.length ),
			)
			.toBe( 2 );

		const states = await page.evaluate( () => {
			const root = ( label ) =>
				document.querySelector(
					`.glidepress-slider[aria-label="${ label }"]`,
				);

			return {
				outer: root( 'Outer rebuilding' ).querySelector(
					':scope > .swiper',
				).swiper.keyboard.enabled,
				inner: root( 'Inner rebuilding' ).querySelector( '.swiper' )
					.swiper.keyboard.enabled,
			};
		} );

		expect( states ).toEqual( { outer: false, inner: true } );
	} );

	test( 'an arrow key with focus outside any slider moves the outer one', async ( {
		page,
	} ) => {
		// The other half of the intended design, and this part does work: the
		// outer slider reads as the primary carousel, so it answers arrow keys
		// when the visitor is not inside the inner one.
		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await outer.scrollIntoViewIfNeeded();

		const innerBefore = await activeSlideText( inner );

		await outer
			.locator( ':scope > .glidepress-slider__next' )
			.focus();
		await page.keyboard.press( 'ArrowRight' );

		await expect
			.poll( () => activeSlideText( outer ) )
			.toBe( 'Plain outer slide' );
		expect( await activeSlideText( inner ) ).toBe( innerBefore );
	} );

	test( 'the inner pagination tracks only the inner slides', async ( {
		page,
	} ) => {
		const inner = slider( page, 'Inner slider' );

		const bullets = inner.locator(
			'.glidepress-slider__pagination .swiper-pagination-bullet',
		);

		await expect( bullets ).toHaveCount( await slides( inner ).count() );
		await expect( bullets ).toHaveCount( 3 );
	} );

	test( 'the outer slider counts its own slides, not the inner ones', async ( {
		page,
	} ) => {
		const outer = slider( page, 'Outer slider' );

		// Two outer slides, one of which contains three inner ones.
		await expect( slides( outer ) ).toHaveCount( 2 );

		const bullets = outer.locator(
			':scope > .glidepress-slider__pagination .swiper-pagination-bullet',
		);
		await expect( bullets ).toHaveCount( 2 );
	} );

	test( 'an inner slider can autoplay while the outer one stays still', async ( {
		page,
	} ) => {
		const outer = slider( page, 'Outer static' );
		const inner = slider( page, 'Inner autoplay' );

		await outer.scrollIntoViewIfNeeded();

		const outerBefore = await activeSlideText( outer );
		const innerBefore = await activeSlideText( inner );

		await expect
			.poll( () => activeSlideText( inner ), { timeout: 8000 } )
			.not.toBe( innerBefore );

		expect( await activeSlideText( outer ) ).toBe( outerBefore );
	} );
} );
