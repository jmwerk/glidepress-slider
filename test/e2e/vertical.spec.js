/**
 * Vertical sliders.
 *
 * The viewport takes its height from the minimum height before and after Swiper
 * builds, the slides page upward, and the up and down keys keep scrolling the
 * page until the slider itself has the focus.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, realIndex, slider } = require( './support/helpers' );

test.use( { viewport: { width: 1280, height: 900 } } );

/**
 * The viewport's height and the first slide's box relative to it, in px.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<{height: number, slide: {top: number, height: number, width: number}, width: number}>} Boxes.
 */
function boxes( sliderEl ) {
	return sliderEl.evaluate( ( el ) => {
		const viewport = el.querySelector( ':scope > .swiper' ).getBoundingClientRect();
		const slide = el
			.querySelector( ':scope > .swiper > .swiper-wrapper > .swiper-slide' )
			.getBoundingClientRect();
		return {
			height: Math.round( viewport.height ),
			width: Math.round( viewport.width ),
			slide: {
				top: Math.round( slide.top - viewport.top ),
				height: Math.round( slide.height ),
				width: Math.round( slide.width ),
			},
		};
	} );
}

/**
 * Where the active slide's top sits below the viewport's, in px.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} Distance, signed.
 */
function activeTop( sliderEl ) {
	return sliderEl.evaluate( ( el ) => {
		const viewport = el.querySelector( ':scope > .swiper' );
		const active = viewport.querySelector( '.swiper-slide-active' );
		return active.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
	} );
}

test( 'a vertical slider is its minimum height tall before Swiper builds', async ( { page } ) => {
	await page.route( /\/blocks\/slider\/view\.js/, ( route ) => route.abort() );
	await page.goto( '/slider-kitchen-sink/' );
	const el = slider( page, 'Vertical' );
	await el.scrollIntoViewIfNeeded();

	const { height, width, slide } = await boxes( el );
	expect( height ).toBe( 320 );
	expect( slide ).toEqual( { top: 0, height: 320, width } );
} );

test( 'a vertical slider pages upward through a fixed height', async ( { page } ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Vertical' );
	await el.scrollIntoViewIfNeeded();

	expect( await el.locator( ':scope > .swiper' ).getAttribute( 'class' ) ).toContain(
		'swiper-vertical',
	);
	const { height, slide } = await boxes( el );
	expect( height ).toBe( 320 );
	expect( slide.height ).toBe( 320 );

	await el.locator( ':scope > .glidepress-slider__next' ).click();
	await expect.poll( () => realIndex( el ) ).toBe( 1 );
	await expect.poll( async () => Math.abs( await activeTop( el ) ) ).toBeLessThan( 2 );
} );

test( 'the up and down keys scroll the page until the slider has the focus', async ( {
	page,
} ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Vertical' );
	await el.evaluate( ( node ) => node.scrollIntoView( { block: 'center' } ) );
	await el.evaluate( ( node ) => node.ownerDocument.activeElement?.blur() );

	const before = await page.evaluate( () => window.scrollY );
	await page.keyboard.press( 'ArrowDown' );
	await expect.poll( () => page.evaluate( () => window.scrollY ) ).toBeGreaterThan( before );
	expect( await realIndex( el ) ).toBe( 0 );

	await el.evaluate( ( node ) => node.scrollIntoView( { block: 'center' } ) );
	await el.locator( ':scope > .glidepress-slider__next' ).focus();
	await page.keyboard.press( 'ArrowDown' );
	await expect.poll( () => realIndex( el ) ).toBe( 1 );
} );

test( 'a vertical carousel stacks a screenful of slides, with no peeking edges', async ( {
	page,
} ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Vertical carousel' );
	await el.scrollIntoViewIfNeeded();

	await expect( el ).not.toHaveClass( /glidepress-slider--overflow/ );
	const { height, slide } = await boxes( el );
	// Two 240px slides and the 16px between them.
	expect( height ).toBe( 496 );
	expect( slide.height ).toBe( 240 );

	await el.locator( ':scope > .glidepress-slider__next' ).click();
	await expect.poll( () => realIndex( el ) ).toBe( 1 );
	await expect.poll( async () => Math.abs( await activeTop( el ) ) ).toBeLessThan( 2 );
} );
