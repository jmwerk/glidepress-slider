/**
 * DOM scoping helpers shared by the frontend runtime.
 *
 * A slide accepts any block, including another slider, so nothing on the block
 * root can be found with a plain descendant query — every lookup has to be able
 * to tell this slider's own parts from a nested slider's.
 */

/** Matches a 2.x block root and a 1.x one that has not been re-saved yet. */
export const SELECTOR = '.glidepress-slider, .jw-slider';

/**
 * Find the slider's own element matching `selector`.
 *
 * Document order is not a safe tiebreak here: the arrows and pagination render
 * *after* `.swiper` in the saved markup, so in a nesting the inner slider's
 * controls come first and a plain `querySelector` would hand the outer slider's
 * Navigation and Pagination modules the inner slider's buttons.
 *
 * Matching on the nearest slider ancestor rather than on a `:scope >` chain
 * keeps this working for 1.x markup and for themes that wrap the controls.
 *
 * @param {HTMLElement} sliderEl Block root to search within.
 * @param {string}      selector Any CSS selector.
 * @return {HTMLElement|null} The match belonging to this slider, if any.
 */
export function ownElement( sliderEl, selector ) {
	for ( const el of sliderEl.querySelectorAll( selector ) ) {
		if ( el.closest( SELECTOR ) === sliderEl ) {
			return el;
		}
	}

	return null;
}

/**
 * @param {HTMLElement} sliderEl Block root.
 * @return {boolean} Whether this slider sits inside another slider's slide.
 */
export function isNestedSlider( sliderEl ) {
	return Boolean( sliderEl.parentElement?.closest( SELECTOR ) );
}
