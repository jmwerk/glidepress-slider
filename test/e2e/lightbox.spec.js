/**
 * Core's image lightbox ("Expand on click") inside a slider.
 *
 * Nothing of the plugin's own: this guards the interplay. Swiper moves slides
 * around the track to loop, and the lightbox must still open the image that
 * was clicked, over the page rather than inside the transformed track, and
 * keep the slider from answering its keys.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

test( 'an image in a looping slider expands on click', async ( { page } ) => {
	await gotoKitchenSink( page );

	const el = slider( page, 'Image lightbox' );
	const swiperIndex = () =>
		el.locator( ':scope > .swiper' ).evaluate( ( node ) => node.swiper.realIndex );

	await el.scrollIntoViewIfNeeded();
	// Back past the first slide, so the loop has moved one round the track.
	await el.locator( ':scope > .glidepress-slider__prev' ).click();
	await expect.poll( swiperIndex ).toBe( 2 );

	// The trigger only shows while the image is hovered.
	const active = el.locator( '.swiper-slide-active' );
	await active.locator( 'img' ).hover();
	await active.locator( 'button.lightbox-trigger' ).click();

	const overlay = page.locator( '.wp-lightbox-overlay' );
	await expect( overlay ).toHaveClass( /\bactive\b/ );
	expect( await overlay.evaluate( ( node ) => !! node.closest( '.glidepress-slider' ) ) ).toBe(
		false,
	);
	await expect( overlay.locator( 'img' ).first() ).toHaveAttribute(
		'alt',
		'Lightbox image 3',
	);

	await page.keyboard.press( 'ArrowRight' );
	await page.keyboard.press( 'Escape' );
	await expect( overlay ).not.toHaveClass( /\bactive\b/ );
	expect( await swiperIndex() ).toBe( 2 );
} );
