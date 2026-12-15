/**
 * Well, hello. You read scripts for fun; so do we.
 *
 * Everything in here is a toy. Nothing depends on it, nothing makes a sound unless
 * asked, and nothing moves for visitors who prefer reduced motion. If you'd rather find
 * things yourself, stop reading now: the console is a good place to start.
 */

const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const CALM_REPLY = 'Your device asks for less motion, so please picture it instead. It was magnificent.';

/* ---- Things that happen ---- */

/** The whole page slides off one side and back in from the other. */
async function whee() {
	const main = document.querySelector( 'main' );
	if ( calm.matches || main.getAnimations().length ) {
		return;
	}
	document.documentElement.style.overflowX = 'clip';
	await main.animate( [ { translate: 0 }, { translate: '-105vw' } ], { duration: 550, easing: 'cubic-bezier(.6,-.2,.9,.6)' } ).finished;
	await main.animate( [ { translate: '105vw' }, { translate: 0 } ], { duration: 800, easing: 'cubic-bezier(.2,1.3,.4,1)' } ).finished;
	document.documentElement.style.overflowX = '';
}

/** A penguin crosses the bottom of the window, on its way somewhere. */
function penguin( count = 1 ) {
	if ( calm.matches ) {
		return;
	}
	const flock = Math.max( 1, Math.min( 30, Math.round( Number( count ) ) || 1 ) );
	for ( let i = 0; i < flock; i++ ) {
		const bird = document.createElement( 'div' );
		bird.className = 'stray-penguin';
		bird.setAttribute( 'aria-hidden', 'true' );
		bird.append( document.getElementById( 'penguin' ).content.cloneNode( true ) );
		bird.style.width = `${ i ? 90 + ( Math.random() * 130 ) : 220 }px`;
		document.body.append( bird );
		bird.animate(
			[ { translate: '-240px' }, { translate: 'calc(100vw + 20px)' } ],
			{ duration: 2200 + ( Math.random() * 1200 ), delay: i * 260, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'backwards' },
		).finished.then( () => bird.remove() );
	}
}

let context = null;

/** Wah, wah, wah, waaaah. Notes are [ frequency, seconds ], each sliding down a little. */
async function trombone( notes = [ [ 294, 0.35 ], [ 277, 0.35 ], [ 262, 0.35 ], [ 247, 1.3 ] ] ) {
	context ??= new window.AudioContext();
	// Without a click on the page first, browsers leave this waiting rather than refuse.
	context.resume();
	await new Promise( ( resolve ) => {
		window.setTimeout( resolve, 120 );
	} );
	if ( context.state !== 'running' ) {
		return false;
	}

	let at = context.currentTime + 0.05;
	for ( const [ pitch, length ] of notes ) {
		const horn = new OscillatorNode( context, { type: 'sawtooth', frequency: pitch } );
		const mute = new BiquadFilterNode( context, { type: 'lowpass', frequency: 500 } );
		const breath = new GainNode( context, { gain: 0 } );
		horn.frequency.linearRampToValueAtTime( pitch * 0.94, at + length );
		mute.frequency.setValueAtTime( 400, at );
		mute.frequency.linearRampToValueAtTime( 1300, at + ( length * 0.4 ) );
		mute.frequency.linearRampToValueAtTime( 400, at + length );
		breath.gain.setValueAtTime( 0, at );
		breath.gain.linearRampToValueAtTime( 0.14, at + 0.05 );
		breath.gain.linearRampToValueAtTime( 0, at + length );
		horn.connect( mute ).connect( breath ).connect( context.destination );
		horn.start( at );
		horn.stop( at + length );
		at += length + 0.06;
	}
	return true;
}

/* ---- For the typists ---- */

const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';
let typed = [];

document.addEventListener( 'keydown', ( event ) => {
	if ( event.ctrlKey || event.metaKey || event.altKey || event.target.closest( 'input, textarea, select' ) ) {
		return;
	}
	typed = [ ...typed, event.key ].slice( -10 );
	const word = typed.join( '' ).toLowerCase();

	if ( typed.join( ' ' ) === KONAMI ) {
		penguin( 12 );
		typed = [];
	} else if ( word.endsWith( 'whee' ) ) {
		whee();
		typed = [];
	} else if ( word.endsWith( 'penguin' ) ) {
		penguin();
		typed = [];
	}
} );

/* ---- For the pokers ---- */

/** Say something in a bubble beside the snail, which has had enough of this. */
const SNAIL_SAYS = [
	'I’m going as fast as you are.',
	'You could scroll faster, you know.',
	'This is what reading looks like.',
	'Please. I’m working.',
];
let pokes = 0;
let hush = 0;

function pokeSnail( snail ) {
	let bubble = snail.querySelector( '.snail-says' );
	if ( ! bubble ) {
		bubble = document.createElement( 'span' );
		bubble.className = 'snail-says';
		snail.append( bubble );
	}
	bubble.textContent = SNAIL_SAYS[ pokes++ % SNAIL_SAYS.length ];
	// Near the right edge, it talks the other way.
	bubble.classList.toggle( 'snail-says--left', snail.getBoundingClientRect().left > window.innerWidth / 2 );
	window.clearTimeout( hush );
	hush = window.setTimeout( () => bubble.remove(), 2600 );
}

