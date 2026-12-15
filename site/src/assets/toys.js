/**
 * The home page's drawings are toys. Each is one tab stop: press it with a pointer, or
 * use Enter and the arrow keys. What happened goes in the slide's own line of text,
 * which is announced.
 *
 * State lives in data attributes, so a slide the slider copies brings its own along.
 */

import { trombone } from './eggs.js';

const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );

const lineOf = ( svg ) => svg.closest( '.card, .scene' )?.querySelector( 'p' );

/** Say what happened, in place of the slide's text. */
function say( svg, words ) {
	const line = lineOf( svg );
	if ( ! line ) {
		return;
	}
	svg.dataset.line ??= line.textContent;
	line.textContent = words ?? svg.dataset.line;
}

/** Run an animation unless the visitor prefers none. */
const animate = ( element, frames, options ) =>
	calm.matches ? Promise.resolve() : element.animate( frames, options ).finished;

/** Next of a list of lines, round and round. */
function next( svg, lines ) {
	const turn = Number( svg.dataset.turn ?? 0 );
	svg.dataset.turn = turn + 1;
	return lines[ turn % lines.length ];
}

const isBusy = ( element ) => element.getAnimations().some( ( { playState } ) => playState === 'running' );

/* ---- The hero: trombone, penguin, cat and curling stone ---- */

/** Back to the slide's own words; without the motion, after time to read the others. */
function settle( svg ) {
	window.setTimeout( () => say( svg ), calm.matches ? 3000 : 0 );
}

/** Out a little further for each lower note, as the real thing goes. Timed to trombone(). */
async function wah( svg ) {
	const slide = svg.querySelector( '.move' );
	if ( isBusy( slide ) ) {
		return;
	}
	say( svg, next( svg, [ 'Wah, wah, wah, waaaah.', 'That was a B flat. Probably.', 'The neighbours love it.' ] ) );
	if ( document.querySelector( '.sound--on' ) ) {
		trombone();
	}
	svg.querySelectorAll( '.note' ).forEach( ( note, i ) => animate( note, [
		{ opacity: 0, translate: '0 30px', scale: 0.6 },
		{ opacity: 1, offset: 0.2 },
		{ opacity: 1, offset: 0.6 },
		{ opacity: 0, translate: `${ 50 + ( i * 25 ) }px ${ -150 - ( i * 20 ) }px`, scale: 1.2 },
	], { duration: 1400, delay: 120 + ( i * 410 ), easing: 'ease-out' } ) );
	await animate( slide, [
		{ '--p': 0 },
		{ '--p': -0.25, offset: 0.06 }, { '--p': -0.25, offset: 0.16 },
		{ '--p': -0.55, offset: 0.2 }, { '--p': -0.55, offset: 0.32 },
		{ '--p': -0.85, offset: 0.36 }, { '--p': -0.85, offset: 0.48 },
		{ '--p': -1.15, offset: 0.53 }, { '--p': -1.25, offset: 0.84 },
		{ '--p': 0 },
	], { duration: 2900 } );
	settle( svg );
}

/** Three flaps and off it goes; back feet first, since the headline is on the other side. */
async function toboggan( svg ) {
	const bird = svg.querySelector( '.move' );
	if ( isBusy( bird ) ) {
		return;
	}
	say( svg, next( svg, [ 'It does have a reverse gear.', 'No brakes. No regrets.', 'Forgot something.' ] ) );
	animate( svg.querySelector( '.flap' ), [ { rotate: 0 }, { rotate: '42deg' }, { rotate: 0 } ], { duration: 220, iterations: 3 } );
	await animate( bird, [ { translate: 0 }, { translate: '-50px 0', offset: 0.5 }, { translate: '1100px 0' } ], { duration: 1300, easing: 'ease-in' } );
	animate( svg.querySelector( '.scarf' ), [ { rotate: '24deg' }, { rotate: '8deg' }, { rotate: '20deg' }, { rotate: 0 } ], 1500 );
	await animate( bird, [ { translate: '1100px 0' }, { translate: 0 } ], { duration: 1500, easing: 'cubic-bezier(.1,.7,.3,1)' } );
	settle( svg );
}

