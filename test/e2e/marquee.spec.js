/**
 * Marquee mode: a continuous glide that stops on the spot when paused (WCAG
 * 2.2.2), stays still for reduced motion, and drops the stepping controls.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} The track's rendered horizontal offset, in px.
 */
const trackX = ( sliderEl ) =>
	sliderEl
		.locator( '> .swiper > .swiper-wrapper' )
		.evaluate(
			( wrapper ) =>
				new window.DOMMatrixReadOnly(
					window.getComputedStyle( wrapper ).transform,
				).m41,
		);

/**
 * Two readings far enough apart to tell moving from still.
 *
 * @param {import('@playwright/test').Page}    page
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} Distance travelled in 400ms.
 */
async function travel( page, sliderEl ) {
	const before = await trackX( sliderEl );
	await page.waitForTimeout( 400 );
	return Math.abs( ( await trackX( sliderEl ) ) - before );
}

test.describe( 'marquee', () => {
	test( 'glides continuously, with no arrows or pagination', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Marquee' );
		await sliderEl.scrollIntoViewIfNeeded();

		await expect
			.poll( () => travel( page, sliderEl ) )
			.toBeGreaterThan( 5 );
		await expect(
			sliderEl.locator(
				'> .glidepress-slider__prev, > .glidepress-slider__next, > .glidepress-slider__pagination',
			),
		).toHaveCount( 0 );
	} );

	test( 'stops on the spot when paused and glides on when resumed', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Marquee' );
		await sliderEl.scrollIntoViewIfNeeded();
		const toggle = sliderEl.locator( '> .glidepress-slider__autoplay-toggle' );
		await expect.poll( () => travel( page, sliderEl ) ).toBeGreaterThan( 5 );
		// Swiper alone would leave a marquee announcing every slide it glides past.
		const wrapper = sliderEl.locator( '> .swiper > .swiper-wrapper' );
		await expect( wrapper ).toHaveAttribute( 'aria-live', 'off' );

		await toggle.click();
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Play slideshow' );
		await expect( wrapper ).toHaveAttribute( 'aria-live', 'polite' );
		// Swiper's own autoplay would drift on to the end of the slide here.
		expect( await travel( page, sliderEl ) ).toBeLessThan( 1 );

		await toggle.click();
		// Off the slider, or pause-on-hover would hold it.
		await page.mouse.move( 0, 0 );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Pause slideshow' );
		await expect.poll( () => travel( page, sliderEl ) ).toBeGreaterThan( 5 );
		await expect( wrapper ).toHaveAttribute( 'aria-live', 'off' );
	} );

	test( 'stays still for visitors who prefer reduced motion', async ( {
		page,
	} ) => {
		await page.emulateMedia( { reducedMotion: 'reduce' } );
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Marquee' );
		await sliderEl.scrollIntoViewIfNeeded();

		await page.waitForTimeout( 500 );
		expect( await travel( page, sliderEl ) ).toBeLessThan( 1 );
		await expect(
			sliderEl.locator( '> .glidepress-slider__autoplay-toggle' ),
		).toHaveAttribute( 'aria-label', 'Play slideshow' );
	} );
} );
