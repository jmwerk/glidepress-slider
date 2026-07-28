/**
 * Unit tests for the autoplay control's DOM half.
 *
 * The decision itself is `autoplay-state.js`, tested separately. What is left
 * here is the wiring, and the interactions that make it worth having in one
 * place: a visitor who paused explicitly, or who prefers reduced motion, must
 * not have autoplay handed back to them by a pointer passing over the slider.
 *
 * Swiper is stood in for by an object carrying the two calls this makes on it —
 * the module never touches its layout — and the reduced-motion query by one
 * with a `matches` a test can flip.
 */

import { createPauseButton, setupAutoplayControl } from '../autoplay-control';

/**
 * @return {Object} A Swiper stand-in, plus an `emit` to fire its handlers.
 */
function createSwiper() {
	const handlers = {};

	return {
		destroyed: false,
		autoplay: { start: jest.fn(), stop: jest.fn() },
		on( name, handler ) {
			( handlers[ name ] ??= [] ).push( handler );
		},
		emit( name ) {
			handlers[ name ]?.forEach( ( handler ) => handler() );
		},
	};
}

/**
 * @return {HTMLElement} A block root, in the document.
 */
function renderBlock() {
	document.body.innerHTML = '<div class="glidepress-slider"></div>';

	return document.querySelector( '.glidepress-slider' );
}

/**
 * jsdom implements no PointerEvent, and the hover guard reads `pointerType`.
 *
 * @param {HTMLElement} el
 * @param {string}      type        'pointerenter' or 'pointerleave'.
 * @param {string}      pointerType What moved: a mouse, or a finger.
 */
function pointer( el, type, pointerType = 'mouse' ) {
	const event = new window.Event( type );
	event.pointerType = pointerType;
	el.dispatchEvent( event );
}

/**
 * @param {HTMLElement} button
 * @return {string} The `d` of the glyph it is showing.
 */
function glyph( button ) {
	return button.querySelector( 'path' ).getAttribute( 'd' );
}

/**
 * Wire up a control over a fresh block and Swiper stand-in.
 *
 * @param {Object}  [options]
 * @param {boolean} [options.pauseOnHover]  Whether hovering suspends autoplay.
 * @param {boolean} [options.withButton]    Whether to render the pause button.
 * @param {boolean} [options.reducedMotion] The visitor's motion preference.
 * @return {Object} The pieces, plus the returned `sync`.
 */
function setup( {
	pauseOnHover = false,
	withButton = true,
	reducedMotion = false,
} = {} ) {
	const sliderEl = renderBlock();
	const swiper = createSwiper();
	const query = { matches: reducedMotion };
	const button = withButton ? createPauseButton( sliderEl ) : null;

	const sync = setupAutoplayControl(
		swiper,
		sliderEl,
		pauseOnHover,
		button,
		query,
	);

	return { sliderEl, swiper, button, query, sync };
}

beforeEach( () => {
	document.body.innerHTML = '';
} );

describe( 'createPauseButton', () => {
	it( 'appends a real button to the block root', () => {
		// WCAG 2.2.2 wants a visible mechanism to stop an autoplaying
		// slideshow, and `type` matters — a bare button inside a form submits.
		const sliderEl = renderBlock();

		const button = createPauseButton( sliderEl );

		expect( button.parentElement ).toBe( sliderEl );
		expect( button.tagName ).toBe( 'BUTTON' );
		expect( button.type ).toBe( 'button' );
		expect( button.className ).toBe( 'glidepress-slider__autoplay-toggle' );
	} );
} );

