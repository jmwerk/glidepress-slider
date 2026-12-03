/**
 * Linked slides: the whole slide opens its link, and stays swipeable.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

test.describe( 'linked slides', () => {
	test( 'a click anywhere on the slide follows its link', async ( { page } ) => {
		await gotoKitchenSink( page );

		const first = slider( page, 'Linked slides' )
			.locator( ':scope > .swiper > .swiper-wrapper > .swiper-slide' )
			.first();
		await first.scrollIntoViewIfNeeded();
		// Off the heading, on the slide's own surface: the stretched link is what is hit.
		await first.click( { position: { x: 12, y: 12 } } );

		await expect.poll( () => page.evaluate( () => window.location.hash ) ).toBe(
			'#linked-one',
		);
	} );

	test( 'each link is named for screen readers', async ( { page } ) => {
		await gotoKitchenSink( page );

		const links = slider( page, 'Linked slides' ).locator( '.glidepress-slide__link' );

		await expect( links ).toHaveCount( 3 );
		await expect( links.nth( 0 ) ).toHaveAccessibleName( 'Linked 1' );
		await expect( links.nth( 1 ) ).toHaveAccessibleName( 'Read about two' );
	} );

	test( 'dragging still swipes rather than following the link', async ( { page } ) => {
		await page.setViewportSize( { width: 600, height: 800 } );
		await gotoKitchenSink( page );

		const el = slider( page, 'Linked slides' );
		await el.scrollIntoViewIfNeeded();
		const box = await el.boundingBox();
		const y = box.y + ( box.height / 2 );

		await page.mouse.move( box.x + ( box.width * 0.8 ), y );
		await page.mouse.down();
		await page.mouse.move( box.x + ( box.width * 0.2 ), y, { steps: 8 } );
		await page.mouse.up();

		await expect
			.poll( () => el.locator( ':scope > .swiper' ).evaluate( ( n ) => n.swiper.realIndex ) )
			.toBe( 1 );
		expect( await page.evaluate( () => window.location.hash ) ).toBe( '' );
	} );
} );
