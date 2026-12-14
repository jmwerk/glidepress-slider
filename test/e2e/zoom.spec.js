/**
 * Slow zoom on the current slide.
 *
 * The kitchen sink has no media library, so its slides carry CSS backgrounds;
 * the background image Slides.php draws for a library image is put in before
 * the slider builds, which it only does once scrolled near.
 */

const { test, expect } = require( '@playwright/test' );

const { slider } = require( './support/helpers' );

/**
 * Open the page and give the zoom slider's slides a background image to grow.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<import('@playwright/test').Locator>} The slider.
 */
async function openZoomSlider( page ) {
	await page.goto( '/slider-kitchen-sink/' );
	const el = slider( page, 'Slow zoom' );
	await el.evaluate( ( node ) => {
		node.querySelectorAll( ':scope > .swiper > .swiper-wrapper > .swiper-slide' ).forEach(
			( slide ) => {
				const image = document.createElement( 'img' );
				image.className = 'glidepress-slide__bg';
				image.alt = '';
				image.src = '/wp-content/plugins/glidepress-slider/test/fixtures/backdrop.svg';
				slide.classList.add( 'glidepress-slide--bg-image' );
				slide.append( image );
			},
		);
	} );
	await el.scrollIntoViewIfNeeded();
	return el;
}

const scaleOfActive = ( el ) =>
	el.evaluate( ( node ) => {
		const image = node.querySelector(
			':scope > .swiper > .swiper-wrapper > .swiper-slide-active > .glidepress-slide__bg',
		);
		const match = /scale\(([\d.]+)\)/.exec( image?.style.transform ?? '' );
		return match ? Number( match[ 1 ] ) : 1;
	} );

test( 'the current slide’s background grows while it waits, clipped to its box', async ( {
	page,
} ) => {
	const el = await openZoomSlider( page );

	await expect.poll( () => scaleOfActive( el ) ).toBeGreaterThan( 1.02 );
	const image = el.locator( '.swiper-slide-active > .glidepress-slide__bg' );
	await expect( image ).toHaveCSS( 'clip-path', /inset/ );

	// The slide box is unchanged: the image is clipped back to it as it grows.
	const [ slideBox, imageBox ] = await image.evaluate( ( node ) => [
		node.parentElement.getBoundingClientRect().width,
		node.getBoundingClientRect().width,
	] );
	expect( imageBox ).toBeGreaterThan( slideBox );
} );

test( 'a hold freezes the zoom', async ( { page } ) => {
	const el = await openZoomSlider( page );
	await expect.poll( () => scaleOfActive( el ) ).toBeGreaterThan( 1.01 );

	await el.locator( '.glidepress-slider__autoplay-toggle' ).click();
	const held = await scaleOfActive( el );
	await page.waitForTimeout( 800 );
	expect( await scaleOfActive( el ) ).toBe( held );
} );

test.describe( 'with reduced motion', () => {
	test.use( { reducedMotion: 'reduce' } );

	test( 'the slides still change, but never zoom', async ( { page } ) => {
		const el = await openZoomSlider( page );
		const realIndex = () =>
			el.locator( ':scope > .swiper' ).evaluate( ( node ) => node.swiper?.realIndex ?? -1 );

		await expect.poll( realIndex, { timeout: 8000 } ).toBe( 1 );
		expect( await scaleOfActive( el ) ).toBe( 1 );
		const styled = await el.evaluate(
			( node ) =>
				[ ...node.querySelectorAll( '.glidepress-slide__bg' ) ].filter(
					( image ) => image.style.transform,
				).length,
		);
		expect( styled ).toBe( 0 );
	} );
} );