describe( 'setup', () => {
	it( 'starts autoplay when nothing is suspending it', () => {
		const { swiper } = setup();

		expect( swiper.autoplay.start ).toHaveBeenCalled();
		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );

	it( 'names the control for what pressing it does', () => {
		const { button } = setup();

		expect( button.getAttribute( 'aria-label' ) ).toBe(
			'Pause slideshow',
		);
	} );

	it( 'hides the glyph from assistive technology', () => {
		// The label carries the meaning; a second announcement is noise.
		const { button } = setup();

		expect(
			button.querySelector( 'svg' ).getAttribute( 'aria-hidden' ),
		).toBe( 'true' );
	} );

	it( 'runs without a pause button at all', () => {
		const { swiper } = setup( { withButton: false } );

		expect( swiper.autoplay.start ).toHaveBeenCalled();
	} );
} );

describe( 'reduced motion', () => {
	it( 'never starts autoplay for a visitor who prefers it', () => {
		const { swiper } = setup( { reducedMotion: true } );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
		expect( swiper.autoplay.stop ).toHaveBeenCalled();
	} );

	it( 'offers the control as a way to play, not to pause', () => {
		// The visitor cannot override the preference, but the button should
		// still read as the thing that would start the slideshow.
		const { button } = setup( { reducedMotion: true } );

		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Play slideshow' );
	} );

	it( 'follows the preference changing under it', () => {
		// The caller owns the media query — it also drives the manual
		// transition speed — and re-runs this on change.
		const { swiper, button, query, sync } = setup();
		swiper.autoplay.stop.mockClear();

		query.matches = true;
		sync();

		expect( swiper.autoplay.stop ).toHaveBeenCalled();
		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Play slideshow' );
	} );
} );

describe( 'the pause button', () => {
	it( 'stops autoplay on the first press and starts it on the next', () => {
		const { swiper, button } = setup();
		swiper.autoplay.start.mockClear();

		button.click();
		expect( swiper.autoplay.stop ).toHaveBeenCalledTimes( 1 );
		expect( swiper.autoplay.start ).not.toHaveBeenCalled();

		button.click();
		expect( swiper.autoplay.start ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'relabels and re-draws itself for the state it is now offering', () => {
		const { button } = setup();
		const pauseGlyph = glyph( button );

		button.click();

		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Play slideshow' );
		expect( glyph( button ) ).not.toBe( pauseGlyph );

		button.click();

		expect( button.getAttribute( 'aria-label' ) ).toBe(
			'Pause slideshow',
		);
		expect( glyph( button ) ).toBe( pauseGlyph );
	} );
} );

describe( 'pause on hover', () => {
	it( 'suspends autoplay while the pointer is over the block', () => {
		// Listening on the block root, not the inner viewport: the arrows and
		// pagination render outside it, overlaid on the slider.
		const { swiper, sliderEl } = setup( { pauseOnHover: true } );
		swiper.autoplay.start.mockClear();

		pointer( sliderEl, 'pointerenter' );
		expect( swiper.autoplay.stop ).toHaveBeenCalledTimes( 1 );

		pointer( sliderEl, 'pointerleave' );
		expect( swiper.autoplay.start ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'ignores a touch, which is a tap and never leaves', () => {
		// Pausing on it would strand the slider with no pointerleave to resume.
		const { swiper, sliderEl } = setup( { pauseOnHover: true } );
		swiper.autoplay.stop.mockClear();

		pointer( sliderEl, 'pointerenter', 'touch' );

		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );

	it( 'does not hand autoplay back to a visitor who paused it', () => {
		// The interaction this module exists to get right: a pointer passing
		// over the slider must not undo an explicit pause.
		const { swiper, sliderEl, button } = setup( { pauseOnHover: true } );
		button.click();
		swiper.autoplay.start.mockClear();

		pointer( sliderEl, 'pointerenter' );
		pointer( sliderEl, 'pointerleave' );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
	} );

	it( 'does not hand it back to a reduced-motion visitor either', () => {
		const { swiper, sliderEl } = setup( {
			pauseOnHover: true,
			reducedMotion: true,
		} );

		pointer( sliderEl, 'pointerenter' );
		pointer( sliderEl, 'pointerleave' );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
	} );

	it( 'leaves the control showing the visitor’s own intent', () => {
		// Hover is transient; following it would flip the glyph on every pass.
		const { sliderEl, button } = setup( { pauseOnHover: true } );

		pointer( sliderEl, 'pointerenter' );

		expect( button.getAttribute( 'aria-label' ) ).toBe(
			'Pause slideshow',
		);
	} );

	it( 'is not wired at all when the option is off', () => {
		const { swiper, sliderEl } = setup();
		swiper.autoplay.stop.mockClear();

		pointer( sliderEl, 'pointerenter' );

		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );
} );

describe( 'teardown', () => {
	it( 'takes its listeners off the block and the button', () => {
		// A responsive-visibility rebuild destroys and recreates the instance;
		// left on, each rebuild would stack another set.
		const { swiper, sliderEl, button } = setup( { pauseOnHover: true } );

		swiper.emit( 'destroy' );
		swiper.destroyed = true;
		swiper.autoplay.stop.mockClear();
		swiper.autoplay.start.mockClear();

		pointer( sliderEl, 'pointerenter' );
		button.click();

		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
	} );

	it( 'does nothing once the slider is destroyed', () => {
		// The caller's reduced-motion listener outlives one instance, and it
		// holds the sync this returned.
		const { swiper, sync } = setup();
		swiper.destroyed = true;
		swiper.autoplay.start.mockClear();
		swiper.autoplay.stop.mockClear();

		sync();

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );
} );
