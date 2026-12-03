/**
 * Unit tests for the overflow/peek runtime.
 *
 * Swiper is stood in for rather than mocked as a module: every function here
 * takes an instance and reads a handful of its layout numbers, so a plain
 * object carrying those numbers exercises the same code paths as the real thing
 * and lets a test state a layout jsdom could never produce (it lays nothing
 * out, so every rect is zero and every slide has no size).
 *
 * What that leaves testable is the part worth testing: the decisions taken
 * around those numbers — when to stand an option in and when to put it back,
 * when a fill would make things worse, which slides get dimmed, and what is
 * released on the way out. The presentation those decisions produce is the
 * end-to-end suite's job, in a browser that can measure.
 */

import {
	applyOverflowScaling,
	applyPeekBreakout,
	fillPeekGutters,
	observeOverflowHeight,
	trackPeekBreakout,
	widenPeekLookahead,
} from '../overflow-runtime';

/**
 * Animation frames, queued by hand.
 *
 * The scheduling is the fiddly half of this module — a fill deliberately sits
 * out a frame, and the height sync coalesces into one — so the tests need to
 * say when a frame lands rather than wait for one.
 */
let frames;
let nextFrameId;

/**
 * Run the callbacks queued right now, and only those: a callback that queues
 * another is asking for a *further* frame, which is exactly the distinction
 * `fillPeekGutters` turns on.
 */
function runFrame() {
	const queued = [ ...frames.values() ];
	frames.clear();
	queued.forEach( ( callback ) => callback() );
}

/**
 * @param {number} width Page width, scrollbar excluded.
 */
function setPageWidth( width ) {
	Object.defineProperty( document.documentElement, 'clientWidth', {
		value: width,
		configurable: true,
	} );
}

/**
 * Put a block somewhere on the page. jsdom lays nothing out, so the rect the
 * breakout is measured from has to be stated.
 *
 * @param {HTMLElement} el
 * @param {Object}      rect
 * @param {number}      rect.left
 * @param {number}      rect.right
 */
function placeBlock( el, { left, right } ) {
	el.getBoundingClientRect = () => ( { left, right } );
}

/**
 * A Swiper instance, reduced to what this module reads off one.
 *
 * @param {Object} [options]
 * @param {number} [options.slideCount] How many slides to build.
 * @param {Object} [options.params]     Swiper params to merge over the defaults.
 * @param {Object} [options.state]      Instance properties to merge over them.
 * @return {Object} The stand-in, plus an `emit` to fire its handlers.
 */
function createSwiper( { slideCount = 3, params = {}, state = {} } = {} ) {
	const handlers = {};

	document.body.innerHTML = `<div class="swiper"><div class="swiper-wrapper">${ '<div class="swiper-slide"></div>'.repeat(
		slideCount,
	) }</div></div>`;

	const slides = [ ...document.querySelectorAll( '.swiper-slide' ) ];
	slides.forEach( ( slide, index ) => ( slide.dataset.at = String( index ) ) );
	const slidesEl = document.querySelector( '.swiper-wrapper' );

	const swiper = {
		destroyed: false,
		animating: false,
		activeIndex: 0,
		slides,
		slidesEl,
		// What Swiper's own loopFix calls after moving slides around.
		recalcSlides: jest.fn( () => {
			swiper.slides = [ ...slidesEl.children ];
		} ),
		updateSlidesOffset: jest.fn(),
		slideTo: jest.fn( ( index ) => {
			swiper.activeIndex = index;
		} ),
		params: {
			loop: true,
			slidesPerView: 1,
			slidesPerGroup: 1,
			loopAdditionalSlides: 0,
			...params,
		},
		loopFix: jest.fn(),
		updateAutoHeight: jest.fn(),
		on( name, handler ) {
			( handlers[ name ] ??= [] ).push( handler );
		},
		emit( name ) {
			handlers[ name ]?.forEach( ( handler ) => handler() );
		},
		handlers,
		...state,
	};

	return swiper;
}

/**
 * Give the slides a layout: every slide the same width, laid end to end.
 *
 * @param {Object} swiper
 * @param {Object} layout
 * @param {number} layout.slideSize How wide each slide measures.
 * @param {number} layout.size      The viewport's own width.
 * @param {number} layout.translate Where the run currently sits.
 */