/*
 * The sliding puzzle really slides. Tiles are in order in the markup, so tile n is at
 * index n - 1; `data-cell` is the square it sits on, 0 to 8, and the gap is the one left.
 */
const TILE = 42;
const isNextTo = ( a, b ) =>
	Math.abs( ( a % 3 ) - ( b % 3 ) ) + Math.abs( Math.floor( a / 3 ) - Math.floor( b / 3 ) ) === 1;

function puzzle( svg ) {
	const tiles = [ ...svg.querySelectorAll( '.tile' ) ];
	const cellOf = ( tile ) => Number( tile.dataset.cell );
	return {
		tiles,
		cellOf,
		gap: () => [ 0, 1, 2, 3, 4, 5, 6, 7, 8 ].find( ( cell ) => ! tiles.some( ( tile ) => cellOf( tile ) === cell ) ),
		solved: () => tiles.every( ( tile, index ) => cellOf( tile ) === index ),
		move( tile, cell ) {
			tile.dataset.home ??= tile.dataset.cell;
			const home = Number( tile.dataset.home );
			tile.dataset.cell = cell;
			tile.style.translate = `${ ( ( cell % 3 ) - ( home % 3 ) ) * TILE }px ${ ( Math.floor( cell / 3 ) - Math.floor( home / 3 ) ) * TILE }px`;
		},
	};
}

function playTile( tile ) {
	const { tiles, cellOf, gap, solved, move } = puzzle( tile.closest( 'svg' ) );
	const line = tile.closest( '.card' ).querySelector( 'p' );

	if ( solved() ) {
		// Shuffled by sliding, since half of all random orders can't be solved.
		let last = null;
		for ( let i = 0; i < 80 || solved(); i++ ) {
			const movable = tiles.filter( ( other ) => other !== last && isNextTo( cellOf( other ), gap() ) );
			last = movable[ Math.floor( Math.random() * movable.length ) ];
			move( last, gap() );
		}
		line.textContent = 'Right. Now do it properly.';
	} else if ( isNextTo( cellOf( tile ), gap() ) ) {
		move( tile, gap() );
		if ( solved() ) {
			line.textContent = 'You did it! Press any tile to play again.';
		}
	} else if ( ! calm.matches ) {
		// Stuck, and it says so.
		tile.animate( [ { rotate: 0 }, { rotate: '-7deg' }, { rotate: '7deg' }, { rotate: 0 } ], 220 );
	}
}

document.addEventListener( 'click', ( { target } ) => {
	const snail = target.closest( '.reading-snail' );
	if ( snail ) {
		pokeSnail( snail );
		return;
	}

	const tile = target.closest( '.tile' );
	if ( tile ) {
		playTile( tile );
		return;
	}

	// Anything else that slides gives a wobble.
	const poked = target.closest( '.scene .art, .finish .art, .slippery .art' );
	if ( poked ) {
		poked.classList.remove( 'poked' );
		poked.getBoundingClientRect();
		poked.classList.add( 'poked' );
		poked.closest( '.slippery' )?.classList.add( 'slippery--gone' );
	}
} );

document.addEventListener( 'animationend', ( { target, animationName } ) => {
	target.classList.remove( 'poked' );
	if ( animationName === 'slip' ) {
		target.closest( '.slippery' ).classList.remove( 'slippery--gone' );
	}
} );

/* ---- For you ---- */

window.glidepress = {
	whee() {
		whee();
		return calm.matches ? CALM_REPLY : 'Wheeeeeeeee.';
	},
	penguin( count ) {
		penguin( count );
		return calm.matches ? CALM_REPLY : 'Mind the beak.';
	},
	async trombone( notes ) {
		return ( await trombone( notes ) )
			? 'Wah, wah, wah, waaaah.'
			: 'Browsers won’t make noise until you’ve clicked the page. Click it, then try again.';
	},
	snail() {
		const read = Math.round( ( window.scrollY / Math.max( 1, document.documentElement.scrollHeight - window.innerHeight ) ) * 100 );
		return `The snail is ${ read }% of the way there. Don’t rush it.`;
	},
};

/* eslint-disable no-console -- This one is the point. */
console.log(
	`%c
   |\\__/|
   ( o.o )
  __)   (__
 (_________)>
  ‾‾‾‾‾‾‾‾‾\\___
               ‾‾‾\\______
%cOh good, someone who looks underneath.`,
	'color:#f4583c;font:700 13px/1.25 ui-monospace,monospace',
	'color:#211a66;background:#ffb92e;padding:.35em .7em;border-radius:.4em;font:700 14px sans-serif',
);
console.log(
	`These work here:

  glidepress.whee()
  glidepress.penguin()      or .penguin( 12 )
  glidepress.trombone()     or bring notes: .trombone( [ [ 196, .4 ], [ 262, .8 ] ] )
  glidepress.snail()

In the styles, :root has a --snail you can make bigger.
The real source is at https://github.com/jmwerk/glidepress-slider`,
);
