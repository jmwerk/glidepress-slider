/**
 * Unit tests for the DOM scoping helpers.
 *
 * The case that matters is a slider nested inside another slider's slide: the
 * outer slider must resolve its own viewport and controls, never the inner
 * slider's.
 */

import { isNestedSlider, ownElement } from '../dom';

/**
 * Build the markup save.js emits for one slider.
 *
 * Mirrors the real element order — arrows and pagination come *after* the
 * `.swiper` viewport, which is exactly why document order cannot be trusted.
 *
 * @param {Object} options
 * @param {string} options.name  Value written to each part's `data-owner`.
 * @param {string} options.inner Markup to place inside the first slide.
 * @return {string} Slider markup.
 */
function sliderMarkup( { name, inner = '' } ) {
	return `
		<div class="glidepress-slider" data-owner="${ name }">
			<div class="swiper" data-owner="${ name }">
				<div class="swiper-wrapper">
					<div class="swiper-slide">${ inner }</div>
					<div class="swiper-slide"></div>
				</div>
			</div>
			<button class="glidepress-slider__prev" data-owner="${ name }"></button>
			<button class="glidepress-slider__next" data-owner="${ name }"></button>
			<div class="glidepress-slider__pagination" data-owner="${ name }"></div>
		</div>
	`;
}

/**
 * @param {string} html Markup to mount.
 * @return {HTMLElement[]} Every slider root, outermost first.
 */
function mount( html ) {
	document.body.innerHTML = html;
	return [ ...document.querySelectorAll( '.glidepress-slider, .jw-slider' ) ];
}

describe( 'ownElement', () => {
	it( 'resolves every part of a standalone slider', () => {
		const [ slider ] = mount( sliderMarkup( { name: 'solo' } ) );

		for ( const selector of [
			'.swiper',
			'.glidepress-slider__prev',
			'.glidepress-slider__next',
			'.glidepress-slider__pagination',
		] ) {
			expect( ownElement( slider, selector ).dataset.owner ).toBe(
				'solo',
			);
		}
	} );

	it( 'never hands the outer slider the inner slider’s controls', () => {
		const [ outer, inner ] = mount(
			sliderMarkup( {
				name: 'outer',
				inner: sliderMarkup( { name: 'inner' } ),
			} ),
		);

		// The regression: `querySelector` finds the inner controls first,
		// because they precede the outer ones in document order.
		expect(
			outer.querySelector( '.glidepress-slider__prev' ).dataset.owner,
		).toBe( 'inner' );

		for ( const selector of [
			'.swiper',
			'.glidepress-slider__prev',
			'.glidepress-slider__next',
			'.glidepress-slider__pagination',
		] ) {
			expect( ownElement( outer, selector ).dataset.owner ).toBe(
				'outer',
			);
			expect( ownElement( inner, selector ).dataset.owner ).toBe(
				'inner',
			);
		}
	} );

	it( 'treats an un-upgraded 1.x slider as a boundary too', () => {
		const [ outer ] = mount( `
			<div class="glidepress-slider" data-owner="outer">
				<div class="swiper" data-owner="outer">
					<div class="swiper-wrapper">
						<div class="swiper-slide">
							<div class="jw-slider" data-owner="legacy">
								<div class="swiper-wrapper"></div>
								<button class="swiper-button-prev" data-owner="legacy"></button>
							</div>
						</div>
					</div>
				</div>
				<button class="swiper-button-prev" data-owner="outer"></button>
			</div>
		` );

		expect( ownElement( outer, '.swiper-button-prev' ).dataset.owner ).toBe(
			'outer',
		);
	} );

	it( 'returns null when the slider has no such part', () => {
		const [ slider ] = mount( sliderMarkup( { name: 'solo' } ) );
		slider.querySelector( '.glidepress-slider__pagination' ).remove();

		expect(
			ownElement( slider, '.glidepress-slider__pagination' ),
		).toBeNull();
	} );

	it( 'does not borrow a sibling slider’s parts', () => {
		const [ first, second ] = mount(
			sliderMarkup( { name: 'first' } ) + sliderMarkup( { name: 'second' } ),
		);
		first.querySelector( '.glidepress-slider__pagination' ).remove();

		expect( ownElement( first, '.glidepress-slider__pagination' ) ).toBeNull();
		expect(
			ownElement( second, '.glidepress-slider__pagination' ).dataset.owner,
		).toBe( 'second' );
	} );
} );

describe( 'isNestedSlider', () => {
	it( 'is false for a standalone slider', () => {
		const [ slider ] = mount( sliderMarkup( { name: 'solo' } ) );

		expect( isNestedSlider( slider ) ).toBe( false );
	} );

	it( 'is true only for the inner slider of a nesting', () => {
		const [ outer, inner ] = mount(
			sliderMarkup( {
				name: 'outer',
				inner: sliderMarkup( { name: 'inner' } ),
			} ),
		);

		expect( isNestedSlider( outer ) ).toBe( false );
		expect( isNestedSlider( inner ) ).toBe( true );
	} );
} );
