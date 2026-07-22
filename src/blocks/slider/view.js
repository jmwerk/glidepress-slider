/**
 * Frontend slider initialisation using Swiper.js.
 *
 * Loaded only on pages that contain a glidepress/slider block
 * (declared via `viewScript` in block.json).
 */

import { __, sprintf } from '@wordpress/i18n';
import Swiper from 'swiper';
import {
	A11y,
	Autoplay,
	EffectCreative,
	EffectFade,
	EffectFlip,
	Keyboard,
	Navigation,
	Pagination,
} from 'swiper/modules';

import { sanitizeSwiperConfig, toEffect } from './config';

const SELECTOR = '.glidepress-slider, .jw-slider';
const INITIALISED = 'glidepressSliderReady';

const ARROW_PATHS = {
	prev: 'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z',
	next: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
};

/**
 * Build the arrow glyph markup used by both modern and migrated 1.x sliders.
 *
 * @param {string} direction Either `prev` or `next`.
 * @return {string} SVG markup.
 */
function arrowSvg( direction ) {
	return (
		'<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" ' +
		'aria-hidden="true" focusable="false">' +
		`<path d="${ ARROW_PATHS[ direction ] }" /></svg>`
	);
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
function normalizeLegacyConfig( raw ) {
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
 * Bring 1.x markup up to the structure the 2.0 stylesheet and runtime expect.
 *
 * Existing posts keep their saved 1.x markup until an editor re-opens and
 * re-saves them, so the frontend has to be able to render it as-is.
 *
 * @param {HTMLElement} sliderEl
 */
function upgradeLegacyMarkup( sliderEl ) {
	sliderEl.classList.add( 'glidepress-slider' );

	const effect = toEffect(
		[ ...sliderEl.classList ]
			.find( ( name ) => name.startsWith( 'jw-slider--effect-' ) )
			?.replace( 'jw-slider--effect-', '' )
	);
	sliderEl.classList.add( `glidepress-slider--${ effect }` );

	if ( sliderEl.classList.contains( 'jw-slider--overflow' ) ) {
		sliderEl.classList.add( 'glidepress-slider--overflow' );
	}

	if ( sliderEl.classList.contains( 'jw-slider--equal-height' ) ) {
		sliderEl.classList.add( 'glidepress-slider--equal-height' );
	}

	// 1.x put `.swiper-wrapper` directly on the block root; 2.0 nests it in
	// a `.swiper` viewport so the overflow/peek mode can escape the container.
	const wrapper = sliderEl.querySelector( ':scope > .swiper-wrapper' );
	if ( wrapper ) {
		const viewport = document.createElement( 'div' );
		viewport.className = 'swiper';
		wrapper.replaceWith( viewport );
		viewport.append( wrapper );
	}

	for ( const direction of [ 'prev', 'next' ] ) {
		const button = sliderEl.querySelector(
			`.swiper-button-${ direction }`
		);
		if ( ! button ) {
			continue;
		}

		button.classList.remove( `swiper-button-${ direction }` );
		button.classList.add( `glidepress-slider__${ direction }` );
		button.type = 'button';

		// 1.x relied on Swiper's icon font, which 2.0 no longer ships.
		if ( ! button.querySelector( 'svg' ) ) {
			button.innerHTML = arrowSvg( direction );
		}
	}

	const pagination = sliderEl.querySelector( '.swiper-pagination' );
	if ( pagination ) {
		pagination.classList.remove( 'swiper-pagination' );
		pagination.classList.add( 'glidepress-slider__pagination' );
		// 1.x marked this a tablist, but the bullets are not tabs.
		pagination.removeAttribute( 'role' );
	}

	// Map the 1.x custom-property names onto their 2.0 equivalents.
	const style = sliderEl.style;
	const aliases = [
		[ '--arrow-background', '--arrow-bg' ],
		[ '--arrow-background-radius', '--arrow-radius' ],
		[ '--pagination-inactive-color', '--pagination-color-inactive' ],
	];

	for ( const [ from, to ] of aliases ) {
		const value = style.getPropertyValue( from );
		if ( value && ! style.getPropertyValue( to ) ) {
			style.setProperty( to, value );
		}
	}
}

/**
 * @param {HTMLElement} sliderEl
 */
function initSlider( sliderEl ) {
	if ( sliderEl.dataset[ INITIALISED ] ) {
		return;
	}

	const isLegacy = sliderEl.classList.contains( 'jw-slider' );

	if ( isLegacy ) {
		upgradeLegacyMarkup( sliderEl );
	}

	const rawConfig = isLegacy
		? sliderEl.dataset.config
		: sliderEl.dataset.swiperConfig;

	if ( ! rawConfig ) {
		return;
	}

	let parsed;
	try {
		parsed = JSON.parse( rawConfig );
	} catch {
		return;
	}

	const isOverflow = sliderEl.classList.contains(
		'glidepress-slider--overflow'
	);

	// The peek presentation keys off Swiper's `swiper-slide-visible` classes,
	// which only exist with `watchSlidesProgress` on. Derive it from the class
	// rather than the stored config so legacy sliders and posts saved before
	// the option was written pick it up without a re-save.
	if ( isOverflow && parsed && typeof parsed === 'object' ) {
		parsed.watchSlidesProgress = true;
	}

	const userConfig = sanitizeSwiperConfig(
		isLegacy ? normalizeLegacyConfig( parsed ) : parsed
	);

	if ( ! userConfig ) {
		return;
	}

	// Hover-pausing is handled at the block level (see setupAutoplayControl),
	// so disarm Swiper's own listener — left on, it would resume autoplay the
	// moment the pointer moves from a slide onto an arrow or pagination dot.
	const pauseOnHover = Boolean( userConfig.autoplay?.pauseOnMouseEnter );
	if ( userConfig.autoplay ) {
		userConfig.autoplay.pauseOnMouseEnter = false;
	}

	const swiperEl = sliderEl.querySelector( '.swiper' );

	if ( ! swiperEl ) {
		return;
	}

	// Swiper refuses to loop when the slides cannot fill the viewport plus
	// its looped buffer (slides < slidesPerView + slidesPerGroup +
	// loopAdditionalSlides), so the peek buffer must give way when the slide
	// count is tight — e.g. 4 slides at 3 per view. A blank peek slot on the
	// wrap boundary is cosmetic; a dead loop is not. Clamped per breakpoint
	// because each has its own slidesPerView: mobile at 1 per view usually
	// still has room for the full buffer.
	if ( userConfig.loop && userConfig.loopAdditionalSlides ) {
		const slideCount =
			swiperEl.querySelectorAll( '.swiper-slide' ).length;
		const requested = userConfig.loopAdditionalSlides;
		const clamp = ( perView ) =>
			Math.max( 0, Math.min( requested, slideCount - perView - 1 ) );

		for ( const breakpoint of Object.values(
			userConfig.breakpoints ?? {}
		) ) {
			breakpoint.loopAdditionalSlides = clamp(
				breakpoint.slidesPerView
			);
		}

		userConfig.loopAdditionalSlides = clamp( userConfig.slidesPerView );
	}

	const prevEl = sliderEl.querySelector( '.glidepress-slider__prev' );
	const nextEl = sliderEl.querySelector( '.glidepress-slider__next' );
	const paginationEl = sliderEl.querySelector(
		'.glidepress-slider__pagination'
	);

	// The saved markup carries English fallbacks for the no-JS case; replace
	// them with strings in the visitor's locale now that we can.
	if ( prevEl ) {
		prevEl.setAttribute(
			'aria-label',
			__( 'Previous slide', 'glidepress-slider' )
		);
	}

	if ( nextEl ) {
		nextEl.setAttribute(
			'aria-label',
			__( 'Next slide', 'glidepress-slider' )
		);
	}

	// Pre-2.0 markup hid the pagination from assistive tech while leaving its
	// buttons focusable. Undo that here so old content is fixed too.
	paginationEl?.removeAttribute( 'aria-hidden' );

	if ( ! sliderEl.getAttribute( 'aria-label' ) ) {
		sliderEl.setAttribute(
			'aria-label',
			__( 'Slider', 'glidepress-slider' )
		);
	}

	const modules = [ A11y, Keyboard ];
	if ( prevEl && nextEl ) {
		modules.push( Navigation );
	}
	if ( paginationEl ) {
		modules.push( Pagination );
	}
	if ( userConfig.autoplay ) {
		modules.push( Autoplay );
	}

	const effectModules = {
		fade: EffectFade,
		flip: EffectFlip,
		creative: EffectCreative,
	};
	if ( effectModules[ userConfig.effect ] ) {
		modules.push( effectModules[ userConfig.effect ] );
	}

	/** @type {import('swiper').SwiperOptions} */
	const config = {
		...userConfig,
		modules,
		a11y: {
			enabled: true,
			prevSlideMessage: __( 'Previous slide', 'glidepress-slider' ),
			nextSlideMessage: __( 'Next slide', 'glidepress-slider' ),
			paginationBulletMessage: sprintf(
				/* translators: %s: slide number. */
				__( 'Go to slide %s', 'glidepress-slider' ),
				'{{index}}'
			),
		},
		...( prevEl &&
			nextEl && {
				navigation: { prevEl, nextEl },
			} ),
		...( paginationEl && {
			pagination: {
				el: paginationEl,
				clickable: true,
				renderBullet( _index, className ) {
					return `<button type="button" class="${ className }"></button>`;
				},
			},
		} ),
	};

	const swiper = new Swiper( swiperEl, config );
	sliderEl.dataset[ INITIALISED ] = 'true';

	if ( isOverflow ) {
		observeOverflowHeight( swiper );
	}

	if ( userConfig.autoplay ) {
		setupAutoplayControl( swiper, sliderEl, pauseOnHover );
	}
}

/**
 * Central start/stop control for autoplay.
 *
 * Two signals can suspend autoplay: the visitor prefers reduced motion, or
 * pause-on-hover is on and the pointer is over the block. Both feed one
 * `sync()` so they cannot fight each other — leaving the slider must not
 * restart autoplay for a reduced-motion visitor.
 *
 * Swiper's own `pauseOnMouseEnter` is deliberately not used: it only watches
 * the inner `.swiper` viewport, while the arrows and pagination render
 * outside it, overlaid on the slider. With Swiper's listener, hovering an
 * arrow would not pause, and moving from a slide onto an arrow would fire a
 * `pointerleave` that resumes autoplay mid-hover. Listening on the block
 * root covers everything the visitor perceives as "the slider". `stop()` is
 * used rather than `pause()` because Swiper's internal transition-end
 * handler resumes a paused autoplay but respects a stopped one.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl
 * @param {boolean}                 pauseOnHover
 */
function setupAutoplayControl( swiper, sliderEl, pauseOnHover ) {
	const reducedMotion = window.matchMedia(
		'(prefers-reduced-motion: reduce)'
	);
	let hovered = false;

	const sync = () => {
		if ( swiper.destroyed ) {
			return;
		}

		if ( reducedMotion.matches || hovered ) {
			swiper.autoplay?.stop();
		} else {
			swiper.autoplay?.start();
		}
	};

	reducedMotion.addEventListener( 'change', sync );

	if ( pauseOnHover ) {
		const onHoverChange = ( isInside ) => ( event ) => {
			// Touch "hover" is just a tap; pausing on it would strand the
			// slider paused with no pointerleave to ever resume it.
			if ( event.pointerType !== 'mouse' ) {
				return;
			}
			hovered = isInside;
			sync();
		};

		sliderEl.addEventListener( 'pointerenter', onHoverChange( true ) );
		sliderEl.addEventListener( 'pointerleave', onHoverChange( false ) );
	}

	sync();
}

/**
 * Scale, dim and height-cap inactive slides in overflow/peek mode.
 *
 * @param {import('swiper').Swiper} swiper
 */
function applyOverflowScaling( swiper ) {
	// With slides-per-view > 1 several slides sit inside the viewport at
	// once, and only the leftmost carries `swiper-slide-active` — keying the
	// treatment off that class would dim, shrink and inert slides the visitor
	// is looking at. `watchSlidesProgress` (forced on in overflow mode) marks
	// every in-viewport slide `swiper-slide-visible`; the peeked neighbours,
	// revealed purely by CSS overflow, never get it.
	let inView = swiper.slides.filter( ( slide ) =>
		slide.classList.contains( 'swiper-slide-visible' )
	);

	if ( ! inView.length ) {
		inView = swiper.slides.filter( ( slide ) =>
			slide.classList.contains( 'swiper-slide-active' )
		);
	}

	// Peek mode needs `overflow: visible` on the viewport to show the
	// neighbours, and CSS cannot clip one axis without clipping the other, so
	// a peeked slide taller than the in-view row would otherwise render past
	// the slider and over whatever follows it on the page. Cap the peeked
	// slides to the tallest in-view slide instead.
	//
	// Release the incoming slides' own caps before measuring them — they were
	// peeked slides a moment ago, and measuring them capped would ratchet
	// every slide down to the previous row's height.
	inView.forEach( ( slide ) => {
		slide.style.maxHeight = '';
	} );

	const cap = inView.length
		? `${ Math.max( ...inView.map( ( slide ) => slide.offsetHeight ) ) }px`
		: '';

	swiper.slides.forEach( ( slide ) => {
		const isInView = inView.includes( slide );
		slide.style.opacity = isInView ? '1' : '0.7';
		slide.style.transform = isInView ? 'scale(1)' : 'scale(0.9)';
		slide.style.maxHeight = isInView ? '' : cap;

		// `inert` rather than `aria-hidden`: these slides hold real links and
		// buttons, and hiding a focusable element from assistive tech while
		// leaving it tabbable is a WCAG 4.1.2 failure.
		if ( isInView ) {
			slide.removeAttribute( 'inert' );
		} else {
			slide.setAttribute( 'inert', '' );
		}
	} );
}

/**
 * Keep the overflow/peek presentation in sync with the in-view slides' height.
 *
 * The height is only knowable at runtime and keeps moving after init — lazy
 * images and embedded iframes resolve late, and responsive text reflows — so
 * watch the slides rather than measuring once.
 *
 * @param {import('swiper').Swiper} swiper
 */
function observeOverflowHeight( swiper ) {
	let queued = false;

	const sync = () => {
		if ( queued ) {
			return;
		}

		// Capping the peeked slides resizes them, which re-triggers the
		// observer; coalescing into one frame keeps that from looping.
		queued = true;
		window.requestAnimationFrame( () => {
			queued = false;
			if ( swiper.destroyed ) {
				return;
			}

			applyOverflowScaling( swiper );

			// An in-view slide can grow after Swiper last measured it — a
			// late iframe or image, or reflowed text — and Swiper only
			// recomputes the container height on transition/resize. Without
			// this the slide overflows the container. `updateAutoHeight`
			// resizes the wrapper to the (now released and re-measured)
			// in-view slides; the 0ms arg skips its transition so there is
			// no lag.
			if ( swiper.params.autoHeight ) {
				swiper.updateAutoHeight( 0 );
			}
		} );
	};

	sync();
	swiper.on( 'slideChange', sync );
	swiper.on( 'resize', sync );
	swiper.on( 'update', sync );

	if ( typeof window.ResizeObserver === 'undefined' ) {
		return;
	}

	const observer = new window.ResizeObserver( sync );
	swiper.slides.forEach( ( slide ) => observer.observe( slide ) );
	swiper.on( 'destroy', () => observer.disconnect() );
}

/**
 * Initialise every slider currently in the document.
 *
 * Safe to call repeatedly — already-initialised sliders are skipped — so
 * themes that inject content later can re-run it.
 */
export function initSliders() {
	document.querySelectorAll( SELECTOR ).forEach( initSlider );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', initSliders );
} else {
	initSliders();
}

// Let themes and plugins re-scan after injecting content (AJAX pagination,
// infinite scroll, page builders that render blocks on demand).
document.addEventListener( 'glidepress-slider:refresh', initSliders );
