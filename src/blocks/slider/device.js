/**
 * The three device tiers, shared by the runtime and the stylesheets.
 */

/** Per-device hide classes written by the slide block's save.js. */
export const HIDE_CLASSES = {
	mobile: 'glidepress-slide--hide-mobile',
	tablet: 'glidepress-slide--hide-tablet',
	desktop: 'glidepress-slide--hide-desktop',
};

/**
 * Must line up with the 768/1024 Swiper breakpoints in config.js and the
 * no-JS fallback media queries in the slide stylesheet.
 */
export const DEVICE_QUERIES = {
	tablet: '(min-width: 768px)',
	desktop: '(min-width: 1024px)',
};

/**
 * Which tier the viewport is currently in.
 *
 * @param {Window} [view] Window to measure. Injectable for tests.
 * @return {'mobile'|'tablet'|'desktop'} The current tier.
 */
export function currentDevice( view = window ) {
	if ( view.matchMedia( DEVICE_QUERIES.desktop ).matches ) {
		return 'desktop';
	}

	if ( view.matchMedia( DEVICE_QUERIES.tablet ).matches ) {
		return 'tablet';
	}

	return 'mobile';
}
