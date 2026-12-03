/**
 * Slide links: open the slide a URL's fragment names, and keep the fragment
 * naming the slide on screen. Loaded through features.js for a slider with
 * "Link to each slide" on, whose slides Slides.php has given ids.
 */

// dom.js's SELECTOR, restated: importing it costs this small bundle webpack's module runtime.
const SELECTOR = '.glidepress-slider, .jw-slider';

/**
 * Bring a slide round to the front of its slider, if it is not there already.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             slide  One of `swiper`'s own slides.
 */
function show( swiper, slide ) {
	// A looping slider reorders its slides; Swiper keeps each one's place.
	const index = Number(
		slide.dataset.swiperSlideIndex ?? [ ...swiper.slides ].indexOf( slide ),
	);

	if ( index !== swiper.realIndex ) {
		swiper.slideToLoop( index, 0 );
	}
}

/**
 * Bring every slider around this one to the slide that holds it, so a link to a
 * nested slider's slide is not left hidden in a slide of its parent that is off screen.
 *
 * @param {HTMLElement} sliderEl
 */
function revealIn( sliderEl ) {
	for (
		let inner = sliderEl, outer = inner.parentElement?.closest( SELECTOR );
		outer;
		inner = outer, outer = inner.parentElement?.closest( SELECTOR )
	) {
		// view.js gives 1.x markup this structure too before it builds.
		const outerSwiper = outer.querySelector( ':scope > .swiper' )?.swiper;
		const slide = inner.parentElement.closest( '.swiper-slide' );

		if ( outerSwiper && ! outerSwiper.destroyed && slide ) {
			show( outerSwiper, slide );
		}
	}
}

/**
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl
 * @param {Object}                  [options]
 * @param {() => boolean}           [options.moving]          Whether something other than
 *                                                            Swiper's autoplay (a marquee)
 *                                                            is turning the slides.
 * @param {boolean}                 [options.openFromAddress] Open the slide the address
 *                                                            names now; off for a rebuild.
 */
export function setupHashNavigation(
	swiper,
	sliderEl,
	{ moving, openFromAddress = true } = {},
) {
	const win = sliderEl.ownerDocument.defaultView;

	const open = () => {
		let id;
		try {
			id = decodeURIComponent( win.location.hash.slice( 1 ) );
		} catch {
			return;
		}

		const named = id && sliderEl.ownerDocument.getElementById( id );
		// One of this slider's slides, or the one holding a nested slider's slide.
		const target =
			named && [ ...swiper.slides ].find( ( slide ) => slide.contains( named ) );

		if ( ! target ) {
			return;
		}

		show( swiper, target );
		revealIn( sliderEl );
	};

	// Replaced rather than pushed, so the back button leaves the page as usual,
	// and left alone while autoplay is turning the slides on its own.
	const remember = () => {
		const active = swiper.slides[ swiper.activeIndex ];
		const index = active?.dataset.swiperSlideIndex;
		// A copy of a slide (track.js) carries no id; the slide it copies does.
		const id =
			active?.id ||
			( index !== undefined &&
				[ ...swiper.slides ].find(
					( slide ) => slide.id && slide.dataset.swiperSlideIndex === index,
				)?.id );
		const autoplaying =
			moving?.() || ( swiper.autoplay?.running && ! swiper.autoplay?.paused );

		if ( id && ! autoplaying && win.location.hash !== `#${ id }` ) {
			win.history.replaceState( win.history.state, '', `#${ id }` );
		}
	};

	if ( openFromAddress ) {
		open();
	}
	win.addEventListener( 'hashchange', open );
	swiper.on( 'slideChange', remember );
	swiper.on( 'destroy', () => win.removeEventListener( 'hashchange', open ) );
}
