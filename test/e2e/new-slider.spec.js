/**
 * A slider inserted from the inserter starts with equal-height slides, through
 * the default variation (variations.js), while block.json keeps the old default
 * for posts saved without the attribute (editor-integrity.spec.js covers those).
 *
 * Works on a new, never-saved page, so it leaves nothing behind.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

test( 'the inserter adds one GlidePress Slider, with equal heights', async ( { browser } ) => {
	const page = await browser.newPage( {
		storageState: ADMIN_STATE,
		viewport: { width: 1400, height: 1000 },
	} );

	await page.goto( '/wp-admin/post-new.php?post_type=page' );
	await page.waitForFunction( () => window.wp?.data?.select( 'core/block-editor' ) );
	for ( const name of [ 'Choose a pattern', 'Welcome to the editor' ] ) {
		const dialog = page.getByRole( 'dialog', { name } );
		await dialog.waitFor( { timeout: 3000 } ).catch( () => {} );
		if ( await dialog.isVisible().catch( () => false ) ) {
			await dialog.getByRole( 'button', { name: 'Close' } ).click();
		}
	}

	await page.getByRole( 'button', { name: /block inserter/i } ).first().click();
	await page.getByRole( 'searchbox', { name: /search/i } ).fill( 'GlidePress Slider' );
	// The default variation stands in for the block: one entry, not two.
	const option = page.getByRole( 'option', { name: /GlidePress Slider$/ } );
	await expect( option ).toHaveCount( 1 );
	await option.click();

	const attributes = await page.evaluate( () => {
		const [ block ] = window.wp.data.select( 'core/block-editor' ).getBlocks();
		return { name: block.name, equalHeight: block.attributes.equalHeight };
	} );
	expect( attributes ).toEqual( { name: 'glidepress/slider', equalHeight: true } );

	await page.close();
} );
