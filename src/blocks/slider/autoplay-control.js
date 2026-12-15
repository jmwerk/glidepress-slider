/**
 * The pause/play control and the wiring that starts and stops autoplay.
 *
 * The decision itself — which of the four signals wins — lives in
 * {@link ./autoplay-state.js}; this is the DOM half: the button, its glyph and
 * label, the hover and viewport listeners, and the calls into Swiper.
 */

import { createAutoplayState } from './autoplay-state';
import { text } from './strings';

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
 * Name the control, and draw it, for what pressing it does.
 *
 * @param {HTMLButtonElement} button
 * @param {'pause'|'play'}    action
 */
function labelButton( button, action ) {
	button.setAttribute( 'aria-label', text( action ) );
	button.innerHTML = controlSvg( action );
}

/**
 * Render the control that stops an autoplaying slideshow.
 *
 * WCAG 2.2.2: an autoplaying slideshow needs a visible mechanism to stop it.
 * Created here rather than in save.js so posts saved before this existed gain
 * the control without a re-save, and the label lands in the visitor's locale.
 * {@link setupAutoplayControl} gives it its behaviour once the slider is built. That waits
 * until a visitor scrolls near, so it is named here: a screen reader can reach it first.
 *
 * First in the block, so first in tab order (APG carousel pattern): a keyboard
 * visitor can stop the rotation before tabbing into slides that keep moving.
 * Where it shows is the stylesheet's business, not the DOM's.
 *
 * @param {HTMLElement} sliderEl Block root to prepend it to.
 * @return {HTMLButtonElement} The control, already in the document.
 */
export function createPauseButton( sliderEl ) {
	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'glidepress-slider__autoplay-toggle';
	labelButton( button, 'pause' );
	sliderEl.prepend( button );

	return button;
}

/**
 * Watch whether the slider is on screen at all.
 *
 * Separate from the observer in `view.js` that defers the build, and
 * deliberately not folded into it: that one is one-shot and fires 200px early,
 * while this has to keep reporting for the life of the instance and only count
 * the slider as visible when it actually is.
 *
 * A browser without `IntersectionObserver` gets no viewport pausing rather than
 * a slideshow that never runs — the state machine assumes on-screen until told.
 *
 * @param {HTMLElement}                sliderEl
 * @param {(visible: boolean) => void} onChange
 * @return {IntersectionObserver|null} The observer, for the caller to disconnect.
 */
function observeOnScreen( sliderEl, onChange ) {
	if ( typeof window.IntersectionObserver === 'undefined' ) {
		return null;
	}

	const observer = new window.IntersectionObserver( ( entries ) => {
		onChange( entries.some( ( entry ) => entry.isIntersecting ) );
	} );

	observer.observe( sliderEl );

	return observer;
}

/**
 * Whether focus landed by keyboard rather than by a click or tap.
 *
 * A mouse click focuses an arrow in most browsers; stopping rotation for that
 * would strand the slideshow until the visitor happened to click elsewhere.
 *
 * @param {Element} el The newly focused element.
 * @return {boolean} Whether it shows a keyboard focus ring.
 */
function isKeyboardFocus( el ) {
	try {
		return el.matches( ':focus-visible' );
	} catch {
		// No :focus-visible support; err on the side of the keyboard visitor.
		return true;
	}
}

/**
 * Central start/stop control for autoplay.
 *
 * Five signals can suspend autoplay: the visitor prefers reduced motion, the
 * visitor explicitly paused via the pause/play button, pause-on-hover is on
 * and the pointer is over the block, keyboard focus has entered the block, or
 * the slider has been scrolled off the screen. All feed one `sync()` so they cannot fight each other — leaving the
 * slider must not restart autoplay for a reduced-motion visitor, nor for one
 * who explicitly paused, and neither must scrolling it back into view.
 *
 * Pausing off screen is not only cheaper: a slideshow that advances where
 * nobody is looking is one a visitor scrolling back finds somewhere other than
 * where they left it, having silently skipped past whatever slides went by.
 * Swiper stops its own autoplay for a backgrounded tab and this is the same
 * argument for the far more common case of the slider simply being scrolled
 * past.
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
 * @param {import('swiper').Swiper}                     swiper
 * @param {HTMLElement}                                 sliderEl
 * @param {boolean}                                     pauseOnHover
 * @param {HTMLButtonElement|null}                      pauseButton
 * @param {MediaQueryList}                              reducedMotion
 * @param {Object}                                      [options]
 * @param {{start: () => void, stop: () => void}}       [options.runner]         Moves the slides in place
 *                                                                               of `swiper.autoplay` (marquee).
 * @param {typeof import('./media').watchMediaPlayback} [options.watchMedia]     media.js's watchMediaPlayback,
 *                                                                               when the slider holds media.
 * @param {boolean}                                     [options.paused]         Whether the visitor paused it
 *                                                                               before a rebuild.
 * @param {(paused: boolean) => void}                   [options.onPausedChange] Told each time the
 *                                                                               visitor pauses or plays.
 * @return {() => void} The sync function, to re-run when reduced motion changes.
 */
