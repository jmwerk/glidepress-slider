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
		wrapperEl: document.createElement( 'div' ),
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
 * Move focus between elements as a browser would report it.
 *
 * Dispatched by hand rather than through `.focus()`, which in jsdom leaves
 * `relatedTarget` unset — and that is what tells entering from moving within.
 *
 * @param {Element|null} from     Where focus leaves; null for outside the page.
 * @param {Element|null} to       Where it lands; null for outside the page.
 * @param {boolean}      keyboard Whether `to` shows a keyboard focus ring.
 */
function moveFocus( from, to, keyboard = true ) {
	if ( to ) {
		to.matches = ( selector ) =>
			selector === ':focus-visible'
				? keyboard
				: window.Element.prototype.matches.call( to, selector );
	}

	from?.dispatchEvent(
		new window.FocusEvent( 'focusout', { bubbles: true, relatedTarget: to } ),
	);
	to?.dispatchEvent(
		new window.FocusEvent( 'focusin', { bubbles: true, relatedTarget: from } ),
	);
}

/**
 * @param {HTMLElement} sliderEl
 * @return {HTMLButtonElement} A focusable control inside the block.
 */
function addArrow( sliderEl ) {
	const arrow = document.createElement( 'button' );
	sliderEl.append( arrow );

	return arrow;
}

/**
 * jsdom implements no IntersectionObserver, and lays nothing out to report
 * through one — so the viewport signal is driven by hand.
 *
 * @return {Array<Object>} Every observer constructed, newest last.
 */
function stubIntersectionObserver() {
	const observers = [];

	window.IntersectionObserver = class {
		constructor( callback ) {
			this.callback = callback;
			this.disconnected = false;
			this.observed = [];
			observers.push( this );
		}
		observe( el ) {
			this.observed.push( el );
		}
		disconnect() {
			this.disconnected = true;
		}
	};

	return observers;
}

/**
 * @param {Object}  observer       One from {@link stubIntersectionObserver}.
 * @param {boolean} isIntersecting Whether the slider is on screen.
 */
