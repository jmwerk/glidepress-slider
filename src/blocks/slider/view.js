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

import { createAutoplayState } from './autoplay-state';
import { normalizeLegacyConfig, sanitizeSwiperConfig, toEffect } from './config';
import { DEVICE_QUERIES, HIDE_CLASSES, currentDevice } from './device';
import { SELECTOR, isNestedSlider, ownElement } from './dom';
import { applyLoopBuffer, canFillBothGutters, peekLookahead } from './loop';
import { hasSlideInView, measureBreakout, measurePeek } from './peek';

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

const CONTROL_PATHS = {
	pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
	play: 'M8 5v14l11-7z',
};

function controlSvg( type ) {
	return (
		'<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" ' +
		'aria-hidden="true" focusable="false">' +
		`<path d="${ CONTROL_PATHS[ type ] }" /></svg>`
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
		'glidepress-slider--overflow',
	);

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
		prevEl.setAttribute(
			'aria-label',
			__( 'Previous slide', 'glidepress-slider' ),
		);
	}

	if ( nextEl ) {
		nextEl.setAttribute(
			'aria-label',
			__( 'Next slide', 'glidepress-slider' ),
		);
	}

	// Pre-2.0 markup hid the pagination from assistive tech while leaving its
	// buttons focusable. Undo that here so old content is fixed too.
	paginationEl?.removeAttribute( 'aria-hidden' );

	// WCAG 2.2.2: an autoplaying slideshow needs a visible mechanism to stop
	// it. Rendered here rather than in save.js so posts saved before this
	// existed gain the control without a re-save, and the label lands in the
	// visitor's locale. setupAutoplayControl wires up its behaviour and label.
	let pauseButton = null;
	if ( userConfig.autoplay?.showPauseButton ) {
		pauseButton = document.createElement( 'button' );
		pauseButton.type = 'button';
		pauseButton.className = 'glidepress-slider__autoplay-toggle';
		sliderEl.append( pauseButton );
	}

	if ( ! sliderEl.getAttribute( 'aria-label' ) ) {
		sliderEl.setAttribute(
			'aria-label',
			__( 'Slider', 'glidepress-slider' ),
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
		...( isNested && { nested: true } ),
		a11y: {
			enabled: true,
			prevSlideMessage: __( 'Previous slide', 'glidepress-slider' ),
			nextSlideMessage: __( 'Next slide', 'glidepress-slider' ),
			// Kept as the fallback for a bullet this file did not render:
			// renderBullet below names its own, and Swiper stands down as
			// soon as that option is set.
			paginationBulletMessage: sprintf(
				/* translators: %s: slide number. */
				__( 'Go to slide %s', 'glidepress-slider' ),
				'{{index}}',
			),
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
							sprintf(
								/* translators: %s: slide number. */
								__( 'Go to slide %s', 'glidepress-slider' ),
								index + 1,
							),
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

	const create = () => {
		clampLoopBuffer();

		const swiper = new Swiper( swiperEl, config );

		if ( isNested && userConfig.keyboard?.enabled ) {
			gateKeyboardOnFocus( swiper, sliderEl );
		}

		if ( isOverflow ) {
			widenPeekLookahead( swiper );
			fillPeekGutters( swiper );
			observeOverflowHeight( swiper );
		}

		if ( userConfig.autoplay ) {
			autoplaySync = setupAutoplayControl(
				swiper,
				sliderEl,
				pauseOnHover,
				pauseButton,
				reducedMotion,
			);
		}

		return swiper;
	};

	// Responsive slide visibility. A slide can opt out of one or more device
	// buckets (see the slide block); it must actually leave the DOM, not just
	// be display:none — Swiper still counts a hidden slide, so it would get a
	// pagination bullet, occupy a per-view slot and skew the loop math.
	const wrapperEl = swiperEl.querySelector( '.swiper-wrapper' );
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
			swiper.destroy( true, true );
			applyVisibility();
			swiper = create();
		};

		for ( const query of Object.values( DEVICE_QUERIES ) ) {
			const media = window.matchMedia( query );

			media.addEventListener( 'change', rebuild );
			cleanups.push( () =>
				media.removeEventListener( 'change', rebuild ),
			);
		}
	}

	teardowns.set( sliderEl, cleanups );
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
 * Central start/stop control for autoplay.
 *
 * Three signals can suspend autoplay: the visitor prefers reduced motion, the
 * visitor explicitly paused via the pause/play button, or pause-on-hover is on
 * and the pointer is over the block. All feed one `sync()` so they cannot fight
 * each other — leaving the slider must not restart autoplay for a reduced-
 * motion visitor, nor for one who explicitly paused.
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
 * The reduced-motion media query is owned by the caller (it also drives the
 * manual-transition speed) and passed in; the caller invokes the returned
 * `sync` on change, so this does not attach its own listener.
 *
 * @param {import('swiper').Swiper} swiper
 * @param {HTMLElement}             sliderEl
 * @param {boolean}                 pauseOnHover
 * @param {HTMLButtonElement|null}  pauseButton
 * @param {MediaQueryList}          reducedMotion
 * @return {() => void} The sync function, to re-run when reduced motion changes.
 */
function setupAutoplayControl(
	swiper,
	sliderEl,
	pauseOnHover,
	pauseButton,
	reducedMotion,
) {
	const state = createAutoplayState();
	state.setReducedMotion( reducedMotion.matches );

	const updateButton = () => {
		if ( ! pauseButton ) {
			return;
		}

		const next = state.buttonState();
		pauseButton.setAttribute(
			'aria-label',
			next === 'play'
				? __( 'Play slideshow', 'glidepress-slider' )
				: __( 'Pause slideshow', 'glidepress-slider' ),
		);
		pauseButton.innerHTML = controlSvg( next );
	};

	const sync = () => {
		if ( swiper.destroyed ) {
			return;
		}

		state.setReducedMotion( reducedMotion.matches );

		if ( state.shouldRun() ) {
			swiper.autoplay?.start();
		} else {
			swiper.autoplay?.stop();
		}

		updateButton();
	};

	let onEnter;
	let onLeave;

	if ( pauseOnHover ) {
		const onHoverChange = ( isInside ) => ( event ) => {
			// Touch "hover" is just a tap; pausing on it would strand the
			// slider paused with no pointerleave to ever resume it.
			if ( event.pointerType !== 'mouse' ) {
				return;
			}
			state.setHovered( isInside );
			sync();
		};

		onEnter = onHoverChange( true );
		onLeave = onHoverChange( false );
		sliderEl.addEventListener( 'pointerenter', onEnter );
		sliderEl.addEventListener( 'pointerleave', onLeave );
	}

	let onClick;

	if ( pauseButton ) {
		onClick = () => {
			state.togglePaused();
			sync();
		};
		pauseButton.addEventListener( 'click', onClick );
	}

	// Responsive visibility rebuilds destroy and recreate the Swiper
	// instance; without this, each rebuild would stack another set of
	// listeners onto the block root and the pause button.
	swiper.on( 'destroy', () => {
		if ( onEnter ) {
			sliderEl.removeEventListener( 'pointerenter', onEnter );
			sliderEl.removeEventListener( 'pointerleave', onLeave );
		}

		if ( onClick ) {
			pauseButton.removeEventListener( 'click', onClick );
		}
	} );

	sync();

	return sync;
}

/**
 * Have Swiper wrap the run for a move before making it, not after.
 *
 * Swiper sizes its wrap-ahead against the viewport, which in this mode stops at
 * the gutters — so the slide that belongs in the gutter the slider is heading
 * towards is only wrapped into place once the move has finished, and appears
 * from nowhere the moment everything comes to rest. Wrapping a slot earlier puts
 * it in the run before the transition starts, and it glides in.
 *
 * `loopFix` is where this has to happen, because it is the one thing every mover
 * calls first — arrows, keyboard, pagination, a drag crossing its threshold and
 * autoplay all funnel through it — and the decision is made inside it, from the
 * options, with no hook to answer. So the call is wrapped and the options stood
 * in for its duration. {@link peekLookahead} holds the reasoning and the guards.
 *
 * @param {import('swiper').Swiper} swiper
 */
function widenPeekLookahead( swiper ) {
	const loopFix = swiper.loopFix.bind( swiper );

	swiper.loopFix = ( options = {} ) => {
		const { params } = swiper;
		const stand = peekLookahead( {
			direction: options.direction,
			activeIndex: swiper.activeIndex,
			slideCount: swiper.slides.length,
			slidesPerView: params.slidesPerView,
			slidesPerGroup: params.slidesPerGroup,
			buffer: params.loopAdditionalSlides ?? 0,
		} );

		if ( ! stand ) {
			return loopFix( options );
		}

		const own = {};
		for ( const [ key, value ] of Object.entries( stand ) ) {
			own[ key ] = params[ key ];
			params[ key ] = value;
		}

		try {
			return loopFix( options );
		} finally {
			Object.assign( params, own );
		}
	};
}

/**
 * Keep a slide in both peek gutters in overflow + loop mode.
 *
 * A looping Swiper only wraps slides round in the direction of travel, and it
 * builds its loop facing 'next', so on load nothing sits in the slot before the
 * first slide and the slider opens with one blank gutter. A direction-less
 * `loopFix` wraps slides into both slots at once; it re-seats the active slide
 * without running callbacks, so the visitor sees only the filled gutter.
 *
 * The same call has to run again after every move. Swiper re-balances the run
 * on its way *into* a slide change, measured from where the slider still is, and
 * its measure counts only the viewport — the peek gutters hang outside it. So it
 * leaves the run unwrapped for a slide it is about to move onto, and the gutter
 * on the far side of that slide comes up blank until the next move. Filling on
 * arrival closes that gap; where the buffer already covers it, the fix finds
 * nothing to do and costs nothing.
 *
 * Picking the moment is the fiddly part, and what it waits for is a frame, not a
 * delay. `transitionEnd` is the only transition event that reliably fires here —
 * Swiper suppresses `slideChangeTransitionEnd` when the active index was
 * recomputed mid-move, which is routine in this mode. But where the slides
 * differ in height, auto-height animates the container, and Swiper's resize
 * observer answers every frame of that by re-seating the slider through
 * `slideToLoop`, which resolves the slide it wants to a DOM index and then defers
 * the move by one animation frame. Reordering the run inside that gap leaves the
 * deferred move pointing at the wrong element, and the slider jumps a slide. So
 * the fill sits out the frame each signal queues, and a further signal re-arms
 * it.
 *
 * @param {import('swiper').Swiper} swiper
 */
function fillPeekGutters( swiper ) {
	let frame;

	const fill = () => {
		if ( swiper.destroyed || ! swiper.params.loop ) {
			return;
		}

		// Still moving, or moving under a finger: reordering the run now would
		// pull the slides out from under it. The end of either re-arms this.
		if ( swiper.animating || swiper.touchEventsData?.isTouched ) {
			return;
		}

		// When the slide count is not a multiple of the group size, Swiper pads
		// the run with blank slides. They sit at the end of the run, so wrapping
		// slides forward would pull a blank into the reading position — a blank
		// gutter is the lesser problem.
		const hasBlanks = swiper.slides.some( ( slide ) =>
			slide.classList.contains(
				swiper.params.slideBlankClass ?? 'swiper-slide-blank',
			),
		);

		if ( hasBlanks ) {
			return;
		}

		// A direction-less fix wraps slides into both gutters. Where there is
		// only one slide to spare it can only feed one of them, and left to
		// choose it feeds whichever side the last move left it on — so the
		// peeked slide hops from gutter to gutter as the visitor goes. Asking
		// forward instead keeps it on the side the slider is heading, where it
		// reads as a preview of what is coming rather than a slide that cannot
		// settle.
		swiper.loopFix(
			canFillBothGutters( {
				slideCount: swiper.slides.length,
				slidesPerView: swiper.params.slidesPerView,
			} )
				? {}
				: { direction: 'next' },
		);
	};

	/**
	 * Fill a frame after the last thing that moved the slider.
	 *
	 * Two deep, because the work to sit out is queued from a resize observer,
	 * which the browser runs after that frame's callbacks: one frame to let the
	 * signal that woke this queue its own, a second for that to land. Anything
	 * arriving meanwhile — including the re-seat `loopFix` does itself, which
	 * reports as another transition — starts the wait again.
	 */
	const schedule = () => {
		window.cancelAnimationFrame( frame );
		frame = window.requestAnimationFrame( () => {
			frame = window.requestAnimationFrame( fill );
		} );
	};

	fill();

	swiper.on( 'transitionEnd', schedule );
	swiper.on( 'resize', schedule );

	// Crossing a breakpoint can rebuild the loop (a new slides-per-view needs a
	// different wrap-around buffer), which leaves the leading slot blank again.
	swiper.on( 'breakpoint', schedule );

	swiper.on( 'destroy', () => window.cancelAnimationFrame( frame ) );
}

/**
 * Run the peek gutters out to the screen edges.
 *
 * Writes the room measured on each side of the block into the two custom
 * properties the `--overflow` rules widen the viewport by. Without them the
 * rules fall back to 0 and the peek stays inside the block, so this only ever
 * adds the breakout — a slider that never gets here still peeks.
 *
 * @param {HTMLElement} sliderEl
 * @return {boolean} Whether the room changed.
 */
function applyPeekBreakout( sliderEl ) {
	const rect = sliderEl.getBoundingClientRect();
	const { start, end } = measureBreakout( {
		left: rect.left,
		right: rect.right,
		// The page's own width, which — unlike `window.innerWidth` — leaves out
		// the scrollbar.
		pageWidth: document.documentElement.clientWidth,
		rtl: window.getComputedStyle( sliderEl ).direction === 'rtl',
	} );

	const style = sliderEl.style;
	const changed =
		style.getPropertyValue( '--gp-peek-start' ) !== `${ start }px` ||
		style.getPropertyValue( '--gp-peek-end' ) !== `${ end }px`;

	style.setProperty( '--gp-peek-start', `${ start }px` );
	style.setProperty( '--gp-peek-end', `${ end }px` );

	return changed;
}

/**
 * Keep the peek breakout in step with the page it was measured against.
 *
 * Watches the page rather than the window: the room outside the block also
 * changes without a resize, when a scrollbar appears as a late image or embed
 * grows the page. Left stale, the gutters would then hang past the screen edge
 * by the width of that scrollbar and scroll the document sideways.
 *
 * @param {HTMLElement} sliderEl
 * @param {() => void}  onChange Called after the room actually changed.
 * @return {() => void} Stop watching, and give the room back.
 */
function trackPeekBreakout( sliderEl, onChange ) {
	const sync = () => {
		if ( applyPeekBreakout( sliderEl ) ) {
			onChange();
		}
	};

	// Handing the room back matters as much as dropping the watch: the
	// `--overflow` rules read these two straight off the block, so a slider
	// torn down in place would keep a breakout nothing is keeping in step with
	// the page any more.
	const release = () => {
		sliderEl.style.removeProperty( '--gp-peek-start' );
		sliderEl.style.removeProperty( '--gp-peek-end' );
	};

	if ( typeof window.ResizeObserver === 'undefined' ) {
		window.addEventListener( 'resize', sync );

		return () => {
			window.removeEventListener( 'resize', sync );
			release();
		};
	}

	const observer = new window.ResizeObserver( sync );
	observer.observe( document.documentElement );

	return () => {
		observer.disconnect();
		release();
	};
}

/**
 * Scale and dim the peeked slides in overflow/peek mode.
 *
 * @param {import('swiper').Swiper} swiper
 */
function applyOverflowScaling( swiper ) {
	// The peek room is the viewport's own padding (see the `--overflow` rules),
	// so a peeked slide is one that does not sit entirely inside the viewport's
	// content box — which, with slides-per-view > 1, is several slides wide.
	//
	// Derived from Swiper's layout numbers rather than its
	// `swiper-slide-visible` class: that class counts a partly-shown slide as
	// visible, so the two peeks would be classified differently depending on
	// which side of the viewport they hang off. getBoundingClientRect is no use
	// either — it would fold in the scale transform applied below.
	if ( ! swiper.slidesSizesGrid?.length ) {
		return;
	}

	const measured = measurePeek( {
		slideCount: swiper.slides.length,
		offsets: swiper.slides.map( ( slide ) => slide.swiperSlideOffset ),
		sizes: swiper.slidesSizesGrid,
		translate: swiper.translate,
		size: swiper.size,
		rtlTranslate: swiper.rtlTranslate,
	} );

	const hasInView = hasSlideInView( measured );

	measured.forEach( ( { index, isInView, isLeftOfView } ) => {
		const slide = swiper.slides[ index ];
		const inView = hasInView
			? isInView
			: slide.classList.contains( 'swiper-slide-active' );

		slide.style.opacity = inView ? '1' : '0.7';
		slide.style.transform = inView ? 'scale(1)' : 'scale(0.9)';
		// Shrink a peeked slide away from the viewport rather than about its
		// own centre: scaling from the centre pulls its inner edge out of the
		// gutter, and on a narrow screen the gutter is barely wider than that
		// inset — the peek would show nothing at all.
		slide.style.transformOrigin = inView
			? ''
			: `${ isLeftOfView ? 'right' : 'left' } center`;

		// `inert` rather than `aria-hidden`: these slides hold real links and
		// buttons, and hiding a focusable element from assistive tech while
		// leaving it tabbable is a WCAG 4.1.2 failure.
		if ( inView ) {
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

		// Scaling the peeked slides resizes them, which re-triggers the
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
			// resizes the wrapper to the re-measured in-view slides; the
			// 0ms arg skips its transition so there is no lag.
			if ( swiper.params.autoHeight ) {
				swiper.updateAutoHeight( 0 );
			}
		} );
	};

	sync();
	swiper.on( 'slideChange', sync );
	swiper.on( 'resize', sync );
	swiper.on( 'update', sync );
	// Wrapping the run moves slides between the gutters and the reading
	// position without a slide change, so the dimming has to follow it.
	swiper.on( 'loopFix', sync );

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