function layOut( swiper, { slideSize, size, translate } ) {
	swiper.slides.forEach( ( slide, index ) => {
		slide.swiperSlideOffset = index * slideSize;
	} );
	swiper.slidesSizesGrid = swiper.slides.map( () => slideSize );
	swiper.size = size;
	swiper.translate = translate;
}

beforeEach( () => {
	document.body.innerHTML = '';

	frames = new Map();
	nextFrameId = 1;
	window.requestAnimationFrame = jest.fn( ( callback ) => {
		const id = nextFrameId++;
		frames.set( id, callback );

		return id;
	} );
	window.cancelAnimationFrame = jest.fn( ( id ) => frames.delete( id ) );
} );

afterEach( () => {
	delete window.ResizeObserver;
} );

describe( 'widenPeekLookahead', () => {
	it( 'stands the widened option in for the call, then puts it back', () => {
		// The whole technique rests on this: Swiper reads the option from its
		// own params mid-call, so the stand-in has to be visible there and gone
		// again before anything else reads them.
		const swiper = createSwiper( {
			params: { slidesPerView: 2 },
			state: { activeIndex: 2 },
		} );
		let duringCall;
		swiper.loopFix = jest.fn( () => {
			duringCall = swiper.params.slidesPerView;
		} );

		widenPeekLookahead( swiper );
		swiper.loopFix( { direction: 'next' } );

		expect( duringCall ).toBe( 3 );
		expect( swiper.params.slidesPerView ).toBe( 2 );
	} );

	it( 'widens the wrap-around block when moving the other way', () => {
		// The two directions take different levers — see peekLookahead.
		const swiper = createSwiper( { slideCount: 5 } );
		let duringCall;
		swiper.loopFix = jest.fn( () => {
			duringCall = swiper.params.loopAdditionalSlides;
		} );

		widenPeekLookahead( swiper );
		swiper.loopFix( { direction: 'prev' } );

		expect( duringCall ).toBe( 1 );
		expect( swiper.params.loopAdditionalSlides ).toBe( 0 );
	} );

	it( 'wraps in what a capped loopFix left short of the leading lookahead', () => {
		// Swiper 14.4 caps the widened block on a tight loop and prepends nothing:
		// three slides, the middle one active, heading back to the first.
		const swiper = createSwiper( { slideCount: 3, state: { activeIndex: 1 } } );

		widenPeekLookahead( swiper );
		swiper.loopFix( { direction: 'prev' } );

		// The last slide now waits before the first, and the active one is re-seated
		// by the same step, silently, so nothing on screen moved.
		expect( swiper.slides.map( ( slide ) => slide.dataset.at ) ).toEqual( [ '2', '0', '1' ] );
		expect( swiper.slideTo ).toHaveBeenCalledWith( 2, 0, false, true );
		expect( swiper.recalcSlides ).toHaveBeenCalled();
	} );

	it( 'adds nothing where loopFix already wrapped enough', () => {
		// As Swiper before 14.4 did: the widened block was honoured in full.
		const swiper = createSwiper( { slideCount: 5, state: { activeIndex: 1 } } );
		const original = swiper.loopFix;
		original.mockImplementation( () => {
			swiper.activeIndex = 2;
		} );

		widenPeekLookahead( swiper );
		swiper.loopFix( { direction: 'prev' } );

		expect( swiper.slideTo ).not.toHaveBeenCalled();
		expect( swiper.slides.map( ( slide ) => slide.dataset.at ) ).toEqual( [ '0', '1', '2', '3', '4' ] );
	} );

	it( 'leaves a call alone when there is nothing to widen', () => {
		// A fix with no direction already wraps both ways.
		const swiper = createSwiper();
		const original = swiper.loopFix;

		widenPeekLookahead( swiper );
		swiper.loopFix( {} );

		expect( original ).toHaveBeenCalledWith( {} );
		expect( swiper.params.slidesPerView ).toBe( 1 );
		expect( swiper.params.loopAdditionalSlides ).toBe( 0 );
	} );

	it( 'stands in for one call only', () => {
		const swiper = createSwiper( { state: { activeIndex: 2 } } );
		const seen = [];
		swiper.loopFix = jest.fn( () =>
			seen.push( swiper.params.slidesPerView ),
		);

		widenPeekLookahead( swiper );
		swiper.loopFix( { direction: 'next' } );
		swiper.loopFix( {} );

		expect( seen ).toEqual( [ 2, 1 ] );
	} );

	it( 'puts the options back even when the call throws', () => {
		// Swallowing the throw would be worse than the crash: the slider would
		// carry a widened slidesPerView for the rest of its life.
		const swiper = createSwiper( { state: { activeIndex: 2 } } );
		swiper.loopFix = jest.fn( () => {
			throw new Error( 'nope' );
		} );

		widenPeekLookahead( swiper );

		expect( () => swiper.loopFix( { direction: 'next' } ) ).toThrow(
			'nope',
		);
		expect( swiper.params.slidesPerView ).toBe( 1 );
	} );

	it( 'hands back what the wrapped call returned', () => {
		const swiper = createSwiper( { state: { activeIndex: 2 } } );
		swiper.loopFix = jest.fn( () => 'result' );

		widenPeekLookahead( swiper );

		expect( swiper.loopFix( { direction: 'next' } ) ).toBe( 'result' );
	} );
} );

