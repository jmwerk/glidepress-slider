/**
 * Random order, for a slider Render.php's inline script did not reach.
 *
 * That script shuffles a slider's slides as the page is parsed, before the
 * first paint, so each visit gets its own order even from a cached page. Where
 * it never ran — a strict Content Security Policy, the editor's preview — this
 * does the same once view.js gets to the slider.
 */

/**
 * @param {HTMLElement}  sliderEl  Block root.
 * @param {HTMLElement}  wrapperEl Its `.swiper-wrapper`.
 * @param {() => number} [random]  Injectable for tests.
 */
export function shuffleSlides( sliderEl, wrapperEl, random = Math.random ) {
	if ( sliderEl.hasAttribute( 'data-gp-shuffled' ) ) {
		return;
	}

	const slides = [ ...wrapperEl.querySelectorAll( ':scope > .swiper-slide' ) ];

	for ( let i = slides.length - 1; i > 0; i-- ) {
		const j = Math.floor( random() * ( i + 1 ) );
		[ slides[ i ], slides[ j ] ] = [ slides[ j ], slides[ i ] ];
	}

	wrapperEl.append( ...slides );
	sliderEl.setAttribute( 'data-gp-shuffled', '' );
}
