/**
 * Editor conveniences that only a real editor can show: the patterns offered
 * on a freshly inserted slider, and the appearance settings in the Styles tab.
 *
 * Works on a new, never-saved page, so it leaves nothing behind.
 */

const { test, expect } = require( '@playwright/test' );

test.describe.configure( { mode: 'serial' } );

test.describe( 'editor UX', () => {
	/** @type {import('@playwright/test').Page} */
	let page;

	const sliders = () =>
		page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.filter( ( block ) => block.name === 'glidepress/slider' )
				.map( ( block ) => ( {
					clientId: block.clientId,
					isValid: block.isValid,
					slides: block.innerBlocks.length,
					ariaLabel: block.attributes.ariaLabel,
				} ) ),
		);

	test.beforeAll( async ( { browser }, testInfo ) => {
		testInfo.setTimeout( 90_000 );
		page = await browser.newPage( { viewport: { width: 1400, height: 1000 } } );

		await page.goto( '/wp-login.php' );
		await page.locator( '#user_login' ).fill( 'admin' );
		await page.locator( '#user_pass' ).fill( 'password' );
		await page.locator( '#wp-submit' ).click();
		await page.locator( '#wpadminbar' ).waitFor();

		await page.goto( '/wp-admin/post-new.php?post_type=page' );
		await page.waitForFunction( () =>
			window.wp?.data?.select( 'core/block-editor' ),
		);

		// A new page opens with core's starter-pattern chooser, and a
		// first-time admin also gets the welcome guide; either covers the canvas.
		for ( const name of [ 'Choose a pattern', 'Welcome to the editor' ] ) {
			const dialog = page.getByRole( 'dialog', { name } );
			await dialog.waitFor( { timeout: 3000 } ).catch( () => {} );
			if ( await dialog.isVisible().catch( () => false ) ) {
				await dialog.getByRole( 'button', { name: 'Close' } ).click();
			}
		}

		// Inserted with its template, exactly as the inserter would.
		await page.evaluate( () => {
			const { createBlock, createBlocksFromInnerBlocksTemplate } =
				window.wp.blocks;
			const slider = createBlock(
				'glidepress/slider',
				{},
				createBlocksFromInnerBlocksTemplate(
					Array.from( { length: 3 }, () => [
						'glidepress/slide',
						{},
						[ [ 'core/image' ], [ 'core/paragraph' ] ],
					] ),
				),
			);
			window.wp.data.dispatch( 'core/block-editor' ).insertBlocks( slider );
			window.wp.data
				.dispatch( 'core/block-editor' )
				.selectBlock( slider.clientId );
		} );
	} );

	test.afterAll( async () => {
		await page?.close();
	} );

	test( 'appearance settings live in the Styles tab with a reset', async () => {
		const sidebar = page.locator( '.interface-complementary-area' );
		if ( ! ( await sidebar.isVisible().catch( () => false ) ) ) {
			await page.getByRole( 'button', { name: 'Settings', exact: true } ).first().click();
		}

		await page.getByRole( 'tab', { name: 'Styles' } ).click();
		await expect(
			sidebar.locator( '.components-tools-panel-header h2' ),
		).toContainText( [ 'Arrows', 'Pagination' ] );
		await expect(
			sidebar.getByRole( 'button', { name: 'Arrows options' } ),
		).toBeVisible();
	} );

	test( 'a fresh slider can start from a pattern', async () => {
		const toggle = page.getByRole( 'button', { name: 'Start from a pattern' } );
		await expect( toggle ).toBeVisible();

		await toggle.click();
		await page.getByRole( 'menuitem', { name: 'Card carousel' } ).click();

		const [ slider ] = await sliders();
		expect( slider.isValid ).toBe( true );
		expect( slider.ariaLabel ).not.toBe( 'Image Slider' );
		expect( slider.slides ).toBeGreaterThan( 0 );

		// Now it has content, so the offer to replace it is gone.
		await page.evaluate( ( clientId ) =>
			window.wp.data.dispatch( 'core/block-editor' ).selectBlock( clientId ),
		slider.clientId );
		await expect( toggle ).toHaveCount( 0 );
	} );
} );
