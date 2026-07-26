/**
 * Unit tests for the overflow/peek measurement.
 */

import { hasSlideInView, measurePeek } from '../peek';

/**
 * A slider showing whole slides of `size` with none of the fractional widths
 * real layout produces.
 *
 * @param {Object}  options
 * @param {number}  options.slideSize
 * @param {number}  options.perView
 * @param {number}  options.count
 * @param {number}  [options.translate]
 * @param {boolean} [options.rtlTranslate]
 * @return {Object} Arguments for measurePeek.
 */
function layout( {
	slideSize,
	perView,
	count,
	translate = 0,
	rtlTranslate = false,
} ) {
	return {
		slideCount: count,
		offsets: Array.from( { length: count }, ( _, i ) => i * slideSize ),
		sizes: Array.from( { length: count }, () => slideSize ),
		translate,
		size: slideSize * perView,
		rtlTranslate,
	};
}

describe( 'measurePeek', () => {
	it( 'marks the visible run in view and the rest peeked', () => {
		const measured = measurePeek(
			layout( { slideSize: 100, perView: 1, count: 3 } ),
		);

		expect( measured.map( ( m ) => m.isInView ) ).toEqual( [
			true,
			false,
			false,
		] );
	} );

	it( 'treats a full row of several slides as in view', () => {
		const measured = measurePeek(
			layout( { slideSize: 100, perView: 3, count: 5 } ),
		);

		expect( measured.map( ( m ) => m.isInView ) ).toEqual( [
			true,
			true,
			true,
			false,
			false,
		] );
	} );

	it( 'does not treat the last slide of a full row as peeked', () => {
		// Slide widths are fractional in real layout; without the tolerance the
		// final slide measures a hair past the edge and dims for no reason.
		const measured = measurePeek( {
			slideCount: 3,
			offsets: [ 0, 100.3333, 200.6667 ],
			sizes: [ 100.3333, 100.3333, 100.3333 ],
			translate: 0,
			size: 301,
		} );

		expect( measured.every( ( m ) => m.isInView ) ).toBe( true );
	} );

	it( 'follows the translate as the slider advances', () => {
		const measured = measurePeek(
			layout( { slideSize: 100, perView: 1, count: 3, translate: -100 } ),
		);

		expect( measured.map( ( m ) => m.isInView ) ).toEqual( [
			false,
			true,
			false,
		] );
	} );

	describe( 'which gutter a peeked slide hangs into', () => {
		it( 'puts a slide before the viewport on the left in LTR', () => {
			const measured = measurePeek(
				layout( {
					slideSize: 100,
					perView: 1,
					count: 3,
					translate: -100,
				} ),
			);

			expect( measured[ 0 ].isLeftOfView ).toBe( true );
			expect( measured[ 2 ].isLeftOfView ).toBe( false );
		} );

		it( 'mirrors in RTL', () => {
			// Swiper flips the sign of its translate in RTL, so the same
			// arithmetic has to land on the opposite physical side.
			const measured = measurePeek(
				layout( {
					slideSize: 100,
					perView: 1,
					count: 3,
					translate: 100,
					rtlTranslate: true,
				} ),
			);

			expect( measured[ 0 ].isLeftOfView ).toBe( false );
			expect( measured[ 2 ].isLeftOfView ).toBe( true );
		} );
	} );

	it( 'reports a slide with missing layout numbers as not in view', () => {
		const measured = measurePeek( {
			slideCount: 2,
			offsets: [ 0, undefined ],
			sizes: [ 100, 100 ],
			translate: 0,
			size: 100,
		} );

		expect( measured[ 1 ].isInView ).toBe( false );
		expect( measured[ 1 ].isLeftOfView ).toBe( false );
	} );
} );

describe( 'hasSlideInView', () => {
	it( 'is true when something fits', () => {
		expect(
			hasSlideInView(
				measurePeek( layout( { slideSize: 100, perView: 1, count: 3 } ) ),
			),
		).toBe( true );
	} );

	it( 'is false mid-layout when nothing measures as fitting', () => {
		// The caller falls back to the active slide in this case: dimming every
		// slide, including the one being read, is worse than dimming none.
		expect(
			hasSlideInView(
				measurePeek( {
					slideCount: 2,
					offsets: [ 0, 100 ],
					sizes: [ 100, 100 ],
					translate: 0,
					size: 0,
				} ),
			),
		).toBe( false );
	} );
} );
