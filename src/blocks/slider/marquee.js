/**
 * Marquee: the slides glide past continuously, a constant speed per slide.
 *
 * Swiper's own autoplay can only stop between slides, so on pause a slow marquee
 * would drift on for seconds — not the stop WCAG 2.2.2 asks for. This runner
 * chains linear slide transitions itself and, when stopped, freezes the track
 * where it is; restarting finishes that slide at the same speed. It has the
 * `start`/`stop` shape of `swiper.autoplay`, so autoplay-control.js drives it
 * through the same state machine: pause button, hover, focus, reduced motion,
 * off screen and playing media all hold it.
 */

/**
 * The horizontal offset a computed `transform` value describes.
 *
 * @param {string} transform `none`, `matrix(…)` or `matrix3d(…)`.
 * @return {number|null} Offset in px, or null when it cannot be read.
 */
export function translateX( transform ) {
	const match = /^matrix(3d)?\((.+)\)$/.exec( transform ?? '' );

	if ( ! match ) {
		return transform === 'none' ? 0 : null;
	}

	const values = match[ 2 ].split( ',' ).map( Number );
	const x = values[ match[ 1 ] ? 12 : 4 ];

	return Number.isFinite( x ) ? x : null;
}

/**
 * @param {import('swiper').Swiper} swiper
 * @param {number}                  speed  Milliseconds per slide.
 * @return {{start: () => void, stop: () => void, running: boolean}} The runner.
 */
export function createMarqueeRunner( swiper, speed ) {
	let running = false;
	// Share of the current slide still to travel; below 1 after a mid-slide stop.
	let remaining = 1;

	const advance = () => {
		if ( ! running || swiper.destroyed ) {
			return;
		}

		if ( remaining < 1 ) {
			const ms = Math.max( 1, Math.round( speed * remaining ) );
			remaining = 1;
			// Already on a slide (moved by a key or thumbnail while stopped): Swiper does
			// nothing and fires no transitionEnd, which would leave the marquee stalled.
			if ( swiper.slideTo( swiper.activeIndex, ms ) === false ) {
				swiper.slideNext( speed );
			}
		} else {
			swiper.slideNext( speed );
		}
	};

	const freeze = () => {
		if ( ! swiper.animating ) {
			return;
		}

		const view = swiper.wrapperEl.ownerDocument.defaultView;
		const x = translateX( view.getComputedStyle( swiper.wrapperEl ).transform );

		if ( x === null ) {
			return;
		}

		// Swiper's translate runs the other way in RTL.
		const current = swiper.rtlTranslate ? -x : x;
		const step =
			( swiper.slidesSizesGrid?.[ swiper.activeIndex ] ?? 0 ) +
			( Number( swiper.params.spaceBetween ) || 0 );

		remaining =
			step > 0
				? Math.min( 1, Math.abs( swiper.translate - current ) / step )
				: 1;

		swiper.setTransition( 0 );
		swiper.setTranslate( current );
		// No transitionend follows a cut-off transition, so Swiper would wait on it forever.
		swiper.animating = false;
	};

	swiper.on( 'transitionEnd', advance );

	return {
		get running() {
			return running;
		},
		start() {
			if ( ! running ) {
				running = true;
				advance();
			}
		},
		stop() {
			if ( running ) {
				running = false;
				freeze();
			}
		},
	};
}
