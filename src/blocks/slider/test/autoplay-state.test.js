/**
 * Unit tests for the autoplay suspend signals.
 *
 * The interactions are the point. Any one signal stopping autoplay is easy;
 * what is easy to get wrong — and invisible when wrong — is one signal clearing
 * while another still holds.
 */

import { createAutoplayState } from '../autoplay-state';

describe( 'createAutoplayState', () => {
	it( 'runs by default', () => {
		const state = createAutoplayState();

		expect( state.shouldRun() ).toBe( true );
		expect( state.buttonState() ).toBe( 'pause' );
	} );

	it.each( [
		[ 'reduced motion', ( s ) => s.setReducedMotion( true ) ],
		[ 'hover', ( s ) => s.setHovered( true ) ],
		[ 'keyboard focus', ( s ) => s.setFocused( true ) ],
		[ 'media playing', ( s ) => s.setMediaPlaying( true ) ],
		[ 'an explicit pause', ( s ) => s.togglePaused() ],
		[ 'being scrolled off screen', ( s ) => s.setOnScreen( false ) ],
	] )( 'stops for %s', ( _label, suspend ) => {
		const state = createAutoplayState();
		suspend( state );

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'resumes when the slider is scrolled back into view', () => {
		const state = createAutoplayState();

		state.setOnScreen( false );
		state.setOnScreen( true );

		expect( state.shouldRun() ).toBe( true );
	} );

	it( 'does not resume on scrolling back into view while explicitly paused', () => {
		const state = createAutoplayState();

		state.togglePaused();
		state.setOnScreen( false );
		state.setOnScreen( true );

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'stays stopped when unpaused off screen', () => {
		// The button is reachable off screen only via assistive technology, but
		// pressing it must not start a slideshow nobody can see.
		const state = createAutoplayState();

		state.setOnScreen( false );
		state.togglePaused();
		state.togglePaused();

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'resumes when a hover ends', () => {
		const state = createAutoplayState();

		state.setHovered( true );
		state.setHovered( false );

		expect( state.shouldRun() ).toBe( true );
	} );

	it( 'does not resume on un-hover while explicitly paused', () => {
		const state = createAutoplayState();

		state.togglePaused();
		state.setHovered( true );
		state.setHovered( false );

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'does not resume on un-hover for a reduced-motion visitor', () => {
		const state = createAutoplayState();

		state.setReducedMotion( true );
		state.setHovered( true );
		state.setHovered( false );

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'does not resume on unpause while still hovered', () => {
		const state = createAutoplayState();

		state.setHovered( true );
		state.togglePaused();
		state.togglePaused();

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'resumes when keyboard focus leaves', () => {
		const state = createAutoplayState();

		state.setFocused( true );
		state.setFocused( false );

		expect( state.shouldRun() ).toBe( true );
	} );

	it( 'does not resume on focus leaving while explicitly paused', () => {
		const state = createAutoplayState();

		state.setFocused( true );
		state.togglePaused();
		state.togglePaused();
		state.setFocused( false );

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'runs when the visitor presses play with focus still inside', () => {
		// The button is inside the slider, so a keyboard visitor can only press
		// it with focus in there; play has to beat that focus.
		const state = createAutoplayState();

		state.setFocused( true );
		state.togglePaused();

		expect( state.shouldRun() ).toBe( true );
		expect( state.buttonState() ).toBe( 'pause' );
	} );

	it( 'still refuses to run when the visitor unpauses under reduced motion', () => {
		// Reduced motion is a stopped state the visitor cannot override.
		const state = createAutoplayState();

		state.setReducedMotion( true );
		state.togglePaused();
		state.togglePaused();

		expect( state.shouldRun() ).toBe( false );
	} );

	it( 'resumes when the reduced-motion preference is turned off', () => {
		// The preference is live; the runtime re-syncs on change.
		const state = createAutoplayState();

		state.setReducedMotion( true );
		expect( state.shouldRun() ).toBe( false );

		state.setReducedMotion( false );
		expect( state.shouldRun() ).toBe( true );
	} );

	describe( 'button state', () => {
		it( 'ignores a transient hover', () => {
			// Otherwise the glyph flips on every pointer pass.
			const state = createAutoplayState();
			state.setHovered( true );

			expect( state.shouldRun() ).toBe( false );
			expect( state.buttonState() ).toBe( 'pause' );
		} );

		it( 'ignores the slider being off screen', () => {
			// Same argument as hover: it is not the visitor's intent, and the
			// glyph would flip on every scroll past.
			const state = createAutoplayState();
			state.setOnScreen( false );

			expect( state.shouldRun() ).toBe( false );
			expect( state.buttonState() ).toBe( 'pause' );
		} );

		it( 'shows play for an explicit pause', () => {
			const state = createAutoplayState();
			state.togglePaused();

			expect( state.buttonState() ).toBe( 'play' );
		} );

		it( 'shows play while keyboard focus holds it', () => {
			// Unlike hover, focus is the visitor's intent (APG carousel pattern),
			// and a screen reader user needs to hear that it has stopped.
			const state = createAutoplayState();
			state.setFocused( true );

			expect( state.buttonState() ).toBe( 'play' );
		} );

		it( 'shows play under reduced motion', () => {
			const state = createAutoplayState();
			state.setReducedMotion( true );

			expect( state.buttonState() ).toBe( 'play' );
		} );

		it( 'returns to pause when the visitor resumes', () => {
			const state = createAutoplayState();

			state.togglePaused();
			state.togglePaused();

			expect( state.buttonState() ).toBe( 'pause' );
		} );
	} );

	describe( 'media playing', () => {
		it( 'offers play while a video holds it, and resumes when it stops', () => {
			const state = createAutoplayState();
			state.setMediaPlaying( true );
			expect( state.buttonState() ).toBe( 'play' );

			state.setMediaPlaying( false );
			expect( state.shouldRun() ).toBe( true );
		} );

		it( 'lets the visitor press play over a playing video', () => {
			const state = createAutoplayState();
			state.setMediaPlaying( true );
			state.togglePaused();

			expect( state.shouldRun() ).toBe( true );
		} );

		it( 'stays paused after a video ends if the visitor had paused', () => {
			const state = createAutoplayState();
			state.togglePaused();
			state.setMediaPlaying( true );
			state.setMediaPlaying( false );

			expect( state.shouldRun() ).toBe( false );
		} );
	} );
} );
