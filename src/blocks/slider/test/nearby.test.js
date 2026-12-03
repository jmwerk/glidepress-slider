/**
 * Fetching ahead, against a plain object standing in for Swiper.
 */

import { loadNearbyImages, loadNow, nearbySlides } from '../nearby';

function fakeSwiper( count, { perView = 1 } = {} ) {
	document.body.innerHTML = Array.from(
		{ length: count },
		( _, i ) =>
			`<div class="swiper-slide"><img loading="lazy" sizes="auto, 50vw" alt="" data-i="${ i }"></div>`,
	).join( '' );
	const handlers = {};

	return {
		slides: [ ...document.querySelectorAll( '.swiper-slide' ) ],
		activeIndex: 0,
		slidesPerViewDynamic: () => perView,
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		goTo( index ) {
			this.activeIndex = index;
			( handlers.slideChange ?? [] ).forEach( ( fn ) => fn() );
		},
	};
}

const eager = () =>
	[ ...document.querySelectorAll( 'img' ) ]
		.filter( ( img ) => img.loading === 'eager' )
		.map( ( img ) => Number( img.dataset.i ) );

describe( 'nearbySlides', () => {
	it( 'takes one behind and two past the visible run, wrapping', () => {
		const swiper = fakeSwiper( 8, { perView: 2 } );

		expect(
			nearbySlides( swiper ).map( ( slide ) => swiper.slides.indexOf( slide ) ),
		).toEqual( [ 7, 0, 1, 2, 3 ] );
	} );

	it( 'never repeats a slide in a short slider', () => {
		const swiper = fakeSwiper( 2, { perView: 3 } );

		expect( nearbySlides( swiper ) ).toHaveLength( 2 );
	} );

	it( 'has nothing to offer an empty slider', () => {
		expect( nearbySlides( { slides: [], activeIndex: 0 } ) ).toEqual( [] );
	} );
} );

describe( 'loadNearbyImages', () => {
	it( 'loads ahead at once and again on every change', () => {
		const swiper = fakeSwiper( 8 );

		loadNearbyImages( swiper );
		expect( eager() ).toEqual( [ 0, 1, 2, 7 ] );

		swiper.goTo( 4 );
		expect( eager() ).toEqual( [ 0, 1, 2, 3, 4, 5, 6, 7 ] );
	} );
} );

describe( 'loadNow', () => {
	it( 'drops a leading auto, which an eager image may not use', () => {
		const img = document.createElement( 'img' );
		img.setAttribute( 'sizes', 'auto, (min-width: 768px) 50vw, 100vw' );

		loadNow( img );

		expect( img.getAttribute( 'sizes' ) ).toBe( '(min-width: 768px) 50vw, 100vw' );
		expect( img.loading ).toBe( 'eager' );
	} );

	it( 'replaces a lone auto with the laid-out width', () => {
		const img = document.createElement( 'img' );
		img.setAttribute( 'sizes', 'auto' );
		img.getBoundingClientRect = () => ( { width: 319.5 } );

		loadNow( img );

		expect( img.getAttribute( 'sizes' ) ).toBe( '320px' );
	} );

	it( 'leaves an explicit list alone', () => {
		const img = document.createElement( 'img' );
		img.setAttribute( 'sizes', '100vw' );

		loadNow( img );

		expect( img.getAttribute( 'sizes' ) ).toBe( '100vw' );
	} );
} );