/** Down the rest of the slide, up the ladder, and back to where it likes to sit. */
async function slideCat( svg ) {
	const cat = svg.querySelector( '.rider' );
	if ( isBusy( cat ) ) {
		return;
	}
	say( svg, next( svg, [ 'It meant to do that.', 'Only because you asked.', 'Last one. (It isn’t.)' ] ) );
	await animate( cat, [ { offsetDistance: '46%', translate: 0 }, { offsetDistance: '100%', translate: 0, offset: 0.7 }, { offsetDistance: '100%', translate: '560px 0' } ], { duration: 1000, easing: 'cubic-bezier(.5,0,.9,.8)' } );
	await animate( cat, [ 0, 1, 2, 3, 4, 5 ].map( ( rung ) => ( { offsetDistance: '0%', translate: `0 ${ 650 - ( rung * 130 ) }px`, easing: 'ease-out' } ) ), 1300 );
	await animate( cat, [ { offsetDistance: '0%' }, { offsetDistance: '46%' } ], { duration: 700, easing: 'cubic-bezier(.5,0,.4,1.3)' } );
	settle( svg );
}

/** The stone leaves and the next one is thrown. Some throws are better than others. */
async function curl( svg ) {
	const stone = svg.querySelector( '.move' );
	if ( isBusy( stone ) ) {
		return;
	}
	const [ stop, verdict ] = next( svg, [ [ 190, 'A bit short. Sweep harder.' ], [ -230, 'Too much sweeping.' ], [ 0, 'Right on the button!' ] ] );
	say( svg, 'Sweep! Sweep!' );
	await animate( stone, [ { translate: stone.style.translate || 0 }, { translate: '1100px 0' } ], { duration: 700, easing: 'ease-in' } );
	stone.style.translate = `${ stop }px 0`;
	await animate( stone, [ { translate: '1100px 0' }, { translate: `${ stop }px 0` } ], { duration: 2400, easing: 'cubic-bezier(.1,.6,.3,1)' } );
	say( svg, verdict );
}

/* ---- Banana: slips, and another one turns up ---- */

async function slip( svg ) {
	const peel = svg.querySelector( '.peel' );
	if ( isBusy( peel ) ) {
		return;
	}
	say( svg, next( svg, [ 'Whoops.', 'Every time.', 'You knew that would happen.', 'Who keeps leaving these here?' ] ) );
	await animate( peel, [ { translate: 0, rotate: 0 }, { translate: '60px -50px', rotate: '80deg', offset: 0.35 }, { translate: '330px 40px', rotate: '300deg' } ], { duration: 650, easing: 'ease-in' } );
	await animate( peel, [ { translate: '0 -260px' }, { translate: 0, offset: 0.6 }, { translate: '0 -18px', offset: 0.8 }, { translate: 0 } ], { duration: 600, easing: 'ease-in' } );
}

/* ---- Butter: melts a bit each time ---- */

function melt( svg ) {
	const melted = ( Number( svg.dataset.melted ?? 0 ) + 1 ) % 5;
	svg.dataset.melted = melted;
	svg.style.setProperty( '--melted', melted / 4 );
	say( svg, [ null, 'It’s going soft.', 'Smells good, though.', 'Nearly a sauce.', 'That’s a puddle. Press for more butter.' ][ melted ] );
}

/* ---- Abacus: beads push each other along, and it counts them ---- */

function setBead( bead, side ) {
	bead.dataset.side = side;
	// The x attribute is where it was drawn; slide it from there.
	const x = ( side === 'left' ? 40 : 94 ) + ( Number( bead.dataset.bead ) * 14 );
	bead.style.translate = `${ x - bead.getAttribute( 'x' ) }px 0`;
}

const rodOf = ( svg, rod ) => [ ...svg.querySelectorAll( `.bead[data-rod="${ rod }"]` ) ];

