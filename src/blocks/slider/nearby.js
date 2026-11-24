/**
 * Start fetching the images a visitor is about to see.
 *
 * Images in slides past the opening view are lazy (see includes/Slides.php),
 * and a lazy image only starts loading once the browser finds it near the
 * viewport — for a slide that is the moment it starts sliding in, so it
 * arrives blank. Making the slides either side of the visible ones eager on
 * every change starts each download one step ahead.
 */

/** Slides beyond the visible run, after and before it, to fetch ahead. */
const AHEAD = 2;
const BEHIND = 1;

/**
 * Make one image load now.
 *
 * `sizes="auto"` is only allowed on a lazy image; left in place on an eager
 * one it is ignored, and the browser falls back to the widest file in srcset.
 * It is replaced by the rest of the list or, standing alone, by the width the
 * image is laid out at.
 *
 * @param {HTMLImageElement} img
 */
export function loadNow( img ) {
	const sizes = img.getAttribute( 'sizes' ) ?? '';

	if ( /^auto\s*,/i.test( sizes ) ) {
		img.setAttribute( 'sizes', sizes.replace( /^auto\s*,\s*/i, '' ) );
	} else if ( /^auto$/i.test( sizes.trim() ) ) {
		const width = Math.ceil( img.getBoundingClientRect().width );
		if ( width > 0 ) {
			img.setAttribute( 'sizes', `${ width }px` );
		}
	}

	img.loading = 'eager';
}

/**
 * The slides from one before the visible run to two after it, wrapping.
 *
 * @param {import('swiper').Swiper} swiper
 * @return {HTMLElement[]} Slides, without repeats.
 */
export function nearbySlides( swiper ) {
	const slides = swiper.slides ?? [];
	const count = slides.length;
	const activeIndex = swiper.activeIndex ?? 0;

	if ( ! count ) {
		return [];
	}

	const perView = Math.max(
		1,
		Math.ceil( Number( swiper.slidesPerViewDynamic?.() ) || 1 ),
	);
	const picked = new Set();

	for ( let offset = -BEHIND; offset < perView + AHEAD; offset++ ) {
		picked.add( slides[ ( ( ( activeIndex + offset ) % count ) + count ) % count ] );
	}

	return [ ...picked ];
}

/**
 * Keep the images around the visible slides loading ahead of the visitor.
 *
 * Hangs off the instance's own events, so it leaves with the instance.
 *
 * @param {import('swiper').Swiper} swiper
 */
export function loadNearbyImages( swiper ) {
	const update = () => {
		for ( const slide of nearbySlides( swiper ) ) {
			slide.querySelectorAll( 'img[loading="lazy"]' ).forEach( loadNow );
		}
	};

	update();
	swiper.on( 'slideChange', update );
}
