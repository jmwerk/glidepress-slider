import { RANGES } from '../schema';
import {
	MARQUEE_PRESETS,
	SPEED_PRESETS,
	presetOf,
	secondsRange,
	toMs,
	toSeconds,
} from '../units';

describe( 'presetOf', () => {
	it( 'names the preset a stored value matches', () => {
		expect( presetOf( 300, SPEED_PRESETS ) ).toBe( 'normal' );
		expect( presetOf( 2000, MARQUEE_PRESETS ) ).toBe( 'fast' );
	} );

	it( 'calls any other stored value custom', () => {
		expect( presetOf( 450, SPEED_PRESETS ) ).toBe( 'custom' );
		expect( presetOf( undefined, SPEED_PRESETS ) ).toBe( 'custom' );
	} );

	it( 'keeps every preset inside its range', () => {
		Object.values( SPEED_PRESETS ).forEach( ( ms ) => {
			expect( ms ).toBeGreaterThanOrEqual( RANGES.speed.min );
			expect( ms ).toBeLessThanOrEqual( RANGES.speed.max );
		} );
		Object.values( MARQUEE_PRESETS ).forEach( ( ms ) => {
			expect( ms ).toBeGreaterThanOrEqual( RANGES.marqueeSpeed.min );
			expect( ms ).toBeLessThanOrEqual( RANGES.marqueeSpeed.max );
		} );
	} );
} );

describe( 'seconds', () => {
	it.each( [ 'speed', 'autoplayDelay', 'marqueeSpeed' ] )(
		'round-trips every step of %s',
		( option ) => {
			const { min, max, step } = RANGES[ option ];
			for ( let ms = min; ms <= max; ms += step ) {
				expect( toMs( toSeconds( ms ), option ) ).toBe( ms );
			}
		},
	);

	it( 'holds a converted value inside the range', () => {
		expect( toMs( 0, 'speed' ) ).toBe( RANGES.speed.min );
		expect( toMs( 99, 'autoplayDelay' ) ).toBe( RANGES.autoplayDelay.max );
		expect( toMs( 'nope', 'speed' ) ).toBe( RANGES.speed.default );
	} );

	it( 'gives a RangeControl the range in seconds', () => {
		expect( secondsRange( 'autoplayDelay' ) ).toEqual( {
			min: 0.5,
			max: 10,
			step: 0.5,
		} );
		expect( secondsRange( 'speed' ) ).toEqual( { min: 0.1, max: 2, step: 0.05 } );
	} );
} );
