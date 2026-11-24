/**
 * Right-to-left locale support.
 *
 * Driven entirely by the page direction — there is nothing to configure — so
 * the only faithful test is to actually put WordPress into an RTL locale and
 * look at the result. This spec switches the site language for the duration of
 * the file and switches it back afterwards; `workers: 1` in the Playwright
 * config is what keeps that global change from leaking into another spec.
 */

const { execFileSync } = require( 'node:child_process' );

const { test, expect } = require( '@playwright/test' );

const {
	activeSlideText,
	gotoKitchenSink,
	expectNoHorizontalOverflow,
	slider,
} = require( './support/helpers' );

/**
 * @param {string[]} args A wp-cli invocation.
 * @return {string} Its stdout.
 */
function wp( args ) {
	return execFileSync(
		'npx',
		[ 'wp-env', 'run', 'cli', '--', 'wp', ...args ],
		{ encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] },
	);
}

test.describe( 'RTL locale', () => {
	test.describe.configure( { mode: 'serial' } );

	test.beforeAll( () => {
		// Installed if missing, so a fresh environment does not have to be
		// prepared by hand before the suite runs.
		try {
			wp( [ 'language', 'core', 'install', 'ar' ] );
		} catch {
			// Already installed, or no network. `switch-language` below will
			// fail loudly if it genuinely is not available.
		}
		wp( [ 'site', 'switch-language', 'ar' ] );
	} );

	test.afterAll( () => {
		wp( [ 'site', 'switch-language', 'en_US' ] );
	} );

	test( 'the document is in RTL and the RTL stylesheet is served', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		await expect( page.locator( 'html' ) ).toHaveAttribute( 'dir', 'rtl' );

		// WordPress swaps in the pre-generated -rtl.css automatically; nothing
		// in the plugin has to ask for it.
		//
		// WordPress inlines block styles only while the page's shared budget
		// (`styles_inline_size_limit`) lasts, and this page holds every fixture's
		// blocks, so the sheet can arrive either way. Inlined, it has no href:
		// `margin-right` ahead of `margin-left` is the RTL build's ordering, the
		// LTR build's the reverse. Linked, the href names the build.
		const html = await page.content();
		const linked = html.includes( 'blocks/slider/style-index-rtl.css' );
		const inlined = html.includes( 'margin-right:auto;margin-left:auto' );

		expect( linked || inlined ).toBe( true );
		expect( html ).not.toContain( 'blocks/slider/style-index.css' );
		expect( html ).not.toContain( 'margin-left:auto;margin-right:auto' );
	} );

	test( 'Swiper flows the slides right to left', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Defaults' );
		await el.scrollIntoViewIfNeeded();

		const isRtl = await el
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.rtlTranslate );

		expect( isRtl ).toBe( true );
	} );

	test( 'the arrows swap sides', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Defaults' );
		await el.scrollIntoViewIfNeeded();

		const prev = await el
			.locator( '.glidepress-slider__prev' )
			.boundingBox();
		const next = await el
			.locator( '.glidepress-slider__next' )
			.boundingBox();

		// In an RTL locale "previous" sits on the right, "next" on the left.
		expect( prev.x ).toBeGreaterThan( next.x );
	} );

	test( 'the arrow keys follow the reading direction', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Defaults' );
		await el.scrollIntoViewIfNeeded();
		await el.locator( '.glidepress-slider__next' ).focus();

		expect( await activeSlideText( el ) ).toBe( 'Slide 1' );

		// Swiper mirrors the keys with the direction: in RTL, ArrowLeft is
		// "forward" because that is the way the slides travel.
		await page.keyboard.press( 'ArrowLeft' );
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 2' );

		await page.keyboard.press( 'ArrowRight' );
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 1' );
	} );

	test( 'the next arrow still advances', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Defaults' );
		await el.scrollIntoViewIfNeeded();

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 2' );
	} );

	test( 'peek mode does not scroll the document sideways in RTL', async ( {
		page,
	} ) => {
		// The peek gutters are inline padding, which flips with the direction —
		// worth checking the 2.5.1 fix holds on the mirrored axis too.
		await gotoKitchenSink( page );

		await expectNoHorizontalOverflow( page );
	} );

	test( 'gutter arrows still sit outside the slides', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Gutter arrows' );
		await el.scrollIntoViewIfNeeded();

		const viewport = await el
			.locator( ':scope > .swiper' )
			.boundingBox();
		const prev = await el
			.locator( '.glidepress-slider__prev' )
			.boundingBox();
		const next = await el
			.locator( '.glidepress-slider__next' )
			.boundingBox();

		// Mirrored: previous is clear of the right edge, next clear of the left.
		expect( prev.x ).toBeGreaterThanOrEqual(
			viewport.x + viewport.width - 1,
		);
		expect( next.x + next.width ).toBeLessThanOrEqual( viewport.x + 1 );
	} );
} );
