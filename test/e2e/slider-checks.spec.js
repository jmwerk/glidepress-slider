/**
 * The Slider check notices that look past the slider itself: a name another
 * slider on the page shares, and a linked slide nothing names.
 *
 * Works on a new, never-saved page, so it leaves nothing behind.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

const DUPLICATE = 'Another slider on this page has the same name';
const UNNAMED_LINK = '1 linked slide has no name';

test.describe( 'slider checks', () => {
	test( 'flags a shared name and an unnamed slide link, and clears on a fix', async ( {
		browser,
	} ) => {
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

		const [ second, slide ] = await page.evaluate( () => {
			const { createBlock } = window.wp.blocks;
			const slider = ( attributes = {} ) =>
				createBlock(
					'glidepress/slider',
					{},
					[ 1, 2 ].map( ( n ) =>
						createBlock( 'glidepress/slide', n === 1 ? attributes : {}, [
							createBlock( 'core/paragraph', { content: `Slide ${ n }` } ),
						] ),
					),
				);
			const a = slider( { linkUrl: 'https://example.com' } );
			const b = slider();
			const { insertBlocks, selectBlock } = window.wp.data.dispatch( 'core/block-editor' );
			insertBlocks( [ a, b ] );
			selectBlock( a.clientId );
			return [ b.clientId, a.innerBlocks[ 0 ].clientId ];
		} );

		const sidebar = page.locator( '.interface-complementary-area' );
		if ( ! ( await sidebar.isVisible().catch( () => false ) ) ) {
			await page.getByRole( 'button', { name: 'Settings', exact: true } ).first().click();
		}

		await expect( sidebar.getByText( DUPLICATE ) ).toBeVisible();
		await expect( sidebar.getByText( UNNAMED_LINK ) ).toBeVisible();

		await page.evaluate(
			( [ other, linked ] ) => {
				const { updateBlockAttributes } = window.wp.data.dispatch( 'core/block-editor' );
				updateBlockAttributes( other, { ariaLabel: 'Customer stories' } );
				updateBlockAttributes( linked, { linkLabel: 'Spring sale' } );
			},
			[ second, slide ],
		);

		// Renaming the *other* slider clears this one's notice: the check reads the whole page.
		await expect( sidebar.getByText( DUPLICATE ) ).toHaveCount( 0 );
		await expect( sidebar.getByText( UNNAMED_LINK ) ).toHaveCount( 0 );

		await page.close();
	} );
} );
