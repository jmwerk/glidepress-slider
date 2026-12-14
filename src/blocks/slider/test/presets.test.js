/**
 * Slider presets: what a preset may set, and that applying one runs corrections.
 */

import { presetAttributes, presetChange, validPresets, withPreset } from '../presets';
import { DEFAULTS } from '../inspector';

describe( 'presetAttributes', () => {
	it( 'keeps known attributes of the declared type', () => {
		expect(
			presetAttributes( {
				loop: true,
				speed: 600,
				arrowColor: '#000000',
				slidesPerViewDesktop: '3',
				bogus: 1,
				ariaLabel: 'Not a setting',
				__proto__: { polluted: true },
			} ),
		).toEqual( { loop: true, speed: 600, arrowColor: '#000000' } );
	} );

	it( 'returns nothing for something that is not an object', () => {
		expect( presetAttributes( null ) ).toEqual( {} );
		expect( presetAttributes( [ 'loop' ] ) ).toEqual( {} );
		expect( presetAttributes( 'loop' ) ).toEqual( {} );
	} );
} );

describe( 'presetChange', () => {
	it( 'adds the settings a preset implies, as every write does', () => {
		const from = { ...DEFAULTS, slidesPerViewDesktop: 3, overflow: true };
		const change = presetChange( { attributes: { effect: 'fade' } }, from );

		expect( change ).toMatchObject( {
			effect: 'fade',
			overflow: false,
			slidesPerViewDesktop: 1,
		} );
	} );

	it( 'brings the pause button back with autoplay', () => {
		const from = { ...DEFAULTS, autoplayShowPauseButton: false };
		expect( presetChange( { attributes: { autoplay: true } }, from ) ).toEqual( {
			autoplay: true,
			autoplayShowPauseButton: true,
		} );
	} );
} );

describe( 'validPresets', () => {
	it( 'drops presets without a title or any usable setting', () => {
		expect(
			validPresets( [
				{ title: 'Hero', attributes: { loop: true } },
				{ title: '', attributes: { loop: true } },
				{ title: 'Empty', attributes: { bogus: true } },
				null,
				'Hero',
			] ),
		).toEqual( [ { title: 'Hero', attributes: { loop: true } } ] );
		expect( validPresets( undefined ) ).toEqual( [] );
	} );
} );

describe( 'withPreset', () => {
	it( 'saves the slider’s settings without its name, replacing one of the same title', () => {
		const mine = [
			{ title: 'Cards', attributes: { loop: false } },
			{ title: 'Hero', attributes: { loop: true } },
		];
		const saved = withPreset( mine, ' Cards ', { loop: true, ariaLabel: 'Team' } );

		expect( saved ).toEqual( [
			{ title: 'Hero', attributes: { loop: true } },
			{ title: 'Cards', attributes: { loop: true } },
		] );
	} );
} );
