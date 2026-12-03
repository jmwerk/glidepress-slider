/**
 * Video in slides: a video holds autoplay while it plays, stops when its slide
 * leaves, and can be scrubbed without swiping the slide away.
 *
 * The kitchen sink cannot host a video file (no external requests, and kses
 * strips data: URIs), so a `<video controls>` playing a canvas stream is put
 * into the 'Autoplay' slider's second slide after it builds.
 */

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<void>} Resolves once the video is in slide 2 (real index 1).
 */
function addVideo( sliderEl ) {
	return sliderEl.evaluate( ( node ) => {
		const canvas = document.createElement( 'canvas' );
		canvas.width = 160;
		canvas.height = 90;
		const ctx = canvas.getContext( '2d' );
		let hue = 0;
		window.setInterval( () => {
			hue = ( hue + 10 ) % 360;
			ctx.fillStyle = `hsl(${ hue } 70% 50%)`;
			ctx.fillRect( 0, 0, 160, 90 );
		}, 50 );

		const video = document.createElement( 'video' );
		video.controls = true;
		video.muted = true; // Lets play() run without a user gesture.
		video.style.cssText = 'display:block;width:320px;height:180px';
		video.srcObject = canvas.captureStream( 20 );

		const slide = [ ...node.querySelectorAll( '.swiper-slide' ) ].find(
			( el ) => el.getAttribute( 'data-swiper-slide-index' ) === '1',
		);
		slide.append( video );
	} );
}

const swiperState = ( sliderEl ) =>
	sliderEl.locator( '.swiper' ).evaluate( ( node ) => ( {
		realIndex: node.swiper.realIndex,
		running: node.swiper.autoplay.running,
		paused: node.querySelector( 'video' ).paused,
	} ) );

test.describe( 'video slides', () => {
	test.beforeEach( async ( { page } ) => {
		await gotoKitchenSink( page );
		const sliderEl = slider( page, 'Autoplay' );
		await sliderEl.scrollIntoViewIfNeeded();
		await addVideo( sliderEl );
		await sliderEl
			.locator( '.swiper' )
			.evaluate( ( node ) => node.swiper.slideToLoop( 1, 0 ) );
	} );

	test( 'hold autoplay while playing and pause when their slide leaves', async ( {
		page,
	} ) => {
		const sliderEl = slider( page, 'Autoplay' );
		const toggle = sliderEl.locator( '> .glidepress-slider__autoplay-toggle' );

		await sliderEl.locator( 'video' ).evaluate( ( video ) => video.play() );

		await expect
			.poll( () => swiperState( sliderEl ) )
			.toMatchObject( { realIndex: 1, running: false, paused: false } );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Play slideshow' );

		// Longer than the 2.5s delay: autoplay must not have moved on.
		await page.waitForTimeout( 3000 );
		expect( ( await swiperState( sliderEl ) ).realIndex ).toBe( 1 );

		await sliderEl.locator( '> .glidepress-slider__next' ).click();

		await expect
			.poll( () => swiperState( sliderEl ) )
			.toMatchObject( { realIndex: 2, running: true, paused: true } );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Pause slideshow' );
	} );

	test( 'resume autoplay when the video ends or is paused', async ( { page } ) => {
		const sliderEl = slider( page, 'Autoplay' );
		const video = sliderEl.locator( 'video' );

		await video.evaluate( ( el ) => el.play() );
		await expect
			.poll( () => swiperState( sliderEl ) )
			.toMatchObject( { running: false } );

		await video.evaluate( ( el ) => el.pause() );
		await expect
			.poll( () => swiperState( sliderEl ) )
			.toMatchObject( { running: true } );
	} );

	test( 'can be scrubbed by touch without swiping the slide away', async ( { page } ) => {
		const sliderEl = slider( page, 'Autoplay' );
		await sliderEl.locator( 'video' ).evaluate( ( el ) => el.play() );

		// A touch-type pointer stream: a mouse drag on a <video> starts the browser's own
		// media drag instead, which cancels the stream before Swiper sees a swipe.
		await sliderEl.locator( 'video' ).evaluate( ( video ) => {
			const rect = video.getBoundingClientRect();
			const y = rect.top + ( rect.height / 2 );
			const fire = ( type, x, target ) =>
				target.dispatchEvent(
					new window.PointerEvent( type, {
						bubbles: true,
						cancelable: true,
						composed: true,
						pointerId: 7,
						pointerType: 'touch',
						isPrimary: true,
						clientX: x,
						clientY: y,
					} ),
				);

			fire( 'pointerdown', rect.left + ( rect.width * 0.8 ), video );
			for ( let step = 1; step <= 8; step++ ) {
				const x = rect.left + ( rect.width * ( 0.8 - ( step * 0.09 ) ) );
				fire( 'pointermove', x, document );
			}
			fire( 'pointerup', rect.left + ( rect.width * 0.08 ), document );
		} );

		await page.waitForTimeout( 500 );
		expect( ( await swiperState( sliderEl ) ).realIndex ).toBe( 1 );
	} );
} );
