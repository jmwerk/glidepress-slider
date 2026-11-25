import {
	canvasOffset,
	revealOffset,
	selectedChildOf,
	stepOffset,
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
