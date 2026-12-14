/**
 * Centred slides, free scrolling and trackpad paging.
 *
 * What a visitor sees and feels: the current slide in the middle from the first
 * paint, a centred peeking loop that keeps both gutters filled, a swipe that can
 * rest between slides, and a wheel that pages sideways without ever holding the
 * page's own scroll.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, realIndex, slider } = require( './support/helpers' );

test.use( { viewport: { width: 1280, height: 900 } } );

/**
 * How far the active slide's centre sits from the viewport's, in px.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} Distance, signed.
 */
function activeOffCentre( sliderEl ) {
	return sliderEl.evaluate( ( el ) => {
		const viewport = el.querySelector( ':scope > .swiper' );
		const active = viewport.querySelector(
			':scope > .swiper-wrapper > .swiper-slide-active',
		);
		const v = viewport.getBoundingClientRect();
		const a = active.getBoundingClientRect();
		return a.left + ( a.width / 2 ) - ( v.left + ( v.width / 2 ) );
	} );
}

test( 'centred slides open with the first slide in the middle, before and after Swiper builds', async ( {
	page,
} ) => {
	// Without the script: the stylesheet alone has to put slide 1 in the middle.
	await page.route( /\/blocks\/slider\/view\.js/, ( route ) => route.abort() );
	await page.goto( '/slider-kitchen-sink/' );
	const el = slider( page, 'Centred' );
	await el.scrollIntoViewIfNeeded();
	const prebuilt = await el.evaluate( ( node ) => {
		const viewport = node.querySelector( ':scope > .swiper' );
		const first = viewport.querySelector( '.swiper-slide' ).getBoundingClientRect();
		const v = viewport.getBoundingClientRect();
		return first.left + ( first.width / 2 ) - ( v.left + ( v.width / 2 ) );
	} );
	expect( Math.abs( prebuilt ) ).toBeLessThan( 2 );

	await page.unroute( /\/blocks\/slider\/view\.js/ );
	await gotoKitchenSink( page );
	await el.scrollIntoViewIfNeeded();
	expect( Math.abs( await activeOffCentre( el ) ) ).toBeLessThan( 2 );

	await el.locator( ':scope > .glidepress-slider__next' ).click();
	await expect.poll( () => realIndex( el ) ).toBe( 1 );
	await expect.poll( async () => Math.abs( await activeOffCentre( el ) ) ).toBeLessThan( 2 );
} );

for ( const [ width, perView ] of [ [ 1280, 3 ], [ 800, 2 ] ] ) {
	test( `a centred peeking loop keeps slides either side on every move, ${ perView } per view`, async ( { page } ) => {
		await page.setViewportSize( { width, height: 900 } );
		await gotoKitchenSink( page );
		const el = slider( page, 'Centred peek loop' );
		await el.scrollIntoViewIfNeeded();

		const sides = () =>
			el.evaluate( ( node ) => {
			// The gutters are the viewport's own padding bands (see layout.spec.js).
				const viewport = node.querySelector( ':scope > .swiper' );
				const v = viewport.getBoundingClientRect();
				const style = getComputedStyle( viewport );
				const inner = {
					left: v.left + parseFloat( style.paddingLeft ),
					right: v.right - parseFloat( style.paddingRight ),
				};
				const rects = [
					...viewport.querySelectorAll( ':scope > .swiper-wrapper > .swiper-slide' ),
				].map( ( slide ) => slide.getBoundingClientRect() );
				return {
					left: rects.some( ( r ) => r.left < inner.left && r.right > v.left ),
					right: rects.some( ( r ) => r.right > inner.right && r.left < v.right ),
					moving: Boolean( viewport.swiper.animating ),
				};
			} );

		await expect( el.locator( '.swiper-pagination-bullet' ) ).toHaveCount( 8 );

		for ( const direction of [ 'next', 'next', 'next', 'prev', 'prev', 'prev', 'prev' ] ) {
			await el.locator( `:scope > .glidepress-slider__${ direction }` ).click();
			await expect
				.poll( sides )
				.toEqual( { left: true, right: true, moving: false } );
			expect( Math.abs( await activeOffCentre( el ) ) ).toBeLessThan( 2 );
		}
	} );
}

