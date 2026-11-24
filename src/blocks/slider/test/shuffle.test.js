import { shuffleSlides } from '../shuffle';

function build( count ) {
	document.body.innerHTML = `<div class="glidepress-slider"><div class="swiper-wrapper">${ Array.from(
		{ length: count },
		( _, i ) => `<div class="swiper-slide">${ i }</div>`,
	).join( '' ) }</div></div>`;
	return [
		document.querySelector( '.glidepress-slider' ),
		document.querySelector( '.swiper-wrapper' ),
	];
}

const order = () =>
	[ ...document.querySelectorAll( '.swiper-slide' ) ].map( ( el ) => el.textContent );

describe( 'shuffleSlides', () => {
	it( 'reorders the slides by Fisher–Yates', () => {
		const [ sliderEl, wrapperEl ] = build( 4 );

		// j = 0 at every step rotates the first slide to the end, one swap at a time.
		shuffleSlides( sliderEl, wrapperEl, () => 0 );

		expect( order() ).toEqual( [ '1', '2', '3', '0' ] );
		expect( sliderEl.hasAttribute( 'data-gp-shuffled' ) ).toBe( true );
	} );

	it( 'leaves a slider the inline script already shuffled', () => {
		const [ sliderEl, wrapperEl ] = build( 3 );
		sliderEl.setAttribute( 'data-gp-shuffled', '' );

		shuffleSlides( sliderEl, wrapperEl, () => 0 );

		expect( order() ).toEqual( [ '0', '1', '2' ] );
	} );
} );
