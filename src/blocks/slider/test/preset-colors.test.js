import { fromPresetColor, presetVar, toPresetColor } from '../preset-colors';

const PALETTE = [
	{ slug: 'base', color: '#FFFFFF' },
	{ slug: 'accent1', color: '#FFEE58' },
	{ slug: 'white', color: '#ffffff' },
];

describe( 'preset colours', () => {
	it( 'names a preset the way core prints it', () => {
		expect( presetVar( 'base' ) ).toBe( 'var(--wp--preset--color--base)' );
		expect( presetVar( 'accent1' ) ).toBe( 'var(--wp--preset--color--accent-1)' );
	} );

	it( 'stores a palette colour as its preset, the first match winning', () => {
		expect( toPresetColor( '#ffffff', PALETTE ) ).toBe( 'var(--wp--preset--color--base)' );
		expect( toPresetColor( '#ffee58', PALETTE ) ).toBe( 'var(--wp--preset--color--accent-1)' );
	} );

	it( 'keeps a custom colour as picked', () => {
		expect( toPresetColor( '#123456', PALETTE ) ).toBe( '#123456' );
		expect( toPresetColor( 'rgba(0,0,0,0.5)', [] ) ).toBe( 'rgba(0,0,0,0.5)' );
	} );

	it( 'reads a preset back as its colour', () => {
		expect( fromPresetColor( 'var(--wp--preset--color--accent-1)', PALETTE ) ).toBe( '#FFEE58' );
		expect( fromPresetColor( 'var( --wp--preset--color--base )', PALETTE ) ).toBe( '#FFFFFF' );
		expect( fromPresetColor( '#123456', PALETTE ) ).toBe( '#123456' );
	} );

	it( 'leaves a preset the palette no longer holds alone', () => {
		expect( fromPresetColor( 'var(--wp--preset--color--gone)', PALETTE ) ).toBe(
			'var(--wp--preset--color--gone)',
		);
	} );
} );
