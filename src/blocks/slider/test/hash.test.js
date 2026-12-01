/**
 * Slide links, against a plain object standing in for Swiper.
 */

import { setupHashNavigation } from '../hash';

function fakeSwiper( ids ) {
	document.body.innerHTML = `<div class="glidepress-slider">${ ids
		.map( ( id ) => `<div class="swiper-slide" id="${ id }"></div>` )
		.join( '' ) }</div>`;
	const handlers = {};
	const swiper = {
		slides: [ ...document.querySelectorAll( '.swiper-slide' ) ],
		activeIndex: 0,
		realIndex: 0,
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		emit( event ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn() );
		},
		slideToLoop: jest.fn( ( index ) => {
			swiper.activeIndex = index;
			swiper.realIndex = index;
		} ),
	};
	return { swiper, sliderEl: document.querySelector( '.glidepress-slider' ) };
}

afterEach( () => window.history.replaceState( null, '', '/' ) );

describe( 'setupHashNavigation', () => {
	it( 'opens the slide the fragment names, at once', () => {
		window.history.replaceState( null, '', '#hero-3' );
		const { swiper, sliderEl } = fakeSwiper( [ 'hero-1', 'hero-2', 'hero-3' ] );

		setupHashNavigation( swiper, sliderEl );

		expect( swiper.slideToLoop ).toHaveBeenCalledWith( 2, 0 );
	} );

	it( 'uses the place Swiper keeps for a looping slider’s reordered slides', () => {
		window.history.replaceState( null, '', '#b' );
		const { swiper, sliderEl } = fakeSwiper( [ 'b', 'a' ] );
		swiper.slides[ 0 ].dataset.swiperSlideIndex = '1';
		swiper.slides[ 1 ].dataset.swiperSlideIndex = '0';

		setupHashNavigation( swiper, sliderEl );

		expect( swiper.slideToLoop ).toHaveBeenCalledWith( 1, 0 );
	} );

	it( 'ignores a fragment naming something else', () => {
		window.history.replaceState( null, '', '#comments' );
		const { swiper, sliderEl } = fakeSwiper( [ 'hero-1', 'hero-2' ] );

		setupHashNavigation( swiper, sliderEl );

		expect( swiper.slideToLoop ).not.toHaveBeenCalled();
	} );

	it( 'follows a later fragment change until destroyed', () => {
		const { swiper, sliderEl } = fakeSwiper( [ 'hero-1', 'hero-2' ] );
		setupHashNavigation( swiper, sliderEl );

		window.history.replaceState( null, '', '#hero-2' );
		window.dispatchEvent( new window.HashChangeEvent( 'hashchange' ) );
		expect( swiper.slideToLoop ).toHaveBeenCalledTimes( 1 );

		swiper.emit( 'destroy' );
		window.history.replaceState( null, '', '#hero-1' );
		window.dispatchEvent( new window.HashChangeEvent( 'hashchange' ) );
		expect( swiper.slideToLoop ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'names the slide on screen after a change, but not for autoplay', () => {
		const { swiper, sliderEl } = fakeSwiper( [ 'hero-1', 'hero-2', 'hero-3' ] );
		setupHashNavigation( swiper, sliderEl );

		swiper.activeIndex = 1;
		swiper.emit( 'slideChange' );
		expect( window.location.hash ).toBe( '#hero-2' );

		swiper.autoplay = { running: true, paused: false };
		swiper.activeIndex = 2;
		swiper.emit( 'slideChange' );
		expect( window.location.hash ).toBe( '#hero-2' );
	} );

	it( 'leaves the slide alone when rebuilt, whatever the address says', () => {
		window.history.replaceState( null, '', '#hero-2' );
		const { swiper, sliderEl } = fakeSwiper( [ 'hero-1', 'hero-2' ] );

		setupHashNavigation( swiper, sliderEl, { openFromAddress: false } );

		expect( swiper.slideToLoop ).not.toHaveBeenCalled();
	} );

	it( 'leaves the address alone while a marquee turns the slides', () => {
		const { swiper, sliderEl } = fakeSwiper( [ 'hero-1', 'hero-2', 'hero-3' ] );
		let moving = true;
		// A marquee has no swiper.autoplay at all: it runs on its own.
		setupHashNavigation( swiper, sliderEl, { moving: () => moving } );

		swiper.activeIndex = 1;
		swiper.emit( 'slideChange' );
		expect( window.location.hash ).toBe( '' );

		moving = false;
		swiper.activeIndex = 2;
		swiper.emit( 'slideChange' );
		expect( window.location.hash ).toBe( '#hero-3' );
	} );
} );
