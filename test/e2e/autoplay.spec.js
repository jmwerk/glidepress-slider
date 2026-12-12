/**
 * Autoplay, its pause control, and the reduced-motion preference.
 *
 * WCAG 2.2.2 requires a visible mechanism to stop moving content, and the four
 * signals that can suspend autoplay — reduced motion, an explicit pause,
 * pause-on-hover and the slider being scrolled off screen — feed one sync so
 * they cannot fight each other. The cases worth testing are the interactions:
 * leaving a hover, or scrolling back to a slider, must not restart autoplay for
 * someone who explicitly paused it, or who prefers reduced motion.
 */

const { test, expect } = require( '@playwright/test' );

const {
	activeSlideText,
	gotoKitchenSink,
	slider,
} = require( './support/helpers' );

/** The 'Autoplay' fixture advances every 2.5s. */
const DELAY = 2500;

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<boolean>} Whether Swiper's autoplay is currently running.
 */
function isRunning( sliderEl ) {
	return sliderEl
		.locator( '.swiper' )
		.evaluate( ( node ) => node.swiper?.autoplay?.running === true );
}

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<boolean>} Whether it sits entirely outside the viewport.
 */
function isOffScreen( sliderEl ) {
	return sliderEl.evaluate( ( node ) => {
		const rect = node.getBoundingClientRect();

		return rect.bottom <= 0 || rect.top >= window.innerHeight;
	} );
}

