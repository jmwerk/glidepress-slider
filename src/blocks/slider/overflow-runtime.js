/**
 * The overflow/peek presentation, at runtime.
 *
 * Peek is the one presentation that cannot be expressed in the stylesheet
 * alone. Its gutters reach past the block to the screen edges, which needs room
 * only the page can report; the peeked slides are dimmed by which side of the
 * viewport they hang off, which needs offsets only Swiper has; and a looping
 * slider has to be told to wrap a slide into the gutter it is heading for
 * before the move rather than after, which needs a hand inside `loopFix`.
 *
 * All of it is an addition to a presentation that already works: a slider that
 * reaches none of this still peeks, inside its own box, with nothing dimmed.
 *
 * The arithmetic lives in {@link ./peek.js} and {@link ./loop.js}; what is here
 * is the wiring that feeds those Swiper's numbers and writes the answers back
 * to the DOM.
 */

import {
	canFillBothGutters,
	hasEmptyGutter,
	leadingShortfall,
	peekLookahead,
} from './loop';
import { hasSlideInView, measureBreakout, measurePeek } from './peek';

/**
 * Have Swiper wrap the run for a move before making it, not after.
 *
 * Swiper sizes its wrap-ahead against the viewport, which in this mode stops at
 * the gutters — so the slide that belongs in the gutter the slider is heading
 * towards is only wrapped into place once the move has finished, and appears
 * from nowhere the moment everything comes to rest. Wrapping a slot earlier puts
 * it in the run before the transition starts, and it glides in.
 *
 * `loopFix` is where this has to happen, because it is the one thing every mover
 * calls first — arrows, keyboard, pagination, a drag crossing its threshold and
 * autoplay all funnel through it — and the decision is made inside it, from the
 * options, with no hook to answer. So the call is wrapped and the options stood
 * in for its duration. {@link peekLookahead} holds the reasoning and the guards.
 *
 * @param {import('swiper').Swiper} swiper
 */
export function widenPeekLookahead( swiper ) {
	const loopFix = swiper.loopFix.bind( swiper );

	swiper.loopFix = ( options = {} ) => {
		const { params } = swiper;
		const stand = peekLookahead( {
			direction: options.direction,
			activeIndex: swiper.activeIndex,
			slideCount: swiper.slides.length,
			slidesPerView: params.slidesPerView,
			slidesPerGroup: params.slidesPerGroup,
			buffer: params.loopAdditionalSlides ?? 0,
		} );

		if ( ! stand ) {
			return loopFix( options );
		}

		const own = {};
		for ( const [ key, value ] of Object.entries( stand ) ) {
			own[ key ] = params[ key ];
			params[ key ] = value;
		}

		let result;
		try {
			result = loopFix( options );
		} finally {
			Object.assign( params, own );
		}

		if ( options.direction === 'prev' ) {
			wrapLeading( swiper );
		}

		return result;
	};
}

/**
 * Wrap in whatever the leading lookahead still lacks once `loopFix` is done.
 *
 * Swiper 14.4 caps the wrap-around block the 'prev' lever widens, so on a tight
 * loop it comes back short (see {@link leadingShortfall}). This does what
 * `loopFix` itself does for the slides it prepends: move them from the end of
 * the run to its start, then re-seat the active slide by the same count without
 * running callbacks, so nothing on screen moves.
 *
 * @param {import('swiper').Swiper} swiper
 */
function wrapLeading( swiper ) {
	const { params } = swiper;
	const missing = leadingShortfall( {
		activeIndex: swiper.activeIndex,
		slideCount: swiper.slides.length,
		slidesPerView: params.slidesPerView,
		slidesPerGroup: params.slidesPerGroup,
		buffer: params.loopAdditionalSlides ?? 0,
	} );

	if ( ! missing ) {
		return;
	}

	// A plain loop: spread and for…of would compile to iterator helpers in view.js.
	const { slides } = swiper;
	for ( let i = slides.length - 1; i >= slides.length - missing; i-- ) {
		// Swiper's own flag: its observers ignore a slide its loop is moving.
		slides[ i ].swiperLoopMoveDOM = true;
		swiper.slidesEl.prepend( slides[ i ] );
		slides[ i ].swiperLoopMoveDOM = false;
	}

	swiper.recalcSlides();
	if ( params.watchSlidesProgress ) {
		swiper.updateSlidesOffset();
	}
	swiper.slideTo( swiper.activeIndex + missing, 0, false, true );
}

