import { CLEAR } from '../arrow-styles';
import {
	COLOR_SCHEMES,
	colorSchemeAttributes,
	colorSchemeOf,
} from '../color-schemes';
import { COLOR_FALLBACKS } from '../schema';
import { toColor } from '../config';

describe( 'colour schemes', () => {
	it( 'starts from the block defaults', () => {
		for ( const [ attribute, value ] of Object.entries( COLOR_SCHEMES.standard ) ) {
			expect( value ).toBe( COLOR_FALLBACKS[ attribute ] ?? value );
		}
		expect( colorSchemeOf( COLOR_SCHEMES.standard ) ).toBe( 'standard' );
	} );

	it( 'only writes colours the sanitiser keeps', () => {
		for ( const scheme of Object.values( COLOR_SCHEMES ) ) {
			for ( const value of Object.values( scheme ) ) {
				expect( toColor( value, 'nope' ) ).toBe( value );
			}
		}
	} );

	it( 'recognises a scheme however its colours are spaced', () => {
		expect(
			colorSchemeOf( { ...COLOR_SCHEMES.light, arrowBackground: 'rgba(255, 255, 255, 0.85)' } ),
		).toBe( 'light' );
		expect( colorSchemeOf( { ...COLOR_SCHEMES.light, arrowColor: '#123456' } ) ).toBeUndefined();
	} );

	it( 'keeps a minimal arrow clear', () => {
		const minimal = { ...COLOR_SCHEMES.standard, arrowBackground: CLEAR };
		expect( colorSchemeAttributes( 'dark', minimal ) ).not.toHaveProperty( 'arrowBackground' );
		expect( colorSchemeOf( { ...COLOR_SCHEMES.dark, arrowBackground: CLEAR } ) ).toBe( 'dark' );
		expect( colorSchemeAttributes( 'dark', COLOR_SCHEMES.standard ).arrowBackground ).toBe(
			COLOR_SCHEMES.dark.arrowBackground,
		);
	} );

	it( 'writes a colour the palette holds as its preset, and reads it back', () => {
		const palette = [ { slug: 'contrast', color: '#111111' } ];
		const light = colorSchemeAttributes( 'light', {}, palette );

		expect( light.arrowColor ).toBe( 'var(--wp--preset--color--contrast)' );
		expect( light.paginationColor ).toBe( '#ffffff' );
		expect( colorSchemeOf( light, palette ) ).toBe( 'light' );
		expect( colorSchemeOf( light ) ).toBeUndefined();
		expect( toColor( light.arrowColor, 'nope' ) ).toBe( light.arrowColor );
	} );
} );
