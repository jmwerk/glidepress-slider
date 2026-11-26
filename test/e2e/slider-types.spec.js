/**
 * The slider type picker, driven the way an author drives it: pick a type in
 * the sidebar, then read the `data-swiper-config` the block now saves, which
 * is what view.js builds the frontend from.
 *
 * Works on a new, never-saved page, so it leaves nothing behind.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

test.describe.configure( { mode: 'serial' } );

test.describe( 'slider types', () => {
	/** @type {import('@playwright/test').Page} */
	let page;
	let clientId;

	const config = () =>
		page.evaluate( ( id ) => {
			const block = window.wp.data.select( 'core/block-editor' ).getBlock( id );
			const markup = window.wp.blocks.getBlockContent( block );
			const doc = new window.DOMParser().parseFromString( markup, 'text/html' );
			return JSON.parse(
				doc.querySelector( '[data-swiper-config]' ).dataset.swiperConfig,
			);
		}, clientId );

	const sidebar = () => page.locator( '.interface-complementary-area' );

	const pickType = async ( name ) => {
		await sidebar().getByRole( 'radio', { name, exact: true } ).click();
	};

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

		clientId = await page.evaluate( () => {
			const { createBlock } = window.wp.blocks;
			const slides = Array.from( { length: 6 }, ( _, i ) =>
				createBlock( 'glidepress/slide', {}, [
					createBlock( 'core/paragraph', { content: `Slide ${ i + 1 }` } ),
				] ),
			);
			const slider = createBlock( 'glidepress/slider', {}, slides );
			window.wp.data.dispatch( 'core/block-editor' ).insertBlocks( slider );
			window.wp.data.dispatch( 'core/block-editor' ).selectBlock( slider.clientId );
			return slider.clientId;
		} );

		if ( ! ( await sidebar().isVisible().catch( () => false ) ) ) {
			await page.getByRole( 'button', { name: 'Settings', exact: true } ).first().click();
		}
		await sidebar().getByRole( 'tab', { name: 'Settings' } ).click().catch( () => {} );
	} );

	test.afterAll( async () => {
		await page?.close();
	} );

	test( 'a new slider is a single slider', async () => {
		await expect(
			sidebar().getByRole( 'radio', { name: 'Single', exact: true } ),
		).toBeChecked();
		const saved = await config();
		expect( saved.slidesPerView ).toBe( 1 );
		expect( saved.breakpoints[ 1024 ].slidesPerView ).toBe( 1 );
		expect( saved.marquee ).toBeUndefined();
	} );

	test( 'Carousel saves several slides on screen', async () => {
		await pickType( 'Carousel' );

		const saved = await config();
		expect( saved.effect ).toBe( 'slide' );
		expect( saved.slidesPerView ).toBe( 1 );
		expect( saved.breakpoints[ 768 ].slidesPerView ).toBe( 2 );
		expect( saved.breakpoints[ 1024 ].slidesPerView ).toBe( 3 );
		await expect(
			sidebar().getByLabel( 'Slides on screen (Desktop)' ),
		).toHaveValue( '3' );
	} );

	test( 'a per-device field writes its own device', async () => {
		const desktop = sidebar().getByLabel( 'Slides on screen (Desktop)' );
		await desktop.fill( '4' );
		await desktop.blur();

		const saved = await config();
		expect( saved.breakpoints[ 1024 ].slidesPerView ).toBe( 4 );
		expect( saved.breakpoints[ 768 ].slidesPerView ).toBe( 2 );
	} );

	test( 'Ticker keeps the row and saves a marquee', async () => {
		await pickType( 'Ticker' );

		const saved = await config();
		expect( saved.marquee ).toEqual( { speed: 4000 } );
		expect( saved.breakpoints[ 1024 ].slidesPerView ).toBe( 4 );
		await expect( sidebar().getByText( 'Show arrows' ) ).toHaveCount( 0 );
	} );

	test( 'a ticker speed preset saves milliseconds', async () => {
		await sidebar().getByRole( 'button', { name: 'Motion', exact: true } ).click();
		await sidebar().getByRole( 'radio', { name: 'Fast', exact: true } ).click();

		expect( ( await config() ).marquee ).toEqual( { speed: 2000 } );
	} );

	test( 'Single goes back to one slide at a time', async () => {
		await pickType( 'Single' );

		const saved = await config();
		expect( saved.marquee ).toBeUndefined();
		expect( saved.breakpoints[ 1024 ].slidesPerView ).toBe( 1 );
	} );

	test( 'a fade keeps one slide on screen', async () => {
		await sidebar()
			.getByRole( 'combobox', { name: 'Transition' } )
			.selectOption( 'fade' );

		const saved = await config();
		expect( saved.effect ).toBe( 'fade' );
		expect( saved.breakpoints[ 1024 ].slidesPerView ).toBe( 1 );
		await expect(
			sidebar().getByRole( 'radio', { name: 'Single', exact: true } ),
		).toBeChecked();
	} );

	test( 'every block stays valid', async () => {
		const invalid = await page.evaluate( () => {
			const editor = window.wp.data.select( 'core/block-editor' );
			return editor
				.getClientIdsWithDescendants()
				.filter( ( id ) => ! editor.getBlock( id ).isValid ).length;
		} );
		expect( invalid ).toBe( 0 );
	} );
} );
