/**
 * Filling a peeking loop's track, against a stand-in Swiper whose slides are
 * real elements: jsdom lays nothing out, so the widths are given.
 */

import Swiper from 'swiper';

import { fillTrack, trackNeeds } from '../track';

function loopSwiper( { padding, count = 5, perView = 1, pagination = false } ) {
	const handlers = {};
	const el = document.createElement( 'div' );
	el.style.padding = `0 ${ padding }px`;
	const slidesEl = document.createElement( 'div' );
	el.append( slidesEl );
	document.body.append( el );
	for ( let i = 0; i < count; i++ ) {
		slidesEl.insertAdjacentHTML(
			'beforeend',
			`<div class="swiper-slide" id="slide-${ i }"><a href="#" id="link-${ i }">${ i }</a></div>`,
		);
	}

	const swiper = {
		el,
		slidesEl,
		width: 645,
		realIndex: 0,
		activeIndex: 0,
		params: {
			loop: true,
			slidesPerView: perView,
			slidesPerGroup: 1,
			spaceBetween: 40,
			loopAdditionalSlides: 1,
			breakpoints: { 1024: { slidesPerView: perView, loopAdditionalSlides: 1 } },
			a11y: { slideLabelMessage: '{{index}} / {{slidesLength}}' },
			...( pagination && { pagination: {} } ),
		},
		loopDestroy: jest.fn(),
		// Swiper numbers the run in its DOM order.
		loopCreate: jest.fn( () =>
			swiper.slides.forEach( ( slide, i ) =>
				slide.setAttribute( 'data-swiper-slide-index', i ),
			),
		),
		loopFix: jest.fn(),
		update: jest.fn(),
		updateSlides: jest.fn(),
		slideTo: jest.fn(),
		updateActiveIndex: jest.fn(),
		getSlideIndexByData( index ) {
			return swiper.slides.findIndex(
				( slide ) => Number( slide.getAttribute( 'data-swiper-slide-index' ) ) === index,
			);
		},
		recalcSlides() {
			swiper.slides = [ ...slidesEl.children ];
		},
		on( event, fn ) {
			( handlers[ event ] ??= [] ).push( fn );
		},
		emit( event, ...args ) {
			( handlers[ event ] ?? [] ).forEach( ( fn ) => fn( swiper, ...args ) );
		},
	};
	swiper.recalcSlides();

	return swiper;
}

const places = ( swiper ) =>
	swiper.slides.map( ( slide ) => slide.getAttribute( 'data-swiper-slide-index' ) ).join( '' );

afterEach( () => {
	document.body.innerHTML = '';
} );

describe( 'trackNeeds', () => {
	it( 'asks for one slot a side where one covers the gutter', () => {
		expect(
			trackNeeds( { side: 300, width: 600, space: 40, perView: 1, group: 1, slides: 9 } ),
		).toEqual( { buffer: 1, copies: 1 } );
	} );

	it( 'buffers a whole gutter and repeats a run too short to carry it', () => {
		// A 4K screen around a 645px slide: three slots a side, fourteen slides at least.
		expect(
			trackNeeds( { side: 1597, width: 645, space: 40, perView: 1, group: 1, slides: 5 } ),
		).toEqual( { buffer: 3, copies: 3 } );
	} );

	it( 'counts slots by the slide, not the viewport, at several per view', () => {
		expect(
			trackNeeds( { side: 700, width: 620, space: 20, perView: 2, group: 1, slides: 20 } ),
		).toEqual( { buffer: 3, copies: 1 } );
	} );

	it( 'buffers whole groups', () => {
		expect(
			trackNeeds( { side: 700, width: 620, space: 20, perView: 2, group: 2, slides: 40 } ).buffer,
		).toBe( 4 );
	} );
} );

