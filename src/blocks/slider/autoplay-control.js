/**
 * The pause/play control and the wiring that starts and stops autoplay.
 *
 * The decision itself — which of the three signals wins — lives in
 * {@link ./autoplay-state.js}; this is the DOM half: the button, its glyph and
 * label, the hover listeners, and the calls into Swiper.
 */

import { __ } from '@wordpress/i18n';

import { createAutoplayState } from './autoplay-state';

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
 * Render the control that stops an autoplaying slideshow.
 *
 * WCAG 2.2.2: an autoplaying slideshow needs a visible mechanism to stop it.
 * Created here rather than in save.js so posts saved before this existed gain
 * the control without a re-save, and the label lands in the visitor's locale.
 * {@link setupAutoplayControl} gives it its behaviour, glyph and label.
 *
 * @param {HTMLElement} sliderEl Block root to append it to.
 * @return {HTMLButtonElement} The control, already in the document.
 */
export function createPauseButton( sliderEl ) {
	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'glidepress-slider__autoplay-toggle';
	sliderEl.append( button );

	return button;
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
export function setupAutoplayControl(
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
