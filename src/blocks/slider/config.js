/**
 * Shared validation helpers for slider configuration.
 *
 * The frontend reads its Swiper options from a `data-swiper-config` attribute
 * that lives in post content, so it is only as trustworthy as the lowest-
 * privileged user who can edit that post. Everything here builds values from
 * scratch against a fixed allowlist rather than copying an untrusted object,
 * which keeps keys like `__proto__` from ever reaching Swiper's option merge.
 */

import { clampArgs, effectConfig } from './schema';

export const EFFECTS = [ 'slide', 'fade', 'flip', 'creative' ];

export const PAGINATION_TYPES = [ 'bullets', 'fraction', 'progressbar' ];

/**
 * Accepts hex, rgb()/rgba(), hsl()/hsla() and custom-property references.
 * Anything else is rejected so an attribute value cannot break out of the
 * inline `style` declaration it is interpolated into.
 */
const COLOR_PATTERN =
	/^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/-]+\)|var\(\s*--[\w-]+\s*\))$/i;

export function toBool( value, fallback = false ) {
	return typeof value === 'boolean' ? value : fallback;
}

export function toNumber( value, { min, max, fallback } ) {
	const number = typeof value === 'number' ? value : parseFloat( value );

	if ( ! Number.isFinite( number ) ) {
		return fallback;
	}

	return Math.min( max, Math.max( min, number ) );
}

export function toEffect( value ) {
	return EFFECTS.includes( value ) ? value : 'slide';
}

export function toPaginationType( value ) {
	return PAGINATION_TYPES.includes( value ) ? value : 'bullets';
}

/**
 * A CSS length safe to print in a style attribute, or '' for anything else.
 *
 * @param {*} value An author-entered length, such as `60vh` or `480px`.
 * @return {string} The length, normalised, or ''.
 */
export function toLength( value ) {
	const match = /^\s*(\d{1,4}(?:\.\d{1,2})?)\s*(px|em|rem|vh|vw|svh|lvh|dvh|%)\s*$/i.exec(
		String( value ?? '' ),
	);

	return match ? `${ Number( match[ 1 ] ) }${ match[ 2 ].toLowerCase() }` : '';
}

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
		isSlideEffect ? toNumber( value, clampArgs( 'slidesPerView' ) ) : 1;
	const spaceBetween = ( value ) =>
		toNumber( value, clampArgs( 'spaceBetween' ) );
	// Advancing by more than a viewport would step over slides the visitor
	// never sees, so the group is capped at that breakpoint's slides per view
	// — which also pins it to 1 for the single-slide effects.
	const slidesPerGroup = ( value, perView ) =>
		Math.min( perView, toNumber( value, clampArgs( 'slidesPerGroup' ) ) );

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
		speed: toNumber( raw.speed, clampArgs( 'speed' ) ),
		loop: toBool( raw.loop ),
		// Looping with a slides-per-group that does not divide the slide count
		// otherwise has Swiper pad the run with real empty slides, which the
		// visitor can then land on and which collect a pagination bullet and an
		// a11y label apiece. Worse, it only clears them again on a breakpoint
		// whose own group size is above one, so a tier at one per group inherits
		// them as ordinary slides. Swiper warns to the console instead and
		// leaves the last group short, which is the better failure.
		loopAddBlankSlides: false,
		autoHeight: toBool( raw.autoHeight, true ),
		allowTouchMove: toBool( raw.allowTouchMove, true ),
		slidesPerView: basePerView,
		slidesPerGroup: slidesPerGroup( raw.slidesPerGroup, basePerView ),
		spaceBetween: spaceBetween( raw.spaceBetween ),
		keyboard: {
			enabled: toBool( raw.keyboard?.enabled, true ),
			onlyInViewport: true,
			// Swiper listens on the document and preventDefaults whatever it
			// acts on, so with this left at its default a slider anywhere in
			// the viewport swallows the visitor's PageUp/PageDown and moves
			// itself instead of scrolling the page. The arrow keys are a
			// carousel's to take; the paging keys are the page's.
			pageUpDown: false,
		},
		paginationType: toPaginationType( raw.paginationType ),
		breakpoints,
	};

	if ( raw.autoplay ) {
		config.autoplay = {
			delay: toNumber( raw.autoplay?.delay, clampArgs( 'autoplayDelay' ) ),
			disableOnInteraction: false,
			pauseOnMouseEnter: toBool(
				raw.autoplay?.pauseOnMouseEnter,
				true,
			),
			showPauseButton: toBool(
				raw.autoplay?.showPauseButton,
				true,
			),
		};

		// Keeps running for a visitor who prefers reduced motion, changing by fade.
		if ( toBool( raw.autoplay?.reducedMotion ) ) {
			config.autoplay.reducedMotion = true;
		}
	}

	// Derived from the validated effect, not copied from `raw` — the stored
	// per-effect options are ignored entirely.
	Object.assign( config, effectConfig( effect ) );

	if ( toBool( raw.watchSlidesProgress ) ) {
		config.watchSlidesProgress = true;
	}

	// In overflow (peek) + loop mode the neighbours show in the viewport's own
	// padding, which sits outside the area Swiper sizes its slides against, so
	// it keeps no wrap-around slide in those peek slots — the boundary slides
	// show blank on the wrapping side. One extra looped slide per side fills
	// both peeks. Derived here rather than trusted from
	// `save.js` so that posts saved before this fix pick it up on the next
	// load without a re-save; an explicit attribute may still raise it
	// (clamped) for wider peeks, and 0 is honoured as an opt-out. `view.js`
	// clamps it again against the real slide count at init — Swiper refuses
	// to loop at all when slides < slidesPerView + slidesPerGroup + this.
	// Marquee: a looping, undraggable row that always offers a pause button (WCAG 2.2.2).
	// Driven by marquee.js rather than Swiper's autoplay, so `delay` plays no part.
	if ( effect === 'slide' && raw.marquee && typeof raw.marquee === 'object' ) {
		config.marquee = {
			speed: toNumber( raw.marquee.speed, clampArgs( 'marqueeSpeed' ) ),
		};
		config.loop = true;
		config.allowTouchMove = false;
		config.autoplay = {
			delay: 0,
			disableOnInteraction: false,
			pauseOnMouseEnter: toBool( raw.autoplay?.pauseOnMouseEnter, true ),
			showPauseButton: true,
		};
	}

	if ( toBool( raw.thumbnails ) ) {
		config.thumbnails = true;
	}

	if ( toBool( raw.hashNavigation ) ) {
		config.hashNavigation = true;
	}

	if ( toBool( raw.shuffle ) ) {
		config.shuffle = true;
	}

	if ( config.loop && config.watchSlidesProgress ) {
		config.loopAdditionalSlides = toNumber(
			raw.loopAdditionalSlides,
			clampArgs( 'loopAdditionalSlides' ),
		);
	}

	return config;
}