function pushBead( svg, bead ) {
	const index = Number( bead.dataset.bead );
	const toRight = bead.dataset.side === 'left';
	rodOf( svg, bead.dataset.rod ).forEach( ( other, i ) => {
		if ( toRight ? i >= index : i <= index ) {
			setBead( other, toRight ? 'right' : 'left' );
		}
	} );
	const total = [ 0, 1, 2 ]
		.map( ( rod ) => rodOf( svg, rod ).filter( ( { dataset } ) => dataset.side === 'right' ).length )
		.reduce( ( sum, count ) => ( sum * 10 ) + count, 0 );
	say( svg, total ? `By this count, you owe ${ total }.` : 'You owe nothing. Run.' );
}

function pressAbacus( svg, target ) {
	const bead = target?.closest( '.bead' ) ?? rodOf( svg, svg.dataset.rod ?? 0 ).find( ( { dataset } ) => dataset.side === 'right' );
	if ( bead ) {
		pushBead( svg, bead );
	}
}

function abacusKeys( svg, key ) {
	const rod = Number( svg.dataset.rod ?? 0 );
	if ( key === 'ArrowUp' || key === 'ArrowDown' ) {
		svg.dataset.rod = Math.max( 0, Math.min( 2, rod + ( key === 'ArrowUp' ? -1 : 1 ) ) );
		return;
	}
	const beads = rodOf( svg, rod );
	const bead = key === 'ArrowRight'
		? beads.findLast( ( { dataset } ) => dataset.side === 'left' )
		: beads.find( ( { dataset } ) => dataset.side === 'right' );
	if ( bead ) {
		svg.dataset.rod = rod;
		pushBead( svg, bead );
	}
}

/* ---- Sled: down the hill, then back to the top ---- */

async function sledge( svg ) {
	const ride = svg.querySelector( '.ride' );
	if ( isBusy( ride ) ) {
		return;
	}
	say( svg, 'Wheeeeee!' );
	// On a card the drawing's edge hides it; at the foot of the page it crosses the window.
	const away = svg.closest( '.card' ) ? 230 : ( window.innerWidth / svg.getBoundingClientRect().width * 200 ) + 200;
	// 5°, the slope of the hill.
	const at = ( x ) => ( { translate: `${ x }px ${ x * 0.0875 }px` } );
	await animate( ride, [ at( 0 ), { ...at( -12 ), offset: 0.25 }, at( away ) ], { duration: 900, easing: 'ease-in' } );
	await animate( ride, [ at( -away ), at( 0 ) ], { duration: 1100, easing: 'ease-out' } );
	say( svg, next( svg, [ 'Now carry it back up.', 'Again?', 'One more. Then dinner.' ] ) );
}

/* ---- Snail: not home ---- */

const hiding = new WeakMap();

function hide( svg ) {
	window.clearTimeout( hiding.get( svg ) );
	svg.classList.add( 'is-hiding' );
	say( svg, next( svg, [ 'Nobody’s home.', 'Still nobody.', 'It can hear you breathing.', 'You’ve set it back an hour.' ] ) );
	hiding.set( svg, window.setTimeout( () => {
		svg.classList.remove( 'is-hiding' );
		say( svg, 'Is it safe?' );
	}, 2200 ) );
}

/* ---- Sliding puzzle: a real one ---- */

/*
 * Tiles are in order in the markup, so tile n is at index n - 1; `data-cell` is the
 * square it sits on, 0 to 8, and the gap is the one left.
 */
const TILE = 42;
const isNextTo = ( a, b ) =>
	Math.abs( ( a % 3 ) - ( b % 3 ) ) + Math.abs( Math.floor( a / 3 ) - Math.floor( b / 3 ) ) === 1;
const tilesOf = ( svg ) => [ ...svg.querySelectorAll( '.tile' ) ];
const cellOf = ( tile ) => Number( tile.dataset.cell );
const gapIn = ( tiles ) => [ 0, 1, 2, 3, 4, 5, 6, 7, 8 ].find( ( cell ) => ! tiles.some( ( tile ) => cellOf( tile ) === cell ) );
const isSolved = ( tiles ) => tiles.every( ( tile, index ) => cellOf( tile ) === index );