/**
 * Keep a slide in both peek gutters in overflow + loop mode.
 *
 * A looping Swiper only wraps slides round in the direction of travel, and it
 * builds its loop facing 'next', so on load nothing sits in the slot before the
 * first slide and the slider opens with one blank gutter. A direction-less
 * `loopFix` wraps slides into both slots at once; it re-seats the active slide
 * without running callbacks, so the visitor sees only the filled gutter.
 *
 * The same call has to run again after every move. Swiper re-balances the run
 * on its way *into* a slide change, measured from where the slider still is, and
 * its measure counts only the viewport — the peek gutters hang outside it. So it
 * leaves the run unwrapped for a slide it is about to move onto, and the gutter
 * on the far side of that slide comes up blank until the next move. Filling on
 * arrival closes that gap; where the buffer already covers it, the fix finds
 * nothing to do and costs nothing.
 *
 * Picking the moment is the fiddly part, and what it waits for is a frame, not a
 * delay. `transitionEnd` is the only transition event that reliably fires here —
 * Swiper suppresses `slideChangeTransitionEnd` when the active index was
 * recomputed mid-move, which is routine in this mode. But where the slides
 * differ in height, auto-height animates the container, and Swiper's resize
 * observer answers every frame of that by re-seating the slider through
 * `slideToLoop`, which resolves the slide it wants to a DOM index and then defers
 * the move by one animation frame. Reordering the run inside that gap leaves the
 * deferred move pointing at the wrong element, and the slider jumps a slide. So
 * the fill sits out the frame each signal queues, and a further signal re-arms
 * it.
 *
 * @param {import('swiper').Swiper} swiper
 */
export function fillPeekGutters( swiper ) {
	let frame;

	const fill = () => {
		if ( swiper.destroyed || ! swiper.params.loop ) {
			return;
		}

		// Still moving, or moving under a finger: reordering the run now would
		// pull the slides out from under it. The end of either re-arms this.
		if ( swiper.animating || swiper.touchEventsData?.isTouched ) {
			return;
		}

		// When the slide count is not a multiple of the group size, Swiper pads
		// the run with blank slides. They sit at the end of the run, so wrapping
		// slides forward would pull a blank into the reading position — a blank
		// gutter is the lesser problem.
		const hasBlanks = swiper.slides.some( ( slide ) =>
			slide.classList.contains(
				swiper.params.slideBlankClass ?? 'swiper-slide-blank',
			),
		);

		if ( hasBlanks ) {
			return;
		}

		// A direction-less fix wraps slides into both gutters. Where there is
		// only one slide to spare it can only feed one of them, and left to
		// choose it feeds whichever side the last move left it on — so the
		// peeked slide hops from gutter to gutter as the visitor goes. Asking
		// forward instead keeps it on the side the slider is heading, where it
		// reads as a preview of what is coming rather than a slide that cannot
		// settle.
		const bothGutters = canFillBothGutters( {
			slideCount: swiper.slides.length,
			slidesPerView: swiper.params.slidesPerView,
		} );

		// Its own re-seat reports as a transition and schedules another fill, so
		// on a short run an unconditional fix would wrap the run back and forth
		// for as long as the page is open. See hasEmptyGutter.
		if (
			bothGutters &&
			! hasEmptyGutter( {
				activeIndex: swiper.activeIndex,
				slideCount: swiper.slides.length,
				slidesPerView: swiper.params.slidesPerView,
			} )
		) {
			return;
		}

		swiper.loopFix( bothGutters ? {} : { direction: 'next' } );
	};

	/**
	 * Fill a frame after the last thing that moved the slider.
	 *
	 * Two deep, because the work to sit out is queued from a resize observer,
	 * which the browser runs after that frame's callbacks: one frame to let the
	 * signal that woke this queue its own, a second for that to land. Anything
	 * arriving meanwhile — including the re-seat `loopFix` does itself, which
	 * reports as another transition — starts the wait again.
	 */
	const schedule = () => {
		window.cancelAnimationFrame( frame );
		frame = window.requestAnimationFrame( () => {
			frame = window.requestAnimationFrame( fill );
		} );
	};

	fill();

	swiper.on( 'transitionEnd', schedule );
	swiper.on( 'resize', schedule );

	// Crossing a breakpoint can rebuild the loop (a new slides-per-view needs a
	// different wrap-around buffer), which leaves the leading slot blank again.
	swiper.on( 'breakpoint', schedule );

	swiper.on( 'destroy', () => window.cancelAnimationFrame( frame ) );
}

/**
 * Run the peek gutters out to the screen edges.
 *
 * Writes the room measured on each side of the block into the two custom
 * properties the `--overflow` rules widen the viewport by. Without them the
 * rules fall back to 0 and the peek stays inside the block, so this only ever
 * adds the breakout — a slider that never gets here still peeks.
 *
 * @param {HTMLElement} sliderEl
 * @return {boolean} Whether the room changed.
 */
export function applyPeekBreakout( sliderEl ) {
	const rect = sliderEl.getBoundingClientRect();
	const { start, end } = measureBreakout( {
		left: rect.left,
		right: rect.right,
		// The page's own width, which — unlike `window.innerWidth` — leaves out
		// the scrollbar.
		pageWidth: document.documentElement.clientWidth,
		rtl: window.getComputedStyle( sliderEl ).direction === 'rtl',
	} );

	const style = sliderEl.style;
	const changed =
		style.getPropertyValue( '--gp-peek-start' ) !== `${ start }px` ||
		style.getPropertyValue( '--gp-peek-end' ) !== `${ end }px`;

	style.setProperty( '--gp-peek-start', `${ start }px` );
	style.setProperty( '--gp-peek-end', `${ end }px` );

	return changed;
}

