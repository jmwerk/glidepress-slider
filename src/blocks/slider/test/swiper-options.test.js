/**
 * Unit tests for the options a slider hands Swiper.
 *
 * view.js used to build these inline, reachable only by constructing a whole
 * slider; as a pure function each rule can be checked on its own.
 */

import { A11y, Autoplay, Keyboard, Navigation, Pagination } from 'swiper/modules';

import { sanitizeSwiperConfig } from '../config';
import { swiperOptions } from '../swiper-options';

// swiperOptions takes these positionally; named here for the tests' sake.
const elements = ( overrides = {} ) => {
	const { prevEl, nextEl, paginationEl, isNested, reduceMotion } = {
		prevEl: document.createElement( 'button' ),
		nextEl: document.createElement( 'button' ),
		paginationEl: document.createElement( 'div' ),
		isNested: false,
		reduceMotion: false,
		...overrides,
	};
	return [ prevEl, nextEl, paginationEl, isNested, reduceMotion ];
};

const config = ( raw = {} ) => sanitizeSwiperConfig( { effect: 'slide', ...raw } );

afterEach( () => {
	delete window.glidepressSliderStrings;
} );

describe( 'swiperOptions', () => {
	it( 'loads only the modules the markup and config call for', () => {
		expect( swiperOptions( config(), ...elements() ).modules ).toEqual( [
			A11y,
			Keyboard,
			Navigation,
			Pagination,
		] );

		const bare = swiperOptions(
			config( { autoplay: { delay: 3000 } } ),
			...elements( { prevEl: null, paginationEl: null } ),
		);
		expect( bare.modules ).toEqual( [ A11y, Keyboard, Autoplay ] );
		expect( bare.navigation ).toBeUndefined();
		expect( bare.pagination ).toBeUndefined();
	} );

	it( 'gives a marquee neither Swiper autoplay nor its own keys', () => {
		const options = swiperOptions(
			config( { marquee: { speed: 4000 }, autoplay: { delay: 3000 } } ),
			...elements(),
		);

		expect( options.modules ).not.toContain( Autoplay );
		expect( options.autoplay ).toBeUndefined();
		for ( const key of [ 'marquee', 'thumbnails', 'hashNavigation', 'shuffle', 'extensions' ] ) {
			expect( options ).not.toHaveProperty( key );
		}
	} );

	it( 'marks a nested slider and keeps video controls draggable', () => {
		expect( swiperOptions( config(), ...elements() ) ).not.toHaveProperty( 'nested' );

		const options = swiperOptions( config(), ...elements( { isNested: true } ) );
		expect( options.nested ).toBe( true );
		expect( options.noSwipingSelector ).toBe( 'video[controls], audio[controls]' );
	} );

	it( 'collapses the transition for reduced motion', () => {
		expect( swiperOptions( config( { speed: 600 } ), ...elements() ).speed ).toBe( 600 );
		expect(
			swiperOptions( config( { speed: 600 } ), ...elements( { reduceMotion: true } ) ).speed,
		).toBe( 1 );
	} );

	it( 'renders bullets as labelled buttons, in the visitor’s language', () => {
		window.glidepressSliderStrings = { goTo: 'Aller à la diapositive %s' };
		const { pagination } = swiperOptions( config(), ...elements() );

		const holder = document.createElement( 'div' );
		holder.innerHTML = pagination.renderBullet( 1, 'swiper-pagination-bullet' );
		const bullet = holder.firstElementChild;

		expect( bullet.tagName ).toBe( 'BUTTON' );
		expect( bullet.type ).toBe( 'button' );
		expect( bullet.getAttribute( 'aria-label' ) ).toBe( 'Aller à la diapositive 2' );
	} );

	it( 'leaves numbers and the progress bar to Swiper', () => {
		const { pagination } = swiperOptions(
			config( { paginationType: 'fraction' } ),
			...elements(),
		);

		expect( pagination.type ).toBe( 'fraction' );
		expect( pagination ).not.toHaveProperty( 'renderBullet' );
	} );
} );