export function setupAutoplayControl(
	swiper,
	sliderEl,
	pauseOnHover,
	pauseButton,
	reducedMotion,
	{ runner, watchMedia, paused = false, onPausedChange } = {},
) {
	const state = createAutoplayState();
	// A responsive rebuild replaces this state; the visitor's pause must outlive it (WCAG 2.2.2).
	state.setPaused( paused );
	// What actually moves the slides: Swiper's autoplay, or a marquee's runner.
	const player = runner || swiper.autoplay;
	state.setReducedMotion( reducedMotion.matches );

	const updateButton = () => {
		if ( pauseButton ) {
			labelButton( pauseButton, state.buttonState() );
		}
	};

	const sync = () => {
		if ( swiper.destroyed ) {
			return;
		}

		state.setReducedMotion( reducedMotion.matches );

		const running = state.shouldRun();
		if ( running ) {
			player?.start();
		} else {
			player?.stop();
		}

		// Swiper's A11y module sets this once, at init, and only from its own autoplay, so a
		// marquee announced every slide and a held slider none. APG: off while rotating.
		swiper.wrapperEl?.setAttribute( 'aria-live', running ? 'off' : 'polite' );

		updateButton();
	};

	const visibility = observeOnScreen( sliderEl, ( visible ) => {
		state.setOnScreen( visible );
		sync();
	} );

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

	// APG carousel pattern: rotation stops when keyboard focus enters the
	// slider, independent of the hover setting — a keyboard visitor cannot read
	// or operate a slide that moves out from under them. Only entry stops it,
	// so pressing play from inside is not undone by the next Tab.
	const onFocusIn = ( event ) => {
		if (
			! sliderEl.contains( event.relatedTarget ) &&
			isKeyboardFocus( event.target )
		) {
			state.setFocused( true );
			sync();
		}
	};
	const onFocusOut = ( event ) => {
		// relatedTarget is where focus is heading; null when it leaves the page.
		if ( ! sliderEl.contains( event.relatedTarget ) ) {
			state.setFocused( false );
			sync();
		}
	};
	sliderEl.addEventListener( 'focusin', onFocusIn );
	sliderEl.addEventListener( 'focusout', onFocusOut );

	// A responsive rebuild recreates this state while the visitor may still be
	// inside, and no focusin fires for that. Read via the slider's own document
	// so this holds inside the editor preview iframe too.
	const active = sliderEl.ownerDocument.activeElement;
	if ( active && sliderEl.contains( active ) && isKeyboardFocus( active ) ) {
		state.setFocused( true );
	}

	watchMedia?.( swiper, sliderEl, ( playing ) => {
		state.setMediaPlaying( playing );
		sync();
	} );

	let onClick;

	if ( pauseButton ) {
		onClick = () => {
			state.togglePaused();
			onPausedChange?.( state.isPaused() );
			sync();
		};
		pauseButton.addEventListener( 'click', onClick );
	}

	// Responsive visibility rebuilds destroy and recreate the Swiper
	// instance; without this, each rebuild would stack another set of
	// listeners onto the block root and the pause button, and leave an
	// observer holding the old one's `sync`.
	swiper.on( 'destroy', () => {
		visibility?.disconnect();

		sliderEl.removeEventListener( 'focusin', onFocusIn );
		sliderEl.removeEventListener( 'focusout', onFocusOut );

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