function moveTile( tile, cell ) {
	tile.dataset.home ??= tile.dataset.cell;
	const home = Number( tile.dataset.home );
	tile.dataset.cell = cell;
	tile.style.translate = `${ ( ( cell % 3 ) - ( home % 3 ) ) * TILE }px ${ ( Math.floor( cell / 3 ) - Math.floor( home / 3 ) ) * TILE }px`;
}

function pressPuzzle( svg, target ) {
	const tiles = tilesOf( svg );
	const tile = target?.closest( '.tile' );

	if ( isSolved( tiles ) ) {
		// Shuffled by sliding, since half of all random orders can't be solved.
		let last = null;
		for ( let i = 0; i < 80 || isSolved( tiles ); i++ ) {
			const movable = tiles.filter( ( other ) => other !== last && isNextTo( cellOf( other ), gapIn( tiles ) ) );
			last = movable[ Math.floor( Math.random() * movable.length ) ];
			moveTile( last, gapIn( tiles ) );
		}
		say( svg, 'Right. Now do it properly.' );
	} else if ( tile && isNextTo( cellOf( tile ), gapIn( tiles ) ) ) {
		moveTile( tile, gapIn( tiles ) );
		if ( isSolved( tiles ) ) {
			say( svg, 'You did it! Press it to play again.' );
		}
	} else if ( tile ) {
		// Stuck, and it says so.
		animate( tile, [ { rotate: 0 }, { rotate: '-7deg' }, { rotate: '7deg' }, { rotate: 0 } ], 220 );
	}
}

/** An arrow key slides a tile that way, into the gap. */
function puzzleKeys( svg, key ) {
	const tiles = tilesOf( svg );
	const from = gapIn( tiles ) - { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[ key ];
	const tile = tiles.find( ( other ) => cellOf( other ) === from );
	if ( tile && ! isSolved( tiles ) ) {
		pressPuzzle( svg, tile );
	}
}

/* ---- Wiring ---- */

const TOYS = {
	trombone: { label: 'Play the trombone', press: wah },
	penguin: { label: 'Push the penguin', press: toboggan },
	playground: { label: 'Send the cat down the slide', press: slideCat },
	curling: { label: 'Throw the curling stone', press: curl },
	banana: { label: 'Step on the banana peel', press: slip },
	butter: { label: 'Melt the butter', press: melt },
	abacus: { label: 'Abacus. Up and down choose a rod, left and right slide a bead.', press: pressAbacus, keys: abacusKeys },
	sled: { label: 'Send the sled down the hill', press: sledge },
	snail: { label: 'Poke the snail', press: hide },
	puzzle: { label: 'Sliding puzzle. Arrow keys slide a tile into the gap, Enter starts a new game once it’s solved.', press: pressPuzzle, keys: puzzleKeys },
};
const toyOf = ( svg ) => TOYS[ Object.keys( TOYS ).find( ( name ) => svg.classList.contains( `art--${ name }` ) ) ];
const TOY = '.scene .art, .card .art, .finish .art';

for ( const svg of document.querySelectorAll( TOY ) ) {
	const { label, keys } = toyOf( svg );
	svg.removeAttribute( 'aria-hidden' );
	svg.removeAttribute( 'focusable' );
	svg.setAttribute( 'role', keys ? 'application' : 'button' );
	svg.setAttribute( 'aria-label', label );
	svg.setAttribute( 'tabindex', '0' );
	lineOf( svg )?.setAttribute( 'aria-live', 'polite' );
}

document.addEventListener( 'click', ( { target } ) => {
	const svg = target.closest( TOY );
	if ( svg ) {
		toyOf( svg ).press( svg, target );
	}
} );

// Captured, so the arrow keys play with the toy instead of moving the slider.
document.addEventListener( 'keydown', ( event ) => {
	const svg = event.target.closest?.( TOY );
	if ( ! svg || event.ctrlKey || event.metaKey || event.altKey ) {
		return;
	}
	const toy = toyOf( svg );
	if ( event.key === 'Enter' || event.key === ' ' ) {
		toy.press( svg );
	} else if ( toy.keys && event.key.startsWith( 'Arrow' ) ) {
		toy.keys( svg, event.key );
	} else {
		return;
	}
	event.preventDefault();
	event.stopImmediatePropagation();
}, true );