describe( 'fillTrack', () => {
	it( 'leaves a slider whose gutters one slot covers as it was', () => {
		const swiper = loopSwiper( { padding: 300 } );

		fillTrack( swiper );

		expect( swiper.slides ).toHaveLength( 5 );
		expect( swiper.params.loopAdditionalSlides ).toBe( 1 );
		expect( swiper.update ).not.toHaveBeenCalled();
	} );

	it( 'leaves slides sized by their content alone', () => {
		const swiper = loopSwiper( { padding: 1597, perView: 'auto' } );

		fillTrack( swiper );

		expect( swiper.slides ).toHaveLength( 5 );
		expect( swiper.update ).not.toHaveBeenCalled();
	} );

	it( 'repeats the slides and buffers every breakpoint', () => {
		const swiper = loopSwiper( { padding: 1597 } );

		fillTrack( swiper );

		expect( swiper.slides ).toHaveLength( 15 );
		expect( swiper.params.loopAdditionalSlides ).toBe( 3 );
		expect( swiper.params.breakpoints[ 1024 ].loopAdditionalSlides ).toBe( 3 );
		expect( swiper.slidesEl.querySelectorAll( '[id]' ) ).toHaveLength( 10 );
		// Wrapped both ways once, so the gutter behind starts full too.
		expect( swiper.loopFix ).toHaveBeenCalledWith();
	} );

	it( 'gives each copy its original’s place, so Swiper counts the real slides', () => {
		const swiper = loopSwiper( { padding: 1597 } );

		fillTrack( swiper );

		expect( places( swiper ) ).toBe( '012340123401234' );
		expect( swiper.params.a11y.slideLabelMessage ).toBe( '{{index}} / 5' );
	} );

	it( 'goes back, silently, to the slide that was active before the rebuild', () => {
		const swiper = loopSwiper( { padding: 1597 } );
		swiper.activeIndex = 2;
		swiper.realIndex = 2;
		const active = swiper.slides[ 2 ];
		const ownCreate = swiper.loopCreate;
		// Swiper's rebuild reorders the slides around the real index.
		swiper.loopCreate.mockImplementation( () => {
			swiper.slidesEl.prepend( swiper.slidesEl.lastElementChild );
			swiper.recalcSlides();
		} );

		fillTrack( swiper );

		expect( ownCreate ).toHaveBeenCalledWith( 2, undefined );
		expect( swiper.slideTo ).toHaveBeenCalledWith( swiper.slides.indexOf( active ), 0, false );
		expect( swiper.slides.indexOf( active ) ).toBe( 3 );
	} );

	it( 'numbers the run uniquely for Swiper to restore its order, and shares it again after', () => {
		const swiper = loopSwiper( { padding: 1597 } );
		const seen = [];
		const ownDestroy = swiper.loopDestroy;
		fillTrack( swiper );
		ownDestroy.mockImplementation( () => seen.push( places( swiper ) ) );

		swiper.loopDestroy();
		swiper.loopCreate( 0 );

		expect( seen[ 0 ] ).toBe( '01234567891011121314' );
		expect( places( swiper ) ).toBe( '012340123401234' );
	} );

	it( 'goes to the nearest slide holding an index', () => {
		const swiper = loopSwiper( { padding: 1597 } );
		fillTrack( swiper );
		swiper.activeIndex = 9;

		expect( swiper.getSlideIndexByData( 1 ) ).toBe( 11 );
		expect( swiper.getSlideIndexByData( 3 ) ).toBe( 8 );
	} );

	it( 'keeps the copies in reach of a pointer and screen readers', () => {
		// A carousel dims and disables what is out of view itself.
		const swiper = loopSwiper( { padding: 1597 } );

		fillTrack( swiper );

		expect( swiper.slides[ 7 ].hasAttribute( 'aria-hidden' ) ).toBe( false );
		expect( swiper.slides[ 7 ].querySelector( 'a' ).hasAttribute( 'tabindex' ) ).toBe( false );
	} );

	it( 'hides a marquee’s copies from assistive tech and the tab order, not the pointer', () => {
		const swiper = loopSwiper( { padding: 1597 } );

		fillTrack( swiper, { hide: true } );

		const copy = swiper.slides[ 7 ];
		expect( copy.getAttribute( 'aria-hidden' ) ).toBe( 'true' );
		expect( copy.querySelector( 'a' ).getAttribute( 'tabindex' ) ).toBe( '-1' );
		expect( copy.inert ).toBeFalsy();
		expect( swiper.slides[ 2 ].hasAttribute( 'aria-hidden' ) ).toBe( false );
	} );

	it( 'shows only the real slides in the pagination', () => {
		const swiper = loopSwiper( { padding: 1597, pagination: true } );
		const paginationEl = document.createElement( 'div' );
		paginationEl.innerHTML =
			'<span class="b"></span>'.repeat( 15 ) +
			'<span class="swiper-pagination-progressbar-fill"></span>';
		swiper.pagination = { bullets: [ ...paginationEl.querySelectorAll( '.b' ) ] };
		fillTrack( swiper );
		swiper.realIndex = 1;

		swiper.emit( 'paginationUpdate', paginationEl );

		expect( paginationEl.querySelectorAll( '.b' ) ).toHaveLength( 5 );
		expect( swiper.params.pagination.formatFractionTotal() ).toBe( 5 );
		expect(
			paginationEl.querySelector( '.swiper-pagination-progressbar-fill' ).style.transform,
		).toContain( 'scaleX(0.4)' );
	} );

	it( 'takes its copies away when Swiper is destroyed', () => {
		const swiper = loopSwiper( { padding: 1597 } );

		fillTrack( swiper );
		swiper.emit( 'destroy' );

		expect( swiper.slidesEl.children ).toHaveLength( 5 );
	} );
} );

// track.js wraps or calls these Swiper internals; a release that renames one
// would leave the copies unnumbered without any error. Pinned in package.json.
describe( 'the Swiper internals track.js relies on', () => {
	it.each( [
		'loopCreate',
		'loopDestroy',
		'loopFix',
		'getSlideIndexByData',
		'recalcSlides',
		'slideTo',
		'updateActiveIndex',
		'updateSlides',
	] )( '%s is still a Swiper method', ( name ) => {
		expect( typeof Swiper.prototype[ name ] ).toBe( 'function' );
	} );
} );
