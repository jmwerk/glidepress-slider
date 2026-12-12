/**
 * A slider saved by an author must come back as saved, attribute case and order aside.
 *
 * WordPress runs the content of anyone without `unfiltered_html` through kses
 * on save. Before includes/Kses.php that stripped the arrows' SVG, rgba()
 * colours and aria-roledescription, so every slider an author saved opened as
 * invalid, and no admin-only spec could notice. This one saves as an author
 * through the real editor and compares what was stored with what was sent:
 * checking validity alone would pass anyway, because kses-stripped.js now
 * recovers stripped markup.
 */

const { test, expect } = require( '@playwright/test' );

const { wpCli } = require( './support/helpers' );

/**
 * Markup with each tag's attributes lowercased and sorted, the differences
 * block validation ignores: kses lowercases attribute names (viewBox), and from
 * WordPress 7.2 also sorts them. Mirrors `canonical()` in test/php/KsesTest.php.
 *
 * @param {string} html Markup.
 * @return {string} The same markup in canonical form.
 */
function canonical( html ) {
	return html.replace(
		/<([a-z][\w:-]*)((?:\s+[^\s=/>]+(?:="[^"]*")?)*)\s*(\/?)>/gi,
		( _, name, attributes, selfClosing ) => {
			const sorted = [ ...attributes.matchAll( /([^\s=/>]+)(?:="([^"]*)")?/g ) ]
				.map( ( [ , key, value ] ) =>
					key.toLowerCase() + ( value === undefined ? '' : `="${ value }"` ),
				)
				.sort();

			return `<${ name.toLowerCase() }${ sorted.length ? ' ' + sorted.join( ' ' ) : '' }${ selfClosing }>`;
		},
	);
}

const AUTHOR = 'e2e-author';
const PASSWORD = 'e2e-author-password';

/**
 * @param {import('@playwright/test').Page} page
 * @return {Promise<void>} Once the editor has loaded and its welcome guide is closed.
 */
async function editorReady( page ) {
	await page.waitForFunction(
		() => window.wp?.data?.select( 'core/editor' )?.getCurrentPostId(),
	);
	const dialog = page.getByRole( 'dialog', { name: 'Welcome to the editor' } );
	await dialog.waitFor( { timeout: 3000 } ).catch( () => {} );
	if ( await dialog.isVisible().catch( () => false ) ) {
		await dialog.getByRole( 'button', { name: 'Close' } ).click();
	}
}

test.describe( 'saved by an author', () => {
	test.beforeAll( () => {
		// A leftover from an interrupted run would make `user create` fail.
		try {
			wpCli( [ 'user', 'delete', AUTHOR, '--yes' ] );
		} catch {}
		wpCli( [
			'user',
			'create',
			AUTHOR,
			`${ AUTHOR }@example.test`,
			'--role=author',
			`--user_pass=${ PASSWORD }`,
		] );
	} );

	// Deleting the user deletes the posts they wrote.
	test.afterAll( () => {
		wpCli( [ 'user', 'delete', AUTHOR, '--yes' ] );
	} );

	test( 'keeps the slider intact and valid', async ( { browser } ) => {
		test.setTimeout( 120_000 );
		// Its own context: the shared admin session stays untouched.
		const context = await browser.newContext();
		const page = await context.newPage();

		try {
			await page.goto( '/wp-login.php' );
			await page.locator( '#user_login' ).fill( AUTHOR );
			await page.locator( '#user_pass' ).fill( PASSWORD );
			await page.locator( '#wp-submit' ).click();
			await page.locator( '#wpadminbar' ).waitFor();

			await page.goto( '/wp-admin/post-new.php' );
			await editorReady( page );

			const sent = await page.evaluate( async () => {
				const { createBlock, serialize } = window.wp.blocks;
				const slide = ( text ) =>
					createBlock( 'glidepress/slide', {}, [
						createBlock( 'core/paragraph', { content: text } ),
					] );
				// Defaults: arrows (inline SVG), rgba() control colours and
				// aria-roledescription, which are what kses used to strip.
				const blocks = [
					createBlock( 'glidepress/slider', { ariaLabel: 'Author save' }, [
						slide( 'One' ),
						slide( 'Two' ),
						slide( 'Three' ),
					] ),
					createBlock(
						'glidepress/slider',
						{
							ariaLabel: 'Author save palette',
							arrowColor: 'var(--wp--preset--color--base)',
							paginationColor: 'var(--wp--preset--color--accent-1)',
						},
						[ slide( 'Four' ), slide( 'Five' ) ],
					),
				];

				window.wp.data.dispatch( 'core/block-editor' ).resetBlocks( blocks );
				window.wp.data
					.dispatch( 'core/editor' )
					.editPost( { title: 'Author save e2e', status: 'draft' } );
				await window.wp.data.dispatch( 'core/editor' ).savePost();

				return serialize( blocks );
			} );

			expect( sent ).toContain( '<svg' );
			expect( sent ).toContain( 'rgba(' );
			expect( sent ).toContain( 'var(--wp--preset--color--accent-1)' );
			expect( sent ).toContain( 'aria-roledescription' );

			const postId = await page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).getCurrentPostId(),
			);
			const stored = await page.evaluate( async ( id ) => {
				const post = await window.wp.apiFetch( {
					path: `/wp/v2/posts/${ id }?context=edit&_fields=content`,
				} );
				return post.content.raw;
			}, postId );

			expect( canonical( stored ) ).toBe( canonical( sent ) );

			await page.goto( `/wp-admin/post.php?post=${ postId }&action=edit` );
			await editorReady( page );
			await page.waitForFunction(
				() =>
					window.wp.data.select( 'core/block-editor' ).getBlocks().length > 0,
			);

			const invalid = await page.evaluate( () => {
				const editor = window.wp.data.select( 'core/block-editor' );
				return editor
					.getClientIdsWithDescendants()
					.map( ( clientId ) => editor.getBlock( clientId ) )
					.filter( ( block ) => block.name.startsWith( 'glidepress/' ) )
					.filter( ( block ) => ! block.isValid )
					.map( ( block ) => block.name );
			} );

			expect( invalid ).toEqual( [] );
		} finally {
			await context.close();
		}
	} );
} );
