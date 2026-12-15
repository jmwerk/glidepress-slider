/**
 * The autoplay countdown, against a plain object standing in for Swiper: the bar
 * only needs the `autoplayTimeLeft` and `destroy` events.
 */

import { countdownElapsed, setupCountdown } from '../countdown';

function fakeSwiper() {
	const handlers = {};

	return {
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		off( event, fn ) {
			handlers[ event ] = ( handlers[ event ] ?? [] ).filter(
				( h ) => h !== fn,
			);
		},
		emit( event, ...args ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn( this, ...args ) );
		},
		count( event ) {
			return ( handlers[ event ] ?? [] ).length;
		},
	};
}

function build() {
	document.body.innerHTML = '<div class="glidepress-slider"></div>';
	return document.querySelector( '.glidepress-slider' );
}

describe( 'countdownElapsed', () => {
	it( 'turns the share of time left into the share gone', () => {
		expect( countdownElapsed( 1, false ) ).toBe( 0 );
		expect( countdownElapsed( 0.25, false ) ).toBe( 0.75 );
		expect( countdownElapsed( 0, false ) ).toBe( 1 );
	} );

	it( 'holds full through the slide change, when the time left runs below zero', () => {
		expect( countdownElapsed( -0.1, false ) ).toBe( 1 );
	} );

	it( 'never runs backwards past empty', () => {
		expect( countdownElapsed( 1.2, false ) ).toBe( 0 );
	} );

	it( 'leaves the bar alone for a visitor who prefers reduced motion', () => {
		expect( countdownElapsed( 0.5, true ) ).toBeNull();
	} );

	it( 'leaves the bar alone for a report it cannot read', () => {
		expect( countdownElapsed( NaN, false ) ).toBeNull();
		expect( countdownElapsed( Infinity, false ) ).toBeNull();
	} );
} );

describe( 'setupCountdown', () => {
	it( 'adds a bar hidden from assistive technology', () => {
		const sliderEl = build();
		const bar = setupCountdown( fakeSwiper(), sliderEl, { matches: false } );

		expect( bar.parentElement ).toBe( sliderEl );
		expect( bar.className ).toBe( 'glidepress-slider__countdown' );
		expect( bar.getAttribute( 'aria-hidden' ) ).toBe( 'true' );
	} );

	it( 'fills as the slide time runs down', () => {
		const swiper = fakeSwiper();
		const bar = setupCountdown( swiper, build(), { matches: false } );

		swiper.emit( 'autoplayTimeLeft', 1500, 0.5 );
		expect( bar.style.getPropertyValue( '--gp-countdown' ) ).toBe( '0.5' );

		swiper.emit( 'autoplayTimeLeft', 0, 0 );
		expect( bar.style.getPropertyValue( '--gp-countdown' ) ).toBe( '1' );
	} );

	it( 'freezes where it was while autoplay is held, and Swiper stops reporting', () => {
		const swiper = fakeSwiper();
		const bar = setupCountdown( swiper, build(), { matches: false } );

		swiper.emit( 'autoplayTimeLeft', 750, 0.25 );
		swiper.emit( 'autoplayStop' );

		expect( bar.style.getPropertyValue( '--gp-countdown' ) ).toBe( '0.75' );
	} );

	it( 'stays put while the visitor prefers reduced motion, and follows a change of mind', () => {
		const swiper = fakeSwiper();
		const reducedMotion = { matches: true };
		const bar = setupCountdown( swiper, build(), reducedMotion );

		swiper.emit( 'autoplayTimeLeft', 1500, 0.5 );
		expect( bar.style.getPropertyValue( '--gp-countdown' ) ).toBe( '' );

		reducedMotion.matches = false;
		swiper.emit( 'autoplayTimeLeft', 1500, 0.5 );
		expect( bar.style.getPropertyValue( '--gp-countdown' ) ).toBe( '0.5' );
	} );

	it( 'leaves with its instance, so a rebuild starts clean', () => {
		const swiper = fakeSwiper();
		const sliderEl = build();
		setupCountdown( swiper, sliderEl, { matches: false } );

		swiper.emit( 'destroy' );

		expect( sliderEl.querySelector( '.glidepress-slider__countdown' ) ).toBeNull();
		expect( swiper.count( 'autoplayTimeLeft' ) ).toBe( 0 );
	} );
} );
