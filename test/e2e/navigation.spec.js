/**
 * Initialisation and the three ways a visitor moves between slides.
 */

const { test, expect } = require( '@playwright/test' );

const {
	READY,
	activeIndex,
	activeSlideText,
	gotoKitchenSink,
	slider,
	slides,
} = require( './support/helpers' );

test.beforeEach( async ( { page } ) => {
	await gotoKitchenSink( page );
} );

test.describe( 'initialisation', () => {
	test( 'every slider on the page initialises exactly once', async ( {
		page,
	} ) => {
		const roots = page.locator( '.glidepress-slider' );
		const ready = page.locator( `.glidepress-slider[${ READY }]` );

		const total = await roots.count();
		expect( total ).toBeGreaterThan( 20 );
		await expect( ready ).toHaveCount( total );

		// Swiper marks its own container on init. One per block root — a second
		// pass over an already-initialised slider would nest another.
		const containers = await page.locator( '.swiper-initialized' ).count();
		expect( containers ).toBe( total );
	} );

	test( 'a re-scan does not initialise anything twice', async ( { page } ) => {
		// Themes that inject content after load are told to fire this event.
		const before = await page.locator( '.swiper-initialized' ).count();

		await page.evaluate( () => {
			document.dispatchEvent(
				new CustomEvent( 'glidepress-slider:refresh' )
			);
		} );
		await page.waitForTimeout( 300 );

		expect( await page.locator( '.swiper-initialized' ).count() ).toBe(
			before
		);
	} );

	test( 'no console errors while the page comes up', async ( { page } ) => {
		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		page.on( 'console', ( message ) => {
			if ( message.type() === 'error' ) {
				errors.push( message.text() );
			}
		} );

		await gotoKitchenSink( page );

		expect( errors ).toEqual( [] );
	} );
} );

test.describe( 'arrows', () => {
	test( 'advance and rewind the slider', async ( { page } ) => {
		const el = slider( page, 'Defaults' );

		expect( await activeIndex( el ) ).toBe( 0 );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeIndex( el ) ).toBe( 1 );

		await el.locator( '.glidepress-slider__prev' ).click();
		await expect.poll( () => activeIndex( el ) ).toBe( 0 );
	} );

	test( 'are not rendered when switched off', async ( { page } ) => {
		const el = slider( page, 'No arrows' );

		await expect( el.locator( '.glidepress-slider__next' ) ).toHaveCount(
			0
		);
		await expect( el.locator( '.glidepress-slider__prev' ) ).toHaveCount(
			0
		);
	} );
} );

test.describe( 'pagination', () => {
	test( 'renders one bullet per slide and jumps to the chosen one', async ( {
		page,
	} ) => {
		const el = slider( page, 'Defaults' );
		const bullets = el.locator(
			'.glidepress-slider__pagination .swiper-pagination-bullet'
		);

		await expect( bullets ).toHaveCount( await slides( el ).count() );

		await bullets.nth( 2 ).click();
		await expect.poll( () => activeIndex( el ) ).toBe( 2 );
	} );

	test( 'renders a fraction counter', async ( { page } ) => {
		const el = slider( page, 'Fraction pagination' );
		const fraction = el.locator( '.glidepress-slider__pagination' );

		await expect( fraction ).toContainText( '1' );
		await expect( fraction ).toContainText( '4' );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect
			.poll( async () => {
				const text = await fraction.textContent();

				return text.replace( /\s/g, '' );
			} )
			.toContain( '2' );
	} );

	test( 'renders a progress bar that fills as it advances', async ( {
		page,
	} ) => {
		const el = slider( page, 'Progress pagination' );
		const fill = el.locator( '.swiper-pagination-progressbar-fill' );

		await expect( fill ).toHaveCount( 1 );

		/**
		 * @return {Promise<number>} The fill's horizontal scale factor.
		 */
		const scale = () =>
			fill.evaluate( ( node ) => {
				const matrix = new DOMMatrixReadOnly(
					getComputedStyle( node ).transform
				);

				return matrix.a;
			} );

		const start = await scale();
		await el.locator( '.glidepress-slider__next' ).click();
		await page.waitForTimeout( 500 );

		expect( await scale() ).toBeGreaterThan( start );
	} );

	test( 'is not rendered when switched off', async ( { page } ) => {
		await expect(
			slider( page, 'No pagination' ).locator(
				'.glidepress-slider__pagination'
			)
		).toHaveCount( 0 );
	} );
} );

test.describe( 'keyboard', () => {
	test( 'arrow keys move the focused slider', async ( { page } ) => {
		const el = slider( page, 'Defaults' );

		// Swiper's keyboard module listens on the document and acts on whichever
		// slider is in the viewport, so scroll this one into view and focus its
		// own control rather than relying on page position alone.
		await el.scrollIntoViewIfNeeded();
		await el.locator( '.glidepress-slider__next' ).focus();

		await page.keyboard.press( 'ArrowRight' );
		await expect.poll( () => activeIndex( el ) ).toBe( 1 );

		await page.keyboard.press( 'ArrowLeft' );
		await expect.poll( () => activeIndex( el ) ).toBe( 0 );
	} );

	test( 'does nothing when keyboard navigation is off', async ( { page } ) => {
		const el = slider( page, 'No interaction' );

		await el.scrollIntoViewIfNeeded();
		await page.waitForTimeout( 200 );

		const before = await activeSlideText( el );
		await page.keyboard.press( 'ArrowRight' );
		await page.waitForTimeout( 400 );

		expect( await activeSlideText( el ) ).toBe( before );
	} );
} );

test.describe( 'grouped stepping', () => {
	test( 'advances a full screenful per step', async ( { page } ) => {
		// At the default 1280px viewport this slider shows 4 per view and steps
		// 4 at a time, so one arrow click must land on slide 5.
		const el = slider( page, 'Grouped stepping' );

		expect( await activeSlideText( el ) ).toBe( 'Slide 1' );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 5' );
	} );

	test( 'steps one at a time when no group is set', async ( { page } ) => {
		const el = slider( page, 'Responsive per view' );

		expect( await activeSlideText( el ) ).toBe( 'Slide 1' );

		await el.locator( '.glidepress-slider__next' ).click();
		await expect.poll( () => activeSlideText( el ) ).toBe( 'Slide 2' );
	} );
} );

test.describe( 'drag and swipe', () => {
	test( 'is disabled when the option is off', async ( { page } ) => {
		const el = slider( page, 'No interaction' );

		const allowed = await el
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.allowTouchMove );

		expect( allowed ).toBe( false );
	} );

	test( 'is enabled by default', async ( { page } ) => {
		const allowed = await slider( page, 'Defaults' )
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.allowTouchMove );

		expect( allowed ).toBe( true );
	} );
} );
