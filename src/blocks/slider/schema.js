/**
 * The shared vocabulary of slider options: the permitted range of every numeric
 * and colour option, and the fixed Swiper options each effect implies.
 *
 * These bounds were previously written out three times — as `RangeControl`
 * props in `edit.js`, as clamp arguments in `save.js`, and again in the
 * frontend sanitiser in `config.js` — with nothing tying them together. Three
 * copies of a bound is three chances for the editor to offer a value the
 * sanitiser then silently rejects.
 *
 * `fallback` is what an unusable stored value falls back to, which is not
 * always the attribute's default: `spaceBetween` defaults to 20/30/40 across
 * the tiers for a *new* slider, but a missing or corrupt value resolves to 0,
 * because inventing spacing for a slider that never asked for it is worse than
 * none. Where the two coincide, `fallback` is left out and reads from `default`.
 */

/**
 * @typedef {Object} NumberRange
 * @property {number} min        Lowest accepted value.
 * @property {number} max        Highest accepted value.
 * @property {number} default    The value block.json declares.
 * @property {number} [fallback] Used when a stored value is unusable.
 * @property {number} [step]     Editor increment, where it is not 1.
 */

/** @type {Object<string, NumberRange>} */
export const RANGES = {
	speed: { min: 100, max: 2000, step: 50, default: 300 },
	slidesPerView: { min: 1, max: 6, default: 1 },
	slidesPerGroup: { min: 1, max: 6, default: 1 },
	spaceBetween: { min: 0, max: 100, default: 20, fallback: 0 },
	autoplayDelay: { min: 500, max: 10000, step: 500, default: 5000 },
	// The extra looped slide each peek gutter needs. Capped low: more than a
	// slide or two of buffer costs the loop more than the blank gutter it fixes.
	loopAdditionalSlides: { min: 0, max: 3, default: 1 },
	arrowSize: { min: 24, max: 80, default: 44 },
	arrowBorderRadius: { min: 0, max: 50, default: 50 },
	paginationSize: { min: 4, max: 24, default: 8 },
	thumbnailSize: { min: 32, max: 120, default: 64 },
	// Milliseconds each slide takes to glide past in marquee mode.
	marqueeSpeed: { min: 1000, max: 20000, step: 500, default: 4000 },
};

/**
 * Fallbacks for the colour options.
 *
 * A colour that fails validation cannot simply be dropped — it is interpolated
 * into an inline custom property, so something has to take its place.
 *
 * @type {Object<string, string>}
 */
export const COLOR_FALLBACKS = {
	arrowColor: '#ffffff',
	arrowBackground: 'rgba(0,0,0,0.5)',
	paginationColor: '#007aff',
	paginationColorInactive: 'rgba(0,0,0,0.3)',
};

/**
 * The Swiper options each non-`slide` effect implies.
 *
 * `save.js` writes these into `data-swiper-config` and `sanitizeSwiperConfig()`
 * rebuilds them from the stored `effect` alone — it never reads the copies in
 * the payload — so the two agree only for as long as nobody edits one of them.
 * Defining them once removes the chance.
 *
 * Each entry is a factory rather than a literal because Swiper takes ownership
 * of the options object it is handed: two sliders on a page must not share one.
 *
 * @type {Object<string, () => Object>}
 */
const EFFECT_CONFIG = {
	fade: () => ( { fadeEffect: { crossFade: true } } ),
	flip: () => ( { flipEffect: { slideShadows: false } } ),
	creative: () => ( {
		creativeEffect: {
			prev: { shadow: false, translate: [ '-120%', 0, -500 ] },
			next: { translate: [ '120%', 0, 0 ] },
		},
	} ),
};

/**
 * The arguments `toNumber` needs for one option.
 *
 * @param {string} option Key in {@link RANGES}.
 * @return {{min: number, max: number, fallback: number}} Clamp arguments.
 */
export function clampArgs( option ) {
	const range = RANGES[ option ];

	return {
		min: range.min,
		max: range.max,
		fallback: range.fallback ?? range.default,
	};
}

/**
 * The props a `RangeControl` needs for one option.
 *
 * @param {string} option Key in {@link RANGES}.
 * @return {{min: number, max: number, step?: number}} Control props.
 */
export function rangeProps( option ) {
	const { min, max, step } = RANGES[ option ];

	return step ? { min, max, step } : { min, max };
}

/**
 * The fixed Swiper options one effect implies.
 *
 * @param {string} effect Validated effect name.
 * @return {Object} Options to merge into a Swiper config; empty for 'slide'.
 */
export function effectConfig( effect ) {
	return EFFECT_CONFIG[ effect ]?.() ?? {};
}
