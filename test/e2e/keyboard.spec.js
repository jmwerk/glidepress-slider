/**
 * Arrow keys between top-level sliders that share the screen.
 *
 * Swiper's keyboard listener sits on the document and acts for every slider in
 * view, so without the handover in keyboard-owner.js one keypress moved every
 * slider on screen at once.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider, activeSlideText } = require( './support/helpers' );

// Tall enough that several sliders of the kitchen sink are on screen together.
test.use( { viewport: { width: 1280, height: 2400 } } );

const topLevelIndexes = ( page ) =>
	page.evaluate( () =>
		[ ...document.querySelectorAll( '.glidepress-slider' ) ]
			.filter( ( el ) => ! el.parentElement.closest( '.glidepress-slider' ) )
			.map( ( el ) => el.querySelector( ':scope > .swiper' )?.swiper?.realIndex ?? null ),
	);

test.describe( 'arrow keys with several sliders on screen', () => {
	test( 'one keypress moves at most one slider', async ( { page } ) => {
		await gotoKitchenSink( page );
		await slider( page, 'Defaults' ).scrollIntoViewIfNeeded();
		await page.locator( 'h1, h2' ).first().evaluate( ( el ) => el.ownerDocument.activeElement?.blur() );

		const before = await topLevelIndexes( page );
		await page.keyboard.press( 'ArrowRight' );
		await page.waitForTimeout( 600 );
		const after = await topLevelIndexes( page );

		const moved = before.filter( ( index, i ) => index !== after[ i ] );
		expect( moved ).toHaveLength( 1 );
	} );

	test( 'the slider holding the focus is the one that moves', async ( { page } ) => {
		await gotoKitchenSink( page );
		const el = slider( page, 'Defaults' );
		await el.scrollIntoViewIfNeeded();
		await el.locator( '.glidepress-slider__next' ).focus();

		const before = await topLevelIndexes( page );
		await page.keyboard.press( 'ArrowRight' );
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 2' );
		const after = await topLevelIndexes( page );

		expect( before.filter( ( index, i ) => index !== after[ i ] ) ).toHaveLength( 1 );
	} );
} );
