/**
 * Query Slides, end to end: built in a real editor, served by the real
 * renderer, run by the real Swiper.
 *
 * The block is dynamic, so the unit tests can only see its template and the
 * PHPUnit suite only the HTML. What neither can show is the two meeting — that
 * slides PHP generated straight into the track are ones Swiper actually
 * counts, paginates and moves to — or that the editor previews real posts.
 *
 * Its content is its own: three posts in a category nothing else uses, and the
 * page holding the slider, all created here and deleted afterwards, so it
 * neither depends on nor disturbs the kitchen sink the other specs drive.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

const { slider, slides, wpCli } = require( './support/helpers' );

/** view.js writes this once a slider is live. */
const READY = 'data-glidepress-slider-ready';

const LABEL = 'Query e2e';

/** Oldest first; the query orders newest first. */
const TITLES = [ 'Query post one', 'Query post two', 'Query post three' ];

/**
 * @param {string[]} args A wp-cli invocation.
 * @return {string} Its trimmed stdout.
 */
function wp( args ) {
	return wpCli( args ).trim();
}

/**
 * The last line of wp-env's output, which is the command's own.
 *
 * @param {string} output wp() output.
 * @return {string} The value a `--porcelain` command printed.
 */
const porcelain = ( output ) => output.split( '\n' ).filter( Boolean ).at( -1 );

/**
 * The shared `activeSlideText()` reads an h3; core/post-title renders an h2.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<string>} Title of the active slide.
 */
const activeTitle = ( sliderEl ) =>
	sliderEl
		.locator( ':scope > .swiper > .swiper-wrapper > .swiper-slide-active .wp-block-post-title' )
		.innerText();

test.describe.configure( { mode: 'serial' } );

