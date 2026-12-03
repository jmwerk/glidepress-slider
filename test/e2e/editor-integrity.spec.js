/**
 * The editor may change how a slider is configured, never what it saved.
 *
 * Opening the kitchen sink and selecting every slider and slide in it runs every
 * inspector, check and correction the editor has. None of that may mark the
 * post as edited, and serialising the block tree afterwards must give back the
 * stored content byte for byte: anything else would rewrite published markup the
 * next time an author saves for an unrelated reason.
 *
 * Reads only; it never saves.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

test.describe( 'editor integrity', () => {
	test( 'opening and selecting every block leaves the post unchanged', async ( {
		browser,
	} ) => {
		test.setTimeout( 240_000 );
		const page = await browser.newPage( {
			storageState: ADMIN_STATE,
			viewport: { width: 1400, height: 1000 },
		} );

		try {
			await page.goto( '/wp-admin/' );
			const { id, raw } = await page.evaluate( async () => {
				const response = await window.fetch(
					'/wp-json/wp/v2/pages?slug=slider-kitchen-sink&context=edit&_fields=id,content',
					{ headers: { 'X-WP-Nonce': window.wpApiSettings?.nonce ?? '' } },
				);
				const [ post ] = await response.json();
				return { id: post.id, raw: post.content.raw };
			} );

			await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
			await page.waitForFunction(
				() =>
					window.wp?.data
						?.select( 'core/block-editor' )
						?.getBlocks().length > 0,
			);

			const dialog = page.getByRole( 'dialog', { name: 'Welcome to the editor' } );
			await dialog.waitFor( { timeout: 3000 } ).catch( () => {} );
			if ( await dialog.isVisible().catch( () => false ) ) {
				await dialog.getByRole( 'button', { name: 'Close' } ).click();
			}

			// Every slider, slide and Query Slides block, nested ones included.
			const ids = await page.evaluate( () => {
				const editor = window.wp.data.select( 'core/block-editor' );
				return editor
					.getClientIdsWithDescendants()
					.filter( ( clientId ) =>
						editor.getBlockName( clientId )?.startsWith( 'glidepress/' ),
					);
			} );
			expect( ids.length ).toBeGreaterThan( 0 );

			// One round trip for the whole sweep: a call per block outran CI's timeout.
			await page.evaluate( async ( targets ) => {
				const frame = () => new Promise( ( done ) => window.requestAnimationFrame( done ) );
				for ( const target of targets ) {
					window.wp.data.dispatch( 'core/block-editor' ).selectBlock( target );
					// Two frames let the inspector mount and any effect it runs settle.
					await frame();
					await frame();
				}
			}, ids );
			await page.waitForTimeout( 1000 );

			const state = await page.evaluate( () => {
				const { select } = window.wp.data;
				const blocks = select( 'core/block-editor' ).getBlocks();
				return {
					dirty: select( 'core/editor' ).isEditedPostDirty(),
					invalid: select( 'core/block-editor' )
						.getClientIdsWithDescendants()
						.filter(
							( clientId ) =>
								! select( 'core/block-editor' ).getBlock( clientId )
									?.isValid,
						).length,
					content: window.wp.blocks.serialize( blocks ),
				};
			} );

			expect( state.invalid ).toBe( 0 );
			expect( state.dirty ).toBe( false );
			// serialize() never ends on a newline, which a seeded post can store.
			expect( state.content ).toBe( raw.trimEnd() );
		} finally {
			await page.close();
		}
	} );
} );
