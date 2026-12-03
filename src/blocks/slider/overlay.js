/**
 * Fixed content (the glidepress/overlay block) out of the moving track.
 *
 * The editor saves it among the slides, the only place a slider's inner blocks
 * can go. The stylesheet positions it over the slider wherever it sits, and
 * the track does not move before Swiper builds, so the first paint is right;
 * from then on the track's transform would carry it along with the slides.
 * Moved to just after the viewport, it stays put, and still comes before the
 * arrows in reading and tab order.
 *
 * @param {HTMLElement} swiperEl  The slider's `.swiper`.
 * @param {HTMLElement} wrapperEl Its `.swiper-wrapper`.
 */
export function liftOverlays( swiperEl, wrapperEl ) {
	const overlays = wrapperEl.querySelectorAll(
		':scope > .wp-block-glidepress-overlay',
	);

	if ( overlays.length ) {
		swiperEl.after( ...overlays );
	}
}