test.describe( 'autoplay', () => {
	test.beforeEach( async ( { page } ) => {
		await gotoKitchenSink( page );
	} );

	test( 'advances on its own', async ( { page } ) => {
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		const first = await activeSlideText( el );

		await expect
			.poll( () => activeSlideText( el ), { timeout: DELAY * 3 } )
			.not.toBe( first );
	} );

	test( 'holds each slide for its own time', async ( { page } ) => {
		// 1s, then the slider's 3s, then 6s, then round to 1s again.
		test.setTimeout( 30_000 );

		const el = slider( page, 'Autoplay slide times' );
		await el.scrollIntoViewIfNeeded();
		// Pause-on-hover would hold it wherever the scroll left the pointer.
		await page.mouse.move( 0, 0 );
		await expect( el ).toHaveAttribute( 'data-glidepress-slider-ready', 'true' );

		await el.evaluate( ( node ) => {
			window.landings = [];
			node.addEventListener( 'glidepress-slider:change', ( event ) =>
				window.landings.push( { index: event.detail.index, at: performance.now() } ),
			);
		} );
		await page.waitForFunction( () => window.landings.length >= 4, null, {
			timeout: 20_000,
		} );

		// Each gap is how long the slide landed on before it stayed.
		const held = await page.evaluate( () =>
			window.landings.slice( 1, 4 ).map( ( { at }, i ) => ( {
				index: window.landings[ i ].index,
				ms: at - window.landings[ i ].at,
			} ) ),
		);
		const byIndex = Object.fromEntries( held.map( ( { index, ms } ) => [ index, ms ] ) );

		expect( Object.keys( byIndex ).sort() ).toEqual( [ '0', '1', '2' ] );
		expect( byIndex[ 0 ] ).toBeGreaterThan( 700 );
		expect( byIndex[ 0 ] ).toBeLessThan( 2000 );
		expect( byIndex[ 1 ] ).toBeGreaterThan( 2500 );
		expect( byIndex[ 1 ] ).toBeLessThan( 4000 );
		expect( byIndex[ 2 ] ).toBeGreaterThan( 5500 );
		expect( byIndex[ 2 ] ).toBeLessThan( 7500 );
	} );

	test( 'fills a countdown that freezes while held', async ( { page } ) => {
		const el = slider( page, 'Autoplay countdown' );
		await el.scrollIntoViewIfNeeded();
		await page.mouse.move( 0, 0 );
		await expect( el ).toHaveAttribute( 'data-glidepress-slider-ready', 'true' );

		const bar = el.locator( '> .glidepress-slider__countdown' );
		await expect( bar ).toHaveAttribute( 'aria-hidden', 'true' );
		// Its sheet loads only for a slider that shows one.
		await expect( bar ).toHaveCSS( 'position', 'absolute' );

		const elapsed = () =>
			bar.evaluate( ( node ) => Number( node.style.getPropertyValue( '--gp-countdown' ) || 0 ) );
		await expect.poll( elapsed ).toBeGreaterThan( 0.2 );

		await el.locator( '.glidepress-slider__autoplay-toggle' ).click();
		await expect.poll( () => isRunning( el ) ).toBe( false );
		const held = await elapsed();
		await page.waitForTimeout( 1000 );
		expect( await elapsed() ).toBe( held );
	} );

	test( 'leaves the countdown out where it is not asked for', async ( { page } ) => {
		await expect( slider( page, 'Autoplay' ).locator( '.glidepress-slider__countdown' ) ).toHaveCount(
			0,
		);
	} );

	test( 'renders a pause button that stops and restarts it', async ( {
		page,
	} ) => {
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		// Rendered at runtime rather than saved, so sliders published before
		// 2.3.0 gain it without a re-save.
		const button = el.locator( '.glidepress-slider__autoplay-toggle' );
		await expect( button ).toHaveCount( 1 );
		await expect( button ).toHaveAttribute(
			'aria-label',
			'Pause slideshow',
		);
		// Rotating slides are not announced; held ones are (APG carousel).
		const wrapper = el.locator( '> .swiper > .swiper-wrapper' );
		await expect( wrapper ).toHaveAttribute( 'aria-live', 'off' );

		await button.click();
		await expect( button ).toHaveAttribute( 'aria-label', 'Play slideshow' );
		await expect.poll( () => isRunning( el ) ).toBe( false );
		await expect( wrapper ).toHaveAttribute( 'aria-live', 'polite' );

		// Paused means paused: it must still be on the same slide after a full
		// delay has passed.
		const paused = await activeSlideText( el );
		await page.waitForTimeout( DELAY + 800 );
		expect( await activeSlideText( el ) ).toBe( paused );

		await button.click();
		await expect( button ).toHaveAttribute(
			'aria-label',
			'Pause slideshow',
		);

		// Clicking leaves the pointer on the button, which is inside the block
		// root — so hover-pause is legitimately still holding autoplay. It only
		// resumes once the pointer actually leaves.
		expect( await isRunning( el ) ).toBe( false );
		await page.mouse.move( 0, 0 );
		await expect.poll( () => isRunning( el ) ).toBe( true );
		await expect( wrapper ).toHaveAttribute( 'aria-live', 'off' );
	} );

	test( 'pauses while hovered and resumes on leave', async ( { page } ) => {
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		await el.hover();
		await expect.poll( () => isRunning( el ) ).toBe( false );

		// Away from any slider, so the pointer cannot land on another one.
		await page.mouse.move( 0, 0 );
		await expect.poll( () => isRunning( el ) ).toBe( true );
	} );

	test( 'hovering an arrow pauses too', async ( { page } ) => {
		// Swiper's own pauseOnMouseEnter only watches the inner viewport, while
		// the arrows render outside it — hovering one would not pause, and
		// moving from a slide onto an arrow would resume mid-hover. The
		// listener is on the block root for exactly this reason.
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		await el.locator( '.glidepress-slider__next' ).hover();
		await expect.poll( () => isRunning( el ) ).toBe( false );
	} );

	test( 'stops while keyboard focus is inside and offers play', async ( {
		page,
	} ) => {
		// APG carousel pattern. Entered by a real Tab so the focus is keyboard
		// focus — a mouse click on a control deliberately does not stop it.
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();
		await page.mouse.move( 0, 0 );
		await expect.poll( () => isRunning( el ) ).toBe( true );

		await el.evaluate( ( node ) => {
			const before = document.createElement( 'button' );
			before.id = 'before-autoplay';
			node.before( before );
		} );
		await page.locator( '#before-autoplay' ).focus();
		await page.keyboard.press( 'Tab' );

		await expect.poll( () => isRunning( el ) ).toBe( false );
		const toggle = el.locator( '.glidepress-slider__autoplay-toggle' );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Play slideshow' );

		await page.keyboard.press( 'Shift+Tab' );
		await expect.poll( () => isRunning( el ) ).toBe( true );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Pause slideshow' );
	} );

	for ( const label of [ 'Autoplay', 'Marquee' ] ) {
		test( `the first Tab into the slider reaches the pause button (${ label })`, async ( {
			page,
		} ) => {
			// APG carousel pattern: the rotation control comes before the slides.
			const el = slider( page, label );
			await el.scrollIntoViewIfNeeded();
			await el.evaluate( ( node ) => {
				const before = document.createElement( 'button' );
				before.id = 'before-slider';
				node.before( before );
			} );
			await page.locator( '#before-slider' ).focus();

			await page.keyboard.press( 'Tab' );
			await expect(
				el.locator( '> .glidepress-slider__autoplay-toggle' ),
			).toBeFocused();
		} );
	}

	test( 'play from the keyboard runs with focus still inside', async ( {
		page,
	} ) => {
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();
		await page.mouse.move( 0, 0 );

		const toggle = el.locator( '.glidepress-slider__autoplay-toggle' );
		await toggle.focus();
		await expect.poll( () => isRunning( el ) ).toBe( false );

		await page.keyboard.press( 'Enter' );
		await expect.poll( () => isRunning( el ) ).toBe( true );
	} );

	test( 'pauses while scrolled off screen and resumes on the way back', async ( {
		page,
	} ) => {
		// A slideshow that advances where nobody is looking leaves a visitor who
		// scrolls back to it somewhere other than where they left it, having
		// silently skipped whatever went by in between.
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();
		await expect.poll( () => isRunning( el ) ).toBe( true );

		await page.evaluate( () => window.scrollTo( 0, 0 ) );

		// Guards the fixture's position on the page: everything below says
		// nothing if that scroll left the slider still in view.
		expect( await isOffScreen( el ) ).toBe( true );
		await expect.poll( () => isRunning( el ) ).toBe( false );

		// And stopped means stopped — still the same slide a full delay later.
		const parked = await activeSlideText( el );
		await page.waitForTimeout( DELAY + 800 );
		expect( await activeSlideText( el ) ).toBe( parked );

		await el.scrollIntoViewIfNeeded();
		await expect.poll( () => isRunning( el ) ).toBe( true );
	} );

	test( 'scrolling back does not restart an explicitly paused slider', async ( {
		page,
	} ) => {
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		await el.locator( '.glidepress-slider__autoplay-toggle' ).click();
		await expect.poll( () => isRunning( el ) ).toBe( false );

		await page.evaluate( () => window.scrollTo( 0, 0 ) );
		expect( await isOffScreen( el ) ).toBe( true );

		await el.scrollIntoViewIfNeeded();
		await page.mouse.move( 0, 0 );
		await page.waitForTimeout( 400 );

		expect( await isRunning( el ) ).toBe( false );
	} );

	test( 'leaving a hover does not restart an explicitly paused slider', async ( {
		page,
	} ) => {
		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		await el.locator( '.glidepress-slider__autoplay-toggle' ).click();
		await expect.poll( () => isRunning( el ) ).toBe( false );

		await el.hover();
		await page.mouse.move( 0, 0 );
		await page.waitForTimeout( 400 );

		expect( await isRunning( el ) ).toBe( false );
	} );

	test( 'omits the pause button when the option is off', async ( { page } ) => {
		const el = slider( page, 'Autoplay bare' );

		await expect(
			el.locator( '.glidepress-slider__autoplay-toggle' ),
		).toHaveCount( 0 );
	} );

	test( 'does not pause on hover when that option is off', async ( {
		page,
	} ) => {
		const el = slider( page, 'Autoplay bare' );
		await el.scrollIntoViewIfNeeded();

		await el.hover();
		await page.waitForTimeout( 400 );

		expect( await isRunning( el ) ).toBe( true );
	} );

	test( 'a slider without autoplay has none running', async ( { page } ) => {
		expect( await isRunning( slider( page, 'Defaults' ) ) ).toBe( false );
	} );
} );