/**
 * Keep the peek breakout in step with the page it was measured against.
 *
 * Watches the page rather than the window: the room outside the block also
 * changes without a resize, when a scrollbar appears as a late image or embed
 * grows the page. Left stale, the gutters would then hang past the screen edge
 * by the width of that scrollbar and scroll the document sideways.
 *
 * @param {HTMLElement} sliderEl
 * @param {() => void}  onChange Called after the room actually changed.
 * @return {() => void} Stop watching, and give the room back.
 */
export function trackPeekBreakout( sliderEl, onChange ) {
	const sync = () => {
		if ( applyPeekBreakout( sliderEl ) ) {
			onChange();
		}
	};

	// Handing the room back matters as much as dropping the watch: the
	// `--overflow` rules read these two straight off the block, so a slider
	// torn down in place would keep a breakout nothing is keeping in step with
	// the page any more.
	const release = () => {
		sliderEl.style.removeProperty( '--gp-peek-start' );
		sliderEl.style.removeProperty( '--gp-peek-end' );
	};

	if ( typeof window.ResizeObserver === 'undefined' ) {
		window.addEventListener( 'resize', sync );

		return () => {
			window.removeEventListener( 'resize', sync );
			release();
		};
	}

	const observer = new window.ResizeObserver( sync );
	observer.observe( document.documentElement );

	return () => {
		observer.disconnect();
		release();
	};
}

/**
 * Scale and dim the peeked slides in overflow/peek mode.
 *
 * @param {import('swiper').Swiper} swiper
 */
export function applyOverflowScaling( swiper ) {
	// Which slides count as peeked is measured from Swiper's own layout
	// numbers; peek.js holds the reasoning. Those numbers only exist once it
	// has laid the slides out, and before that there is nothing to classify.
	if ( ! swiper.slidesSizesGrid?.length ) {
		return;
	}

	const measured = measurePeek( {
		slideCount: swiper.slides.length,
		offsets: swiper.slides.map( ( slide ) => slide.swiperSlideOffset ),
		sizes: swiper.slidesSizesGrid,
		translate: swiper.translate,
		size: swiper.size,
		rtlTranslate: swiper.rtlTranslate,
	} );

	const hasInView = hasSlideInView( measured );

	measured.forEach( ( { index, isInView, isLeftOfView } ) => {
		const slide = swiper.slides[ index ];
		const inView = hasInView
			? isInView
			: slide.classList.contains( 'swiper-slide-active' );

		slide.style.opacity = inView ? '1' : '0.7';
		slide.style.transform = inView ? 'scale(1)' : 'scale(0.9)';
		// Shrink a peeked slide away from the viewport rather than about its
		// own centre: scaling from the centre pulls its inner edge out of the
		// gutter, and on a narrow screen the gutter is barely wider than that
		// inset — the peek would show nothing at all.
		slide.style.transformOrigin = inView
			? ''
			: `${ isLeftOfView ? 'right' : 'left' } center`;

		// `inert` rather than `aria-hidden`: these slides hold real links and
		// buttons, and hiding a focusable element from assistive tech while
		// leaving it tabbable is a WCAG 4.1.2 failure.
		if ( inView ) {
			slide.removeAttribute( 'inert' );
		} else {
			slide.setAttribute( 'inert', '' );
		}
	} );
}

/**
 * Keep the overflow/peek presentation in sync with the in-view slides' height.
 *
 * The height is only knowable at runtime and keeps moving after init — lazy
 * images and embedded iframes resolve late, and responsive text reflows — so
 * watch the slides rather than measuring once.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {Object}                  [options]
 * @param {boolean}                 [options.emphasis=true] Scale and dim the peeked slides. A
 *                                                          marquee has no current slide to set apart.
 */
export function observeOverflowHeight( swiper, { emphasis = true } = {} ) {
	let queued = false;

	const sync = () => {
		if ( queued ) {
			return;
		}

		// Scaling the peeked slides resizes them, which re-triggers the
		// observer; coalescing into one frame keeps that from looping.
		queued = true;
		window.requestAnimationFrame( () => {
			queued = false;
			if ( swiper.destroyed ) {
				return;
			}

			if ( emphasis ) {
				applyOverflowScaling( swiper );
			}

			// An in-view slide can grow after Swiper last measured it — a
			// late iframe or image, or reflowed text — and Swiper only
			// recomputes the container height on transition/resize. Without
			// this the slide overflows the container. `updateAutoHeight`
			// resizes the wrapper to the re-measured in-view slides; the
			// 0ms arg skips its transition so there is no lag.
			if ( swiper.params.autoHeight ) {
				swiper.updateAutoHeight( 0 );
			}
		} );
	};

	sync();
	swiper.on( 'slideChange', sync );
	swiper.on( 'resize', sync );
	swiper.on( 'update', sync );
	// Wrapping the run moves slides between the gutters and the reading
	// position without a slide change, so the dimming has to follow it.
	swiper.on( 'loopFix', sync );

	if ( typeof window.ResizeObserver === 'undefined' ) {
		return;
	}

	const observer = new window.ResizeObserver( sync );
	swiper.slides.forEach( ( slide ) => observer.observe( slide ) );
	swiper.on( 'destroy', () => observer.disconnect() );
}