function report( observer, isIntersecting ) {
	observer.callback( [ { isIntersecting } ] );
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

afterEach( () => {
	delete window.IntersectionObserver;
} );

describe( 'createPauseButton', () => {
	it( 'puts a real button first in the block root', () => {
		// WCAG 2.2.2 wants a visible mechanism to stop an autoplaying
		// slideshow, and `type` matters — a bare button inside a form submits.
		// First, so the keyboard reaches it before the moving slides (APG).
		const sliderEl = renderBlock();
		sliderEl.innerHTML = '<div class="swiper"></div><button class="glidepress-slider__next"></button>';

		const button = createPauseButton( sliderEl );

		expect( sliderEl.firstElementChild ).toBe( button );
		expect( button.tagName ).toBe( 'BUTTON' );
		expect( button.type ).toBe( 'button' );
		expect( button.className ).toBe( 'glidepress-slider__autoplay-toggle' );
	} );

	it( 'has its name and glyph before the slider is built', () => {
		// The build waits until a visitor scrolls near; the button is in the page already.
		const button = createPauseButton( renderBlock() );

		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Pause slideshow' );
		expect( button.querySelector( 'svg' ) ).not.toBeNull();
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

describe( 'pause on keyboard focus', () => {
	it( 'stops when keyboard focus enters and resumes when it leaves', () => {
		// On whatever the hover setting says — this is for the keyboard visitor.
		const { swiper, sliderEl } = setup();
		const arrow = addArrow( sliderEl );
		swiper.autoplay.start.mockClear();

		moveFocus( null, arrow );
		expect( swiper.autoplay.stop ).toHaveBeenCalledTimes( 1 );

		moveFocus( arrow, null );
		expect( swiper.autoplay.start ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'ignores focus from a mouse click', () => {
		// Nothing would come along to resume it until the next click elsewhere.
		const { swiper, sliderEl } = setup();
		const arrow = addArrow( sliderEl );
		swiper.autoplay.stop.mockClear();

		moveFocus( null, arrow, false );

		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );

	it( 'offers play while focus holds it, and play wins', () => {
		const { swiper, sliderEl, button } = setup();
		moveFocus( null, button );

		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Play slideshow' );

		swiper.autoplay.start.mockClear();
		button.click();

		expect( swiper.autoplay.start ).toHaveBeenCalledTimes( 1 );
		expect( button.getAttribute( 'aria-label' ) ).toBe(
			'Pause slideshow',
		);

		// Tabbing on to another control inside must not undo that press.
		const arrow = addArrow( sliderEl );
		swiper.autoplay.stop.mockClear();
		moveFocus( button, arrow );

		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );

	it( 'does not hand autoplay back to a visitor who paused it', () => {
		const { swiper, sliderEl, button } = setup();
		const arrow = addArrow( sliderEl );
		button.click();
		swiper.autoplay.start.mockClear();

		moveFocus( null, arrow );
		moveFocus( arrow, null );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
	} );

	it( 'keeps a visitor’s pause across a rebuild, and reports each press', () => {
		const sliderEl = renderBlock();
		const button = createPauseButton( sliderEl );
		const onPausedChange = jest.fn();
		const swiper = createSwiper();

		setupAutoplayControl( swiper, sliderEl, false, button, { matches: false }, {
			paused: true,
			onPausedChange,
		} );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Play slideshow' );

		button.click();
		expect( onPausedChange ).toHaveBeenLastCalledWith( false );
		expect( swiper.autoplay.start ).toHaveBeenCalled();

		button.click();
		expect( onPausedChange ).toHaveBeenLastCalledWith( true );
	} );

	it( 'starts stopped when rebuilt with focus already inside', () => {
		// A responsive rebuild fires no focusin for focus that never moved.
		const sliderEl = renderBlock();
		const arrow = addArrow( sliderEl );
		arrow.focus();

		const swiper = createSwiper();
		setupAutoplayControl( swiper, sliderEl, false, null, {
			matches: false,
		} );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
		expect( swiper.autoplay.stop ).toHaveBeenCalled();
	} );
} );

describe( 'pause off screen', () => {
	it( 'watches the block root', () => {
		const observers = stubIntersectionObserver();
		const { sliderEl } = setup();

		expect( observers ).toHaveLength( 1 );
		expect( observers[ 0 ].observed ).toEqual( [ sliderEl ] );
	} );

	it( 'starts without waiting to hear back from the observer', () => {
		// The first callback is asynchronous; a slider built in view must not
		// sit still until it arrives.
		stubIntersectionObserver();
		const { swiper } = setup();

		expect( swiper.autoplay.start ).toHaveBeenCalled();
		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );

	it( 'stops once the slider leaves the screen and starts when it returns', () => {
		const observers = stubIntersectionObserver();
		const { swiper } = setup();
		swiper.autoplay.start.mockClear();

		report( observers[ 0 ], false );
		expect( swiper.autoplay.stop ).toHaveBeenCalledTimes( 1 );

		report( observers[ 0 ], true );
		expect( swiper.autoplay.start ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not hand autoplay back to a visitor who paused it', () => {
		const observers = stubIntersectionObserver();
		const { swiper, button } = setup();
		button.click();
		swiper.autoplay.start.mockClear();

		report( observers[ 0 ], false );
		report( observers[ 0 ], true );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
	} );

	it( 'does not hand it back to a reduced-motion visitor either', () => {
		const observers = stubIntersectionObserver();
		const { swiper } = setup( { reducedMotion: true } );

		report( observers[ 0 ], false );
		report( observers[ 0 ], true );

		expect( swiper.autoplay.start ).not.toHaveBeenCalled();
	} );

	it( 'leaves the control showing the visitor’s own intent', () => {
		// Off screen is no more the visitor's intent than a hover is.
		const observers = stubIntersectionObserver();
		const { button } = setup();

		report( observers[ 0 ], false );

		expect( button.getAttribute( 'aria-label' ) ).toBe( 'Pause slideshow' );
	} );

	it( 'runs autoplay normally in a browser without IntersectionObserver', () => {
		// No viewport pausing beats a slideshow that never runs.
		const { swiper } = setup();

		expect( swiper.autoplay.start ).toHaveBeenCalled();
		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
	} );
} );

describe( 'live region', () => {
	const live = ( swiper ) => swiper.wrapperEl.getAttribute( 'aria-live' );

	it( 'stays quiet while the slides rotate, overriding Swiper’s init value', () => {
		const sliderEl = renderBlock();
		const swiper = createSwiper();
		// What Swiper's A11y module leaves for a marquee, which has no Swiper autoplay.
		swiper.wrapperEl.setAttribute( 'aria-live', 'polite' );

		setupAutoplayControl( swiper, sliderEl, false, null, { matches: false } );

		expect( live( swiper ) ).toBe( 'off' );
	} );

	it( 'announces slide changes while the visitor has it paused', () => {
		const { swiper, button } = setup();

		button.click();
		expect( live( swiper ) ).toBe( 'polite' );

		button.click();
		expect( live( swiper ) ).toBe( 'off' );
	} );

	it( 'announces while any hold stops it: hover, focus, reduced motion', () => {
		const hovered = setup( { pauseOnHover: true } );
		pointer( hovered.sliderEl, 'pointerenter' );
		expect( live( hovered.swiper ) ).toBe( 'polite' );
		pointer( hovered.sliderEl, 'pointerleave' );
		expect( live( hovered.swiper ) ).toBe( 'off' );

		const focused = setup();
		moveFocus( null, addArrow( focused.sliderEl ) );
		expect( live( focused.swiper ) ).toBe( 'polite' );

		expect( live( setup( { reducedMotion: true } ).swiper ) ).toBe( 'polite' );
	} );

	it( 'treats a marquee runner the same as Swiper’s autoplay', () => {
		const sliderEl = renderBlock();
		const swiper = createSwiper();
		const runner = { start: jest.fn(), stop: jest.fn() };
		const button = createPauseButton( sliderEl );

		setupAutoplayControl( swiper, sliderEl, false, button, { matches: false }, { runner } );
		expect( runner.start ).toHaveBeenCalled();
		expect( live( swiper ) ).toBe( 'off' );

		button.click();
		expect( runner.stop ).toHaveBeenCalled();
		expect( live( swiper ) ).toBe( 'polite' );
	} );
} );

describe( 'teardown', () => {
	it( 'disconnects the viewport observer', () => {
		// It holds this instance's `sync`; a responsive rebuild would otherwise
		// leave every previous one still reporting.
		const observers = stubIntersectionObserver();
		const { swiper } = setup();

		swiper.emit( 'destroy' );

		expect( observers[ 0 ].disconnected ).toBe( true );
	} );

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

	it( 'takes its focus listeners off the block', () => {
		const { swiper, sliderEl } = setup();
		const arrow = addArrow( sliderEl );

		swiper.emit( 'destroy' );
		swiper.autoplay.stop.mockClear();

		moveFocus( null, arrow );

		expect( swiper.autoplay.stop ).not.toHaveBeenCalled();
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
