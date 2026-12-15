/**
 * The loop buffer for overflow (peek) mode.
 *
 * In peek mode the neighbouring slides show in the viewport's own padding,
 * which sits outside the area Swiper sizes its slides against — so in loop mode
 * it keeps no wrap-around slide in those slots and the boundary slides show a
 * blank gutter. One extra looped slide per side fills both peeks.
 *
 * A buffer the slide count cannot carry does not degrade gracefully — it breaks
 * the loop, so the buffer has to give way when slides are tight. A blank peek
 * slot on the wrap boundary is cosmetic; a loop that skips slides is not.
 *
 * Three separate limits bound it, all of them Swiper's:
 *
 * 1. It refuses to loop at all below `slidesPerView + slidesPerGroup +
 *    loopAdditionalSlides` slides — four slides at three per view, say.
 * 2. Wrapping moves whole slides from one end of the run to the other and
 *    re-seats the active slide by the same shift. The shift is up to twice the
 *    buffered group (`loopFix` measures the appended run against
 *    `cols - loopedSlides * 2`), so a run shorter than that re-seats past its
 *    own end: three slides at one per view with a buffer of one lands the
 *    visitor on the third slide when they ask for the second.
 * 3. Swiper rounds its wrap-around block up to a whole number of groups
 *    *before* adding the buffer, so a buffer that is not itself a whole number
 *    of groups shifts the run off the group boundaries — the slider then opens
 *    mid-group rather than on the first slide.
 */

/**
 * The buffer a single breakpoint can afford.
 *
 * @param {Object}  options
 * @param {number}  options.requested      Buffer asked for by the saved config.
 * @param {number}  options.slideCount     Slides actually present.
 * @param {number}  options.slidesPerView  That breakpoint's slides per view.
 * @param {number}  options.slidesPerGroup That breakpoint's step size.
 * @param {boolean} [options.centered]     Whether the active slide is centred.
 * @return {number} The buffer to use, never below zero.
 */
export function clampLoopBuffer( {
	requested,
	slideCount,
	slidesPerView,
	slidesPerGroup,
	centered = false,
} ) {
	if ( centered ) {
		// Centred, Swiper wraps both ways at once, counting an even view as the odd
		// one above it and keeping half a view (in whole groups) on each side before
		// the buffer; past (cols - view) / 2 it shrinks the block itself.
		const view = slidesPerView % 2 ? slidesPerView : slidesPerView + 1;
		const half = Math.max( slidesPerGroup, Math.ceil( view / 2 ) );
		const base = Math.ceil( half / slidesPerGroup ) * slidesPerGroup;
		const granted = Math.max(
			0,
			Math.min(
				requested,
				slideCount - view - base,
				Math.floor( ( slideCount - view ) / 2 ) - base,
			),
		);
		return granted - ( granted % slidesPerGroup );
	}

	const room = Math.min(
		// (1) Enough slides left to fill the viewport and still wrap.
		slideCount - slidesPerView - slidesPerGroup,
		// (2) Enough for the wrap to shift the run both ways, which costs the
		// buffered group twice over.
		Math.floor( slideCount / 2 ) - slidesPerGroup,
	);

	const granted = Math.max( 0, Math.min( requested, room ) );

	// Whole groups only, per (3) above. Rounded down rather than up: the buffer
	// is a nicety and never worth spending slides the run cannot spare.
	return granted - ( granted % slidesPerGroup );
}

/**
 * Whether the run has a slide to spare for each gutter.
 *
 * Two slides leave exactly one over, so only one gutter can hold anything —
 * and which one is not Swiper's to choose casually: left to its own wrap, the
 * spare lands wherever the last move happened to leave it, and the visitor
 * watches the peeked slide hop from one side to the other as they go. A run
 * this short wants its spare pinned to one side instead.
 *
 * @param {Object} options
 * @param {number} options.slideCount    Slides in the run.
 * @param {number} options.slidesPerView How many the viewport itself holds.
 * @return {boolean} True when both gutters can be fed at once.
 */
export function canFillBothGutters( { slideCount, slidesPerView } ) {
	// 'auto' sizes slides from their content; assume the run is long enough
	// rather than pin a slider that may have plenty to spare.
	if ( ! Number.isFinite( slidesPerView ) ) {
		return true;
	}

	return slideCount >= Math.ceil( slidesPerView ) + 2;
}

/**
 * Whether either gutter beside the reading position is empty.
 *
 * A direction-less `loopFix` is not idempotent. It prepends while the active
 * slide sits within the wrap-around block of the start, and appends while it
 * sits within that block plus a viewport of the end. A run shorter than
 * `2 × loopedSlides + slidesPerView` has no position outside both — four slides
 * at one per view with a buffer of one, say — so every call re-seats the run
 * and the next one moves it back. Fired on each arrival, that flips the slider
 * between two slides every couple of frames. Once both neighbours are in the
 * run there is nothing to fill, so asking only while one is missing settles it.
 *
 * @param {Object} options
 * @param {number} options.activeIndex   The active slide's place in the run.
 * @param {number} options.slideCount    Slides in the run.
 * @param {number} options.slidesPerView How many the viewport itself holds.
 * @return {boolean} True when a gutter has no slide to show.
 */
