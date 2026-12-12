/**
 * The autoplay countdown: a thin bar that fills while a slide waits its turn.
 *
 * Driven by Swiper's own `autoplayTimeLeft`, so a slide with its own time on
 * screen (`data-swiper-autoplay`) fills at its own pace with nothing extra here.
 * A hold stops Swiper's autoplay, and with it the event, so the bar freezes where
 * it was; the next start begins the slide's time again and so does the bar.
 *
 * Decoration only: hidden from assistive technology, since the pause button and
 * the slide announcements already say what it shows.
 */

/**
 * How much of the slide's time has gone, from what Swiper reports.
 *
 * Swiper keeps emitting through the slide change, with the time left below zero,
 * and a paused instance can report more than it started with; both are clamped.
 *
 * @param {number}  percentage    Swiper's time left over the slide's total, 1 down to 0.
 * @param {boolean} reducedMotion Whether the visitor prefers reduced motion.
 * @return {number|null} The share elapsed, 0–1, or null to leave the bar as it is.
 */
export function countdownElapsed( percentage, reducedMotion ) {
	// A bar creeping across the slider is motion: it stays put for these visitors.
	if ( reducedMotion || ! Number.isFinite( percentage ) ) {
		return null;
	}

	return Math.min( 1, Math.max( 0, 1 - percentage ) );
}

/**
 * Draw the bar for one Swiper instance; removed again with it.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl      Block root to append it to.
 * @param {{matches: boolean}}      reducedMotion The visitor's preference, read on each tick.
 * @return {HTMLElement} The bar.
 */
export function setupCountdown( swiper, sliderEl, reducedMotion ) {
	const bar = sliderEl.ownerDocument.createElement( 'div' );
	bar.className = 'glidepress-slider__countdown';
	bar.setAttribute( 'aria-hidden', 'true' );
	sliderEl.append( bar );

	const onTimeLeft = ( instance, timeLeft, percentage ) => {
		const elapsed = countdownElapsed( percentage, reducedMotion.matches );

		if ( elapsed !== null ) {
			bar.style.setProperty( '--gp-countdown', String( elapsed ) );
		}
	};

	swiper.on( 'autoplayTimeLeft', onTimeLeft );
	swiper.on( 'destroy', () => {
		swiper.off( 'autoplayTimeLeft', onTimeLeft );
		bar.remove();
	} );

	return bar;
}
