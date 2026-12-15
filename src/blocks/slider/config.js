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
 * @param {unknown} value An author-entered length, such as `60vh` or `480px`.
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

/** A third-party feature's name: `vendor/feature`, as block names are spelled. */
export const EXTENSION_NAME = /^[a-z0-9-]+\/[a-z0-9-]+$/;

/**
 * Plain JSON data, copied into fresh objects, for a third-party feature.
 *
 * Its options are its own business, so they are not checked against any list,
 * only rebuilt the way the rest of the config is: keys that would reach an
 * object's prototype are dropped, and anything that is not a string, finite
 * number, boolean, null, array or plain object goes too. Depth is capped so a
 * hostile post cannot hand the runtime something absurd to walk.
 *
 * @param {unknown} value
 * @param {number}  [depth]
 * @return {unknown} The copy, or undefined to drop the value.
 */
function plainData( value, depth = 0 ) {
	if ( value === null || typeof value === 'string' || typeof value === 'boolean' ) {
		return value;
	}
	if ( typeof value === 'number' ) {
		return Number.isFinite( value ) ? value : undefined;
	}
	if ( depth >= 6 || typeof value !== 'object' ) {
		return undefined;
	}
	if ( Array.isArray( value ) ) {
		return value
			.slice( 0, 100 )
			.map( ( item ) => plainData( item, depth + 1 ) )
			.filter( ( item ) => item !== undefined );
	}

	const copy = {};
	for ( const key of Object.keys( value ).slice( 0, 100 ) ) {
		if ( key === '__proto__' || key === 'constructor' || key === 'prototype' ) {
			continue;
		}
		const item = plainData( value[ key ], depth + 1 );
		if ( item !== undefined ) {
			copy[ key ] = item;
		}
	}
	return copy;
}

/**
 * Rebuild a Swiper options object from untrusted JSON.
 *
 * @param {unknown} raw Parsed contents of the config attribute.
 * @return {Object|null} Sanitised options, or null if the input was unusable.
 */
export function sanitizeSwiperConfig( raw ) {
	if ( ! raw || typeof raw !== 'object' || Array.isArray( raw ) ) {
		return null;
	}

	const effect = toEffect( raw.effect );
	const isSlideEffect = effect === 'slide';

	// Whole slides, read as Render.php reads them for the layout it paints before
	// Swiper builds; a fraction here would reflow the slider once it does.
	const slidesPerView = ( value ) =>
		isSlideEffect
			? Math.floor( toNumber( value, clampArgs( 'slidesPerView' ) ) )
			: 1;
	const spaceBetween = ( value ) =>
		Math.floor( toNumber( value, clampArgs( 'spaceBetween' ) ) );
	// Advancing by more than a viewport would step over slides the visitor
	// never sees, so the group is capped at that breakpoint's slides per view
	// — which also pins it to 1 for the single-slide effects.
	const slidesPerGroup = ( value, perView ) =>
		Math.min(
			perView,
			Math.floor( toNumber( value, clampArgs( 'slidesPerGroup' ) ) ),
		);

	// A tier without a breakpoint of its own takes the narrower one's, as Swiper
	// and Render.php do; save.js always writes both, so only a filter omits one.
	const breakpoints = {};
	let narrower = raw;
	for ( const width of [ 768, 1024 ] ) {
		const own =
			raw.breakpoints && typeof raw.breakpoints === 'object'
				? raw.breakpoints[ width ]
				: undefined;
		const source = own ?? narrower;
		narrower = source;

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

		if ( toBool( raw.autoplay?.countdown ) ) {
			config.autoplay.countdown = true;
		}

		if ( toBool( raw.autoplay?.zoom ) ) {
			config.autoplay.zoom = true;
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
	// Marquee: a looping, undraggable row, with a pause button unless the author turns it off.
	// Driven by marquee.js rather than Swiper's autoplay, so `delay` plays no part.
	if ( effect === 'slide' && raw.marquee && typeof raw.marquee === 'object' ) {
		config.marquee = {
			speed: toNumber( raw.marquee.speed, clampArgs( 'marqueeSpeed' ) ),
			...( toBool( raw.marquee.reverse ) && { reverse: true } ),
		};
		config.loop = true;
		config.allowTouchMove = false;
		// marquee.js glides one slide per `speed`; a bigger step would multiply the pace.
		config.slidesPerGroup = 1;
		Object.values( config.breakpoints ).forEach( ( tier ) => {
			tier.slidesPerGroup = 1;
		} );
		config.autoplay = {
			delay: 0,
			disableOnInteraction: false,
			pauseOnMouseEnter: toBool( raw.autoplay?.pauseOnMouseEnter, true ),
			showPauseButton: toBool( raw.autoplay?.showPauseButton, true ),
		};
	}

	// Whole options are built here from a flag, never copied: Swiper reads
	// nested objects under both keys. A marquee positions the track itself.
	if ( ! config.marquee ) {
		if ( isSlideEffect && toBool( raw.centeredSlides ) ) {
			config.centeredSlides = true;
		}
		if ( isSlideEffect && toBool( raw.freeMode ) ) {
			config.freeMode = { enabled: true };
		}
		// Sideways gestures only, so the page still scrolls under the pointer,
		// and handed back at either end of a slider that does not loop.
		if ( toBool( raw.mousewheel ) ) {
			config.mousewheel = { forceToAxis: true, releaseOnEdges: true };
		}
		// Slides share the height the stylesheet gives the viewport, so none sets it.
		if ( isSlideEffect && raw.direction === 'vertical' ) {
			config.direction = 'vertical';
			config.autoHeight = false;
			delete config.watchSlidesProgress;
		}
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

	// Options for third-party features (see features.js), under their own names.
	if ( raw.extensions && typeof raw.extensions === 'object' && ! Array.isArray( raw.extensions ) ) {
		const extensions = {};
		for ( const name of Object.keys( raw.extensions ) ) {
			if ( EXTENSION_NAME.test( name ) ) {
				extensions[ name ] = plainData( raw.extensions[ name ], 1 ) ?? null;
			}
		}
		if ( Object.keys( extensions ).length ) {
			config.extensions = extensions;
		}
	}

	if ( config.loop && config.watchSlidesProgress ) {
		config.loopAdditionalSlides = toNumber(
			raw.loopAdditionalSlides,
			clampArgs( 'loopAdditionalSlides' ),
		);
	}

	return config;
}
