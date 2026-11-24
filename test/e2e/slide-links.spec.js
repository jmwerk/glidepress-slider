/**
 * Slide links: a URL fragment naming a slide opens it, and moving on renames it.
 */

const { test, expect } = require( '@playwright/test' );

const {
	KITCHEN_SINK,
	READY,
	activeSlideText,
	gotoKitchenSink,
	slider,
} = require( './support/helpers' );

test.describe( 'slide links', () => {
	test( 'a link to a slide scrolls to its slider and opens that slide', async ( {
		page,
	} ) => {
		// Not gotoKitchenSink(): the fragment alone has to bring the slider into view.
		await page.goto( `${ KITCHEN_SINK }#slide-links-3`, { waitUntil: 'load' } );

		const el = slider( page, 'Slide links' );
		await expect
			.poll( () => el.evaluate( ( node, attr ) => node.hasAttribute( attr ), READY ) )
			.toBe( true );
		await expect.poll( () => activeSlideText( el ) ).toContain( 'Slide 3' );
		await expect( el ).toBeInViewport();
	} );

	test( 'moving on names the slide now showing', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Slide links' );
		await el.scrollIntoViewIfNeeded();
		await el.locator( '.glidepress-slider__next' ).click();

		await expect.poll( () => page.evaluate( () => window.location.hash ) ).toBe(
			'#slide-links-2',
		);
	} );

	test( 'a later fragment change moves the slider too', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Slide links' );
		await page.evaluate( () => {
			window.location.hash = 'slide-links-3';
		} );

		await expect.poll( () => activeSlideText( el ) ).toContain( 'Slide 3' );
	} );
} );
