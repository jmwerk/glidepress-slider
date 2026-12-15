/**
 * The canvas as a slider: paging, selection following the slide on screen, the
 * first-click shield, the editor bar, the empty-state placeholder, the device
 * switch driving the editor preview, and the Cover transform.
 *
 * Works on a new, never-saved page, so it leaves nothing behind.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

test.describe.configure( { mode: 'serial' } );

test.describe( 'editor canvas', () => {
	/** @type {import('@playwright/test').Page} */
	let page;

	const canvas = () => page.frameLocator( '[name="editor-canvas"]' );
	const slider = () => canvas().locator( '.glidepress-slider-editor' ).first();
	const position = () => slider().locator( '.glidepress-slider-editor__position' );

	const editor = ( fn, arg ) =>
		page.evaluate( fn, arg );

	/**
	 * Replaces the page with one slider of `count` slides, each holding a
	 * paragraph naming it, so none is mistaken for an untouched template.
	 *
	 * @param {number} count Slides.
	 * @return {Promise<{slider: string, slides: string[]}>} Client ids.
	 */
	const seed = ( count ) =>
		editor( ( n ) => {
			const { createBlock } = window.wp.blocks;
			const slides = Array.from( { length: n }, ( _, i ) =>
				createBlock( 'glidepress/slide', {}, [
					createBlock( 'core/paragraph', { content: `Slide ${ i + 1 } text` } ),
				] ),
			);
			const block = createBlock( 'glidepress/slider', {}, slides );
			const dispatch = window.wp.data.dispatch( 'core/block-editor' );
			dispatch.resetBlocks( [ block ] );
			dispatch.clearSelectedBlock();
			return {
				slider: block.clientId,
				slides: slides.map( ( slide ) => slide.clientId ),
			};
		}, count );

	/**
	 * Whether a slide sits inside the stage's visible box.
	 *
	 * @param {string} clientId The slide.
	 * @return {Promise<boolean>} Whether it is on screen.
	 */
	const onScreen = ( clientId ) =>
		canvas()
			.locator( `[data-block="${ clientId }"]` )
			.evaluate( ( el ) => {
				const stage = el.closest( '.glidepress-slider-editor__stage' ).getBoundingClientRect();
				const box = el.getBoundingClientRect();
				return box.left >= stage.left - 1 && box.right <= stage.right + 1;
			} );

	test.beforeAll( async ( { browser }, testInfo ) => {
		testInfo.setTimeout( 90_000 );
		page = await browser.newPage( {
			storageState: ADMIN_STATE,
			viewport: { width: 1400, height: 1000 },
		} );

		await page.goto( '/wp-admin/post-new.php?post_type=page' );
		await page.waitForFunction( () =>
			window.wp?.data?.select( 'core/block-editor' ),
		);

		for ( const name of [ 'Choose a pattern', 'Welcome to the editor' ] ) {
			const dialog = page.getByRole( 'dialog', { name } );
			await dialog.waitFor( { timeout: 3000 } ).catch( () => {} );
			if ( await dialog.isVisible().catch( () => false ) ) {
				await dialog.getByRole( 'button', { name: 'Close' } ).click();
			}
		}
	} );

	test.afterAll( async () => {
		await page?.close();
	} );

	test( 'shows one slide at a time and pages with its arrows', async () => {
		const { slides } = await seed( 4 );

		await expect( position() ).toHaveText( 'Slide 1 of 4' );
		expect( await onScreen( slides[ 0 ] ) ).toBe( true );
		expect( await onScreen( slides[ 1 ] ) ).toBe( false );

		// The first click only selects the slider; then the arrows are reachable.
		await slider().click();
		await slider().getByRole( 'button', { name: 'Next slide' } ).click();

		await expect( position() ).toHaveText( 'Slide 2 of 4' );
		await expect.poll( () => onScreen( slides[ 1 ] ) ).toBe( true );
		expect( await onScreen( slides[ 0 ] ) ).toBe( false );
	} );

	test( 'the first click selects the slider, not the block under it', async () => {
		const { slider: id } = await seed( 2 );

		// Forced: a real click at the paragraph's spot, which the shield covers.
		// eslint-disable-next-line playwright/no-force-option -- the cover is what is under test.
		await slider().getByText( 'Slide 1 text' ).click( { force: true } );

		expect(
			await editor( () =>
				window.wp.data.select( 'core/block-editor' ).getSelectedBlockClientId(),
			),
		).toBe( id );
	} );

	test( 'selecting a block in an off-screen slide brings it into view', async () => {
		const { slides } = await seed( 4 );

		await editor( ( slideId ) => {
			const store = window.wp.data.select( 'core/block-editor' );
			const [ paragraph ] = store.getBlockOrder( slideId );
			window.wp.data.dispatch( 'core/block-editor' ).selectBlock( paragraph );
		}, slides[ 3 ] );

		await expect( position() ).toHaveText( 'Slide 4 of 4' );
		await expect.poll( () => onScreen( slides[ 3 ] ) ).toBe( true );
	} );

	test( 'adds a slide after the one on screen and pages to it', async () => {
		const { slider: id, slides } = await seed( 3 );

		await slider().click();
		await slider().getByRole( 'button', { name: 'Slide', exact: true } ).click();

		const order = await editor(
			( sliderId ) => window.wp.data.select( 'core/block-editor' ).getBlockOrder( sliderId ),
			id,
		);
		expect( order ).toHaveLength( 4 );
		expect( order[ 0 ] ).toBe( slides[ 0 ] );
		expect( order.slice( 2 ) ).toEqual( slides.slice( 1 ) );
		await expect( position() ).toHaveText( 'Slide 2 of 4' );
	} );

	test( 'a fresh slider offers images, a pattern or empty slides', async () => {
		await editor( () => {
			const { createBlock, createBlocksFromInnerBlocksTemplate } = window.wp.blocks;
			const block = createBlock(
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
			window.wp.data.dispatch( 'core/block-editor' ).resetBlocks( [ block ] );
		} );

		const empty = slider().getByRole( 'button', { name: 'Start with empty slides' } );
		await expect( empty ).toBeVisible();
		await expect(
			slider().getByRole( 'button', { name: 'Start from a pattern' } ),
		).toBeVisible();

		// A corner, not the centre: the centre is the "Start from a pattern" button.
		await slider().click( { position: { x: 4, y: 4 } } );
		await empty.click();
		await expect( position() ).toHaveText( 'Slide 1 of 3' );
	} );

	test( 'a device name in the sidebar drives the editor preview', async () => {
		await seed( 2 );
		await slider().click();

		const sidebar = page.locator( '.interface-complementary-area' );
		if ( ! ( await sidebar.isVisible().catch( () => false ) ) ) {
			await page.getByRole( 'button', { name: 'Settings', exact: true } ).first().click();
		}
		await sidebar.getByRole( 'tab', { name: 'Settings' } ).click().catch( () => {} );
		// A row whose devices agree is one field until it is split.
		const split = sidebar.getByRole( 'button', { name: 'Set per device' } ).first();
		if ( await split.isVisible().catch( () => false ) ) {
			await split.click();
		}
		await sidebar
			.getByRole( 'button', { name: 'Preview on Tablet (768px to 1023px)' } )
			.first()
			.click();

		try {
			await expect
				.poll( () =>
					editor( () => window.wp.data.select( 'core/editor' ).getDeviceType() ),
				)
				.toBe( 'Tablet' );
			await expect(
				sidebar.locator( '.glidepress-device-row__cell.is-previewed' ).first(),
			).toContainText( 'Tablet' );
		} finally {
			await editor( () => window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Desktop' ) );
		}
	} );

	test( 'Cover blocks become one slide each', async () => {
		const result = await editor( () => {
			const { createBlock, switchToBlockType } = window.wp.blocks;
			const covers = [
				createBlock( 'core/cover', { url: 'https://example.test/a.jpg', minHeight: 400 }, [
					createBlock( 'core/heading', { content: 'First' } ),
				] ),
				createBlock( 'core/cover', { customOverlayColor: '#123456' }, [
					createBlock( 'core/paragraph', { content: 'Second' } ),
				] ),
			];
			const [ block ] = switchToBlockType( covers, 'glidepress/slider' );
			window.wp.data.dispatch( 'core/block-editor' ).resetBlocks( [ block ] );
			const stored = window.wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ];
			return {
				name: stored.name,
				isValid: stored.isValid,
				slides: stored.innerBlocks.map( ( slide ) => ( {
					name: slide.name,
					image: slide.attributes.style?.background?.backgroundImage?.url ?? null,
					color: slide.attributes.style?.color?.background ?? null,
					height: slide.attributes.slideHeight,
					first: slide.innerBlocks[ 0 ]?.name,
				} ) ),
			};
		} );

		expect( result ).toEqual( {
			name: 'glidepress/slider',
			isValid: true,
			slides: [
				{
					name: 'glidepress/slide',
					image: 'https://example.test/a.jpg',
					color: null,
					height: '400px',
					first: 'core/heading',
				},
				{
					name: 'glidepress/slide',
					image: null,
					color: '#123456',
					height: '',
					first: 'core/paragraph',
				},
			],
		} );
	} );

	test( 'stacks a vertical slider at its published height and pages it upward', async () => {
		const { slider: id, slides } = await seed( 3 );
		await editor(
			( clientId ) =>
				window.wp.data
					.dispatch( 'core/block-editor' )
					.updateBlockAttributes( clientId, { vertical: true, minHeightMobile: '300px' } ),
			id,
		);

		const inView = ( clientId ) =>
			canvas()
				.locator( `[data-block="${ clientId }"]` )
				.evaluate( ( el ) => {
					const list = el
						.closest( '.glidepress-slider-editor__stage' )
						.querySelector( ':scope > .block-editor-inner-blocks' )
						.getBoundingClientRect();
					const box = el.getBoundingClientRect();
					return box.top >= list.top - 1 && box.bottom <= list.bottom + 1;
				} );
		const list = slider().locator(
			':scope > .glidepress-slider-editor__stage > .block-editor-inner-blocks',
		);

		await expect( list ).toHaveCSS( 'height', '300px' );
		expect( await inView( slides[ 0 ] ) ).toBe( true );
		expect( await inView( slides[ 1 ] ) ).toBe( false );

		await slider().click();
		await slider().getByRole( 'button', { name: 'Next slide' } ).click();
		await expect( position() ).toHaveText( 'Slide 2 of 3' );
		await expect.poll( () => inView( slides[ 1 ] ) ).toBe( true );
		expect( await inView( slides[ 0 ] ) ).toBe( false );
	} );

	test( 'draws the frame around the slides, as it publishes', async () => {
		const { slider: id } = await seed( 2 );
		await editor(
			( clientId ) =>
				window.wp.data.dispatch( 'core/block-editor' ).updateBlockAttributes( clientId, {
					style: {
						color: { background: '#fff4d6' },
						border: { width: '3px', radius: '16px' },
						spacing: { padding: { top: '24px', bottom: '24px' } },
					},
				} ),
			id,
		);

		const list = slider().locator(
			':scope > .glidepress-slider-editor__stage > .block-editor-inner-blocks',
		);
		await expect( list ).toHaveCSS( 'background-color', 'rgb(255, 244, 214)' );
		await expect( list ).toHaveCSS( 'border-top-width', '3px' );
		await expect( list ).toHaveCSS( 'border-top-style', 'solid' );
		await expect( list ).toHaveCSS( 'border-top-left-radius', '16px' );
		await expect( list ).toHaveCSS( 'padding-top', '24px' );
		// The block itself stays unframed, as the published root does.
		await expect( slider() ).toHaveCSS( 'background-color', 'rgba(0, 0, 0, 0)' );
	} );
} );
