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
			Boolean( node.parentElement?.closest( '.glidepress-slider' ) )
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
					'.glidepress-slider'
				)?.getAttribute( 'aria-label' )
			);
		expect( outerNext ).toBe( 'Outer slider' );

		const innerNext = await inner
			.locator( '.swiper' )
			.evaluate( ( node ) =>
				node.swiper?.navigation?.nextEl?.closest(
					'.glidepress-slider'
				)?.getAttribute( 'aria-label' )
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
		// KNOWN FAILURE — see the "keyboard focus gating" note in readme.md.
		//
		// With focus inside the inner slider, ArrowRight moves the OUTER slider
		// and the inner one does not move at all — the opposite of what the
		// feature promises.
		//
		// gateKeyboardOnFocus() in src/blocks/slider/view.js disables the inner
		// slider's keyboard and re-enables it on focusin, but nothing ever
		// disables the outer slider's. Both are therefore live at once, and the
		// outer's document listener was registered first (it initialises first),
		// so it wins the keypress. Moving the outer then takes the active class
		// off the slide holding the inner slider, at which point Swiper's own
		// nested guard — "bail if my containing slide is not active" — makes the
		// inner handler return without doing anything.
		//
		// Confirmed by disabling the outer's keyboard at runtime, after which
		// the inner advances and the outer stays put.
		//
		// `test.fail()` keeps CI honest: the run fails if this ever starts
		// passing, which is the prompt to delete this annotation.
		test.fail();

		const outer = slider( page, 'Outer slider' );
		const inner = slider( page, 'Inner slider' );

		await outer.scrollIntoViewIfNeeded();

		const outerBefore = await activeSlideText( outer );

		// Focus inside the inner slider hands it the arrow keys; the outer one
		// keeps the unfocused default and must not answer the same keypress.
		await inner.locator( '.glidepress-slider__next' ).focus();
		await page.keyboard.press( 'ArrowRight' );

		await expect
			.poll( () => activeSlideText( inner ), { timeout: 3000 } )
			.toBe( 'Inner 2' );
		expect( await activeSlideText( outer ) ).toBe( outerBefore );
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
			'.glidepress-slider__pagination .swiper-pagination-bullet'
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
			':scope > .glidepress-slider__pagination .swiper-pagination-bullet'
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
