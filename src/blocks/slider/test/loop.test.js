/**
 * Unit tests for the overflow/peek loop buffer.
 */

import { applyLoopBuffer, clampLoopBuffer } from '../loop';

describe( 'clampLoopBuffer', () => {
	it( 'grants the full buffer when there is room', () => {
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 6,
				slidesPerView: 1,
				slidesPerGroup: 1,
			} ),
		).toBe( 1 );
	} );

	it( 'gives the buffer up when the slide count is tight', () => {
		// The documented case: Swiper refuses to loop at all when
		// slides < slidesPerView + slidesPerGroup + buffer, and a dead loop is
		// worse than a blank peek slot.
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 4,
				slidesPerView: 3,
				slidesPerGroup: 1,
			} ),
		).toBe( 0 );
	} );

	it( 'never returns a negative buffer', () => {
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 2,
				slidesPerView: 4,
				slidesPerGroup: 2,
			} ),
		).toBe( 0 );
	} );

	it( 'never exceeds what was requested', () => {
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 50,
				slidesPerView: 1,
				slidesPerGroup: 1,
			} ),
		).toBe( 1 );
	} );
} );

describe( 'applyLoopBuffer', () => {
	/**
	 * @return {Object} A peeking, looping config across the two breakpoints.
	 */
	const config = () => ( {
		loop: true,
		slidesPerView: 1,
		slidesPerGroup: 1,
		breakpoints: {
			768: { slidesPerView: 2, slidesPerGroup: 2 },
			1024: { slidesPerView: 3, slidesPerGroup: 3 },
		},
	} );

	it( 'clamps each breakpoint against its own slides per view', () => {
		// Mobile at one per view still has room for the full buffer where
		// desktop at three per view does not — which is why this is per tier
		// rather than one number for the slider.
		const result = applyLoopBuffer( config(), 1, 5 );

		expect( result.loopAdditionalSlides ).toBe( 1 );
		expect( result.breakpoints[ 768 ].loopAdditionalSlides ).toBe( 1 );
		expect( result.breakpoints[ 1024 ].loopAdditionalSlides ).toBe( 0 );
	} );

	it( 'leaves a non-looping slider alone', () => {
		const result = applyLoopBuffer( { ...config(), loop: false }, 1, 5 );

		expect( result.loopAdditionalSlides ).toBeUndefined();
		expect(
			result.breakpoints[ 768 ].loopAdditionalSlides,
		).toBeUndefined();
	} );

	it( 'honours an explicit opt-out of zero', () => {
		const result = applyLoopBuffer( config(), 0, 20 );

		expect( result.loopAdditionalSlides ).toBeUndefined();
	} );

	it( 'copes with a config that declares no breakpoints', () => {
		const result = applyLoopBuffer(
			{ loop: true, slidesPerView: 1, slidesPerGroup: 1 },
			1,
			5,
		);

		expect( result.loopAdditionalSlides ).toBe( 1 );
	} );

	it( 'recomputes from a smaller slide count', () => {
		// Responsive visibility removes slides from the DOM, so the buffer is
		// recalculated before every rebuild rather than once at init.
		const shared = config();

		applyLoopBuffer( shared, 1, 6 );
		expect( shared.breakpoints[ 1024 ].loopAdditionalSlides ).toBe( 0 );

		applyLoopBuffer( shared, 1, 8 );
		expect( shared.breakpoints[ 1024 ].loopAdditionalSlides ).toBe( 1 );
	} );
} );
