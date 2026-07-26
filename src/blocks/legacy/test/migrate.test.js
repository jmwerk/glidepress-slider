/**
 * Unit tests for the 1.x → 2.0 attribute mapping.
 */

// The module pulls in the block-editor package for its save markup, which the
// test environment does not need; stub it so the mapping can be imported.
jest.mock(
	'@wordpress/block-editor',
	() => ( { InnerBlocks: { Content: () => null } } ),
	{ virtual: true },
);

import { mapLegacyAttributes } from '../migrate';

describe( 'mapLegacyAttributes', () => {
	it( 'maps a full 1.x attribute set to the 2.0 shape', () => {
		const result = mapLegacyAttributes( {
			ariaLabel: '  My slider  ',
			transitionEffect: 'fade',
			transitionDuration: 400,
			hasLoop: true,
			hasAutoscroll: true,
			autoscrollDuration: 6000,
			hasArrows: false,
			hasPagination: false,
			enableKeyboardNavigation: false,
			hasOverflow: true,
			hasEqualHeight: true,
			slidesOnMobile: 2,
			slidesOnDesktop: 4,
			spaceBetweenMobile: 10,
			spaceBetweenDesktop: 50,
			arrowColor: '#123456',
			arrowBackground: 'rgba(0,0,0,0.5)',
			arrowBackgroundRadius: 25,
			arrowSize: 60,
			paginationColor: '#007aff',
			paginationColorInactive: 'rgba(0,0,0,0.5)',
			paginationSize: 12,
		} );

		expect( result ).toEqual( {
			ariaLabel: 'My slider',
			effect: 'fade',
			speed: 400,
			loop: true,
			autoplay: true,
			autoplayDelay: 6000,
			arrows: false,
			pagination: false,
			keyboard: false,
			overflow: true,
			equalHeight: true,
			slidesPerViewMobile: 2,
			slidesPerViewTablet: 4,
			slidesPerViewDesktop: 4,
			spaceBetweenMobile: 10,
			spaceBetweenTablet: 50,
			spaceBetweenDesktop: 50,
			arrowColor: '#123456',
			arrowBackground: 'rgba(0,0,0,0.5)',
			arrowBorderRadius: 25,
			arrowSize: 60,
			paginationColor: '#007aff',
			paginationColorInactive: 'rgba(0,0,0,0.5)',
			paginationSize: 12,
		} );
	} );

	it( 'applies 2.0 defaults for an empty attribute set', () => {
		const result = mapLegacyAttributes( {} );

		expect( result ).toMatchObject( {
			ariaLabel: 'Slider',
			effect: 'slide',
			speed: 300,
			loop: false,
			autoplay: false,
			autoplayDelay: 5000,
			arrows: true,
			pagination: true,
			keyboard: true,
			overflow: false,
			equalHeight: false,
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 1,
			slidesPerViewDesktop: 1,
			spaceBetweenMobile: 20,
			spaceBetweenTablet: 30,
			spaceBetweenDesktop: 40,
		} );
	} );

	it( 'defaults with no argument at all', () => {
		expect( () => mapLegacyAttributes() ).not.toThrow();
		expect( mapLegacyAttributes().effect ).toBe( 'slide' );
	} );

	it( 'seeds both 2.0 desktop tiers from the single 1.x desktop value', () => {
		const result = mapLegacyAttributes( { slidesOnDesktop: 3 } );

		expect( result.slidesPerViewTablet ).toBe( 3 );
		expect( result.slidesPerViewDesktop ).toBe( 3 );
	} );

	it( 'treats only strict booleans as their toggle value', () => {
		// The 1.x defaults are false for these, so a missing value must not
		// read as "on".
		const result = mapLegacyAttributes( {
			hasLoop: 'yes',
			hasAutoscroll: 1,
		} );

		expect( result.loop ).toBe( false );
		expect( result.autoplay ).toBe( false );
	} );

	it( 'defaults the on-by-default toggles unless explicitly false', () => {
		const result = mapLegacyAttributes( {
			hasArrows: undefined,
			hasPagination: undefined,
			enableKeyboardNavigation: undefined,
		} );

		expect( result.arrows ).toBe( true );
		expect( result.pagination ).toBe( true );
		expect( result.keyboard ).toBe( true );
	} );

	it( 'clamps out-of-range numbers into their 2.0 ranges', () => {
		const result = mapLegacyAttributes( {
			transitionDuration: 99999,
			autoscrollDuration: 10,
			slidesOnMobile: 99,
			arrowBackgroundRadius: 999,
			arrowSize: 4,
			paginationSize: 999,
		} );

		expect( result.speed ).toBe( 2000 );
		expect( result.autoplayDelay ).toBe( 500 );
		expect( result.slidesPerViewMobile ).toBe( 6 );
		expect( result.arrowBorderRadius ).toBe( 50 );
		expect( result.arrowSize ).toBe( 24 );
		expect( result.paginationSize ).toBe( 24 );
	} );

	it( 'rejects unsafe colours and falls back to the 2.0 default', () => {
		const result = mapLegacyAttributes( {
			arrowColor: 'red; background:url(x)',
			paginationColorInactive: '</style>',
		} );

		expect( result.arrowColor ).toBe( '#ffffff' );
		expect( result.paginationColorInactive ).toBe( 'rgba(0,0,0,0.3)' );
	} );

	it( 'falls back to slide for an unknown 1.x effect', () => {
		expect(
			mapLegacyAttributes( { transitionEffect: 'zoom' } ).effect,
		).toBe( 'slide' );
	} );
} );
