/**
 * Slow zoom: the scale and clip per tick, and which slide they land on.
 */

import { ZOOM, setupZoom, zoomStyle } from '../zoom';

function fakeSwiper( count ) {
	const handlers = {};
	const slides = Array.from( { length: count }, () => {
		const slide = document.createElement( 'div' );
		slide.innerHTML = '<img class="glidepress-slide__bg" alt="">';
		return slide;
	} );
	return {
		slides,
		activeIndex: 0,
		on: ( name, fn ) => ( handlers[ name ] = fn ),
		off: ( name ) => delete handlers[ name ],
		emit: ( name, ...args ) => handlers[ name ]?.( null, ...args ),
		image: ( i ) => slides[ i ].querySelector( 'img' ),
	};
}

describe( 'zoomStyle', () => {
	it( 'starts at full size and ends ZOOM larger, clipped back to its box', () => {
		expect( zoomStyle( 0 ) ).toEqual( { transform: 'scale(1.0000)', clipPath: 'inset(0.000%)' } );

		const end = zoomStyle( 1 );
		expect( end.transform ).toBe( `scale(${ ( 1 + ZOOM ).toFixed( 4 ) })` );
		// The share clipped each side, scaled back up, is exactly the overhang.
		const inset = parseFloat( end.clipPath.slice( 6 ) ) / 100;
		expect( ( 1 - ( 2 * inset ) ) * ( 1 + ZOOM ) ).toBeCloseTo( 1, 4 );
	} );
} );

describe( 'setupZoom', () => {
	it( 'grows the current slide with its time and resets the one that left', () => {
		const swiper = fakeSwiper( 3 );
		setupZoom( swiper, { matches: false } );

		swiper.emit( 'autoplayTimeLeft', 1500, 0.5 );
		expect( swiper.image( 0 ).style.transform ).toBe( zoomStyle( 0.5 ).transform );

		swiper.activeIndex = 1;
		// Reported past the change, for the slide just left: ignored.
		swiper.emit( 'autoplayTimeLeft', -20, -0.01 );
		expect( swiper.image( 1 ).style.transform ).toBe( '' );

		swiper.emit( 'slideChangeTransitionEnd' );
		expect( swiper.image( 0 ).style.transform ).toBe( '' );
		expect( swiper.image( 0 ).style.clipPath ).toBe( '' );
	} );

	it( 'stays still for a visitor who prefers less motion', () => {
		const swiper = fakeSwiper( 2 );
		setupZoom( swiper, { matches: true } );
		swiper.emit( 'autoplayTimeLeft', 1500, 0.5 );
		expect( swiper.image( 0 ).style.transform ).toBe( '' );
	} );

	it( 'puts every image back when the slider is taken down', () => {
		const swiper = fakeSwiper( 2 );
		setupZoom( swiper, { matches: false } );
		swiper.emit( 'autoplayTimeLeft', 1500, 0.5 );
		swiper.emit( 'destroy' );
		expect( swiper.image( 0 ).style.transform ).toBe( '' );
	} );
} );
