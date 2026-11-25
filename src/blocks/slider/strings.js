/**
 * The frontend runtime's user-facing strings.
 *
 * Translated in PHP (`Plugin::view_strings()`) and printed as an inline script
 * ahead of `view.js`, rather than through `@wordpress/i18n`: that dependency
 * pulls `wp-i18n` and `wp-hooks` onto every page with a slider, and as
 * dependencies of a deferred script WordPress prints them render-blocking in
 * the head. The English here is the fallback for when that data is missing.
 *
 * Deliberately not wrapped in `__()`, so `make-pot` extracts these once, from
 * the PHP that translates them.
 */

const FALLBACKS = {
	previous: 'Previous slide',
	next: 'Next slide',
	slider: 'Slider',
	first: 'This is the first slide',
	last: 'This is the last slide',
	/* %s: slide number. */
	goTo: 'Go to slide %s',
	play: 'Play slideshow',
	pause: 'Pause slideshow',
	thumbnails: 'Slide thumbnails',
};

/**
 * One string, in the visitor's locale where PHP supplied it.
 *
 * @param {keyof FALLBACKS} key   Which string.
 * @param {string|number}   [arg] Replaces `%s`, for the strings that take one.
 * @return {string} The string.
 */
export function text( key, arg ) {
	const supplied = window.glidepressSliderStrings?.[ key ];
	const value = typeof supplied === 'string' ? supplied : FALLBACKS[ key ];

	return arg === undefined ? value : value.replace( '%s', String( arg ) );
}
