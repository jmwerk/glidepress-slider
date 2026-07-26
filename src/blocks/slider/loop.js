/**
 * The loop buffer for overflow (peek) mode.
 *
 * In peek mode the neighbouring slides show in the viewport's own padding,
 * which sits outside the area Swiper sizes its slides against — so in loop mode
 * it keeps no wrap-around slide in those slots and the boundary slides show a
 * blank gutter. One extra looped slide per side fills both peeks.
 *
 * Swiper refuses to loop at all when the slides cannot fill the viewport plus
 * that buffer (`slides < slidesPerView + slidesPerGroup + loopAdditionalSlides`),
 * so the buffer has to give way when the slide count is tight — four slides at
 * three per view, say. A blank peek slot on the wrap boundary is cosmetic; a
 * dead loop is not.
 */

/**
 * The buffer a single breakpoint can afford.
 *
 * @param {Object} options
 * @param {number} options.requested      Buffer asked for by the saved config.
 * @param {number} options.slideCount     Slides actually present.
 * @param {number} options.slidesPerView  That breakpoint's slides per view.
 * @param {number} options.slidesPerGroup That breakpoint's step size.
 * @return {number} The buffer to use, never below zero.
 */
export function clampLoopBuffer( {
	requested,
	slideCount,
	slidesPerView,
	slidesPerGroup,
} ) {
	return Math.max(
		0,
		Math.min( requested, slideCount - slidesPerView - slidesPerGroup ),
	);
}

/**
 * Apply {@link clampLoopBuffer} to a Swiper options object, in place.
 *
 * Clamped per breakpoint because each has its own slides per view: mobile at
 * one per view usually still has room for the full buffer where desktop at
 * three does not. Called before every (re)build rather than once, because
 * responsive visibility changes the slide count.
 *
 * @param {Object} config     Swiper options, mutated.
 * @param {number} requested  Buffer asked for by the saved config.
 * @param {number} slideCount Slides actually present.
 * @return {Object} The same config object.
 */
export function applyLoopBuffer( config, requested, slideCount ) {
	if ( ! config.loop || ! requested ) {
		return config;
	}

	for ( const breakpoint of Object.values( config.breakpoints ?? {} ) ) {
		breakpoint.loopAdditionalSlides = clampLoopBuffer( {
			requested,
			slideCount,
			slidesPerView: breakpoint.slidesPerView,
			slidesPerGroup: breakpoint.slidesPerGroup,
		} );
	}

	config.loopAdditionalSlides = clampLoopBuffer( {
		requested,
		slideCount,
		slidesPerView: config.slidesPerView,
		slidesPerGroup: config.slidesPerGroup,
	} );

	return config;
}