test.describe( 'query slides', () => {
	/** @type {import('@playwright/test').Page} */
	let page;
	let categoryId;
	const created = [];
	let pageUrl;

	const canvas = () => page.frameLocator( '[name="editor-canvas"]' );

	test.beforeAll( async ( { browser }, testInfo ) => {
		// wp-cli round trips plus a full editor bootstrap and save.
		testInfo.setTimeout( 120_000 );

		categoryId = Number(
			porcelain(
				wp( [ 'term', 'create', 'category', 'GlidePress e2e', '--porcelain' ] ),
			),
		);

		TITLES.forEach( ( title, index ) => {
			created.push(
				porcelain(
					wp( [
						'post',
						'create',
						`--post_title=${ title }`,
						'--post_status=publish',
						`--post_date=2026-01-0${ index + 1 } 10:00:00`,
						`--post_category=${ categoryId }`,
						'--porcelain',
					] ),
				),
			);
		} );

		page = await browser.newPage( { storageState: ADMIN_STATE } );

		await page.goto( '/wp-admin/post-new.php?post_type=page' );
		await page.waitForFunction(
			() => window.wp?.data?.select( 'core/editor' )?.getCurrentPostId(),
		);

		// Built through the store rather than the inserter: what is under test
		// is the block, not the inserter's search UI.
		await page.evaluate(
			( { label, category } ) => {
				const { createBlock } = window.wp.blocks;
				const { dispatch } = window.wp.data;

				dispatch( 'core/editor' ).editPost( { title: label } );
				dispatch( 'core/block-editor' ).resetBlocks( [
					createBlock( 'glidepress/slider', { ariaLabel: label }, [
						createBlock( 'glidepress/query', { categories: [ category ] }, [
							// Tall enough that the overlaid pagination stays clear
							// of the arrows, as it does with any real content.
							createBlock( 'glidepress/slide', { slideHeight: '320px' }, [
								createBlock( 'core/post-title' ),
							] ),
						] ),
					] ),
				] );
			},
			{ label: LABEL, category: categoryId },
		);

		// A fresh page opens the starter patterns modal, which hides the
		// sidebar, once its preferences settle: give it the time to, then close it.
		const patterns = page.getByRole( 'dialog', { name: 'Choose a pattern' } );
		const opened = await patterns
			.waitFor( { timeout: 5_000 } )
			.then( () => true )
			.catch( () => false );
		if ( opened ) {
			await page.keyboard.press( 'Escape' );
			await patterns.waitFor( { state: 'hidden' } );
		}
	} );

	test.afterAll( async () => {
		const pageId = await page
			?.evaluate( () =>
				window.wp?.data?.select( 'core/editor' )?.getCurrentPostId(),
			)
			.catch( () => null );

		await page?.close();

		for ( const id of [ ...created, pageId ].filter( Boolean ) ) {
			wp( [ 'post', 'delete', String( id ), '--force' ] );
		}
		if ( categoryId ) {
			wp( [ 'term', 'delete', 'category', String( categoryId ) ] );
		}
	} );

	test( 'the editor previews the template against a real post', async () => {
		const block = canvas().locator( '.glidepress-query-editor' );

		await expect(
			block.locator( '.glidepress-query-editor__label' ),
		).toHaveText( 'Repeats this slide for 3 posts' );

		// The template's post title resolves through the context the block
		// provides: the newest post's.
		await expect( block.locator( '.wp-block-post-title' ) ).toHaveText(
			TITLES[ 2 ],
		);
	} );

	/**
	 * Select the Query Slides block, so the sidebar shows its settings.
	 *
	 * @return {Promise<import('@playwright/test').Locator>} The sidebar.
	 */
	async function selectQueryBlock() {
		await page.evaluate( () => {
			const { select, dispatch } = window.wp.data;
			const [ root ] = select( 'core/block-editor' ).getBlocks();
			dispatch( 'core/block-editor' ).selectBlock(
				root.innerBlocks[ 0 ].clientId,
			);
		} );

		return page.getByRole( 'region', { name: 'Editor settings' } );
	}

	test( 'the sidebar offers term, order and sticky controls', async () => {
		const sidebar = await selectQueryBlock();

		// The 2.x categories attribute shows as the Categories field's token.
		await expect(
			sidebar.locator( '.components-form-token-field' ).filter( {
				hasText: 'Categories',
			} ),
		).toContainText( 'GlidePress e2e' );
		await expect( sidebar.getByLabel( 'Tags' ) ).toBeVisible();

		await expect(
			sidebar.getByRole( 'combobox', { name: 'Order by' } ).locator( 'option' ),
		).toContainText( [ 'Recently updated first', 'Random' ] );
		await expect(
			sidebar.getByRole( 'checkbox', { name: 'Sticky posts first' } ),
		).not.toBeChecked();
	} );

	test( 'saves as valid content', async () => {
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).editPost( {
				status: 'publish',
			} ),
		);
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).savePost(),
		);
		await page.waitForFunction(
			() =>
				! window.wp.data.select( 'core/editor' ).isSavingPost() &&
				window.wp.data.select( 'core/editor' ).getCurrentPost().status ===
					'publish',
		);

		pageUrl = await page.evaluate(
			() => window.wp.data.select( 'core/editor' ).getCurrentPost().link,
		);

		// Reloading the editor re-parses what was saved; an invalid block
		// would come back with the recovery warning instead.
		await page.reload();
		await canvas().locator( '.glidepress-query-editor' ).waitFor();
		await expect( canvas().locator( '.block-editor-warning' ) ).toHaveCount( 0 );
	} );

	test( 'the frontend gets one working slide per post', async ( {
		browser,
	} ) => {
		const visitor = await browser.newPage();
		await visitor.goto( pageUrl );

		const el = slider( visitor, LABEL );
		await el.scrollIntoViewIfNeeded();
		await expect( el ).toHaveAttribute( READY, 'true' );

		await expect( slides( el ) ).toHaveText( [ ...TITLES ].reverse() );
		await expect(
			el.locator( '.swiper-pagination-bullet' ),
		).toHaveCount( TITLES.length );

		expect( await activeTitle( el ) ).toBe( TITLES[ 2 ] );
		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeTitle( el ) ).toBe( TITLES[ 1 ] );

		await visitor.close();
	} );

	test( 'posts picked by hand replace the query, in the order picked', async ( {
		browser,
	} ) => {
		const sidebar = await selectQueryBlock();
		const picker = sidebar.getByRole( 'combobox', { name: 'Choose posts' } );

		for ( const title of [ TITLES[ 0 ], TITLES[ 2 ] ] ) {
			await picker.fill( title );
			await sidebar.getByRole( 'option', { name: title } ).click();
		}

		// The filters give way to the picks.
		await expect(
			sidebar.getByRole( 'combobox', { name: 'Order by' } ),
		).toHaveCount( 0 );
		await expect(
			canvas().locator( '.glidepress-query-editor__label' ),
		).toHaveText( 'Repeats this slide for 2 posts' );

		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).savePost(),
		);
		await page.waitForFunction(
			() =>
				! window.wp.data.select( 'core/editor' ).isSavingPost() &&
				! window.wp.data.select( 'core/editor' ).isEditedPostDirty(),
		);

		const visitor = await browser.newPage();
		await visitor.goto( pageUrl );

		const el = slider( visitor, LABEL );
		await el.scrollIntoViewIfNeeded();
		await expect( el ).toHaveAttribute( READY, 'true' );
		await expect( slides( el ) ).toHaveText( [ TITLES[ 0 ], TITLES[ 2 ] ] );

		await visitor.close();
	} );
} );
