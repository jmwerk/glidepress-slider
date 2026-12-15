/**
 * The drawings in the lab's slides are toys. Each is one tab stop: press it with a
 * pointer, or use Enter and the arrow keys. What happened goes in the slide's own line
 * of text, which is announced.
 *
 * State lives in data attributes, so a slide the slider copies brings its own along.
 */

const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );

/** Say what happened, in place of the slide's text. */
function say( svg, words ) {
	const line = svg.closest( '.card' ).querySelector( 'p' );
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
	// 5°, the slope of the hill.
	await animate( ride, [ { translate: 0 }, { translate: '-12px -1px', offset: 0.25 }, { translate: '230px 20px' } ], { duration: 900, easing: 'ease-in' } );
	await animate( ride, [ { translate: '-230px -20px' }, { translate: 0 } ], { duration: 1100, easing: 'ease-out' } );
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
	banana: { label: 'Step on the banana peel', press: slip },
	butter: { label: 'Melt the butter', press: melt },
	abacus: { label: 'Abacus. Up and down choose a rod, left and right slide a bead.', press: pressAbacus, keys: abacusKeys },
	sled: { label: 'Send the sled down the hill', press: sledge },
	snail: { label: 'Poke the snail', press: hide },
	puzzle: { label: 'Sliding puzzle. Arrow keys slide a tile into the gap, Enter starts a new game once it’s solved.', press: pressPuzzle, keys: puzzleKeys },
};
const toyOf = ( svg ) => TOYS[ Object.keys( TOYS ).find( ( name ) => svg.classList.contains( `art--${ name }` ) ) ];
const lab = document.querySelector( '.lab' );

for ( const svg of lab.querySelectorAll( '.card .art' ) ) {
	const { label, keys } = toyOf( svg );
	svg.removeAttribute( 'aria-hidden' );
	svg.removeAttribute( 'focusable' );
	svg.setAttribute( 'role', keys ? 'application' : 'button' );
	svg.setAttribute( 'aria-label', label );
	svg.setAttribute( 'tabindex', '0' );
	svg.closest( '.card' ).querySelector( 'p' ).setAttribute( 'aria-live', 'polite' );
}

lab.addEventListener( 'click', ( { target } ) => {
	const svg = target.closest( '.card .art' );
	if ( svg ) {
		toyOf( svg ).press( svg, target );
	}
} );

// Captured, so the arrow keys play with the toy instead of moving the slider.
document.addEventListener( 'keydown', ( event ) => {
	const svg = event.target.closest?.( '.lab .card .art' );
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
