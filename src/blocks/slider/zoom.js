/**
 * Slow zoom: the current slide's background image grows a little over its time
 * on screen.
 *
 * Driven by Swiper's `autoplayTimeLeft`, as the countdown is, so a slide with its
 * own time grows at its own pace and a hold freezes it where it is. The image is
 * clipped back to its box as it grows, so it never spills over the gap or the
 * next slide, and the slide around it is left alone. A slide that leaves keeps
 * its scale while it moves off and is reset once out of sight.
 *
 * Only the background drawn as an image (a library image covering the slide, see
 * Slides.php) zooms: a CSS background cannot grow without its content.
 */

import { countdownElapsed } from './countdown';

/** How much bigger the image ends than it starts. */
export const ZOOM = 0.08;

const BACKGROUND = ':scope > .glidepress-slide__bg';

/**
 * The image's style at a point in the slide's time.
 *
 * @param {number} elapsed Share of the slide's time gone, 0–1.
 * @return {{transform: string, clipPath: string}} Scale, and the clip that keeps it in its box.
 */
export function zoomStyle( elapsed ) {
	const scale = 1 + ( ZOOM * elapsed );
	// The clip applies before the scale, so it keeps the share of the image that
	// fills the original box once scaled.
	const inset = ( ( 1 - ( 1 / scale ) ) / 2 ) * 100;

	return {
		transform: `scale(${ scale.toFixed( 4 ) })`,
		clipPath: `inset(${ inset.toFixed( 3 ) }%)`,
	};
}

/**
 * @param {HTMLElement} slide
 */
function reset( slide ) {
	const image = slide?.querySelector( BACKGROUND );
	image?.style.removeProperty( 'transform' );
	image?.style.removeProperty( 'clip-path' );
}

/**
 * Zoom the current slide of one Swiper instance; undone with it.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {{matches: boolean}}      reducedMotion The visitor's preference, read on each tick.
 */
export function setupZoom( swiper, reducedMotion ) {
	const onTimeLeft = ( instance, timeLeft, percentage ) => {
		// Swiper reports past the change, below zero, while the next slide is already
		// current; that would start it fully grown.
		if ( percentage < 0 || percentage > 1 ) {
			return;
		}
		const elapsed = countdownElapsed( percentage, reducedMotion.matches );
		const image = swiper.slides[ swiper.activeIndex ]?.querySelector( BACKGROUND );

		if ( elapsed !== null && image ) {
			const { transform, clipPath } = zoomStyle( elapsed );
			image.style.transform = transform;
			image.style.clipPath = clipPath;
		}
	};
	const settle = () =>
		swiper.slides.forEach( ( slide, index ) => {
			if ( index !== swiper.activeIndex ) {
				reset( slide );
			}
		} );

	swiper.on( 'autoplayTimeLeft', onTimeLeft );
	swiper.on( 'slideChangeTransitionEnd', settle );
	swiper.on( 'destroy', () => {
		swiper.off( 'autoplayTimeLeft', onTimeLeft );
		swiper.off( 'slideChangeTransitionEnd', settle );
		swiper.slides.forEach( reset );
	} );
}
