/**
 * Frontend slider initialisation using Swiper.js.
 *
 * Loaded only on pages that contain a glidepress/slider block
 * (declared via `viewScript` in block.json).
 */

import Swiper from 'swiper';
import {
	A11y,
	Autoplay,
	Keyboard,
	Navigation,
	Pagination,
} from 'swiper/modules';

import { createPauseButton, setupAutoplayControl } from './autoplay-control';
import { normalizeLegacyConfig, sanitizeSwiperConfig, toEffect } from './config';
import { DEVICE_QUERIES, HIDE_CLASSES, currentDevice } from './device';
import { SELECTOR, isNestedSlider, ownElement } from './dom';
import { applyLoopBuffer } from './loop';
import {
	applyPeekBreakout,
	fillPeekGutters,
	observeOverflowHeight,
	trackPeekBreakout,
	widenPeekLookahead,
} from './overflow-runtime';
import { text } from './strings';
import { featuresFor, loadFeatures } from './features';
import { playEmbed, setupMediaPausing, watchMediaPlayback } from './media';
import { loadNearbyImages } from './nearby';
import { fadeThrough } from './reduced-motion';
import { liftOverlays } from './overlay';
import { assignKeyboard, shareKeyboard } from './keyboard-owner';
import { shuffleSlides } from './shuffle';

const INITIALISED = 'glidepressSliderReady';

/**
 * Everything to undo for each initialised slider, keyed by its block root.
 *
 * A slider registers against objects that outlive it — its media queries, the
 * document element, `window` — so taking the block out of the page releases
 * none of them, and every one holds the detached block and its dead Swiper
 * through a closure. Themes are invited to swap sliders in and out (see the
 * refresh event at the foot of this file), so those registrations have to be
 * revocable or a paginated archive leaks one set per page it renders.
 *
 * Strong keys, deliberately. Those same registrations already pin the element,
 * so weak ones would keep nothing collectable alive — and a sweep has to be
 * able to enumerate what it is sweeping.
 *
 * @type {Map<HTMLElement, Array<() => void>>}
 */
const teardowns = new Map();

/**
 * Undo one slider's initialisation.
 *
 * The Swiper instance is destroyed first, which is what takes off the
 * listeners and observers registered per instance further down this file: they
 * all hang off its `destroy` event, so they come away with it.
 *
 * @param {HTMLElement} sliderEl
 */
function destroySlider( sliderEl ) {
	const cleanups = teardowns.get( sliderEl );

	if ( ! cleanups ) {
		return;
	}

	teardowns.delete( sliderEl );

	// Left standing, this would make the teardown final: a slider torn down
	// while still on the page could never be initialised again, which is
	// exactly what a theme moving one across the document needs to do.
	delete sliderEl.dataset[ INITIALISED ];

	for ( const cleanup of cleanups ) {
		cleanup();
	}
}

const ARROW_PATHS = {
	prev: 'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z',
	next: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
};

