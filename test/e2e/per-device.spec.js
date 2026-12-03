/**
 * Per-device minimum height and arrow/pagination visibility.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

const layout = ( el ) =>
	el.evaluate( ( root ) => ( {
		arrows: getComputedStyle( root.querySelector( ':scope > .glidepress-slider__next' ) ).display,
		pagination: getComputedStyle( root.querySelector( ':scope > .glidepress-slider__pagination' ) ).display,
		height: root.querySelector( ':scope > .swiper .swiper-slide' ).getBoundingClientRect().height,
	} ) );

test.describe( 'per-device controls', () => {
	test( 'a phone gets no arrows and the mobile height', async ( { page } ) => {
		await page.setViewportSize( { width: 600, height: 900 } );
		await gotoKitchenSink( page );

		const { arrows, pagination, height } = await layout( slider( page, 'Per-device controls' ) );

		expect( arrows ).toBe( 'none' );
		expect( pagination ).not.toBe( 'none' );
		expect( height ).toBeGreaterThanOrEqual( 320 );
		expect( height ).toBeLessThan( 480 );
	} );

	test( 'a desktop gets arrows, no pagination and the inherited tablet height', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 1280, height: 900 } );
		await gotoKitchenSink( page );

		const { arrows, pagination, height } = await layout( slider( page, 'Per-device controls' ) );

		expect( arrows ).not.toBe( 'none' );
		expect( pagination ).toBe( 'none' );
		expect( height ).toBeGreaterThanOrEqual( 480 );
	} );
} );
