import { toColor } from '../config';
import { COLOR_FALLBACKS } from '../schema';
import { CLEAR, arrowStyleAttributes, arrowStyleOf } from '../arrow-styles';

const DEFAULTS = { arrowBackground: COLOR_FALLBACKS.arrowBackground, arrowBorderRadius: 50 };

describe( 'arrow styles', () => {
	it( 'reads the defaults as a circle', () => {
		expect( arrowStyleOf( DEFAULTS ) ).toBe( 'circle' );
	} );

	it( 'reads an in-between radius as no preset', () => {
		expect( arrowStyleOf( { ...DEFAULTS, arrowBorderRadius: 20 } ) ).toBeUndefined();
	} );

	it.each( [ 'circle', 'square', 'minimal' ] )( 'applies and then reads %s', ( style ) => {
		const next = { ...DEFAULTS, ...arrowStyleAttributes( style, DEFAULTS ) };
		expect( arrowStyleOf( next ) ).toBe( style );
	} );

	it( 'keeps a chosen backdrop when changing shape', () => {
		expect( arrowStyleAttributes( 'square', { arrowBackground: '#123456' } ) ).toEqual( {
			arrowBorderRadius: 0,
		} );
	} );

	it( 'brings a backdrop back after minimal', () => {
		expect( arrowStyleAttributes( 'circle', { arrowBackground: CLEAR } ) ).toEqual( {
			arrowBorderRadius: 50,
			arrowBackground: COLOR_FALLBACKS.arrowBackground,
		} );
	} );

	it( 'uses a transparent the saved markup accepts', () => {
		expect( toColor( CLEAR, 'fallback' ) ).toBe( CLEAR );
	} );
} );