// Wider screens repeat the slides (track.js), which rebuilds the loop under Swiper.
for ( const width of [ 1280, 2400 ] ) {
	test( `a centred peeking loop opens on its first slide, ${ width }px wide`, async ( { page } ) => {
		await page.setViewportSize( { width, height: 900 } );
		await page.addInitScript( () => {
			window.gpChanges = 0;
			document.addEventListener( 'glidepress-slider:change', ( event ) => {
				if ( event.target.matches( '[aria-label="Centred peek loop"]' ) ) {
					window.gpChanges++;
				}
			} );
		} );
		await gotoKitchenSink( page );
		const el = slider( page, 'Centred peek loop' );
		await el.scrollIntoViewIfNeeded();

		expect( await realIndex( el ) ).toBe( 0 );
		expect( Math.abs( await activeOffCentre( el ) ) ).toBeLessThan( 2 );
		await expect( el.locator( '.swiper-pagination-bullet' ).first() ).toHaveClass(
			/swiper-pagination-bullet-active/,
		);
		expect( await page.evaluate( () => window.gpChanges ) ).toBe( 0 );
	} );
}

test( 'free scrolling lets a drag come to rest between slides', async ( { page } ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Free scrolling' );
	await el.scrollIntoViewIfNeeded();
	const viewport = el.locator( ':scope > .swiper' );

	await expect
		.poll( () => viewport.evaluate( ( node ) => Boolean( node.swiper.freeMode ) ) )
		.toBe( true );

	const box = await viewport.boundingBox();
	const y = box.y + ( box.height / 2 );
	// A slow drag of a third of a slide: no momentum, so it stays where it was let go.
	await page.mouse.move( box.x + ( box.width / 2 ), y );
	await page.mouse.down();
	await page.mouse.move( box.x + ( box.width / 2 ) - 140, y, { steps: 20 } );
	await page.waitForTimeout( 300 );
	await page.mouse.up();

	const rest = () =>
		viewport.evaluate( ( node ) => ( {
			translate: node.swiper.translate,
			snaps: node.swiper.snapGrid,
			moving: node.swiper.animating,
		} ) );
	await expect.poll( async () => ( await rest() ).moving ).toBe( false );
	const { translate, snaps } = await rest();
	expect( translate ).toBeLessThan( -50 );
	expect( snaps.some( ( snap ) => Math.abs( -snap - translate ) < 2 ) ).toBe( false );
} );

test( 'a sideways wheel pages the slider; an upright one scrolls the page', async ( { page } ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Trackpad paging' );
	await el.scrollIntoViewIfNeeded();
	const viewport = el.locator( ':scope > .swiper' );
	await expect
		.poll( () => viewport.evaluate( ( node ) => Boolean( node.swiper.mousewheel ) ) )
		.toBe( true );

	const box = await viewport.boundingBox();
	await page.mouse.move( box.x + ( box.width / 2 ), box.y + ( box.height / 2 ) );

	await page.mouse.wheel( 120, 0 );
	await expect.poll( () => realIndex( el ) ).toBe( 1 );

	const before = await page.evaluate( () => window.scrollY );
	await page.mouse.wheel( 0, 300 );
	await expect.poll( () => page.evaluate( () => window.scrollY ) ).toBeGreaterThan( before );
	expect( await realIndex( el ) ).toBe( 1 );
} );

test( 'the wheel hands the page back at either end of a slider that does not loop', async ( {
	page,
} ) => {
	await gotoKitchenSink( page );
	const el = slider( page, 'Trackpad paging' );
	await el.scrollIntoViewIfNeeded();
	const viewport = el.locator( ':scope > .swiper' );
	await expect
		.poll( () => viewport.evaluate( ( node ) => Boolean( node.swiper.mousewheel ) ) )
		.toBe( true );

	// At the first slide a backwards swipe is not the slider's, so it must not be held.
	const held = await viewport.evaluate( ( node ) => {
		const event = new WheelEvent( 'wheel', { deltaX: -120, bubbles: true, cancelable: true } );
		node.dispatchEvent( event );
		return event.defaultPrevented;
	} );
	expect( held ).toBe( false );
	expect( await realIndex( el ) ).toBe( 0 );
} );
