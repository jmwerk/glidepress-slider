/**
 * The frame the canvas draws, which Render::frame_css() prints on the frontend.
 */

import { frameCss, frameStyle } from '../frame';

const SELECTOR = '#block-x > .glidepress-slider-editor__stage > .block-editor-inner-blocks';

describe( 'frameStyle', () => {
	it( 'is empty for a slider with no frame', () => {
		expect( frameStyle( {} ) ).toEqual( {} );
		expect( frameStyle( { style: { spacing: { margin: { top: '8px' } } } } ) ).toEqual( {} );
	} );

	it( 'folds the preset attributes in as preset references', () => {
		expect(
			frameStyle( { backgroundColor: 'contrast', gradient: 'sunset', borderColor: 'accent' } ),
		).toEqual( {
			color: { background: 'var:preset|color|contrast', gradient: 'var:preset|gradient|sunset' },
			border: { color: 'var:preset|color|accent' },
		} );
	} );

	it( 'draws a border given only a width as solid, on any side', () => {
		expect(
			frameStyle( { style: { border: { width: '2px', top: { width: '4px' } } } } ).border,
		).toEqual( { width: '2px', style: 'solid', top: { width: '4px', style: 'solid' } } );
		expect(
			frameStyle( { style: { border: { width: '2px', style: 'dashed' } } } ).border.style,
		).toBe( 'dashed' );
	} );

	it( 'keeps only block-axis padding, which cannot show the neighbouring slides', () => {
		expect(
			frameStyle( {
				style: { spacing: { padding: { top: '24px', left: '99px', right: '99px' } } },
			} ).spacing,
		).toEqual( { padding: { top: '24px' } } );
		expect(
			frameStyle( { style: { spacing: { padding: { left: '99px' } } } } ),
		).not.toHaveProperty( 'spacing' );
	} );

	it( 'carries the shadow', () => {
		expect( frameStyle( { style: { shadow: 'var:preset|shadow|natural' } } ) ).toEqual( {
			shadow: 'var:preset|shadow|natural',
		} );
	} );
} );

describe( 'frameCss', () => {
	it( 'is nothing for no frame', () => {
		expect( frameCss( {}, SELECTOR ) ).toBe( '' );
	} );

	it( 'writes one rule for the stand-in viewport, resolving presets', () => {
		const css = frameCss(
			{
				backgroundColor: 'contrast',
				style: { border: { radius: '16px' }, spacing: { padding: { bottom: '10px' } } },
			},
			SELECTOR,
		);

		expect( css.startsWith( `${ SELECTOR } {` ) ).toBe( true );
		expect( css ).toContain( 'background-color: var(--wp--preset--color--contrast);' );
		expect( css ).toContain( 'border-radius: 16px;' );
		expect( css ).toContain( 'padding-bottom: 10px;' );
	} );

	it( 'drops a value that could close the rule', () => {
		expect(
			frameCss( { style: { color: { background: 'red } body { display: none' } } }, SELECTOR ),
		).toBe( '' );
	} );
} );
