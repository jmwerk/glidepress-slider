/**
 * The thumbnail strip, against a plain object standing in for Swiper: jsdom lays
 * nothing out, and the strip only needs slides, an index and the event hooks.
 */

import { setupThumbnails, thumbnailSource } from '../thumbnails';

function fakeSwiper( slides, { loop = false } = {} ) {
	const handlers = {};

	return {
		slides,
		params: { loop },
		realIndex: 0,
		activeIndex: 0,
		slideTo: jest.fn(),
		slideToLoop: jest.fn(),
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		off( event, fn ) {
			handlers[ event ] = ( handlers[ event ] ?? [] ).filter(
				( h ) => h !== fn,
			);
		},
		emit( event ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn() );
		},
	};
}

function build( html ) {
	document.body.innerHTML = `<div class="glidepress-slider"><div class="swiper"><div class="swiper-wrapper">${ html }</div></div></div>`;
	const sliderEl = document.querySelector( '.glidepress-slider' );
	const slides = [ ...sliderEl.querySelectorAll( '.swiper-slide' ) ];

	return { sliderEl, slides };
}

describe( 'thumbnailSource', () => {
	it( 'prefers the slide’s own image, keeping its srcset', () => {
		const { sliderEl, slides } = build(
			`<div class="swiper-slide" style="background-image:url('bg.jpg')"><img src="a.jpg" srcset="a-150.jpg 150w, a.jpg 1600w"></div>`,
		);

		expect( thumbnailSource( slides[ 0 ], sliderEl ) ).toEqual( {
			src: 'a.jpg',
			srcset: 'a-150.jpg 150w, a.jpg 1600w',
		} );
	} );

	it( 'falls back to the inline background image', () => {
		const { sliderEl, slides } = build(
			`<div class="swiper-slide" style="background-image:url(&quot;bg.jpg&quot;)"></div>`,
		);

		expect( thumbnailSource( slides[ 0 ], sliderEl ) ).toEqual( {
			src: 'bg.jpg',
		} );
	} );

	it( 'skips images that belong to a nested slider', () => {
		const { sliderEl, slides } = build(
			`<div class="swiper-slide"><div class="glidepress-slider"><img src="inner.jpg"></div></div>`,
		);

		expect( thumbnailSource( slides[ 0 ], sliderEl ) ).toBeNull();
	} );
} );

describe( 'setupThumbnails', () => {
	it( 'adds one labelled button per slide and marks the active one', () => {
		const { sliderEl, slides } = build(
			'<div class="swiper-slide"><img src="a.jpg"></div><div class="swiper-slide"></div><div class="swiper-slide"></div>',
		);
		const swiper = fakeSwiper( slides );
		const strip = setupThumbnails( swiper, sliderEl );
		const buttons = [ ...strip.querySelectorAll( 'button' ) ];

		expect( strip.getAttribute( 'role' ) ).toBe( 'group' );
		expect( strip.getAttribute( 'aria-label' ) ).toBe( 'Slide thumbnails' );
		expect( buttons.map( ( b ) => b.getAttribute( 'aria-label' ) ) ).toEqual( [
			'Go to slide 1',
			'Go to slide 2',
			'Go to slide 3',
		] );
		expect( buttons[ 0 ].querySelector( 'img' ).alt ).toBe( '' );
		expect( buttons[ 1 ].textContent ).toBe( '2' );
		expect( buttons[ 0 ].getAttribute( 'aria-current' ) ).toBe( 'true' );

		swiper.realIndex = 2;
		swiper.emit( 'slideChange' );

		expect( buttons[ 0 ].hasAttribute( 'aria-current' ) ).toBe( false );
		expect( buttons[ 2 ].getAttribute( 'aria-current' ) ).toBe( 'true' );
	} );

	it( 'orders a loop by the real slide index and jumps with slideToLoop', () => {
		const { sliderEl, slides } = build(
			[ 2, 0, 1 ]
				.map(
					( i ) =>
						`<div class="swiper-slide" data-swiper-slide-index="${ i }"><img src="s${ i }.jpg"></div>`,
				)
				.join( '' ),
		);
		const swiper = fakeSwiper( slides, { loop: true } );
		const strip = setupThumbnails( swiper, sliderEl );
		const buttons = [ ...strip.querySelectorAll( 'button' ) ];

		expect(
			buttons.map( ( b ) => b.querySelector( 'img' ).getAttribute( 'src' ) ),
		).toEqual( [ 's0.jpg', 's1.jpg', 's2.jpg' ] );

		buttons[ 1 ].click();
		expect( swiper.slideToLoop ).toHaveBeenCalledWith( 1 );
		expect( swiper.slideTo ).not.toHaveBeenCalled();
	} );

	it( 'jumps with slideTo when not looping', () => {
		const { sliderEl, slides } = build(
			'<div class="swiper-slide"></div><div class="swiper-slide"></div>',
		);
		const swiper = fakeSwiper( slides );
		setupThumbnails( swiper, sliderEl ).querySelectorAll( 'button' )[ 1 ].click();

		expect( swiper.slideTo ).toHaveBeenCalledWith( 1 );
	} );

	it( 'marks the thumbnail pressed while its slide is in view, not the group start', () => {
		const { sliderEl, slides } = build( '<div class="swiper-slide"></div>'.repeat( 6 ) );
		const swiper = fakeSwiper( slides );
		swiper.params.slidesPerView = 3;
		// Three to a screen: Swiper can scroll no further than slide 4.
		swiper.slideTo.mockImplementation( ( index ) => {
			swiper.activeIndex = Math.min( index, 3 );
			swiper.realIndex = swiper.activeIndex;
			swiper.emit( 'slideChange' );
		} );
		const buttons = [ ...setupThumbnails( swiper, sliderEl ).querySelectorAll( 'button' ) ];
		const current = () => buttons.findIndex( ( b ) => b.hasAttribute( 'aria-current' ) );

		buttons[ 5 ].click();
		expect( current() ).toBe( 5 );

		// Moving it out of view hands the mark back to the slide Swiper is on.
		swiper.activeIndex = 0;
		swiper.realIndex = 0;
		swiper.emit( 'slideChange' );
		expect( current() ).toBe( 0 );
	} );

	it( 'leaves with its Swiper instance', () => {
		const { sliderEl, slides } = build( '<div class="swiper-slide"></div>' );
		const swiper = fakeSwiper( slides );
		setupThumbnails( swiper, sliderEl );

		swiper.emit( 'destroy' );

		expect( sliderEl.querySelector( '.glidepress-slider__thumbs' ) ).toBeNull();
	} );
} );
