/**
 * Query Slides set to use the page's posts, on a real category archive.
 *
 * PHPUnit can fake an archive with go_to(); only a real request shows the
 * block reaching the main query through a block theme's template, which is
 * where the option is offered. Its content is its own: a category with two
 * posts, a post outside it, and a template for that category alone, all
 * created here and removed afterwards.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

const { slider, slides, wpCli } = require( './support/helpers' );

/** view.js writes this once a slider is live. */
const READY = 'data-glidepress-slider-ready';

const LABEL = 'Inherit e2e';

const SLUG = 'glidepress-inherit-e2e';

/**
 * @param {string[]} args A wp-cli invocation.
 * @return {string} The value a `--porcelain` command printed: its last line.
 */
const wp = ( args ) =>
	wpCli( args ).trim().split( '\n' ).filter( Boolean ).at( -1 );

test.describe( 'query slides using the page’s posts', () => {
	/** @type {import('@playwright/test').Page} */
	let admin;
	let categoryId;
	let templateId;
	let archiveUrl;
	const created = [];

	test.beforeAll( async ( { browser }, testInfo ) => {
		// wp-cli round trips plus an editor bootstrap.
		testInfo.setTimeout( 120_000 );

		categoryId = Number(
			wp( [ 'term', 'create', 'category', 'Inherit e2e', `--slug=${ SLUG }`, '--porcelain' ] ),
		);

		[
			[ 'Inherit older', true ],
			[ 'Inherit elsewhere', false ],
			[ 'Inherit newer', true ],
		].forEach( ( [ title, filed ], index ) => {
			created.push(
				wp( [
					'post',
					'create',
					`--post_title=${ title }`,
					'--post_status=publish',
					`--post_date=2026-02-0${ index + 1 } 10:00:00`,
					...( filed ? [ `--post_category=${ categoryId }` ] : [] ),
					'--porcelain',
				] ),
			);
		} );

		// The editor is the one place with both the block serializer and an
		// authenticated REST client to hand.
		admin = await browser.newPage( { storageState: ADMIN_STATE } );
		await admin.goto( '/wp-admin/post-new.php' );
		await admin.waitForFunction( () => window.wp?.blocks?.getBlockType?.( 'glidepress/query' ) );

		( { templateId, archiveUrl } = await admin.evaluate(
			async ( { label, slug, category } ) => {
				const { createBlock, serialize } = window.wp.blocks;
				const content = serialize(
					createBlock( 'glidepress/slider', { ariaLabel: label }, [
						// Its own settings would show pages: the archive must win.
						createBlock( 'glidepress/query', { inherit: true, postType: 'page' }, [
							createBlock( 'glidepress/slide', { slideHeight: '320px' }, [
								createBlock( 'core/post-title' ),
							] ),
						] ),
					] ),
				);
				const template = await window.wp.apiFetch( {
					path: '/wp/v2/templates',
					method: 'POST',
					data: { slug: `category-${ slug }`, title: label, content, status: 'publish' },
				} );
				const term = await window.wp.apiFetch( { path: `/wp/v2/categories/${ category }` } );

				return { templateId: template.id, archiveUrl: term.link };
			},
			{ label: LABEL, slug: SLUG, category: categoryId },
		) );
	} );

	test.afterAll( async () => {
		if ( templateId ) {
			await admin.evaluate(
				( id ) =>
					window.wp.apiFetch( {
						path: `/wp/v2/templates/${ id }?force=true`,
						method: 'DELETE',
					} ),
				templateId,
			);
		}
		await admin?.close();

		for ( const id of created ) {
			wpCli( [ 'post', 'delete', id, '--force' ] );
		}
		if ( categoryId ) {
			wpCli( [ 'term', 'delete', 'category', String( categoryId ) ] );
		}
	} );

	test( 'a category archive slides that category’s posts', async ( { page } ) => {
		await page.goto( archiveUrl );

		const el = slider( page, LABEL );
		await el.scrollIntoViewIfNeeded();
		await expect( el ).toHaveAttribute( READY, 'true' );
		await expect( slides( el ) ).toHaveText( [ 'Inherit newer', 'Inherit older' ] );
	} );
} );
