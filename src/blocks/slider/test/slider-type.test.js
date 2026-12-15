import metadata from '../block.json';
import { correct } from '../corrections';
import {
	MULTIPLE,
	SINGLE,
	TICKER,
	attributesForType,
	sliderTypeOf,
} from '../slider-type';
import { FIXTURES } from '../../test/support/fixtures';
import { PATTERNS } from '../../test/support/patterns';

const DEFAULTS = Object.fromEntries(
	Object.entries( metadata.attributes ).map( ( [ name, { default: value } ] ) => [
		name,
		value,
	] ),
);

describe( 'sliderTypeOf', () => {
	it( 'reads the defaults as one slide at a time', () => {
		expect( sliderTypeOf( DEFAULTS ) ).toBe( SINGLE );
	} );

	it( 'reads several per view on any tier as a row', () => {
		expect( sliderTypeOf( { ...DEFAULTS, slidesPerViewTablet: 2 } ) ).toBe( MULTIPLE );
	} );

	it( 'reads a marquee as a ticker, but only under the slide effect', () => {
		expect( sliderTypeOf( { ...DEFAULTS, marquee: true } ) ).toBe( TICKER );
		expect( sliderTypeOf( { ...DEFAULTS, marquee: true, effect: 'fade' } ) ).toBe( SINGLE );
	} );

	it( 'reads a non-slide effect as single whatever per view says', () => {
		expect(
			sliderTypeOf( { ...DEFAULTS, effect: 'fade', slidesPerViewDesktop: 3 } ),
		).toBe( SINGLE );
	} );

	it.each( [
		...FIXTURES.map( ( fixture ) => [ fixture.name, fixture.attributes ] ),
		...PATTERNS.map( ( pattern ) => [ pattern.slug, pattern.attributes ] ),
	] )( 'classifies %s', ( _name, attributes ) => {
		expect( [ SINGLE, MULTIPLE, TICKER ] ).toContain(
			sliderTypeOf( { ...DEFAULTS, ...attributes } ),
		);
	} );
} );

describe( 'attributesForType', () => {
	const starts = [
		[ 'defaults', DEFAULTS ],
		[ 'a fade', { ...DEFAULTS, effect: 'fade' } ],
		[ 'a row of four', { ...DEFAULTS, slidesPerViewDesktop: 4, slidesPerGroupDesktop: 2 } ],
		[ 'a ticker', { ...DEFAULTS, marquee: true, slidesPerViewDesktop: 5 } ],
	];

	it.each( starts )( 'makes %s into every type', ( _name, from ) => {
		[ SINGLE, MULTIPLE, TICKER ].forEach( ( type ) => {
			const change = correct( attributesForType( type, from ), from );
			expect( sliderTypeOf( { ...from, ...change } ) ).toBe( type );
		} );
	} );

	it( 'keeps a row’s layout when it becomes a ticker', () => {
		const from = { ...DEFAULTS, slidesPerViewDesktop: 4 };
		expect( attributesForType( TICKER, from ) ).not.toHaveProperty(
			'slidesPerViewDesktop',
		);
	} );

	it( 'drops a row’s step size when it becomes a ticker', () => {
		const from = { ...DEFAULTS, slidesPerViewDesktop: 3, slidesPerGroupDesktop: 3 };
		expect( attributesForType( TICKER, from ) ).toMatchObject( {
			slidesPerGroupMobile: 1,
			slidesPerGroupTablet: 1,
			slidesPerGroupDesktop: 1,
		} );
		expect( attributesForType( MULTIPLE, from ) ).not.toHaveProperty( 'slidesPerGroupDesktop' );
	} );

	it( 'gives a single slider a row to start from', () => {
		expect( attributesForType( MULTIPLE, DEFAULTS ) ).toMatchObject( {
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		} );
	} );
} );

describe( 'correct', () => {
	it( 'pins a non-slide effect to one slide at a time, without peeking edges', () => {
		const from = {
			...DEFAULTS,
			slidesPerViewDesktop: 3,
			slidesPerGroupDesktop: 2,
			marquee: true,
			overflow: true,
		};
		expect( correct( { effect: 'fade' }, from ) ).toEqual( {
			effect: 'fade',
			marquee: false,
			overflow: false,
			freeMode: false,
			centeredSlides: false,
			vertical: false,
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 1,
			slidesPerViewDesktop: 1,
			slidesPerGroupMobile: 1,
			slidesPerGroupTablet: 1,
			slidesPerGroupDesktop: 1,
		} );
	} );

	it( 'picks the slide effect for free scrolling', () => {
		expect( correct( { freeMode: true }, { ...DEFAULTS, effect: 'fade' } ) ).toEqual( {
			freeMode: true,
			effect: 'slide',
		} );
		expect( correct( { freeMode: true }, DEFAULTS ) ).toEqual( { freeMode: true } );
	} );

	it( 'turns centring, free scrolling and wheel paging off for a ticker', () => {
		const from = { ...DEFAULTS, centeredSlides: true, freeMode: true, mousewheel: true };
		expect( correct( { marquee: true }, from ) ).toEqual( {
			marquee: true,
			centeredSlides: false,
			freeMode: false,
			mousewheel: false,
			vertical: false,
		} );
	} );

	it( 'slides up and down without peeking edges, on the slide effect', () => {
		const from = { ...DEFAULTS, effect: 'fade', overflow: true, marquee: true };
		expect( correct( { vertical: true }, from ) ).toEqual( {
			vertical: true,
			overflow: false,
			marquee: false,
			effect: 'slide',
		} );
	} );

	it( 'lowers the step with slides per view', () => {
		const from = { ...DEFAULTS, slidesPerViewTablet: 3, slidesPerGroupTablet: 3 };
		expect( correct( { slidesPerViewTablet: 2 }, from ) ).toEqual( {
			slidesPerViewTablet: 2,
			slidesPerGroupTablet: 2,
		} );
	} );

	it( 'turns the pause button back on with autoplay', () => {
		const from = { ...DEFAULTS, autoplayShowPauseButton: false };
		expect( correct( { autoplay: true }, from ) ).toEqual( {
			autoplay: true,
			autoplayShowPauseButton: true,
		} );
	} );

	it( 'leaves a change that implies nothing alone', () => {
		expect( correct( { loop: true }, DEFAULTS ) ).toEqual( { loop: true } );
		expect( correct( { autoplayShowPauseButton: false }, { ...DEFAULTS, autoplay: true } ) ).toEqual( {
			autoplayShowPauseButton: false,
		} );
	} );
} );
