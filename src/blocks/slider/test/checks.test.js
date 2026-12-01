import metadata from '../block.json';
import { sliderChecks } from '../checks';

const DEFAULTS = Object.fromEntries(
	Object.entries( metadata.attributes ).map( ( [ name, { default: value } ] ) => [
		name,
		value,
	] ),
);

let next = 0;
const block = ( name, attributes = {}, innerBlocks = [] ) => ( {
	clientId: `${ name }-${ ++next }`,
	name,
	attributes,
	innerBlocks,
} );
const filled = () =>
	block( 'glidepress/slide', {}, [ block( 'core/paragraph', { content: 'Hi' } ) ] );
const ids = ( attributes, track ) =>
	sliderChecks( { ...DEFAULTS, ...attributes }, track ).map( ( { id } ) => id );

describe( 'sliderChecks', () => {
	it( 'finds nothing wrong with a filled slider', () => {
		expect( ids( {}, [ filled(), filled() ] ) ).toEqual( [] );
	} );

	it( 'asks for a second slide', () => {
		expect( ids( {}, [ filled() ] ) ).toEqual( [ 'few-slides' ] );
	} );

	it( 'counts a Query Slides block as enough slides', () => {
		expect( ids( {}, [ block( 'glidepress/query' ) ] ) ).toEqual( [] );
	} );

	it( 'puts the missing pause button first, as an error', () => {
		const [ first ] = sliderChecks(
			{ ...DEFAULTS, autoplay: true, autoplayShowPauseButton: false },
			[ filled() ],
		);
		expect( first ).toMatchObject( { id: 'pause-button', status: 'error' } );
	} );

	it( 'warns of autoplay too fast to read, never for a ticker', () => {
		const two = [ filled(), filled() ];
		expect( ids( { autoplay: true, autoplayDelay: 2000 }, two ) ).toEqual( [ 'fast-autoplay' ] );
		expect( ids( { autoplay: true, autoplayDelay: 3000 }, two ) ).toEqual( [] );
		expect( ids( { autoplay: false, autoplayDelay: 1000 }, two ) ).toEqual( [] );
		expect(
			ids( { marquee: true, autoplayDelay: 1000, slidesPerViewDesktop: 1 }, two ),
		).toEqual( [] );
	} );

	it( 'leaves a ticker’s pause button alone: it always has one', () => {
		expect(
			ids(
				{ marquee: true, autoplay: true, autoplayShowPauseButton: false },
				Array.from( { length: 6 }, filled ),
			),
		).toEqual( [] );
	} );

	it( 'asks a ticker for more slides than fit on screen', () => {
		const [ check ] = sliderChecks(
			{ ...DEFAULTS, marquee: true, slidesPerViewDesktop: 4 },
			[ filled(), filled(), filled() ],
		);
		expect( check ).toMatchObject( { id: 'ticker-short', action: 'add-slide' } );
		expect( check.message ).toContain( '5' );
	} );

	it( 'warns that a loop has too few slides to wrap', () => {
		const three = {
			loop: true,
			slidesPerViewDesktop: 3,
			slidesPerGroupDesktop: 3,
		};
		const track = ( n ) => Array.from( { length: n }, filled );

		const [ check ] = sliderChecks( { ...DEFAULTS, ...three }, track( 5 ) );
		expect( check ).toMatchObject( { id: 'loop-short', action: 'add-slide' } );
		expect( check.message ).toContain( '6' );

		expect( ids( three, track( 6 ) ) ).toEqual( [] );
		expect( ids( { ...three, loop: false }, track( 5 ) ) ).toEqual( [] );
		// One slide at a time needs only two.
		expect( ids( { loop: true }, track( 2 ) ) ).toEqual( [] );
		// A ticker has its own check.
		expect( ids( { ...three, marquee: true }, track( 5 ) ) ).not.toContain( 'loop-short' );
	} );

	it( 'points at the first empty slide', () => {
		const empty = block( 'glidepress/slide', {}, [
			block( 'core/image' ),
			block( 'core/paragraph' ),
		] );
		const [ check ] = sliderChecks( DEFAULTS, [ filled(), empty, block( 'glidepress/slide' ) ] );
		expect( check ).toMatchObject( { id: 'empty-slide', target: empty.clientId } );
		expect( check.message ).toBe( '2 slides are empty.' );
	} );

	it( 'leaves the slide being worked on alone', () => {
		const blank = block( 'glidepress/slide' );
		expect(
			sliderChecks( DEFAULTS, [ filled(), blank ], blank.clientId ).map( ( { id } ) => id ),
		).toEqual( [] );
	} );

	it( 'does not call a slide with only a background empty', () => {
		const backdrop = block( 'glidepress/slide', {
			style: { background: { backgroundImage: { url: 'a.jpg' } } },
		} );
		expect( ids( {}, [ filled(), backdrop ] ) ).toEqual( [] );
	} );

	it( 'finds images without alternative text, however deep', () => {
		const image = block( 'core/image', { url: 'a.jpg', alt: '' } );
		const nested = block( 'glidepress/slide', {}, [ block( 'core/group', {}, [ image ] ) ] );
		const [ check ] = sliderChecks( DEFAULTS, [ filled(), nested ] );
		expect( check ).toMatchObject( { id: 'image-alt', target: image.clientId } );
		expect( check.message ).toBe( '1 image has no alternative text for screen readers.' );
	} );
} );
