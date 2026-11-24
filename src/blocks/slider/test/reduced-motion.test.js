/**
 * The reduced-motion fade, against a plain object standing in for Swiper.
 */

import { fadeThrough } from '../reduced-motion';

function fakeSwiper() {
	document.body.innerHTML = '<div class="swiper"></div>';
	const handlers = {};
	const swiper = {
		el: document.querySelector( '.swiper' ),
		initialized: true,
		destroyed: false,
		calls: [],
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		emit( event ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn() );
		},
	};
	for ( const name of [ 'slideNext', 'slidePrev', 'slideTo', 'slideToLoop' ] ) {
		swiper[ name ] = jest.fn( ( ...args ) => swiper.calls.push( [ name, ...args ] ) );
	}
	return swiper;
}

beforeEach( () => jest.useFakeTimers() );
afterEach( () => jest.useRealTimers() );

describe( 'fadeThrough', () => {
	it( 'fades out, changes while hidden, then fades back in', () => {
		const swiper = fakeSwiper();
		fadeThrough( swiper, { matches: true }, 800 );

		expect( swiper.slideNext() ).toBe( true );
		expect( swiper.calls ).toEqual( [] );
		expect( swiper.el.style.opacity ).toBe( '0' );
		expect( swiper.el.style.transition ).toBe( 'opacity 400ms ease' );

		jest.advanceTimersByTime( 400 );
		expect( swiper.calls ).toEqual( [ [ 'slideNext' ] ] );
		expect( swiper.el.style.opacity ).toBe( '' );

		jest.advanceTimersByTime( 400 );
		expect( swiper.el.style.transition ).toBe( '' );
	} );

	it( 'drops a second change asked for mid-fade', () => {
		const swiper = fakeSwiper();
		fadeThrough( swiper, { matches: true } );

		swiper.slideNext();
		expect( swiper.slidePrev() ).toBe( false );
		jest.runAllTimers();

		expect( swiper.calls ).toEqual( [ [ 'slideNext' ] ] );
	} );

	it( 'reads the preference live and passes straight through without it', () => {
		const swiper = fakeSwiper();
		const preference = { matches: false };
		fadeThrough( swiper, preference );

		swiper.slideTo( 2, 300 );
		expect( swiper.calls ).toEqual( [ [ 'slideTo', 2, 300 ] ] );

		preference.matches = true;
		swiper.slideTo( 3, 300 );
		expect( swiper.calls ).toHaveLength( 1 );
	} );

	it( 'leaves Swiper’s own repositioning and the end of a drag alone', () => {
		const swiper = fakeSwiper();
		fadeThrough( swiper, { matches: true } );

		swiper.slideTo( 1, 0 );
		swiper.slideTo( 2, 300, false );
		swiper.slideTo( 3, 300, true, false, true );
		swiper.slideToLoop( 4, 0 );
		swiper.emit( 'touchEnd' );
		swiper.slideTo( 5, 300 );

		expect( swiper.calls.map( ( call ) => call[ 1 ] ) ).toEqual( [ 1, 2, 3, 4, 5 ] );
	} );

	it( 'does not touch a slider destroyed mid-fade', () => {
		const swiper = fakeSwiper();
		fadeThrough( swiper, { matches: true } );

		swiper.slideNext();
		swiper.destroyed = true;
		jest.runAllTimers();

		expect( swiper.calls ).toEqual( [] );
	} );
} );