function arrowSvg( direction ) {
	return (
		'<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" ' +
		'aria-hidden="true" focusable="false">' +
		`<path d="${ ARROW_PATHS[ direction ] }" /></svg>`
	);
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
			?.replace( 'jw-slider--effect-', '' ),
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
		const button = ownElement( sliderEl, `.swiper-button-${ direction }` );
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

	const pagination = ownElement( sliderEl, '.swiper-pagination' );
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
 * How far below/above the viewport a slider still counts as near — enough
 * that a visitor scrolling towards one finds it already built.
 */
const NEAR_VIEWPORT_MARGIN = '200px 0px';

/**
 * Hold off building Swiper until the slider is on screen or close to it.
 *
 * Constructing Swiper is the expensive part of initialising a slider — laying
 * out every slide and, for autoplay, starting a timer — for a visitor who may
 * scroll nowhere near it. A slider already in the opening viewport still
 * builds essentially immediately: the observer's first callback lands before
 * the visitor could have interacted with anything, so this introduces no
 * flash of un-built markup above the fold.
 *
 * @param {HTMLElement}       sliderEl
 * @param {Array<() => void>} cleanups Undo list to append the observer's
 *                                     disconnect to.
 * @param {() => void}        start    Builds the Swiper instance.
 */
function deferUntilNearViewport( sliderEl, cleanups, start ) {
	if ( typeof window.IntersectionObserver === 'undefined' ) {
		start();
		return;
	}

	const observer = new window.IntersectionObserver(
		( entries ) => {
			if ( ! entries.some( ( entry ) => entry.isIntersecting ) ) {
				return;
			}

			observer.disconnect();
			start();
		},
		{ rootMargin: NEAR_VIEWPORT_MARGIN },
	);

	observer.observe( sliderEl );

	// The only registration a slider makes before Swiper exists — one left
	// running past the slider leaving the page while still pending would have
	// nothing else to release.
	cleanups.push( () => observer.disconnect() );
}

/**
 * Hand a newly built Swiper instance to whatever else on the page wants it.
 *
 * Building is deferred until a slider nears the viewport, so third-party code
 * has no fixed moment at which `.swiper.swiper` exists — this is that moment.
 * Fired again with the replacement whenever a responsive rebuild swaps the
 * instance, and bubbling, so one listener on the document hears every slider
 * (nested ones included: check `event.target`).
 *
 * @param {HTMLElement}             sliderEl
 * @param {import('swiper').Swiper} swiper
 * @param {boolean}                 rebuilt  Whether it replaces an earlier one.
 */
function announceReady( sliderEl, swiper, rebuilt ) {
	sliderEl.dispatchEvent(
		new window.CustomEvent( 'glidepress-slider:ready', {
			bubbles: true,
			detail: { swiper, rebuilt },
		} ),
	);
}

function initSlider( sliderEl ) {
	// A slider already waiting on its own observer is in `teardowns` before
	// Swiper ever exists (see the end of this function) — this catches a
	// re-scan finding it still pending, not only one already built.
	if ( sliderEl.dataset[ INITIALISED ] || teardowns.has( sliderEl ) ) {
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

	// Fade, flip and creative stack their slides in one place, so they have no edges
	// to peek at; Render.php drops the class too, this covers markup it never saw.
	const isOverflow =
		sliderEl.classList.contains( 'glidepress-slider--overflow' ) &&
		toEffect( parsed?.effect ) === 'slide';

	if ( ! isOverflow ) {
		sliderEl.classList.remove( 'glidepress-slider--overflow' );
	}

	// The peek presentation keys off Swiper's per-slide offsets, which it only
	// keeps up to date with `watchSlidesProgress` on. Derive it from the class
	// rather than the stored config so legacy sliders and posts saved before
	// the option was written pick it up without a re-save.
	if ( isOverflow && parsed && typeof parsed === 'object' ) {
		parsed.watchSlidesProgress = true;
	}

	const userConfig = sanitizeSwiperConfig(
		isLegacy ? normalizeLegacyConfig( parsed ) : parsed,
	);

	if ( ! userConfig ) {
		return;
	}

	const swiperEl = ownElement( sliderEl, '.swiper' );

	if ( ! swiperEl ) {
		return;
	}

	// A slide can hold another slider. Swiper needs to know when it is the
	// inner one so it stops a drag from propagating out and dragging the
	// parent track along with it.
	const isNested = isNestedSlider( sliderEl );

	// Hover-pausing is handled at the block level (see setupAutoplayControl),
	// so disarm Swiper's own listener — left on, it would resume autoplay the
	// moment the pointer moves from a slide onto an arrow or pagination dot.
	const pauseOnHover = Boolean( userConfig.autoplay?.pauseOnMouseEnter );
	if ( userConfig.autoplay ) {
		userConfig.autoplay.pauseOnMouseEnter = false;
	}

	const prevEl = ownElement( sliderEl, '.glidepress-slider__prev' );
	const nextEl = ownElement( sliderEl, '.glidepress-slider__next' );
	const paginationEl = ownElement(
		sliderEl,
		'.glidepress-slider__pagination',
	);

	// The saved markup carries English fallbacks for the no-JS case; replace
	// them with strings in the visitor's locale now that we can.
	if ( prevEl ) {
		prevEl.setAttribute( 'aria-label', text( 'previous' ) );
	}

	if ( nextEl ) {
		nextEl.setAttribute( 'aria-label', text( 'next' ) );
	}

	// Pre-2.0 markup hid the pagination from assistive tech while leaving its
	// buttons focusable. Undo that here so old content is fixed too.
	paginationEl?.removeAttribute( 'aria-hidden' );

	// Injected at runtime rather than saved — see createPauseButton.
	const pauseButton = userConfig.autoplay?.showPauseButton
		? createPauseButton( sliderEl )
		: null;

	if ( ! sliderEl.getAttribute( 'aria-label' ) ) {
		sliderEl.setAttribute( 'aria-label', text( 'slider' ) );
	}

	const modules = [ A11y, Keyboard ];
	if ( prevEl && nextEl ) {
		modules.push( Navigation );
	}
	if ( paginationEl ) {
		modules.push( Pagination );
	}
	if ( userConfig.autoplay && ! userConfig.marquee ) {
		modules.push( Autoplay );
	}

	// What features.js loaded for this slider; filled in before the first build.
	let features = {};

	// A third-party feature's `setup` runs on every build. It is handed this
	// slider's options for it and the undo list, and cannot take the slider down.
	const setupExtensions = ( swiper ) => {
		for ( const [ name, extension ] of Object.entries( features.extensions ?? {} ) ) {
			try {
				extension.setup?.( swiper, {
					sliderEl,
					options: userConfig.extensions?.[ name ] ?? null,
					cleanups,
				} );
			} catch ( error ) {
				window.console?.error?.( `GlidePress Slider: "${ name }" failed`, error );
			}
		}
	};

	// Ours, not Swiper's: a marquee's autoplay is marquee.js, so Swiper gets neither.
	const {
		thumbnails: _thumbnails,
		marquee: _marquee,
		hashNavigation: _hashNavigation,
		shuffle: _shuffle,
		extensions: _extensions,
		...swiperParams
	} = userConfig;
	if ( userConfig.marquee ) {
		delete swiperParams.autoplay;
	}

	/** @type {import('swiper').SwiperOptions} */
	const config = {
		...swiperParams,
		modules,
		...( isNested && { nested: true } ),
		// Dragging a video's scrubber or volume would otherwise swipe the slide away.
		noSwipingSelector: 'video[controls], audio[controls]',
		a11y: {
			enabled: true,
			prevSlideMessage: text( 'previous' ),
			nextSlideMessage: text( 'next' ),
			// Announced into Swiper's live region when a keyboard visitor
			// activates an arrow at either end of a slider that does not loop.
			// Left unset they are announced in English however the site reads.
			firstSlideMessage: text( 'first' ),
			lastSlideMessage: text( 'last' ),
			// Kept as the fallback for a bullet this file did not render:
			// renderBullet below names its own, and Swiper stands down as
			// soon as that option is set.
			paginationBulletMessage: text( 'goTo', '{{index}}' ),
		},
		...( prevEl &&
			nextEl && {
			navigation: { prevEl, nextEl },
		} ),
		...( paginationEl && {
			pagination: {
				el: paginationEl,
				type: userConfig.paginationType,
				clickable: true,
				// Swiper only calls renderBullet for the bullets type; the
				// fraction/progressbar markup is Swiper's own, styled via CSS.
				...( userConfig.paginationType === 'bullets' && {
					// A bullet is an empty button, so its label has to be set
					// here: Swiper's A11y module skips labelling bullets
					// whenever renderBullet is supplied, taking the custom
					// markup to have named them itself. Built as a node so a
					// translation holding a quote is escaped rather than
					// breaking out of the attribute.
					renderBullet( index, className ) {
						const bullet = document.createElement( 'button' );
						bullet.type = 'button';
						bullet.className = className;
						bullet.setAttribute(
							'aria-label',
							text( 'goTo', index + 1 ),
						);

						return bullet.outerHTML;
					},
				} ),
			},
		} ),
	};

	// Reduced motion is a live visitor preference, never stored via save.js.
	// One matchMedia is shared here by the manual-transition speed and, once
	// autoplay is wired up, its start/stop control. Collapsing `speed` to 1
	// (not 0, so Swiper still runs its transition lifecycle) turns a manual
	// slide change into a near-instant jump: a fast crossfade reads fine for
	// the fade effect, while flip/creative animate in 3D and must jump.
	const reducedMotion = window.matchMedia(
		'(prefers-reduced-motion: reduce)',
	);
	if ( reducedMotion.matches ) {
		config.speed = 1;
	}

	// Assigned on every (re)build so the shared reduced-motion listener below
	// can re-sync autoplay against the current instance.
	let autoplaySync;

	// The visitor's pause button choice, which a responsive rebuild must not undo.
	let userPaused = false;

	// The peek buffer costs slides the loop needs to wrap with, so it has to
	// give way when the slide count is tight — see loop.js for the bounds.
	// Clamped per breakpoint because each has its own slidesPerView: mobile at
	// 1 per view usually still has room for the full buffer. Runs before every
	// (re)build rather than once, because responsive visibility can change the
	// slide count.
	const requestedLoopBuffer = userConfig.loopAdditionalSlides;
	const clampLoopBuffer = () => {
		// Direct children only — a nested slider's slides are not this
		// slider's, and counting them would overstate the buffer it can spare.
		const slideCount = swiperEl.querySelectorAll(
			':scope > .swiper-wrapper > .swiper-slide',
		).length;

		applyLoopBuffer( config, requestedLoopBuffer, slideCount );
	};

	/**
	 * @param {boolean} [rebuilt] Whether this replaces an instance the visitor was using.
	 */
	const create = ( rebuilt = false ) => {
		clampLoopBuffer();

		const swiper = new Swiper( swiperEl, config );

		if ( isNested && userConfig.keyboard?.enabled ) {
			gateKeyboardOnFocus( swiper, sliderEl );
		} else if ( userConfig.keyboard?.enabled ) {
			// A new instance starts with its keys on, whoever owns them.
			assignKeyboard();
		}

		if ( isOverflow ) {
			widenPeekLookahead( swiper );
			fillPeekGutters( swiper );
			// A marquee's target slide runs a whole slide ahead of the eye, so set apart it
			// would dim, shrink and disable the slide still in the middle.
			observeOverflowHeight( swiper, { emphasis: ! userConfig.marquee } );
		}

		// A marquee moves the slides itself, in place of Swiper's autoplay.
		const runner = userConfig.marquee
			? features.createMarqueeRunner?.( swiper, userConfig.marquee.speed, userConfig.marquee )
			: undefined;

		features.setupThumbnails?.( swiper, sliderEl );
		features.setupHashNavigation?.( swiper, sliderEl, {
			moving: () => Boolean( runner?.running ),
			// A rebuild keeps the visitor's slide; the address may name an older one.
			openFromAddress: ! rebuilt,
		} );
		// After the thumbnails, which would otherwise draw the copies it adds too.
		features.fillTrack?.( swiper, { hide: Boolean( userConfig.marquee ) } );
		setupExtensions( swiper );
		setupMediaPausing( swiper, sliderEl );
		loadNearbyImages( swiper );

		// A marquee's motion is its content: reduced motion holds it instead.
		if ( ! userConfig.marquee ) {
			fadeThrough( swiper, reducedMotion );
		}

		if ( userConfig.autoplay ) {
			autoplaySync = setupAutoplayControl(
				swiper,
				sliderEl,
				pauseOnHover,
				pauseButton,
				// The author's opt-in: the preference turns its changes into fades instead.
				userConfig.autoplay.reducedMotion ? { matches: false } : reducedMotion,
				{
					runner,
					watchMedia: watchMediaPlayback,
					paused: userPaused,
					onPausedChange: ( paused ) => {
						userPaused = paused;
					},
				},
			);
		}

		return swiper;
	};

	// Responsive slide visibility. A slide can opt out of one or more device
	// buckets (see the slide block); it must actually leave the DOM, not just
	// be display:none — Swiper still counts a hidden slide, so it would get a
	// pagination bullet, occupy a per-view slot and skew the loop math.
	const wrapperEl = swiperEl.querySelector( '.swiper-wrapper' );

	if ( wrapperEl ) {
		liftOverlays( swiperEl, wrapperEl );
	}

	// Before anything reads the order: the shuffled one is this visit's saved order.
	if ( userConfig.shuffle && wrapperEl ) {
		shuffleSlides( sliderEl, wrapperEl );
	}

	const allSlides = wrapperEl
		? [ ...wrapperEl.querySelectorAll( ':scope > .swiper-slide' ) ]
		: [];
	const hasResponsiveHidden = allSlides.some( ( slide ) =>
		Object.values( HIDE_CLASSES ).some( ( name ) =>
			slide.classList.contains( name ),
		),
	);

	// Snapshot the pristine inline styles before Swiper ever touches the
	// slides: destroy()'s style cleanup strips the whole attribute, which
	// would also erase author styles serialized by block supports (padding,
	// min-height, border radius).
	const pristineStyles = new Map(
		allSlides.map( ( slide ) => [ slide, slide.getAttribute( 'style' ) ] ),
	);

	/**
	 * Put every slide back as it was saved, then take out the ones this device
	 * hides.
	 *
	 * @param {boolean} [restoreAll] Skip the hiding — teardown wants the lot back.
	 */
	const applyVisibility = ( restoreAll = false ) => {
		const hideClass = HIDE_CLASSES[ currentDevice() ];

		for ( const slide of allSlides ) {
			// Left over from the previous build's peek treatment.
			slide.removeAttribute( 'inert' );

			const style = pristineStyles.get( slide );
			if ( style === null ) {
				slide.removeAttribute( 'style' );
			} else {
				slide.setAttribute( 'style', style );
			}

			if ( ! restoreAll && slide.classList.contains( hideClass ) ) {
				slide.remove();
			} else {
				// Also restores the canonical order — loop mode moves the
				// live slide elements around inside the wrapper.
				wrapperEl.append( slide );
			}
		}
	};

	if ( hasResponsiveHidden ) {
		applyVisibility();
	}

	/**
	 * Where a rebuild reopens: the slide the visitor was on or, where this device
	 * hides it, the next one it shows (else the last).
	 *
	 * @param {HTMLElement|undefined} current The slide active before the rebuild.
	 * @return {number} Its index among the slides now shown, in saved order.
	 */
	const reopenAt = ( current ) => {
		const shown = allSlides.filter( ( slide ) => slide.parentNode === wrapperEl );
		const next = allSlides
			.slice( Math.max( 0, allSlides.indexOf( current ) ) )
			.find( ( slide ) => slide.parentNode === wrapperEl );

		return next ? shown.indexOf( next ) : Math.max( 0, shown.length - 1 );
	};

	// The peek gutters reach past the block to the screen edges, so the room out
	// there has to be measured before Swiper sizes its slides to the viewport it
	// widens. Not for a nested slider: it would break out into a parent slide
	// that clips it, trading the peek it has for nothing.
	const hasBreakoutPeek = isOverflow && ! isNested;
	if ( hasBreakoutPeek ) {
		applyPeekBreakout( sliderEl );
	}

	/** @type {Array<() => void>} */
	const cleanups = [];

	// Registered before Swiper exists, so a slider removed from the page while
	// still waiting to come into view is still reachable by the destroy sweep
	// in `initSliders()` — disconnecting the observer below is the only undo
	// that state needs.
	teardowns.set( sliderEl, cleanups );

	// Everything from here on is what `deferUntilNearViewport` holds off:
	// building the Swiper instance and everything wired to it.
	const build = () => {
		let swiper = create();
		sliderEl.dataset[ INITIALISED ] = 'true';

		cleanups.push( () => {
			swiper.destroy( true, true );

			// That cleanup strips the style attribute off every slide, the author's
			// own styles with it, and responsive visibility may have taken slides
			// out of the document altogether. Hand both back, so a slider torn down
			// in place is left the way the page was served.
			applyVisibility( true );

			// Injected at init rather than saved, so a later re-initialisation
			// would otherwise append a second one.
			pauseButton?.remove();
		} );

		if ( ! isNested && userConfig.keyboard?.enabled ) {
			cleanups.push( shareKeyboard( sliderEl ) );
		}

		if ( hasBreakoutPeek ) {
			cleanups.push(
				trackPeekBreakout( sliderEl, () => {
					// New gutters mean a new content box, and Swiper sizes its
					// slides from that.
					if ( ! swiper.destroyed ) {
						swiper.update();
					}
				} ),
			);
		}

		// The one listener both reduced-motion responses share: retune the manual
		// transition speed on the live instance (and on `config`, so the next
		// rebuild inherits it), then re-sync autoplay. Registered once here rather
		// than per-build, so rebuilds never stack duplicates.
		const onReducedMotionChange = () => {
			config.speed = reducedMotion.matches ? 1 : userConfig.speed;
			if ( ! swiper.destroyed ) {
				swiper.params.speed = config.speed;
			}
			autoplaySync?.();
		};

		reducedMotion.addEventListener( 'change', onReducedMotionChange );
		cleanups.push( () =>
			reducedMotion.removeEventListener( 'change', onReducedMotionChange ),
		);

		// Slides hide or reappear when the viewport crosses a breakpoint, and
		// Swiper cannot add/remove slides through its own breakpoint system —
		// tear the instance down and rebuild it from the refiltered DOM.
		if ( hasResponsiveHidden ) {
			const rebuild = () => {
				const current = swiper.slides[ swiper.activeIndex ];
				swiper.destroy( true, true );
				applyVisibility();
				config.initialSlide = reopenAt( current );
				swiper = create( true );
				announceReady( sliderEl, swiper, true );
			};

			for ( const query of Object.values( DEVICE_QUERIES ) ) {
				const media = window.matchMedia( query );

				media.addEventListener( 'change', rebuild );
				cleanups.push( () =>
					media.removeEventListener( 'change', rebuild ),
				);
			}
		}

		// Last, so a listener sees the slider fully wired.
		announceReady( sliderEl, swiper, false );
	};

	// Waits only for the features this slider uses; one that needs none builds at once.
	const start = () => {
		const needed = featuresFor( userConfig );

		if ( needed.length === 0 ) {
			build();
			return;
		}

		let removed = false;
		cleanups.push( () => {
			removed = true;
		} );

		const finish = ( loaded ) => {
			if ( removed ) {
				return;
			}
			features = loaded;
			const effect = loaded.EFFECT_MODULES?.[ userConfig.effect ];
			if ( effect ) {
				modules.push( effect );
			}
			build();
		};

		// A chunk that fails to load leaves the slider working without that feature.
		loadFeatures( needed ).then( finish, () => finish( {} ) );
	};

	deferUntilNearViewport( sliderEl, cleanups, start );
}

/**
 * Hand the arrow keys between a nested slider and the one containing it.
 *
 * Swiper's Keyboard module listens on the document and acts whenever the
 * slider is in the viewport, so in a nesting both instances would answer the
 * same keypress. Swiper's own guard is not enough: it only silences an inner
 * slider whose containing slide is off-screen.
 *
 * The keys belong to exactly one slider at a time. The outer one keeps the
 * unfocused default — it reads as the primary carousel — and the inner one
 * takes them over while the visitor is actually inside it, handing them back on
 * the way out.
 *
 * Disabling the inner slider alone is not enough, which is the trap this used
 * to fall into: with both live, the outer slider's document listener runs first
 * (it initialises first) and wins the keypress, and moving it takes the active
 * class off the slide holding the inner slider — at which point Swiper's own
 * nested guard makes the inner handler bail. The visitor pressed a key inside
 * the inner carousel and the outer one moved instead.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl
 */
function gateKeyboardOnFocus( swiper, sliderEl ) {
	// Resolved on demand rather than captured once: a responsive-visibility
	// rebuild replaces the outer slider's Swiper instance, so a reference taken
	// at setup would go stale the first time the viewport crossed a breakpoint.
	const outerSwiper = () => {
		const outerEl = sliderEl.parentElement?.closest( SELECTOR );

		return outerEl ? ownElement( outerEl, '.swiper' )?.swiper : null;
	};

	const takeKeys = () => {
		swiper.keyboard?.enable();
		outerSwiper()?.keyboard?.disable();
	};

	const releaseKeys = () => {
		swiper.keyboard?.disable();

		// Only give back what the author asked for. Swiper's `enable()` does not
		// consult its own params, so calling it unconditionally would switch
		// keyboard navigation on for an outer slider that has it turned off.
		const outer = outerSwiper();
		if ( outer?.params?.keyboard?.enabled ) {
			outer.keyboard?.enable();
		}

		// The outer slider may not be the one that owns the keys between top-level sliders.
		assignKeyboard();
	};

	// Seeded from where the focus actually is, not from a fixed starting state:
	// a rebuild can recreate this slider while the visitor is still inside it,
	// and no focus event fires for that. Read through the slider's own document
	// so this still holds when it renders inside an iframe.
	if ( sliderEl.contains( sliderEl.ownerDocument.activeElement ) ) {
		takeKeys();
	} else {
		swiper.keyboard?.disable();
	}

	const onFocusIn = takeKeys;
	const onFocusOut = ( event ) => {
		// focusout fires before focus lands; relatedTarget is where it is
		// heading, and null when it leaves the document entirely.
		if ( ! sliderEl.contains( event.relatedTarget ) ) {
			releaseKeys();
		}
	};

	sliderEl.addEventListener( 'focusin', onFocusIn );
	sliderEl.addEventListener( 'focusout', onFocusOut );

	// Responsive-visibility rebuilds recreate the instance; without this each
	// rebuild would stack another pair of listeners on the block root. Handing
	// the keys back matters just as much: a slider torn down while focused would
	// otherwise leave the outer one mute for good.
	swiper.on( 'destroy', () => {
		sliderEl.removeEventListener( 'focusin', onFocusIn );
		sliderEl.removeEventListener( 'focusout', onFocusOut );
		releaseKeys();
	} );
}

/**
 * Initialise every slider currently in the document.
 *
 * Safe to call repeatedly — already-initialised sliders are skipped — so
 * themes that inject content later can re-run it.
 */
export function initSliders() {
	// Sliders that have left the document since the last scan. Nothing else
	// lets go of them (see `teardowns`), and the scan a theme runs after
	// swapping its content in is the moment the ones it swapped out become
	// findable — so sweep first, then look for new arrivals.
	for ( const sliderEl of [ ...teardowns.keys() ] ) {
		if ( ! sliderEl.isConnected ) {
			destroySlider( sliderEl );
		}
	}

	document.querySelectorAll( SELECTOR ).forEach( initSlider );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', initSliders );
} else {
	initSliders();
}

// One listener for every poster button, built or not: pressing play needs no Swiper.
document.addEventListener( 'click', ( event ) => {
	const button = event.target.closest?.( '.glidepress-embed' );

	if ( button ) {
		playEmbed( button );
	}
} );

// Let themes and plugins re-scan after injecting content (AJAX pagination,
// infinite scroll, page builders that render blocks on demand).
document.addEventListener( 'glidepress-slider:refresh', initSliders );

// The counterpart, for content on its way out. The refresh sweep already
// catches a slider once it is gone; this is for taking one down before that —
// reusing the block elsewhere, or releasing them on the way out of a
// client-side route, where nothing would come along to scan afterwards. The
// event's target scopes it: fired on a slider it takes that one, on a
// container everything inside it, on the document the lot. It has to bubble to
// be heard from anywhere below the document.
document.addEventListener( 'glidepress-slider:destroy', ( event ) => {
	for ( const sliderEl of [ ...teardowns.keys() ] ) {
		if ( event.target?.contains?.( sliderEl ) ) {
			destroySlider( sliderEl );
		}
	}
} );