describe( 'fillPeekGutters', () => {
	it( 'fills both gutters on a run with a slide to spare for each', () => {
		const swiper = createSwiper( { slideCount: 4 } );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).toHaveBeenCalledWith( {} );
	} );

	it( 'leaves the run alone once both gutters hold a slide', () => {
		// Re-seating it anyway reports as a transition, which schedules another
		// fill that wraps the run straight back: the slider flips between two
		// slides every couple of frames.
		const swiper = createSwiper( { slideCount: 4, state: { activeIndex: 2 } } );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );

	it( 'settles after one fill on a run with no stable position', () => {
		// Four slides at one per view with a buffer of one: Swiper's own
		// direction-less loopFix moves the active slide 0 → 2 → 0 → ...
		const swiper = createSwiper( {
			slideCount: 4,
			params: { loopAdditionalSlides: 1 },
		} );
		swiper.loopFix = jest.fn( () => {
			swiper.activeIndex = swiper.activeIndex < 2 ? 2 : 0;
			swiper.emit( 'transitionEnd' );
		} );

		fillPeekGutters( swiper );
		// The first fill runs before the listeners are attached; a move's
		// transitionEnd is what starts the cycle on a live page.
		swiper.emit( 'transitionEnd' );
		for ( let i = 0; i < 10; i++ ) {
			runFrame();
		}

		expect( swiper.loopFix ).toHaveBeenCalledTimes( 1 );
		expect( swiper.activeIndex ).toBe( 2 );
	} );

	it( 'pins the one spare slide forward on a short run', () => {
		// Left to choose, Swiper feeds whichever gutter the last move left it
		// on, and the peeked slide hops from side to side as the visitor goes.
		const swiper = createSwiper( { slideCount: 2 } );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).toHaveBeenCalledWith( { direction: 'next' } );
	} );

	it( 'does nothing when the slider does not loop', () => {
		// Without a loop there is nothing to wrap into the gutter.
		const swiper = createSwiper( { params: { loop: false } } );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );

	it( 'does nothing mid-transition', () => {
		// Reordering the run now pulls the slides out from under the move.
		const swiper = createSwiper( { state: { animating: true } } );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );

	it( 'does nothing while the slider is under a finger', () => {
		const swiper = createSwiper( {
			state: { touchEventsData: { isTouched: true } },
		} );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );

	it( 'does nothing when the run holds blank slides', () => {
		// They sit at the end of the run, so wrapping forward would pull one
		// into the reading position — a blank gutter is the lesser problem.
		const swiper = createSwiper( { slideCount: 4 } );
		swiper.slides[ 3 ].classList.add( 'swiper-slide-blank' );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );

	it( 'honours a renamed blank class', () => {
		const swiper = createSwiper( {
			slideCount: 4,
			params: { slideBlankClass: 'custom-blank' },
		} );
		swiper.slides[ 3 ].classList.add( 'custom-blank' );

		fillPeekGutters( swiper );

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );

	it( 'sits out a frame before filling again after a move', () => {
		// Swiper defers its own move by a frame; reordering the run inside that
		// gap leaves the deferred move pointing at the wrong element.
		const swiper = createSwiper( { slideCount: 4 } );
		fillPeekGutters( swiper );
		swiper.loopFix.mockClear();

		swiper.emit( 'transitionEnd' );
		expect( swiper.loopFix ).not.toHaveBeenCalled();

		runFrame();
		expect( swiper.loopFix ).not.toHaveBeenCalled();

		runFrame();
		expect( swiper.loopFix ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'restarts the wait when a further signal arrives', () => {
		// Including the re-seat loopFix does itself, which reports as another
		// transition — left to stack, each would fill again.
		const swiper = createSwiper( { slideCount: 4 } );
		fillPeekGutters( swiper );
		swiper.loopFix.mockClear();

		swiper.emit( 'transitionEnd' );
		runFrame();
		swiper.emit( 'resize' );
		runFrame();
		runFrame();

		expect( swiper.loopFix ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'also re-arms on a breakpoint crossing', () => {
		// A new slides-per-view rebuilds the loop, leaving the leading slot
		// blank again.
		const swiper = createSwiper( { slideCount: 4 } );
		fillPeekGutters( swiper );
		swiper.loopFix.mockClear();

		swiper.emit( 'breakpoint' );
		runFrame();
		runFrame();

		expect( swiper.loopFix ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'drops a pending fill when the slider is destroyed', () => {
		const swiper = createSwiper( { slideCount: 4 } );
		fillPeekGutters( swiper );
		swiper.loopFix.mockClear();

		swiper.emit( 'transitionEnd' );
		swiper.emit( 'destroy' );
		runFrame();
		runFrame();

		expect( swiper.loopFix ).not.toHaveBeenCalled();
	} );
} );

describe( 'applyPeekBreakout', () => {
	/**
	 * @param {string} [style] Inline style for the block root.
	 * @return {HTMLElement} A block root, in the document.
	 */
	function renderBlock( style = '' ) {
		document.body.innerHTML = `<div class="glidepress-slider" style="${ style }"></div>`;

		return document.querySelector( '.glidepress-slider' );
	}

	it( 'writes the room on each side into the custom properties', () => {
		const el = renderBlock();
		placeBlock( el, { left: 100, right: 700 } );
		setPageWidth( 1000 );

		applyPeekBreakout( el );

		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '100px' );
		expect( el.style.getPropertyValue( '--gp-peek-end' ) ).toBe( '300px' );
	} );

	it( 'swaps the sides over for a block that reads right to left', () => {
		// The properties feed logical rules; the measurements are physical.
		const el = renderBlock( 'direction:rtl' );
		placeBlock( el, { left: 100, right: 700 } );
		setPageWidth( 1000 );

		applyPeekBreakout( el );

		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '300px' );
		expect( el.style.getPropertyValue( '--gp-peek-end' ) ).toBe( '100px' );
	} );

	it( 'gives a full-bleed block no breakout at all', () => {
		// It is already at the screen edges; the peek stays inside its own box.
		const el = renderBlock();
		placeBlock( el, { left: 0, right: 1000 } );
		setPageWidth( 1000 );

		applyPeekBreakout( el );

		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '0px' );
		expect( el.style.getPropertyValue( '--gp-peek-end' ) ).toBe( '0px' );
	} );

	it( 'reports whether the room actually changed', () => {
		// What keeps a page-wide resize observer from calling swiper.update()
		// on every frame of an unrelated reflow.
		const el = renderBlock();
		placeBlock( el, { left: 100, right: 700 } );
		setPageWidth( 1000 );

		expect( applyPeekBreakout( el ) ).toBe( true );
		expect( applyPeekBreakout( el ) ).toBe( false );

		setPageWidth( 900 );

		expect( applyPeekBreakout( el ) ).toBe( true );
	} );
} );

describe( 'trackPeekBreakout', () => {
	/**
	 * @return {HTMLElement} A block root, placed and in the document.
	 */
	function renderBlock() {
		document.body.innerHTML = '<div class="glidepress-slider"></div>';
		const el = document.querySelector( '.glidepress-slider' );
		placeBlock( el, { left: 100, right: 700 } );
		setPageWidth( 1000 );

		return el;
	}

	/**
	 * @return {Object[]} Every observer constructed, with its callback.
	 */
	function stubResizeObserver() {
		const observers = [];

		window.ResizeObserver = class {
			constructor( callback ) {
				this.callback = callback;
				this.observed = [];
				this.disconnected = false;
				observers.push( this );
			}
			observe( target ) {
				this.observed.push( target );
			}
			disconnect() {
				this.disconnected = true;
			}
		};

		return observers;
	}

	it( 'watches the page, not the window', () => {
		// The room outside the block also changes without a resize — a late
		// image growing the page brings on a scrollbar.
		const observers = stubResizeObserver();
		const el = renderBlock();

		trackPeekBreakout( el, jest.fn() );

		expect( observers ).toHaveLength( 1 );
		expect( observers[ 0 ].observed ).toEqual( [
			document.documentElement,
		] );
	} );

	it( 'reports only a change that moved the gutters', () => {
		const observers = stubResizeObserver();
		const el = renderBlock();
		const onChange = jest.fn();

		trackPeekBreakout( el, onChange );

		// The first pass is the one that writes the room (init measures it
		// before Swiper is built, so in the runtime it is already written);
		// from there the properties are what a further pass compares against.
		observers[ 0 ].callback();
		expect( onChange ).toHaveBeenCalledTimes( 1 );

		observers[ 0 ].callback();
		expect( onChange ).toHaveBeenCalledTimes( 1 );

		setPageWidth( 900 );
		observers[ 0 ].callback();
		expect( onChange ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'gives the room back when it stops watching', () => {
		// The `--overflow` rules read these straight off the block, so a slider
		// torn down in place would keep a breakout nothing maintains.
		const observers = stubResizeObserver();
		const el = renderBlock();

		const stop = trackPeekBreakout( el, jest.fn() );
		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '' );

		observers[ 0 ].callback();
		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe(
			'100px',
		);

		stop();

		expect( observers[ 0 ].disconnected ).toBe( true );
		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '' );
		expect( el.style.getPropertyValue( '--gp-peek-end' ) ).toBe( '' );
	} );

	it( 'falls back to the window where ResizeObserver is missing', () => {
		const el = renderBlock();
		const onChange = jest.fn();
		const added = jest.spyOn( window, 'addEventListener' );
		const removed = jest.spyOn( window, 'removeEventListener' );

		const stop = trackPeekBreakout( el, onChange );

		const [ , handler ] = added.mock.calls.find(
			( [ name ] ) => name === 'resize',
		);
		setPageWidth( 900 );
		handler();
		expect( onChange ).toHaveBeenCalledTimes( 1 );

		stop();

		expect( removed ).toHaveBeenCalledWith( 'resize', handler );
		expect( el.style.getPropertyValue( '--gp-peek-start' ) ).toBe( '' );

		added.mockRestore();
		removed.mockRestore();
	} );
} );

describe( 'applyOverflowScaling', () => {
	it( 'dims and shrinks the slides hanging into the gutters', () => {
		// Three slides the width of the viewport, sitting on the middle one:
		// one peek in each gutter.
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		applyOverflowScaling( swiper );

		const [ before, active, after ] = swiper.slides;
		expect( active.style.opacity ).toBe( '1' );
		expect( active.style.transform ).toBe( 'scale(1)' );
		expect( before.style.opacity ).toBe( '0.7' );
		expect( after.style.transform ).toBe( 'scale(0.9)' );
	} );

	it( 'shrinks a peeked slide away from the viewport, not about its centre', () => {
		// Scaling from the centre pulls the slide's inner edge out of the
		// gutter, and on a narrow screen the peek would show nothing at all.
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		applyOverflowScaling( swiper );

		const [ before, active, after ] = swiper.slides;
		expect( before.style.transformOrigin ).toBe( 'right center' );
		expect( after.style.transformOrigin ).toBe( 'left center' );
		expect( active.style.transformOrigin ).toBe( '' );
	} );

	it( 'takes the peeked slides out of the tab order', () => {
		// `inert` rather than `aria-hidden`: these slides hold real links, and
		// hiding a focusable element while leaving it tabbable fails WCAG 4.1.2.
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		applyOverflowScaling( swiper );

		expect( swiper.slides.map( ( s ) => s.hasAttribute( 'inert' ) ) ).toEqual(
			[ true, false, true ],
		);
	} );

	it( 'gives a slide back when it comes into view', () => {
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );
		applyOverflowScaling( swiper );

		layOut( swiper, { slideSize: 100, size: 100, translate: 0 } );
		applyOverflowScaling( swiper );

		expect( swiper.slides[ 0 ].hasAttribute( 'inert' ) ).toBe( false );
		expect( swiper.slides[ 0 ].style.opacity ).toBe( '1' );
	} );

	it( 'does nothing before Swiper has laid the slides out', () => {
		const swiper = createSwiper( { slideCount: 3 } );

		applyOverflowScaling( swiper );

		expect( swiper.slides[ 0 ].getAttribute( 'style' ) ).toBeNull();
	} );

	it( 'falls back to the active slide when nothing measures as in view', () => {
		// A slider measured mid-layout can report nothing as fitting, and
		// dimming the slide being read is worse than dimming none.
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 50, translate: -100 } );
		swiper.slides[ 1 ].classList.add( 'swiper-slide-active' );

		applyOverflowScaling( swiper );

		expect( swiper.slides[ 1 ].style.opacity ).toBe( '1' );
		expect( swiper.slides[ 1 ].hasAttribute( 'inert' ) ).toBe( false );
		expect( swiper.slides[ 0 ].style.opacity ).toBe( '0.7' );
	} );
} );

describe( 'observeOverflowHeight', () => {
	it( 'scales the slides a frame after it is set up', () => {
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );
		expect( swiper.slides[ 0 ].style.opacity ).toBe( '' );

		runFrame();
		expect( swiper.slides[ 0 ].style.opacity ).toBe( '0.7' );
	} );

	it( 'leaves every slide alike without emphasis, as a marquee asks', () => {
		const swiper = createSwiper( { slideCount: 3, params: { autoHeight: true } } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper, { emphasis: false } );
		runFrame();

		swiper.slides.forEach( ( slide ) => {
			expect( slide.style.opacity ).toBe( '' );
			expect( slide.hasAttribute( 'inert' ) ).toBe( false );
		} );
		expect( swiper.updateAutoHeight ).toHaveBeenCalledWith( 0 );
	} );

	it( 'coalesces a burst of signals into one frame', () => {
		// Scaling the peeked slides resizes them, which re-triggers the
		// observer; without this the two would chase each other.
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );
		swiper.emit( 'slideChange' );
		swiper.emit( 'resize' );
		swiper.emit( 'update' );
		swiper.emit( 'loopFix' );

		expect( frames.size ).toBe( 1 );
	} );

	it( 're-measures the container height for an auto-height slider', () => {
		// A late iframe or image can grow an in-view slide after Swiper last
		// measured it, and it only recomputes on transition or resize.
		const swiper = createSwiper( {
			slideCount: 3,
			params: { autoHeight: true },
		} );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );
		runFrame();

		// 0ms so there is no lag behind the slide that grew.
		expect( swiper.updateAutoHeight ).toHaveBeenCalledWith( 0 );
	} );

	it( 'leaves the height alone otherwise', () => {
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );
		runFrame();

		expect( swiper.updateAutoHeight ).not.toHaveBeenCalled();
	} );

	it( 'drops a queued sync for a slider destroyed before the frame lands', () => {
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );
		swiper.destroyed = true;
		runFrame();

		expect( swiper.slides[ 0 ].style.opacity ).toBe( '' );
	} );

	it( 'watches each slide and lets go on destroy', () => {
		const observers = [];
		window.ResizeObserver = class {
			constructor() {
				this.observed = [];
				this.disconnected = false;
				observers.push( this );
			}
			observe( target ) {
				this.observed.push( target );
			}
			disconnect() {
				this.disconnected = true;
			}
		};

		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );

		expect( observers[ 0 ].observed ).toEqual( swiper.slides );

		swiper.emit( 'destroy' );

		expect( observers[ 0 ].disconnected ).toBe( true );
	} );

	it( 'still follows the slider where ResizeObserver is missing', () => {
		const swiper = createSwiper( { slideCount: 3 } );
		layOut( swiper, { slideSize: 100, size: 100, translate: -100 } );

		observeOverflowHeight( swiper );
		runFrame();

		layOut( swiper, { slideSize: 100, size: 100, translate: 0 } );
		swiper.emit( 'slideChange' );
		runFrame();

		expect( swiper.slides[ 0 ].style.opacity ).toBe( '1' );
	} );
} );
