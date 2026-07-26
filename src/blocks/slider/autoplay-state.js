/**
 * The three signals that can suspend autoplay, resolved in one place.
 *
 * A visitor who prefers reduced motion, one who pressed pause, and one whose
 * pointer is over the slider all stop the same slideshow — and they must not
 * fight each other. Leaving the slider must not restart autoplay for someone
 * who explicitly paused it, nor for someone who prefers reduced motion.
 *
 * Kept apart from the DOM wiring so the interactions can be tested directly:
 * they are the part that is easy to get wrong and invisible when wrong.
 */

/**
 * @typedef {Object} AutoplayState
 * @property {(value: boolean) => void} setReducedMotion Record the visitor's motion preference.
 * @property {(value: boolean) => void} setHovered       Record whether the pointer is over the slider.
 * @property {() => void}               togglePaused     Flip the explicit pause.
 * @property {() => boolean}            shouldRun        Whether autoplay may run right now.
 * @property {() => 'play'|'pause'}     buttonState      Which glyph the control should show.
 */

/**
 * @return {AutoplayState} A fresh state machine.
 */
export function createAutoplayState() {
	let reducedMotion = false;
	let hovered = false;
	let userPaused = false;

	return {
		setReducedMotion( value ) {
			reducedMotion = Boolean( value );
		},

		setHovered( value ) {
			hovered = Boolean( value );
		},

		togglePaused() {
			userPaused = ! userPaused;
		},

		shouldRun() {
			return ! reducedMotion && ! hovered && ! userPaused;
		},

		/**
		 * What the pause/play button should show.
		 *
		 * The button reflects the persistent intent — reduced motion or an
		 * explicit pause — and deliberately not the transient hover pause,
		 * which would otherwise flip the glyph on every pointer pass. Reduced
		 * motion is a stopped state the visitor cannot override, so the button
		 * offers "play" for it too.
		 *
		 * @return {'play'|'pause'} The glyph and label to render.
		 */
		buttonState() {
			return reducedMotion || userPaused ? 'play' : 'pause';
		},
	};
}
