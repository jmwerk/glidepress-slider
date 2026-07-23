/**
 * Shared validation helpers for slider configuration.
 *
 * The frontend reads its Swiper options from a `data-swiper-config` attribute
 * that lives in post content, so it is only as trustworthy as the lowest-
 * privileged user who can edit that post. Everything here builds values from
 * scratch against a fixed allowlist rather than copying an untrusted object,
 * which keeps keys like `__proto__` from ever reaching Swiper's option merge.
 */

export const EFFECTS = [ 'slide', 'fade', 'flip', 'creative' ];

export const PAGINATION_TYPES = [ 'bullets', 'fraction', 'progressbar' ];

/**
 * Accepts hex, rgb()/rgba(), hsl()/hsla() and custom-property references.
 * Anything else is rejected so an attribute value cannot break out of the
 * inline `style` declaration it is interpolated into.
 */
const COLOR_PATTERN =
	/^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/-]+\)|var\(\s*--[\w-]+\s*\))$/i;

/**
 * @param {*}       value
 * @param {boolean} fallback
 * @return {boolean} A real boolean.
 */
export function toBool( value, fallback = false ) {
	return typeof value === 'boolean' ? value : fallback;
}

/**
 * @param {*}      value
 * @param {Object} bounds
 * @param {number} bounds.min
 * @param {number} bounds.max
 * @param {number} bounds.fallback
 * @return {number} A finite number clamped into range.
 */
export function toNumber( value, { min, max, fallback } ) {
	const number = typeof value === 'number' ? value : parseFloat( value );

	if ( ! Number.isFinite( number ) ) {
		return fallback;
	}

	return Math.min( max, Math.max( min, number ) );
}

/**
 * @param {*} value
 * @return {string} A known effect name.
 */
export function toEffect( value ) {
	return EFFECTS.includes( value ) ? value : 'slide';
}

/**
 * @param {*} value
 * @return {string} A known pagination type; anything else falls back to bullets.
 */
export function toPaginationType( value ) {
	return PAGINATION_TYPES.includes( value ) ? value : 'bullets';
}

/**
 * @param {*}      value
 * @param {string} fallback
 * @return {string} A CSS colour safe to inline.
 */
export function toColor( value, fallback ) {
	return typeof value === 'string' && COLOR_PATTERN.test( value.trim() )
		? value.trim()
		: fallback;
}

/**
 * Reshape a 1.x `data-config` payload into the modern option shape.
 *
 * 1.x stored a single author-defined breakpoint and wrote lengths as CSS
 * strings ("40px"); both are normalised here before validation runs.
 *
 * @param {Object} raw Parsed legacy config.
 * @return {Object} Config in the modern shape.
 */
export function normalizeLegacyConfig( raw ) {
	const legacyBreakpoints =
		raw.breakpoints && typeof raw.breakpoints === 'object'
			? raw.breakpoints
			: {};

	// 1.x only ever wrote one breakpoint; if several exist take the widest.
	const widest = Object.keys( legacyBreakpoints )
		.map( Number )
		.filter( Number.isFinite )
		.sort( ( a, b ) => b - a )[ 0 ];

	const wide = widest !== undefined ? legacyBreakpoints[ widest ] : undefined;

	return {
		...raw,
		breakpoints: {
			768: wide ?? {},
			1024: wide ?? {},
		},
	};
}

/**
 * Rebuild a Swiper options object from untrusted JSON.
 *
 * @param {*} raw Parsed contents of the config attribute.
 * @return {Object|null} Sanitised options, or null if the input was unusable.
 */
export function sanitizeSwiperConfig( raw ) {
	if ( ! raw || typeof raw !== 'object' || Array.isArray( raw ) ) {
		return null;
	}

	const effect = toEffect( raw.effect );
	const isSlideEffect = effect === 'slide';

	const slidesPerView = ( value ) =>
		isSlideEffect ? toNumber( value, { min: 1, max: 6, fallback: 1 } ) : 1;
	const spaceBetween = ( value ) =>
		toNumber( value, { min: 0, max: 100, fallback: 0 } );
	// Advancing by more than a viewport would step over slides the visitor
	// never sees, so the group is capped at that breakpoint's slides per view
	// — which also pins it to 1 for the single-slide effects.
	const slidesPerGroup = ( value, perView ) =>
		Math.min( perView, toNumber( value, { min: 1, max: 6, fallback: 1 } ) );

	const breakpoints = {};
	for ( const width of [ 768, 1024 ] ) {
		const source =
			raw.breakpoints && typeof raw.breakpoints === 'object'
				? raw.breakpoints[ width ]
				: undefined;

		const perView = slidesPerView( source?.slidesPerView );

		breakpoints[ width ] = {
			slidesPerView: perView,
			slidesPerGroup: slidesPerGroup( source?.slidesPerGroup, perView ),
			spaceBetween: spaceBetween( source?.spaceBetween ),
		};
	}

	const basePerView = slidesPerView( raw.slidesPerView );

	const config = {
		effect,
		speed: toNumber( raw.speed, { min: 100, max: 2000, fallback: 300 } ),
		loop: toBool( raw.loop ),
		autoHeight: toBool( raw.autoHeight, true ),
		allowTouchMove: toBool( raw.allowTouchMove, true ),
		slidesPerView: basePerView,
		slidesPerGroup: slidesPerGroup( raw.slidesPerGroup, basePerView ),
		spaceBetween: spaceBetween( raw.spaceBetween ),
		keyboard: {
			enabled: toBool( raw.keyboard?.enabled, true ),
			onlyInViewport: true,
		},
		paginationType: toPaginationType( raw.paginationType ),
		breakpoints,
	};

	if ( raw.autoplay ) {
		config.autoplay = {
			delay: toNumber( raw.autoplay?.delay, {
				min: 500,
				max: 10000,
				fallback: 5000,
			} ),
			disableOnInteraction: false,
			pauseOnMouseEnter: toBool(
				raw.autoplay?.pauseOnMouseEnter,
				true
			),
			showPauseButton: toBool(
				raw.autoplay?.showPauseButton,
				true
			),
		};
	}

	if ( effect === 'fade' ) {
		config.fadeEffect = { crossFade: true };
	}

	if ( effect === 'flip' ) {
		config.flipEffect = { slideShadows: false };
	}

	if ( effect === 'creative' ) {
		config.creativeEffect = {
			prev: { shadow: false, translate: [ '-120%', 0, -500 ] },
			next: { translate: [ '120%', 0, 0 ] },
		};
	}

	if ( toBool( raw.watchSlidesProgress ) ) {
		config.watchSlidesProgress = true;
	}

	// In overflow (peek) + loop mode the neighbours are revealed purely by CSS
	// (overflow: visible), so Swiper counts only the in-viewport slides as
	// visible and keeps no wrap-around slide in the off-viewport peek slots —
	// the boundary slides show blank on the wrapping side. One extra looped
	// slide per side fills both peeks. Derived here rather than trusted from
	// `save.js` so that posts saved before this fix pick it up on the next
	// load without a re-save; an explicit attribute may still raise it
	// (clamped) for wider peeks, and 0 is honoured as an opt-out. `view.js`
	// clamps it again against the real slide count at init — Swiper refuses
	// to loop at all when slides < slidesPerView + slidesPerGroup + this.
	if ( config.loop && config.watchSlidesProgress ) {
		config.loopAdditionalSlides = toNumber( raw.loopAdditionalSlides, {
			min: 0,
			max: 3,
			fallback: 1,
		} );
	}

	return config;
}