export function hasEmptyGutter( { activeIndex, slideCount, slidesPerView } ) {
	// 'auto' has no fixed count to measure the trailing gutter by; keep filling.
	if ( ! Number.isFinite( slidesPerView ) ) {
		return true;
	}

	return (
		activeIndex < 1 ||
		activeIndex + Math.ceil( slidesPerView ) >= slideCount
	);
}

/**
 * The options that make Swiper wrap the run one slot early, for one `loopFix`.
 *
 * Swiper decides whether to wrap on its way *into* a move, and measures against
 * the viewport alone — the peek gutters hang outside it. So the slide that
 * belongs in the gutter the slider is heading towards is not moved into place
 * until after the move has finished, where it has nowhere to come from and
 * simply appears. Widening the lookahead by that one gutter slot puts the wrap
 * in front of the transition instead, and the slide glides in with the run.
 *
 * Where the buffer covers this already there is nothing to widen — but a run too
 * short to carry a buffer (see the clamp above) still has room for this, because
 * it changes when Swiper wraps rather than how much it holds wrapped.
 *
 * The two directions take different levers, because Swiper derives the two
 * triggers from different options: the trailing one counts slides per view, the
 * leading one the wrap-around block. Neither is safe to widen unconditionally —
 * `loopFix` re-seats the active slide by however far it wrapped, and a run too
 * short for that re-seats past its own end — so each carries the guard that
 * keeps the re-seat inside the run.
 *
 * @param {Object} options
 * @param {string} [options.direction]    'next' or 'prev'; a fix with no
 *                                        direction wraps both ways already.
 * @param {number} options.activeIndex    Where the active slide sits in the run.
 * @param {number} options.slideCount     Slides in the run.
 * @param {number} options.slidesPerView  The current slides per view.
 * @param {number} options.slidesPerGroup The current step size.
 * @param {number} options.buffer         The current `loopAdditionalSlides`.
 * @return {Object|null} Swiper options to stand in for one call, or null to
 *   leave the call alone.
 */
export function peekLookahead( {
	direction,
	activeIndex,
	slideCount,
	slidesPerView,
	slidesPerGroup,
	buffer,
} ) {
	// 'auto' sizes slides from their content, and Swiper measures the trigger
	// off the live layout rather than this number; there is nothing to add to.
	if ( ! Number.isFinite( slidesPerView ) ) {
		return null;
	}

	if ( direction === 'next' ) {
		// Wrapping forward moves slides off the front and seats the active
		// slide that much further back; it cannot go back further than it is.
		return activeIndex >= slidesPerGroup
			? { slidesPerView: slidesPerView + 1 }
			: null;
	}

	if ( direction === 'prev' ) {
		const wrapBlock = slidesPerGroup + buffer + 1;
		const prepended = Math.max( wrapBlock - activeIndex, slidesPerGroup );

		// Only where the leading branch is the one that answers — the trailing
		// branch reads the same widened block, and there it would overreach —
		// and where the run is long enough to hold the active slide once the
		// wrap has pushed it along.
		return activeIndex < wrapBlock && activeIndex + prepended < slideCount
			? { loopAdditionalSlides: buffer + 1 }
			: null;
	}

	return null;
}

/**
 * How many slides a 'prev' move's leading wrap is still short, after `loopFix`.
 *
 * {@link peekLookahead} widens the leading wrap through `loopAdditionalSlides`,
 * but Swiper 14.4 caps that block at what the run can hold on both sides
 * (`(slides - slidesPerView) / 2`), which on a tight loop — three slides, say —
 * takes the widening straight back off. This says how many slides are still
 * missing before the active one, so the caller can wrap them in itself. Same
 * guard as the lever it stands in for: the active slide must stay inside the run
 * once the wrap has pushed it along.
 *
 * @param {Object} options
 * @param {number} options.activeIndex    Where the active slide sits after loopFix.
 * @param {number} options.slideCount     Slides in the run.
 * @param {number} options.slidesPerView  The current slides per view.
 * @param {number} options.slidesPerGroup The current step size.
 * @param {number} options.buffer         The author's `loopAdditionalSlides`.
 * @return {number} Slides to move from the end of the run to its start; 0 for none.
 */
export function leadingShortfall( {
	activeIndex,
	slideCount,
	slidesPerView,
	slidesPerGroup,
	buffer,
} ) {
	if ( ! Number.isFinite( slidesPerView ) ) {
		return 0;
	}

	const wrapBlock = slidesPerGroup + buffer + 1;
	const missing = wrapBlock - activeIndex;

	return missing > 0 && activeIndex + missing < slideCount ? missing : 0;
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
			centered: Boolean( config.centeredSlides ),
		} );
	}

	config.loopAdditionalSlides = clampLoopBuffer( {
		requested,
		slideCount,
		slidesPerView: config.slidesPerView,
		slidesPerGroup: config.slidesPerGroup,
		centered: Boolean( config.centeredSlides ),
	} );

	return config;
}
