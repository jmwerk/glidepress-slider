#!/usr/bin/env node
/**
 * The kitchen sink cut down to the sliders the scroll-snap prototype takes, with
 * their headings and notes, as post content on stdout. Both runtimes are measured
 * on this one page, so neither pays for a slider the other skips.
 *
 * Usage: node tools/scroll-snap/page.cjs > snap-page.html
 */

const { serialize } = require( '../../bin/lib/block-env.cjs' );
const {
	buildKitchenSinkBlocks,
} = require( '../../src/blocks/test/support/kitchen-sink-page.js' );

const DECLINED = [
	'loop',
	'autoplay',
	'marquee',
	'thumbnails',
	'hashNavigation',
	'freeMode',
	'centeredSlides',
	'mousewheel',
	'shuffle',
	'extensions',
	// Peek: its breakout is overflow-runtime.js, which the prototype does not port.
	'watchSlidesProgress',
];

const contains = ( block, names ) =>
	block.innerBlocks.some(
		( inner ) => names.includes( inner.name ) || contains( inner, names ),
	);

function eligible( block ) {
	const html = serialize( [ block ] );
	const match = html.match( /data-swiper-config="([^"]*)"/ );
	if ( ! match ) {
		return false;
	}
	const config = JSON.parse(
		match[ 1 ].replace( /&quot;/g, '"' ).replace( /&amp;/g, '&' ).replace( /&lt;/g, '<' ).replace( /&gt;/g, '>' ),
	);
	return (
		( config.effect ?? 'slide' ) === 'slide' &&
		config.direction !== 'vertical' &&
		( config.paginationType ?? 'bullets' ) === 'bullets' &&
		! DECLINED.some( ( key ) => config[ key ] ) &&
		! contains( block, [ 'glidepress/slider', 'glidepress/overlay', 'glidepress/query' ] )
	);
}

const all = buildKitchenSinkBlocks();
const kept = [];
let taken = 0;
let total = 0;

// Each slider follows its heading and, when it has them, its notes.
for ( let i = 0; i < all.length; i++ ) {
	const block = all[ i ];
	if ( block.name !== 'glidepress/slider' ) {
		continue;
	}
	total++;
	if ( ! eligible( block ) ) {
		continue;
	}
	taken++;
	let start = i;
	while ( start > 0 && all[ start - 1 ].name !== 'glidepress/slider' && i - start < 2 ) {
		start--;
	}
	kept.push( ...all.slice( start, i + 1 ) );
}

process.stderr.write( `${ taken } of ${ total } kitchen-sink sliders qualify\n` );
process.stdout.write( serialize( kept ) + '\n' );
