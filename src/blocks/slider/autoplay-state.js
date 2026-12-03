/**
 * The five signals that can suspend autoplay, resolved in one place.
 *
 * A visitor who prefers reduced motion, one who pressed pause, one whose
 * pointer is over the slider, one who has moved keyboard focus into it and one
 * who has scrolled it off the screen all stop the same slideshow — and they must not fight each other. Leaving the
 * slider must not restart autoplay for someone who explicitly paused it, nor
 * for someone who prefers reduced motion; scrolling a slider back into view
 * must not either.
 *
 * Kept apart from the DOM wiring so the interactions can be tested directly:
 * they are the part that is easy to get wrong and invisible when wrong.
 */

/**
 * @typedef {Object} AutoplayState
 * @property {(value: boolean) => void} setReducedMotion Record the visitor's motion preference.
 * @property {(value: boolean) => void} setHovered       Record whether the pointer is over the slider.
 * @property {(value: boolean) => void} setFocused       Record whether keyboard focus is in the slider.
 * @property {(value: boolean) => void} setOnScreen      Record whether the slider is in the viewport.
 * @property {() => void}               togglePaused     Act on the pause/play button.
 * @property {() => boolean}            shouldRun        Whether autoplay may run right now.
 * @property {() => 'play'|'pause'}     buttonState      Which glyph the control should show.
 */

/**
 * @return {AutoplayState} A fresh state machine.
 */
export function createAutoplayState() {
	let reducedMotion = false;
	let hovered = false;
	let focused = false;
	let mediaPlaying = false;
	let userPaused = false;
	// Assumed until something says otherwise: the observer that reports this
	// answers asynchronously, and a browser too old for it never answers at
	// all. Both should leave a slideshow running rather than stopped.
	let onScreen = true;

	const offersPlay = () =>
		reducedMotion || userPaused || focused || mediaPlaying;

	return {
		setReducedMotion( value ) {
			reducedMotion = Boolean( value );
		},

		setHovered( value ) {
			hovered = Boolean( value );
		},

		setFocused( value ) {
			focused = Boolean( value );
		},

		// A slide's video or embed is playing: moving on would cut it off.
		setMediaPlaying( value ) {
			mediaPlaying = Boolean( value );
		},

		setOnScreen( value ) {
			onScreen = Boolean( value );
		},

		/**
		 * Do what the button currently offers.
		 *
		 * "Play" clears the focus pause as well as an explicit one: a keyboard
		 * visitor can only reach the button by focusing into the slider, so
		 * play has to win over that focus or it could never be pressed.
		 */
		togglePaused() {
			if ( offersPlay() ) {
				userPaused = false;
				focused = false;
				mediaPlaying = false;
			} else {
				userPaused = true;
			}
		},

		// The visitor's own pause, carried over to a rebuilt instance's fresh state.
		isPaused() {
			return userPaused;
		},

		setPaused( value ) {
			userPaused = Boolean( value );
		},

		shouldRun() {
			return (
				! reducedMotion &&
				! hovered &&
				! focused &&
				! mediaPlaying &&
				! userPaused &&
				onScreen
			);
		},

		/**
		 * What the pause/play button should show.
		 *
		 * The button reflects the persistent intent — reduced motion or an
		 * explicit pause — and deliberately not the transient pauses, hover and
		 * off-screen, which would otherwise flip the glyph on every pointer
		 * pass and every scroll past. Reduced motion is a stopped state the
		 * visitor cannot override, so the button offers "play" for it too.
		 *
		 * Keyboard focus counts as intent, per the APG carousel pattern: it
		 * stops rotation and the button then offers to start it again.
		 *
		 * @return {'play'|'pause'} The glyph and label to render.
		 */
		buttonState() {
			return offersPlay() ? 'play' : 'pause';
		},
	};
}