test.describe( 'reduced motion', () => {
	// Emulated per page rather than via `test.use({ reducedMotion })`, which the
	// project's device preset overrides. It has to be set before navigation:
	// view.js reads the preference at init to decide whether autoplay starts at
	// all and what the manual transition speed should be.
	test.beforeEach( async ( { page } ) => {
		await page.emulateMedia( { reducedMotion: 'reduce' } );
	} );

	test( 'autoplay never starts', async ( { page } ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Autoplay' );
		await el.scrollIntoViewIfNeeded();

		expect( await isRunning( el ) ).toBe( false );

		const first = await activeSlideText( el );
		await page.waitForTimeout( DELAY + 800 );
		expect( await activeSlideText( el ) ).toBe( first );
	} );

	test( 'the pause button shows the play state', async ( { page } ) => {
		await gotoKitchenSink( page );

		// Reduced motion is a stopped state the visitor cannot override, so the
		// button reports "play" rather than offering to pause a still slider.
		await expect(
			slider( page, 'Autoplay' ).locator(
				'.glidepress-slider__autoplay-toggle',
			),
		).toHaveAttribute( 'aria-label', 'Play slideshow' );
	} );

	test( 'manual transitions collapse to a near-instant jump', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		// Collapsed to 1ms rather than 0 so Swiper still runs its transition
		// lifecycle; flip and creative animate in 3D and have to jump.
		const speed = await slider( page, 'Defaults' )
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.speed );

		expect( speed ).toBe( 1 );
	} );

	test( 'an opted-in slider keeps advancing, fading between slides', async ( {
		page,
	} ) => {
		await gotoKitchenSink( page );

		const el = slider( page, 'Autoplay reduced motion' );
		await el.scrollIntoViewIfNeeded();
		// Pause-on-hover would hold it wherever the scroll left the pointer.
		await page.mouse.move( 0, 0 );
		const first = await activeSlideText( el );

		// The viewport dims to nothing mid-change rather than anything moving.
		// Checked every frame: the dimmed moment is shorter than a poll interval.
		await page.waitForFunction(
			( node ) => node.style.opacity === '0',
			await el.locator( ':scope > .swiper' ).elementHandle(),
			{ polling: 'raf', timeout: ( DELAY * 2 ) + 2000 },
		);
		await expect
			.poll( () => activeSlideText( el ), { timeout: 2000 } )
			.not.toBe( first );
	} );

	test( 'a normal-motion visitor keeps the configured speed', async ( {
		page,
	} ) => {
		// Overrides this describe's beforeEach, so the pair of assertions makes
		// the point: 1ms is the reduced-motion response, not the default.
		await page.emulateMedia( { reducedMotion: 'no-preference' } );
		await gotoKitchenSink( page );

		const speed = await slider( page, 'Defaults' )
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper?.params?.speed );

		expect( speed ).toBe( 300 );
	} );
} );

