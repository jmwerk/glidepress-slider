/**
 * The marquee runner against a stand-in Swiper: jsdom runs no transitions, so
 * the computed transform is stubbed to put the track part-way through a slide.
 */

import { createMarqueeRunner, translateX } from '../marquee';

function fakeSwiper( { rtl = false } = {} ) {
	const handlers = {};
	const wrapperEl = document.createElement( 'div' );
	document.body.append( wrapperEl );

	return {
		wrapperEl,
		rtlTranslate: rtl,
		activeIndex: 3,
		translate: -300,
		animating: false,
		slidesSizesGrid: [ 90, 90, 90, 90, 90 ],
		params: { spaceBetween: 10 },
		slideNext: jest.fn( function() {
			this.animating = true;
		} ),
		slidePrev: jest.fn( function() {
			this.animating = true;
		} ),
		slideTo: jest.fn( function() {
			this.animating = true;
		} ),
		setTransition: jest.fn(),
		setTranslate: jest.fn( function( value ) {
			this.translate = value;
		} ),
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		emit( event ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn() );
		},
	};
}

/**
 * @param {string} transform What getComputedStyle should report for the wrapper.
 */
function trackAt( transform ) {
	jest
		.spyOn( window, 'getComputedStyle' )
		.mockReturnValue( { transform } );
}

afterEach( () => {
	jest.restoreAllMocks();
} );

describe( 'translateX', () => {
	it.each( [
		[ 'matrix(1, 0, 0, 1, -245.5, 0)', -245.5 ],
		[ 'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -120, 0, 0, 1)', -120 ],
		[ 'none', 0 ],
		[ 'rotate(1deg)', null ],
		[ '', null ],
	] )( 'reads %s', ( transform, expected ) => {
		expect( translateX( transform ) ).toBe( expected );
	} );
} );

describe( 'createMarqueeRunner', () => {
	it( 'chains a slide at a time at its speed while running', () => {
		const swiper = fakeSwiper();
		const runner = createMarqueeRunner( swiper, 4000 );

		runner.start();
		expect( runner.running ).toBe( true );
		expect( swiper.slideNext ).toHaveBeenCalledWith( 4000 );

		swiper.emit( 'transitionEnd' );
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'glides a slide back at a time when reversed', () => {
		const swiper = fakeSwiper();
		const runner = createMarqueeRunner( swiper, 4000, { reverse: true } );

		runner.start();
		swiper.emit( 'transitionEnd' );

		expect( swiper.slidePrev ).toHaveBeenCalledTimes( 2 );
		expect( swiper.slidePrev ).toHaveBeenCalledWith( 4000 );
		expect( swiper.slideNext ).not.toHaveBeenCalled();
	} );

	it( 'takes one step per transition even when loopFix fires transitionEnd mid-step', () => {
		// Swiper's loopFix re-seats the track with an instant slideTo inside slideNext,
		// which emits transitionEnd before the real transition has even started.
		const swiper = fakeSwiper();
		swiper.slideNext.mockImplementation( function() {
			this.emit( 'transitionEnd' );
			this.animating = true;
		} );
		const runner = createMarqueeRunner( swiper, 4000 );

		runner.start();
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 1 );

		// The real end of that transition starts exactly one more.
		swiper.animating = false;
		swiper.emit( 'transitionEnd' );
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'carries on next frame when a step finishes on the spot', () => {
		const frames = [];
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( cb ) => frames.push( cb ) );
		const swiper = fakeSwiper();
		// Ends at once, with no transition left running: its only transitionEnd is mid-step.
		swiper.slideNext.mockImplementationOnce( function() {
			this.emit( 'transitionEnd' );
		} );
		const runner = createMarqueeRunner( swiper, 4000 );

		runner.start();
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 1 );

		frames.shift()();
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'freezes the track where it is when stopped mid-slide', () => {
		const swiper = fakeSwiper();
		const runner = createMarqueeRunner( swiper, 4000 );
		runner.start();

		// Heading for -300, a 100px step, and 25px of it still to go.
		trackAt( 'matrix(1, 0, 0, 1, -275, 0)' );
		runner.stop();

		expect( swiper.setTransition ).toHaveBeenCalledWith( 0 );
		expect( swiper.setTranslate ).toHaveBeenCalledWith( -275 );
		expect( swiper.animating ).toBe( false );

		// Stopped: a late transitionEnd must not start it again.
		swiper.emit( 'transitionEnd' );
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'finishes the interrupted slide at the same speed on restart', () => {
		const swiper = fakeSwiper();
		const runner = createMarqueeRunner( swiper, 4000 );
		runner.start();
		trackAt( 'matrix(1, 0, 0, 1, -275, 0)' );
		runner.stop();

		runner.start();

		// A quarter of the slide left, so a quarter of the time.
		expect( swiper.slideTo ).toHaveBeenCalledWith( 3, 1000 );

		swiper.emit( 'transitionEnd' );
		expect( swiper.slideNext ).toHaveBeenLastCalledWith( 4000 );
	} );

	it( 'carries on when the track was moved onto a slide while stopped', () => {
		const swiper = fakeSwiper();
		const runner = createMarqueeRunner( swiper, 4000 );
		runner.start();
		trackAt( 'matrix(1, 0, 0, 1, -275, 0)' );
		runner.stop();

		// An arrow key lands the track on a slide, so finishing the old one is a no-op.
		swiper.slideTo.mockReturnValueOnce( false );
		runner.start();

		expect( swiper.slideNext ).toHaveBeenLastCalledWith( 4000 );
		expect( swiper.slideNext ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'reads the track the other way round in RTL', () => {
		const swiper = fakeSwiper( { rtl: true } );
		swiper.translate = 300;
		const runner = createMarqueeRunner( swiper, 4000 );
		runner.start();

		trackAt( 'matrix(1, 0, 0, 1, -275, 0)' );
		runner.stop();

		expect( swiper.setTranslate ).toHaveBeenCalledWith( 275 );
	} );

	it( 'leaves a track that is between slides alone', () => {
		const swiper = fakeSwiper();
		const runner = createMarqueeRunner( swiper, 4000 );
		runner.start();
		swiper.animating = false;

		runner.stop();

		expect( swiper.setTranslate ).not.toHaveBeenCalled();
	} );
} );
