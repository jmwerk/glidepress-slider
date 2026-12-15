/**
 * Editor conveniences that only a real editor can show: the patterns offered
 * on a freshly inserted slider, and the appearance settings in the Styles tab.
 *
 * Works on a new, never-saved page, so it leaves nothing behind.
 */

const { test, expect } = require( '@playwright/test' );

const { ADMIN_STATE } = require( './support/global-setup' );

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
		page = await browser.newPage( {
			storageState: ADMIN_STATE,
			viewport: { width: 1400, height: 1000 },
		} );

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
		).toContainText( [ 'Arrows', 'Position indicator' ] );
		await expect(
			sidebar.getByRole( 'button', { name: 'Arrows options' } ),
		).toBeVisible();
	} );

	test( 'a palette swatch is stored as its preset', async () => {
		const sidebar = page.locator( '.interface-complementary-area' );
		const swatch = sidebar
			.getByRole( 'listbox', { name: 'Arrow color' } )
			.getByRole( 'option', { name: 'Contrast' } );
		await swatch.click();

		const arrowColor = () =>
			page.evaluate(
				() =>
					window.wp.data
						.select( 'core/block-editor' )
						.getBlocks()
						.find( ( block ) => block.name === 'glidepress/slider' )
						.attributes.arrowColor,
			);
		expect( await arrowColor() ).toBe( 'var(--wp--preset--color--contrast)' );
		// Read back through the palette, so the swatch shows as chosen.
		await expect( swatch ).toHaveAttribute( 'aria-selected', 'true' );
	} );

	test( 'a fresh slider can start from a pattern', async () => {
		const toggle = page.getByRole( 'button', { name: 'Start from a pattern' } );
		await expect( toggle.first() ).toBeVisible();

		await toggle.first().click();
		const chooser = page.getByRole( 'dialog', { name: 'Start from a pattern' } );
		await chooser.getByRole( 'option', { name: 'Card carousel' } ).click();
		await expect( chooser ).toHaveCount( 0 );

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

	test( 'the inserter offers a ticker that names itself', async () => {
		const ticker = await page.evaluate( () => {
			const { select } = window.wp.data;
			const variation = select( 'core/blocks' )
				.getBlockVariations( 'glidepress/slider', 'inserter' )
				.find( ( { name } ) => name === 'ticker' );
			const block = window.wp.blocks.createBlock(
				'glidepress/slider',
				variation.attributes,
				window.wp.blocks.createBlocksFromInnerBlocksTemplate( [
					[ 'glidepress/slide' ],
					[ 'glidepress/slide' ],
				] ),
			);
			return {
				active: select( 'core/blocks' ).getActiveBlockVariation(
					'glidepress/slider',
					block.attributes,
				)?.title,
				valid: window.wp.blocks
					.parse( window.wp.blocks.serialize( block ) )
					.every( ( parsed ) => parsed.isValid ),
			};
		} );

		expect( ticker ).toEqual( { active: 'Ticker', valid: true } );
	} );

	test( 'every slide layout adds a valid slide', async () => {
		await page.evaluate( () => {
			const { createBlock } = window.wp.blocks;
			const editor = window.wp.data.dispatch( 'core/block-editor' );
			const slider = createBlock( 'glidepress/slider', {}, [
				createBlock( 'glidepress/slide', {}, [
					createBlock( 'core/paragraph', { content: 'First' } ),
				] ),
			] );
			editor.resetBlocks( [ slider ] );
			editor.selectBlock( slider.clientId );
		} );
		const sidebar = page.locator( '.interface-complementary-area' );
		if ( ! ( await sidebar.isVisible().catch( () => false ) ) ) {
			await page.getByRole( 'button', { name: 'Settings', exact: true } ).first().click();
		}
		await sidebar.getByRole( 'tab', { name: 'Settings' } ).click().catch( () => {} );
		const layouts = [ 'Image and text', 'Heading, text and button', 'Quote', 'Text only' ];
		for ( const layout of layouts ) {
			// Reselecting the slider closes the panel again.
			const menu = sidebar.getByRole( 'button', { name: 'Add a slide with a layout' } );
			if ( ! ( await menu.isVisible().catch( () => false ) ) ) {
				await sidebar.getByRole( 'button', { name: /^Slides \(/ } ).click();
			}
			await menu.click();
			await page.getByRole( 'menuitem', { name: layout } ).click();
			// Adding selects the new slide; come back to the slider for the next.
			await page.evaluate( () => {
				const store = window.wp.data.select( 'core/block-editor' );
				window.wp.data
					.dispatch( 'core/block-editor' )
					.selectBlock( store.getBlocks()[ 0 ].clientId );
			} );
		}

		const result = await page.evaluate( () => {
			const [ slider ] = window.wp.data.select( 'core/block-editor' ).getBlocks();
			const reparsed = window.wp.blocks.parse( window.wp.blocks.serialize( slider ) );
			const flat = ( blocks ) => blocks.flatMap( ( b ) => [ b, ...flat( b.innerBlocks ) ] );
			return {
				slides: slider.innerBlocks.length,
				names: slider.innerBlocks.map( ( slide ) =>
					slide.innerBlocks.map( ( inner ) => inner.name ).join( '+' ),
				),
				valid: flat( reparsed ).every( ( b ) => b.isValid ),
			};
		} );

		expect( result.slides ).toBe( 5 );
		expect( result.names ).toEqual(
			expect.arrayContaining( [
				'core/heading+core/paragraph+core/buttons',
				'core/quote',
				'core/paragraph',
			] ),
		);
		expect( result.valid ).toBe( true );
	} );

	test( 'images picked in the Media Library become slides', async () => {
		// A slider of its own: the pattern the last test chose locks its toolbar to content.
		await page.evaluate( () => {
			const { createBlock } = window.wp.blocks;
			const editor = window.wp.data.dispatch( 'core/block-editor' );
			const slider = createBlock( 'glidepress/slider', {}, [
				createBlock( 'glidepress/slide', {}, [
					createBlock( 'core/paragraph', { content: 'Kept' } ),
				] ),
			] );
			editor.resetBlocks( [ slider ] );
			editor.selectBlock( slider.clientId );
		} );
		const [ before ] = await sliders();

		// Its own two images: a fresh site, as in CI, has none in its library.
		const ids = await page.evaluate( async () => {
			const png = await ( await fetch( '/wp-includes/images/w-logo-blue.png' ) ).blob();
			const upload = ( name ) => {
				const body = new window.FormData();
				body.append( 'file', png, name );
				return window.wp.apiFetch( { path: '/wp/v2/media', method: 'POST', body } );
			};
			return [ ( await upload( 'slide-a.png' ) ).id, ( await upload( 'slide-b.png' ) ).id ];
		} );

		try {
			await page.getByRole( 'button', { name: 'Add slides from images' } ).click();
			const modal = page.locator( '.media-modal' );
			await modal.getByRole( 'tab', { name: 'Media Library' } ).click();
			await modal.locator( `.attachment[data-id="${ ids[ 0 ] }"]` ).click();
			await modal
				.locator( `.attachment[data-id="${ ids[ 1 ] }"]` )
				.click( { modifiers: [ 'ControlOrMeta' ] } );
			await modal.getByRole( 'button', { name: 'Select', exact: true } ).click();
		} finally {
			await page.evaluate( ( toDelete ) =>
				Promise.all(
					toDelete.map( ( id ) =>
						window.wp.apiFetch( {
							path: `/wp/v2/media/${ id }?force=true`,
							method: 'DELETE',
						} ),
					),
				),
			ids );
		}

		// The slider already has content, so the new slides join its end.
		const added = await page.evaluate( ( clientId ) =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks( clientId )
				.slice( -2 )
				.map( ( block ) => Boolean( block.attributes.style?.background?.backgroundImage?.id ) ),
		before.clientId );
		const [ after ] = await sliders();

		expect( after.slides ).toBe( before.slides + 2 );
		expect( added ).toEqual( [ true, true ] );
		expect( after.isValid ).toBe( true );
	} );

	test( 'a slide of an autoplaying slider can stay on screen for its own time', async () => {
		const [ { clientId } ] = await sliders();
		const slideId = await page.evaluate( ( id ) => {
			const { select, dispatch } = window.wp.data;
			const slide = select( 'core/block-editor' ).getBlocks( id )[ 0 ];
			dispatch( 'core/block-editor' ).updateBlockAttributes( id, {
				autoplay: true,
				autoplayDelay: 4000,
				marquee: false,
			} );
			dispatch( 'core/block-editor' ).selectBlock( slide.clientId );
			return slide.clientId;
		}, clientId );
		const sidebar = page.getByRole( 'region', { name: 'Editor settings' } );
		const own = sidebar.getByRole( 'checkbox', { name: 'Own autoplay time' } );

		await expect( sidebar.getByText( 'Stays as long as the other slides: 4 seconds.' ) ).toBeVisible();
		await own.click();

		// It starts from the slider's time, ready to be moved.
		await expect( sidebar.getByRole( 'spinbutton', { name: 'Seconds on screen' } ) ).toHaveValue( '4' );
		expect(
			await page.evaluate(
				( id ) => window.wp.data.select( 'core/block-editor' ).getBlockAttributes( id ).autoplayDelay,
				slideId,
			),
		).toBe( 4000 );

		// A ticker never stops on a slide, so the setting goes.
		await page.evaluate(
			( id ) =>
				window.wp.data.dispatch( 'core/block-editor' ).updateBlockAttributes( id, { marquee: true } ),
			clientId,
		);
		await expect( own ).toHaveCount( 0 );
	} );
} );
