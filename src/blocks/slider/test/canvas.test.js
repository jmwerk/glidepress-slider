import {
	canvasOffset,
	centredScreenful,
	minHeightFor,
	peekStyle,
	revealOffset,
	selectedChildOf,
	stepOffset,
	thumbnailOf,
} from '../canvas';

describe( 'canvasOffset', () => {
	it( 'never leaves empty space after the last slide', () => {
		expect( canvasOffset( 4, 5, 2 ) ).toBe( 3 );
		expect( canvasOffset( 2, 5, 2 ) ).toBe( 2 );
	} );

	it( 'stays at the start when everything fits', () => {
		expect( canvasOffset( 3, 2, 3 ) ).toBe( 0 );
		expect( canvasOffset( -1, 5, 1 ) ).toBe( 0 );
	} );
} );

describe( 'stepOffset', () => {
	it( 'stops at either end without loop', () => {
		expect( stepOffset( 0, -1, 5, 1, false ) ).toBe( 0 );
		expect( stepOffset( 4, 1, 5, 1, false ) ).toBe( 4 );
	} );

	it( 'wraps with loop', () => {
		expect( stepOffset( 0, -1, 5, 2, true ) ).toBe( 3 );
		expect( stepOffset( 3, 1, 5, 2, true ) ).toBe( 0 );
	} );

	it( 'does not wrap a slider with nowhere to go', () => {
		expect( stepOffset( 0, 1, 2, 2, true ) ).toBe( 0 );
	} );
} );

describe( 'revealOffset', () => {
	it( 'keeps the track still for a slide already on screen', () => {
		expect( revealOffset( 2, 1, 3 ) ).toBe( 1 );
	} );

	it( 'brings a slide in from either side', () => {
		expect( revealOffset( 0, 2, 3 ) ).toBe( 0 );
		expect( revealOffset( 6, 1, 3 ) ).toBe( 4 );
	} );
} );

describe( 'selectedChildOf', () => {
	it( 'finds the slider child holding the selection', () => {
		expect( selectedChildOf( [ 'page', 'slider', 'slide', 'para' ], 'slider' ) ).toBe(
			'slide',
		);
	} );

	it( 'is null for the slider itself or a block elsewhere', () => {
		expect( selectedChildOf( [ 'slider' ], 'slider' ) ).toBeNull();
		expect( selectedChildOf( [ 'other', 'para' ], 'slider' ) ).toBeNull();
	} );
} );

describe( 'thumbnailOf', () => {
	const block = ( name, attributes = {}, innerBlocks = [] ) => ( {
		name,
		attributes,
		innerBlocks,
	} );

	it( 'takes the first image, however deep', () => {
		const slide = block( 'glidepress/slide', {}, [
			block( 'core/group', {}, [ block( 'core/image', { url: 'a.jpg' } ) ] ),
			block( 'core/image', { url: 'b.jpg' } ),
		] );
		expect( thumbnailOf( slide ) ).toBe( 'a.jpg' );
	} );

	it( 'falls back to the background', () => {
		const slide = block( 'glidepress/slide', {
			style: { background: { backgroundImage: { url: 'bg.jpg' } } },
		} );
		expect( thumbnailOf( slide ) ).toBe( 'bg.jpg' );
	} );

	it( 'gives nothing for a slide with neither', () => {
		expect( thumbnailOf( block( 'glidepress/slide' ) ) ).toBe( '' );
	} );
} );

describe( 'minHeightFor', () => {
	it( 'inherits from the next smaller device', () => {
		const attributes = { minHeightMobile: '300px', minHeightTablet: '', minHeightDesktop: '' };
		expect( minHeightFor( attributes, 'Desktop' ) ).toBe( '300px' );
		expect( minHeightFor( { ...attributes, minHeightTablet: '50vh' }, 'Desktop' ) ).toBe( '50vh' );
	} );

	it( 'never borrows from a larger device', () => {
		expect( minHeightFor( { minHeightDesktop: '600px' }, 'Mobile' ) ).toBe( '' );
	} );
} );

describe( 'peekStyle', () => {
	it( 'dims the items before and after the screenful, past fixed content', () => {
		const css = peekStyle( '#block-x', 2, 3 );
		expect( css ).toContain( ':nth-child(-n+2 of :not(.wp-block-glidepress-overlay))' );
		expect( css ).toContain( ':nth-child(n+6 of :not(.wp-block-glidepress-overlay))' );
		expect( css ).toContain( 'opacity: 0.7' );
	} );
} );

describe( 'centredScreenful', () => {
	it( 'counts the whole slides either side of the centred one', () => {
		expect( centredScreenful( 4, 3 ) ).toEqual( { first: 3, count: 3 } );
		// Two per view leaves half a slide each side: only the centred one is whole.
		expect( centredScreenful( 4, 2 ) ).toEqual( { first: 4, count: 1 } );
		expect( centredScreenful( 0, 5 ) ).toEqual( { first: -2, count: 5 } );
	} );

	it( 'dims nothing before the start when the first whole slide is off the front', () => {
		expect( peekStyle( '#block-x', -2, 5 ) ).toContain(
			':nth-child(-n+0 of :not(.wp-block-glidepress-overlay))',
		);
	} );
} );