test.describe( 'pause button layout', () => {
	/**
	 * Squeeze the 'Autoplay' slider to a given slide height.
	 *
	 * @param {import('@playwright/test').Page} page
	 * @param {number}                          height Slide height in px.
	 * @return {Promise<import('@playwright/test').Locator>} The slider.
	 */
	async function squeezed( page, height ) {
		await gotoKitchenSink( page );
		await page.addStyleTag( {
			content: `.glidepress-slider[aria-label="Autoplay"] .swiper-slide {
				height: ${ height }px !important;
				min-height: 0 !important;
			}`,
		} );
		const sliderEl = slider( page, 'Autoplay' );
		await sliderEl.scrollIntoViewIfNeeded();
		await sliderEl.locator( '.swiper' ).evaluate( ( node ) => node.swiper.update() );
		return sliderEl;
	}

	const box = ( locator ) => locator.boundingBox();
	const overlaps = ( a, b ) =>
		a.x < b.x + b.width &&
		b.x < a.x + a.width &&
		a.y < b.y + b.height &&
		b.y < a.y + a.height;

	for ( const placement of [ 'inset', 'overlay' ] ) {
		test( `clears the next arrow on a short slider (${ placement })`, async ( {
			page,
		} ) => {
			const sliderEl = await squeezed( page, 130 );
			await sliderEl.evaluate( ( node, value ) => {
				node.classList.remove( 'glidepress-slider--arrows-inset' );
				node.classList.add( `glidepress-slider--arrows-${ value }` );
			}, placement );

			const toggle = await box(
				sliderEl.locator( '> .glidepress-slider__autoplay-toggle' ),
			);
			const next = await box( sliderEl.locator( '> .glidepress-slider__next' ) );
			const root = await box( sliderEl );

			expect( overlaps( toggle, next ) ).toBe( false );
			// Lifted, but still inside the slider.
			expect( next.y ).toBeGreaterThanOrEqual( root.y );
		} );
	}

	test( 'leaves the arrows centred when there is room', async ( { page } ) => {
		const sliderEl = await squeezed( page, 400 );
		const next = await box( sliderEl.locator( '> .glidepress-slider__next' ) );
		const root = await box( sliderEl );

		expect(
			Math.abs( next.y + ( next.height / 2 ) - ( root.y + ( root.height / 2 ) ) ),
		).toBeLessThan( 1 );
	} );
} );
