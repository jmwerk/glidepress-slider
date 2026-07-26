/**
 * Unit tests for the device tiers.
 */

import { DEVICE_QUERIES, HIDE_CLASSES, currentDevice } from '../device';

/**
 * @param {number} width Viewport width to report.
 * @return {Window} A stand-in window whose matchMedia answers for that width.
 */
function viewport( width ) {
	return {
		matchMedia: ( query ) => ( {
			matches:
				width >=
				Number( query.match( /min-width:\s*(\d+)px/ )[ 1 ] ),
		} ),
	};
}

describe( 'currentDevice', () => {
	it.each( [
		[ 375, 'mobile' ],
		[ 767, 'mobile' ],
		[ 768, 'tablet' ],
		[ 1023, 'tablet' ],
		[ 1024, 'desktop' ],
		[ 1920, 'desktop' ],
	] )( 'reports %ipx as %s', ( width, expected ) => {
		expect( currentDevice( viewport( width ) ) ).toBe( expected );
	} );
} );

describe( 'tier definitions', () => {
	it( 'uses the 768/1024 breakpoints the saved config and stylesheets assume', () => {
		// These have to line up with the Swiper breakpoints in config.js and the
		// no-JS fallback media queries in the slide stylesheet; a change here
		// without a change there desynchronises the runtime from the CSS.
		expect( DEVICE_QUERIES.tablet ).toBe( '(min-width: 768px)' );
		expect( DEVICE_QUERIES.desktop ).toBe( '(min-width: 1024px)' );
	} );

	it( 'names a hide class for every tier', () => {
		expect( Object.keys( HIDE_CLASSES ).sort() ).toEqual( [
			'desktop',
			'mobile',
			'tablet',
		] );
	} );

	it( 'matches the classes the slide block saves', () => {
		expect( HIDE_CLASSES ).toEqual( {
			mobile: 'glidepress-slide--hide-mobile',
			tablet: 'glidepress-slide--hide-tablet',
			desktop: 'glidepress-slide--hide-desktop',
		} );
	} );
} );
