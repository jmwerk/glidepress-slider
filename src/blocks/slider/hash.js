/**
 * Slide links: open the slide a URL's fragment names, and keep the fragment
 * naming the slide on screen. Loaded through features.js for a slider with
 * "Link to each slide" on, whose slides Slides.php has given ids.
 */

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

		const target = id && [ ...swiper.slides ].find( ( slide ) => slide.id === id );

		if ( ! target ) {
			return;
		}

		// A looping slider reorders its slides; Swiper keeps each one's place.
		const index = Number(
			target.dataset.swiperSlideIndex ?? [ ...swiper.slides ].indexOf( target ),
		);

		if ( index !== swiper.realIndex ) {
			swiper.slideToLoop( index, 0 );
		}
	};

	// Replaced rather than pushed, so the back button leaves the page as usual,
	// and left alone while autoplay is turning the slides on its own.
	const remember = () => {
		const id = swiper.slides[ swiper.activeIndex ]?.id;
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
