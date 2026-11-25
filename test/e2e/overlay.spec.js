/**
 * Fixed content: stays over the slider while the slides change beneath it.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

test.describe( 'fixed content', () => {
	test( 'stays put while the slides move, and its button still works', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Fixed content' );
		const overlay = el.locator( ':scope > .wp-block-glidepress-overlay' );

		// Lifted out of the track, and not counted as a slide.
		await expect( overlay ).toHaveCount( 1 );
		expect(
			await el.locator( ':scope > .swiper' ).evaluate( ( node ) => node.swiper.slides.length ),
		).toBeGreaterThanOrEqual( 3 );

		await el.scrollIntoViewIfNeeded();
		const before = await overlay.boundingBox();

		await el.locator( ':scope > .glidepress-slider__next' ).click();
		await expect
			.poll( () => el.locator( ':scope > .swiper' ).evaluate( ( node ) => node.swiper.realIndex ) )
			.toBe( 1 );

		expect( await overlay.boundingBox() ).toEqual( before );

		await overlay.getByRole( 'link', { name: 'Get in touch' } ).click();
		await expect
			.poll( () => page.evaluate( () => window.location.hash ) )
			.toBe( '#overlay-button' );
	} );

	test( 'a swipe on its empty part still moves the slides', async ( { page } ) => {
		await page.setViewportSize( { width: 600, height: 900 } );
		await gotoKitchenSink( page );

		const el = slider( page, 'Fixed content' );
		await el.scrollIntoViewIfNeeded();
		const box = await el.boundingBox();
		// The top half: the content sits bottom left.
		const y = box.y + ( box.height * 0.25 );

		await page.mouse.move( box.x + ( box.width * 0.8 ), y );
		await page.mouse.down();
		await page.mouse.move( box.x + ( box.width * 0.2 ), y, { steps: 8 } );
		await page.mouse.up();

		await expect
			.poll( () => el.locator( ':scope > .swiper' ).evaluate( ( node ) => node.swiper.realIndex ) )
			.toBe( 1 );
	} );
} );
