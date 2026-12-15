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

test( 'every copy of a peeking loop opens its own image', async ( { page } ) => {
	// Wide enough for track.js to repeat the three slides to feed the gutters.
	await page.setViewportSize( { width: 1600, height: 900 } );
	await gotoKitchenSink( page );

	const el = slider( page, 'Image lightbox peek' );
	await el.scrollIntoViewIfNeeded();
	const all = el.locator( ':scope > .swiper > .swiper-wrapper > .swiper-slide' );
	const count = await all.count();
	expect( count ).toBeGreaterThan( 3 );

	const index = () =>
		el.locator( ':scope > .swiper' ).evaluate( ( node ) => node.swiper.realIndex );
	const before = await index();
	const overlay = page.locator( '.wp-lightbox-overlay' );

	for ( let i = 0; i < count; i++ ) {
		const slide = all.nth( i );
		const n = Number( await slide.getAttribute( 'data-swiper-slide-index' ) ) + 1;
		// Hidden until hovered, and most slides sit in the gutters: click it directly.
		await slide.locator( 'button.lightbox-trigger' ).evaluate( ( button ) => button.click() );
		await expect( overlay ).toHaveClass( /\bactive\b/ );
		await expect( overlay.locator( 'img' ).first() ).toHaveAttribute(
			'alt',
			`Lightbox peek image ${ n }`,
		);
		await page.keyboard.press( 'Escape' );
		await expect( overlay ).not.toHaveClass( /\bactive\b/ );
		// Core clears the open image 450ms after closing: opened again before then,
		// the overlay comes up empty. The image's alt going is that moment.
		await expect( overlay ).toBeHidden();
		await expect( overlay.locator( 'img' ).first() ).not.toHaveAttribute(
			'alt',
			`Lightbox peek image ${ n }`,
		);
	}

	expect( await index() ).toBe( before );
} );
