/**
 * The home page: the hero's drawings follow its slider, the sound that goes with
 * them, and the lab's buttons. Everything reads without it.
 */

const hero = document.querySelector( '.hero' );
const scenes = [ ...hero.querySelectorAll( '.scene' ) ];
const still = window.matchMedia( '(prefers-reduced-motion: reduce)' );

/* ---- The drawings ---- */

let frame = 0;
let quietFrames = 0;
let lastLead = 0;
let pushedFrom = null;

/** Give each slide `--p`: 1 entering on the right, 0 at rest, -1 gone. */
function follow() {
	const { left, width } = hero.getBoundingClientRect();
	let lead = { p: 2, scene: null };

	for ( const scene of scenes ) {
		const p = Math.max( -1, Math.min( 1, ( scene.getBoundingClientRect().left - left ) / width ) );
		scene.style.setProperty( '--p', still.matches ? 0 : p.toFixed( 4 ) );
		if ( Math.abs( p ) < Math.abs( lead.p ) ) {
			lead = { p, scene };
		}
	}

	// A pressed drawing slides by itself (toys.js): the sound follows it just the same.
	const part = lead.scene?.querySelector( '.art:not(.art--trombone) :is(.move, .rider)' );
	if ( part?.getAnimations().some( ( { playState } ) => playState === 'running' ) ) {
		const x = part.getBoundingClientRect().left / width;
		pushedFrom ??= x;
		lead.p += Math.max( -1, Math.min( 1, pushedFrom - x ) );
	} else {
		pushedFrom = null;
	}

	const moved = Math.abs( lead.p - lastLead );
	lastLead = lead.p;
	play( lead, moved );

	// Swiper moves the track with a CSS transition, so keep looking until it settles.
	quietFrames = moved < 0.0005 && pushedFrom === null ? quietFrames + 1 : 0;
	frame = quietFrames < 20 ? window.requestAnimationFrame( follow ) : 0;
}

function wake() {
	quietFrames = 0;
	frame ||= window.requestAnimationFrame( follow );
}

/** The header takes the colour of the slide on screen. */
function tint( swiper ) {
	const color = swiper.slides[ swiper.activeIndex ]?.style.backgroundColor;
	if ( color ) {
		document.documentElement.style.setProperty( '--field', color );
	}
}

hero.addEventListener( 'glidepress-slider:ready', ( { detail: { swiper } } ) => {
	swiper.on( 'setTranslate', wake );
	swiper.on( 'slideChange', tint );
	soundButton.hidden = false;
	wake();
} );

hero.addEventListener( 'click', wake );
hero.addEventListener( 'keydown', wake );

/* ---- The sound: pitch follows the drag, volume follows its speed ---- */

const VOICES = {
	trombone: { type: 'sawtooth', pitch: 165, filter: 900, level: 0.16 },
	penguin: { type: 'sine', pitch: 620, filter: 4000, level: 0.14 },
	playground: { type: 'triangle', pitch: 440, filter: 3000, level: 0.2 },
	curling: { noise: true, pitch: 260, filter: 420, level: 0.5 },
};
const soundButton = hero.querySelector( '.sound' );
let audio = null;

function buildAudio() {
	const context = new window.AudioContext();
	const filter = new BiquadFilterNode( context, { type: 'lowpass' } );
	const volume = new GainNode( context, { gain: 0 } );
	const tone = new OscillatorNode( context );
	const toneLevel = new GainNode( context );
	const samples = new AudioBuffer( { length: context.sampleRate, sampleRate: context.sampleRate } );
	samples.getChannelData( 0 ).forEach( ( _, i, data ) => {
		data[ i ] = ( Math.random() * 2 ) - 1;
	} );
	const noise = new AudioBufferSourceNode( context, { buffer: samples, loop: true } );
	const noiseLevel = new GainNode( context, { gain: 0 } );

	tone.connect( toneLevel ).connect( filter );
	noise.connect( noiseLevel ).connect( filter );
	filter.connect( volume ).connect( context.destination );
	tone.start();
	noise.start();
	return { context, filter, volume, tone, toneLevel, noiseLevel };
}

function play( { p, scene }, moved ) {
	if ( ! audio || audio.context.state !== 'running' || ! scene ) {
		return;
	}
	const voice = VOICES[ Object.keys( VOICES ).find( ( name ) => scene.classList.contains( `scene--${ name }` ) ) ];
	const now = audio.context.currentTime;
	const bend = 2 ** -p;

	if ( voice.type ) {
		audio.tone.type = voice.type;
	}
	audio.tone.frequency.setTargetAtTime( voice.pitch * bend, now, 0.02 );
	audio.filter.frequency.setTargetAtTime( voice.filter * ( voice.noise ? bend : 1 ), now, 0.02 );
	audio.toneLevel.gain.setTargetAtTime( voice.noise ? 0 : 1, now, 0.02 );
	audio.noiseLevel.gain.setTargetAtTime( voice.noise ? 1 : 0, now, 0.02 );
	// A jump of most of a screen is the loop wrapping round, not a drag.
	const loudness = moved > 0.5 ? 0 : Math.min( 1, moved * 60 );
	audio.volume.gain.setTargetAtTime( voice.level * loudness, now, 0.05 );
}

soundButton.addEventListener( 'click', async () => {
	const on = ! soundButton.classList.contains( 'sound--on' );
	if ( on ) {
		audio ??= buildAudio();
		await audio.context.resume();
	} else {
		await audio.context.suspend();
	}
	soundButton.classList.toggle( 'sound--on', on );
	soundButton.textContent = on ? 'Turn sound off' : 'Turn sound on';
	if ( on ) {
		hero.querySelector( '.swiper' ).swiper?.slideNext();
	}
} );

/* ---- The lab ---- */

const buttons = document.querySelector( '.lab__buttons' );
buttons.hidden = false;
buttons.addEventListener( 'click', ( { target } ) => {
	const setup = target.closest( 'button' )?.dataset.setup;
	if ( ! setup ) {
		return;
	}
	for ( const button of buttons.children ) {
		button.setAttribute( 'aria-pressed', String( button.dataset.setup === setup ) );
	}
	for ( const panel of document.querySelectorAll( '.lab__setup' ) ) {
		panel.hidden = panel.dataset.setup !== setup;
	}
} );
