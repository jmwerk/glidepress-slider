/**
 * The Slider block's live preview, driven in a real editor.
 *
 * This is the one spec in the suite that logs in and works inside wp-admin.
 * It has to: the preview's whole claim is that the editor shows the published
 * runtime rendering the published markup under the published stylesheets, and
 * nothing short of a real editor with a real Swiper inside a real frame can
 * confirm that. The unit tests in src/blocks/slider/test/preview.test.js cover
 * the document that gets built; what happens once a browser loads it is only
 * observable here.
 *
 * Three frames are in play and the nesting matters: the admin page holds the
 * editor canvas (an iframe since WP 6.5), and the canvas holds the preview
 * frame. Assertions about the slider have to be addressed through both.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

/** The seeded page, which already carries the whole fixture corpus. */
const KITCHEN_SINK = '/slider-kitchen-sink/';

/** view.js writes this once a slider is live. */
const READY = 'data-glidepress-slider-ready';

test.describe.configure( { mode: 'serial' } );

test.describe( 'editor live preview', () => {
	/** @type {import('@playwright/test').Page} */
	let page;

	/**
	 * The canvas frame — the editor's own iframe.
	 *
	 * @return {import('@playwright/test').FrameLocator} The canvas.
	 */
	const canvas = () => page.frameLocator( '[name="editor-canvas"]' );

	/**
	 * The preview frame, inside the canvas.
	 *
	 * @return {import('@playwright/test').FrameLocator} The preview document.
	 */
	const preview = () =>
		canvas().frameLocator( 'iframe.glidepress-slider-preview__frame' );

	/** The first slider block in the canvas, previewing or not. */
	const block = () => canvas().locator( '.glidepress-slider-editor' ).first();

	test.beforeAll( async ( { browser }, testInfo ) => {
		// Login plus a real editor bootstrap is heavier than any other spec's
		// setup, and the block wait alone is already allowed 30s of the
		// default 45s hook budget — under CI's parallel workers, contention
		// for CPU can push the whole sequence past it.
		testInfo.setTimeout( 90_000 );

		page = await browser.newPage( { storageState: ADMIN_STATE } );

		// The page's ID is read off its own frontend body class rather than
		// hardcoded, so this keeps working whatever order the seed created
		// things in.
		await page.goto( KITCHEN_SINK );
		const bodyClass = await page.locator( 'body' ).getAttribute( 'class' );
		const id = bodyClass.match( /page-id-(\d+)/ )?.[ 1 ];
		expect( id, 'kitchen sink page id' ).toBeTruthy();

		await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
		await block().waitFor( { timeout: 30_000 } );

		// A first-time admin gets the welcome guide, and CI's database is
		// rebuilt every run so it always qualifies as first-time — a local
		// install only shows it once because the dismissal persists. Left
		// open, it sits over the toolbar and blocks every click below.
		const welcomeGuide = page.getByRole( 'dialog', {
			name: 'Welcome to the editor',
		} );

		if ( await welcomeGuide.isVisible().catch( () => false ) ) {
			await welcomeGuide
				.getByRole( 'button', { name: 'Close' } )
				.click();
		}

		// Selected through the store, not by clicking: a click in the canvas
		// lands on whichever slide is under the pointer, and it is the slider
		// block's toolbar this needs.
		await page.evaluate( () => {
			const { select, dispatch } = window.wp.data;
			const slider = select( 'core/block-editor' )
				.getBlocks()
				.find( ( candidate ) => candidate.name === 'glidepress/slider' );

			dispatch( 'core/block-editor' ).selectBlock( slider.clientId );
		} );
	} );

	test.afterAll( async () => {
		await page?.close();
	} );

	test( 'turns the block into a running slider', async () => {
		await page
			.getByRole( 'button', { name: 'Live preview', exact: true } )
			.first()
			.click();

		// The readiness flag is the runtime's own: it is set by the real
		// view.js and by nothing else, so its presence inside the frame says
		// the frontend script ran there.
		await expect(
			preview().locator( `.glidepress-slider[${ READY }]` ).first(),
		).toBeVisible();
	} );

	test( 'sizes the frame to the slider rather than a fixed height', async () => {
		const frame = canvas()
			.locator( 'iframe.glidepress-slider-preview__frame' )
			.first();

		// Measured against the slider it contains: a frame left at its CSS
		// placeholder height would either crop the slider or trail blank space
		// under it, and both have looked "fine" in review before now.
		await expect
			.poll( async () => {
				const outer = await frame.boundingBox();
				const inner = await preview()
					.locator( '.glidepress-slider' )
					.first()
					.boundingBox();

				return Math.abs( outer.height - inner.height );
			} )
			.toBeLessThanOrEqual( 2 );
	} );

	test( 'advances when the arrow is clicked', async () => {
		const active = preview().locator( '.swiper-slide-active' ).first();
		const before = await active.innerText();

		// The interaction the canvas cannot offer: in the canvas this click
		// would select a block. Inside the frame it reaches Swiper.
		await preview().locator( '.glidepress-slider__next' ).first().click();

		await expect
			.poll( async () =>
				preview().locator( '.swiper-slide-active' ).first().innerText(),
			)
			.not.toBe( before );
	} );

	test( 'rebuilds when a setting changes', async () => {
		const slider = preview().locator( '.glidepress-slider' ).first();
		const before = await slider.getAttribute( 'data-swiper-config' );

		await page.evaluate( () => {
			const { select, dispatch } = window.wp.data;
			const found = select( 'core/block-editor' )
				.getBlocks()
				.find( ( candidate ) => candidate.name === 'glidepress/slider' );

			dispatch( 'core/block-editor' ).updateBlockAttributes(
				found.clientId,
				{ effect: 'fade' },
			);
		} );

		// The config is regenerated by the real save.js, so this asserts the
		// preview is re-serialising the block rather than showing a stale
		// document.
		await expect
			.poll( () => slider.getAttribute( 'data-swiper-config' ) )
			.toContain( '"effect":"fade"' );

		expect( before ).toContain( '"effect":"slide"' );

		// And the runtime has to have run again on the new document, or the
		// preview would be showing correct markup that does nothing.
		await expect(
			preview().locator( `.glidepress-slider[${ READY }]` ).first(),
		).toBeVisible();
	} );

	test( 'gives the block back when preview is turned off', async () => {
		// Through the block's own control rather than the toolbar's: this is
		// the one that has to work after a click inside the frame has taken
		// the selection, and the toolbar, away.
		await canvas()
			.getByRole( 'button', { name: 'Resume editing' } )
			.first()
			.click();

		await expect(
			canvas().locator( 'iframe.glidepress-slider-preview__frame' ),
		).toHaveCount( 0 );

		// The slides are still there and editable — previewing must not have
		// disturbed the blocks themselves.
		await expect(
			block().locator( '.wp-block-glidepress-slide' ).first(),
		).toBeVisible();
	} );

	test( 'shows what the server adds to the saved markup', async () => {
		// Shape dividers are drawn by Slides.php at render time, never saved, so
		// they reach the frame only if the preview was rendered by the server.
		await page.evaluate( () => {
			const { select, dispatch } = window.wp.data;
			const walk = ( blocks ) =>
				blocks.flatMap( ( candidate ) => [
					candidate,
					...walk( candidate.innerBlocks ),
				] );
			const slider = walk( select( 'core/block-editor' ).getBlocks() ).find(
				( candidate ) =>
					candidate.name === 'glidepress/slider' &&
					candidate.attributes.ariaLabel === 'Shape dividers',
			);

			dispatch( 'core/block-editor' ).selectBlock( slider.clientId );
		} );
		await page
			.getByRole( 'button', { name: 'Live preview', exact: true } )
			.first()
			.click();

		// The only slider previewing: the test before this one turned its own off.
		await expect(
			preview().locator( `.glidepress-slider[${ READY }]` ),
		).toBeVisible();
		await expect(
			preview().locator( '.glidepress-slide__divider' ).first(),
		).toBeAttached();
	} );
} );
