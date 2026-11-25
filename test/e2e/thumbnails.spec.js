/**
 * Thumbnail navigation: the strip view.js builds under a slider that asks for it.
 */

const { test, expect } = require( '@playwright/test' );

const {
	activeSlideText,
	gotoKitchenSink,
	slider,
} = require( './support/helpers' );

const thumbs = ( sliderEl ) =>
	sliderEl.locator( '> .glidepress-slider__thumbs > .glidepress-slider__thumb' );

test.describe( 'thumbnails', () => {
	test( 'jump to their slide and follow the active one', async ( { page } ) => {
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Thumbnails' );
		await sliderEl.scrollIntoViewIfNeeded();

		await expect( thumbs( sliderEl ) ).toHaveCount( 4 );
		await expect(
			sliderEl.getByRole( 'group', { name: 'Slide thumbnails' } ),
		).toBeVisible();
		await expect( thumbs( sliderEl ).nth( 0 ) ).toHaveAttribute(
			'aria-current',
			'true',
		);

		await sliderEl.getByRole( 'button', { name: 'Go to slide 3' } ).last().click();
		await expect.poll( () => activeSlideText( sliderEl ) ).toContain( 'Thumb 3' );
		await expect( thumbs( sliderEl ).nth( 2 ) ).toHaveAttribute(
			'aria-current',
			'true',
		);

		// Loop mode ignores a slide request made mid-transition (Swiper's loopPreventsSliding).
		await expect
			.poll( () =>
				sliderEl
					.locator( '.swiper' )
					.evaluate( ( node ) => node.swiper.animating ),
			)
			.toBe( false );
		await sliderEl.locator( '> .glidepress-slider__next' ).click();
		await expect( thumbs( sliderEl ).nth( 3 ) ).toHaveAttribute(
			'aria-current',
			'true',
		);
		await expect( thumbs( sliderEl ).nth( 2 ) ).not.toHaveAttribute(
			'aria-current',
			'true',
		);
	} );

	test( 'show the slide background, or its number without one', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Thumbnails' );

		await expect( thumbs( sliderEl ).nth( 0 ).locator( 'img' ) ).toHaveAttribute(
			'src',
			/w-logo-blue\.png$/,
		);
		await expect( thumbs( sliderEl ).nth( 1 ) ).toHaveText( '2' );
	} );

	test( 'work from the keyboard', async ( { page } ) => {
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Thumbnails' );

		await thumbs( sliderEl ).nth( 1 ).focus();
		await page.keyboard.press( 'Enter' );

		await expect.poll( () => activeSlideText( sliderEl ) ).toContain( 'Thumb 2' );
	} );

	// Navigates without the ready helper so the slider is still unbuilt when first measured.
	test( 'hold their room open, so building the strip shifts nothing', async ( {
		page,
	} ) => {
		await page.goto( '/slider-kitchen-sink/', { waitUntil: 'load' } );
		const sliderEl = slider( page, 'Thumbnails' );

		await expect( sliderEl.locator( '> .glidepress-slider__thumbs' ) ).toHaveCount( 0 );
		const before = await sliderEl.evaluate( ( node ) => node.offsetHeight );

		await sliderEl.scrollIntoViewIfNeeded();
		await expect( thumbs( sliderEl ) ).toHaveCount( 4 );
		const after = await sliderEl.evaluate( ( node ) => node.offsetHeight );

		expect( Math.abs( after - before ) ).toBeLessThanOrEqual( 1 );
	} );
} );
