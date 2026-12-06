import {
	focalPointFromPosition,
	hasFocalPoint,
	positionFromFocalPoint,
} from '../focal-point';

describe( 'focal point', () => {
	it( 'reads a percentage position', () => {
		expect( focalPointFromPosition( '25% 70%' ) ).toEqual( { x: 0.25, y: 0.7 } );
		expect( focalPointFromPosition( ' 12.5%  0% ' ) ).toEqual( { x: 0.125, y: 0 } );
	} );

	it( 'centres anything it cannot read', () => {
		for ( const position of [ undefined, '', 'center', 'left top', '10px 20px', '50%' ] ) {
			expect( focalPointFromPosition( position ) ).toEqual( { x: 0.5, y: 0.5 } );
		}
	} );

	it( 'clamps out-of-range values', () => {
		expect( focalPointFromPosition( '-20% 150%' ) ).toEqual( { x: 0, y: 1 } );
		expect( positionFromFocalPoint( { x: -1, y: 2 } ) ).toBe( '0% 100%' );
	} );

	it( 'writes whole percentages, as a converted Cover does', () => {
		expect( positionFromFocalPoint( { x: 0.333, y: 0.5 } ) ).toBe( '33% 50%' );
	} );

	it( 'round-trips', () => {
		expect( positionFromFocalPoint( focalPointFromPosition( '40% 60%' ) ) ).toBe( '40% 60%' );
	} );

	it( 'is offered only for a cropped background image', () => {
		const backgroundImage = { url: 'a.jpg' };
		expect( hasFocalPoint( { backgroundImage } ) ).toBe( true );
		expect( hasFocalPoint( { backgroundImage, backgroundSize: 'cover' } ) ).toBe( true );
		expect( hasFocalPoint( { backgroundImage, backgroundSize: 'contain' } ) ).toBe( false );
		expect( hasFocalPoint( { backgroundImage, backgroundSize: 'auto' } ) ).toBe( false );
		expect( hasFocalPoint( {} ) ).toBe( false );
		expect( hasFocalPoint( undefined ) ).toBe( false );
	} );
} );
