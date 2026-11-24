/**
 * Unit tests for the shared option schema.
 *
 * The schema exists to stop three copies of a bound drifting apart. These tests
 * guard the fourth copy it cannot absorb: block.json, which WordPress reads to
 * register the attributes and so has to keep its own defaults. They also guard
 * against a fifth being written by hand — importing the schema is only a
 * convention until something fails when it is ignored.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import metadata from '../block.json';
import { COLOR_FALLBACKS, RANGES, clampArgs, rangeProps } from '../schema';

/**
 * Block attributes that carry each schema option, including the per-breakpoint
 * variants that share one range between them.
 *
 * @type {Object<string, string[]>}
 */
const ATTRIBUTES = {
	speed: [ 'speed' ],
	slidesPerView: [
		'slidesPerViewMobile',
		'slidesPerViewTablet',
		'slidesPerViewDesktop',
	],
	slidesPerGroup: [
		'slidesPerGroupMobile',
		'slidesPerGroupTablet',
		'slidesPerGroupDesktop',
	],
	spaceBetween: [
		'spaceBetweenMobile',
		'spaceBetweenTablet',
		'spaceBetweenDesktop',
	],
	autoplayDelay: [ 'autoplayDelay' ],
	arrowSize: [ 'arrowSize' ],
	arrowBorderRadius: [ 'arrowBorderRadius' ],
	paginationSize: [ 'paginationSize' ],
	thumbnailSize: [ 'thumbnailSize' ],
	marqueeSpeed: [ 'marqueeSpeed' ],
	// Not an attribute: derived by the sanitiser for peek + loop sliders.
	loopAdditionalSlides: [],
};

describe( 'RANGES', () => {
	it( 'covers every numeric attribute the block declares', () => {
		// A numeric attribute with no schema entry is one whose bounds are
		// still written out by hand somewhere.
		const declared = Object.entries( metadata.attributes )
			.filter( ( [ , definition ] ) => definition.type === 'number' )
			.map( ( [ name ] ) => name )
			.sort();

		expect( Object.values( ATTRIBUTES ).flat().sort() ).toEqual( declared );
	} );

	it.each( Object.keys( RANGES ) )( '%s has a sane range', ( option ) => {
		const range = RANGES[ option ];

		expect( range.min ).toBeLessThan( range.max );
		expect( Number.isFinite( range.default ) ).toBe( true );
	} );

	it.each(
		Object.entries( ATTRIBUTES ).flatMap( ( [ option, names ] ) =>
			names.map( ( name ) => [ name, option ] ),
		),
	)( 'block.json default for %s sits inside the %s range', ( name, option ) => {
		// The bound that would bite: an attribute defaulting outside the range
		// the sanitiser accepts means a brand-new slider is clamped on save.
		const { min, max } = RANGES[ option ];
		const value = metadata.attributes[ name ].default;

		expect( value ).toBeGreaterThanOrEqual( min );
		expect( value ).toBeLessThanOrEqual( max );
	} );

	it( 'matches block.json exactly where the two should agree', () => {
		// spaceBetween is the deliberate exception: it varies per tier, and its
		// sanitiser fallback is 0 rather than any of those defaults.
		for ( const [ option, names ] of Object.entries( ATTRIBUTES ) ) {
			if ( option === 'spaceBetween' || names.length === 0 ) {
				continue;
			}

			for ( const name of names ) {
				expect( metadata.attributes[ name ].default ).toBe(
					RANGES[ option ].default,
				);
			}
		}
	} );
} );

describe( 'clampArgs', () => {
	it( 'falls back to the default when no override is given', () => {
		expect( clampArgs( 'speed' ) ).toEqual( {
			min: 100,
			max: 2000,
			fallback: 300,
		} );
	} );

	it( 'prefers an explicit fallback over the default', () => {
		// A slider with no stored spacing gets none, not the 20px a new slider
		// would have been created with.
		expect( clampArgs( 'spaceBetween' ) ).toEqual( {
			min: 0,
			max: 100,
			fallback: 0,
		} );
		expect( RANGES.spaceBetween.default ).toBe( 20 );
	} );
} );

describe( 'rangeProps', () => {
	it( 'passes a step through where one is defined', () => {
		expect( rangeProps( 'speed' ) ).toEqual( {
			min: 100,
			max: 2000,
			step: 50,
		} );
	} );

	it( 'omits step entirely rather than sending undefined', () => {
		expect( rangeProps( 'slidesPerView' ) ).toEqual( { min: 1, max: 6 } );
		expect( 'step' in rangeProps( 'slidesPerView' ) ).toBe( false );
	} );
} );

describe( 'COLOR_FALLBACKS', () => {
	it( 'matches the block.json defaults', () => {
		for ( const [ name, value ] of Object.entries( COLOR_FALLBACKS ) ) {
			expect( metadata.attributes[ name ].default ).toBe( value );
		}
	} );

	it( 'covers every colour attribute', () => {
		const declared = Object.entries( metadata.attributes )
			.filter(
				( [ name, definition ] ) =>
					definition.type === 'string' &&
					/color|background/i.test( name ),
			)
			.map( ( [ name ] ) => name )
			.sort();

		expect( Object.keys( COLOR_FALLBACKS ).sort() ).toEqual( declared );
	} );

	it( 'is the only place edit.js gets a colour fallback from', () => {
		// The colour pickers clear to these values, so `edit.js` used to spell
		// all four out again. A literal here is the drift the schema exists to
		// prevent, and no behavioural test would catch it: the copy and the
		// original agree right up until someone changes one of them.
		const source = readFileSync(
			join( __dirname, '..', 'edit.js' ),
			'utf8',
		);

		for ( const value of Object.values( COLOR_FALLBACKS ) ) {
			expect( source ).not.toContain( `'${ value }'` );
		}
	} );
} );
