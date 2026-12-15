/**
 * Unit tests for the overflow/peek loop buffer.
 */

import {
	applyLoopBuffer,
	canFillBothGutters,
	clampLoopBuffer,
	hasEmptyGutter,
	leadingShortfall,
	peekLookahead,
} from '../loop';

describe( 'clampLoopBuffer', () => {
	it.each( [
		// [ slides, per view, per group, granted ]
		[ 5, 1, 1, 1 ],
		[ 4, 1, 1, 0 ],
		// An even view counts as the odd one above it.
		[ 8, 3, 1, 0 ],
		[ 9, 3, 1, 1 ],
		[ 9, 2, 1, 1 ],
		[ 7, 2, 1, 0 ],
		// Whole groups only.
		[ 10, 3, 2, 0 ],
		[ 12, 3, 2, 2 ],
	] )(
		'centred, %i slides at %i per view and %i per group can spare %i',
		( slideCount, slidesPerView, slidesPerGroup, granted ) => {
			expect(
				clampLoopBuffer( {
					requested: 2,
					slideCount,
					slidesPerView,
					slidesPerGroup,
					centered: true,
				} ),
			).toBe( Math.min( granted, 2 ) );
		},
	);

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

	it( 'leaves room for the wrap to shift the run both ways', () => {
		// Three slides at one per view clears Swiper's own minimum by exactly
		// one slide, but its wrap shift is twice the buffered group — with a
		// buffer of 1 the re-seat runs off the end and "next" from the first
		// slide lands on the third.
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 3,
				slidesPerView: 1,
				slidesPerGroup: 1,
			} ),
		).toBe( 0 );

		// One more slide and the shift fits.
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 4,
				slidesPerView: 1,
				slidesPerGroup: 1,
			} ),
		).toBe( 1 );
	} );

	it( 'buffers by whole groups', () => {
		// Swiper rounds its wrap-around block up to a whole number of groups
		// before adding the buffer, so a part-group buffer knocks the run off
		// the group boundaries and the slider opens mid-group.
		expect(
			clampLoopBuffer( {
				requested: 1,
				slideCount: 8,
				slidesPerView: 2,
				slidesPerGroup: 2,
			} ),
		).toBe( 0 );

		expect(
			clampLoopBuffer( {
				requested: 2,
				slideCount: 8,
				slidesPerView: 2,
				slidesPerGroup: 2,
			} ),
		).toBe( 2 );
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

describe( 'canFillBothGutters', () => {
	it( 'needs a slide over the viewport for each gutter', () => {
		expect(
			canFillBothGutters( { slideCount: 3, slidesPerView: 1 } ),
		).toBe( true );
		expect(
			canFillBothGutters( { slideCount: 5, slidesPerView: 3 } ),
		).toBe( true );
	} );

	it( 'reports a run with only one slide to spare', () => {
		// Two slides at one per view: whichever gutter that spare goes in, the
		// other stays empty.
		expect(
			canFillBothGutters( { slideCount: 2, slidesPerView: 1 } ),
		).toBe( false );
		expect(
			canFillBothGutters( { slideCount: 3, slidesPerView: 2 } ),
		).toBe( false );
	} );

	it( 'leaves auto-sized slides to their own devices', () => {
		expect(
			canFillBothGutters( { slideCount: 2, slidesPerView: 'auto' } ),
		).toBe( true );
	} );
} );

describe( 'leadingShortfall', () => {
	const base = { slideCount: 3, slidesPerView: 1, slidesPerGroup: 1, buffer: 0 };

	it( 'counts the slides the leading wrap still lacks', () => {
		expect( leadingShortfall( { ...base, activeIndex: 1 } ) ).toBe( 1 );
		expect( leadingShortfall( { ...base, activeIndex: 0, slideCount: 5 } ) ).toBe( 2 );
	} );

	it( 'is zero once the active slide has a wrap-around block behind it', () => {
		expect( leadingShortfall( { ...base, activeIndex: 2, slideCount: 5 } ) ).toBe( 0 );
	} );

	it( 'never pushes the active slide past the end of the run', () => {
		expect( leadingShortfall( { ...base, activeIndex: 0, slideCount: 2 } ) ).toBe( 0 );
	} );

	it( 'leaves auto-sized slides to Swiper', () => {
		expect( leadingShortfall( { ...base, activeIndex: 0, slidesPerView: 'auto' } ) ).toBe( 0 );
	} );
} );

describe( 'peekLookahead', () => {
	/**
	 * The tightest peeking loop: three slides, one per view, no buffer.
	 *
	 * @param {Object} over What this case changes about it.
	 * @return {Object} Arguments for one call.
	 */
	const tight = ( over ) => ( {
		activeIndex: 1,
		slideCount: 3,
		slidesPerView: 1,
		slidesPerGroup: 1,
		buffer: 0,
		...over,
	} );

	it( 'widens the trailing lookahead by the gutter slot', () => {
		// Swiper counts slides per view to decide whether to wrap forward, and
		// the gutter is one more slot than that number admits to.
		expect( peekLookahead( tight( { direction: 'next' } ) ) ).toEqual( {
			slidesPerView: 2,
		} );
	} );

	it( 'widens the leading lookahead by the gutter slot', () => {
		// The leading trigger reads the wrap-around block instead, which is
		// where the buffer lives.
		expect( peekLookahead( tight( { direction: 'prev' } ) ) ).toEqual( {
			loopAdditionalSlides: 1,
		} );
	} );

	it( 'leaves a fix with no direction alone', () => {
		// One of those wraps both ways already.
		expect( peekLookahead( tight( { direction: undefined } ) ) ).toBeNull();
	} );

	it( 'holds off forward when the active slide cannot give ground', () => {
		// Wrapping forward seats the active slide further back, and it has
		// nowhere to go from the front of the run.
		expect(
			peekLookahead( tight( { direction: 'next', activeIndex: 0 } ) ),
		).toBeNull();
	} );

	it( 'holds off backward once the trailing branch would answer', () => {
		// Both triggers read the widened block, and past this point it is the
		// trailing one that fires — where the widening would overreach.
		expect(
			peekLookahead( tight( { direction: 'prev', activeIndex: 2 } ) ),
		).toBeNull();
	} );

	it( 'holds off backward when the run cannot take the shift', () => {
		// Two slides: wrapping one to the front leaves the active slide at the
		// end of a run it has just been pushed out of.
		expect(
			peekLookahead(
				tight( {
					direction: 'prev',
					activeIndex: 0,
					slideCount: 2,
				} ),
			),
		).toBeNull();
	} );

	it( 'leaves auto-sized slides alone', () => {
		// Swiper measures that trigger off the live layout, not this number.
		expect(
			peekLookahead(
				tight( { direction: 'next', slidesPerView: 'auto' } ),
			),
		).toBeNull();
	} );

	it( 'widens a slider that already carries a buffer', () => {
		// Harmless where the buffer already covers the gutter: it changes when
		// Swiper wraps, not how much it holds wrapped.
		expect(
			peekLookahead(
				tight( {
					direction: 'next',
					activeIndex: 2,
					slideCount: 5,
					buffer: 1,
				} ),
			),
		).toEqual( { slidesPerView: 2 } );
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
			768: { slidesPerView: 2, slidesPerGroup: 1 },
			1024: { slidesPerView: 3, slidesPerGroup: 1 },
		},
	} );

	it( 'clamps each breakpoint against its own slides per view', () => {
		// Mobile at one per view still has room for the full buffer where
		// desktop at three per view does not — which is why this is per tier
		// rather than one number for the slider.
		const result = applyLoopBuffer( config(), 1, 4 );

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

		applyLoopBuffer( shared, 1, 4 );
		expect( shared.breakpoints[ 1024 ].loopAdditionalSlides ).toBe( 0 );

		applyLoopBuffer( shared, 1, 6 );
		expect( shared.breakpoints[ 1024 ].loopAdditionalSlides ).toBe( 1 );
	} );
} );

describe( 'hasEmptyGutter', () => {
	it( 'reports the leading gutter empty at the start of the run', () => {
		expect(
			hasEmptyGutter( { activeIndex: 0, slideCount: 4, slidesPerView: 1 } ),
		).toBe( true );
	} );

	it( 'reports the trailing gutter empty at the end of the run', () => {
		expect(
			hasEmptyGutter( { activeIndex: 3, slideCount: 4, slidesPerView: 1 } ),
		).toBe( true );
		expect(
			hasEmptyGutter( { activeIndex: 2, slideCount: 5, slidesPerView: 3 } ),
		).toBe( true );
	} );

	it( 'finds nothing to fill once both neighbours are in the run', () => {
		// Four slides at one per view, buffer one: a direction-less loopFix
		// moves the active slide from 0 to 2 and, called again, back to 0.
		// Index 2 already has a slide either side, so the second call is skipped.
		expect(
			hasEmptyGutter( { activeIndex: 2, slideCount: 4, slidesPerView: 1 } ),
		).toBe( false );
		expect(
			hasEmptyGutter( { activeIndex: 1, slideCount: 5, slidesPerView: 3 } ),
		).toBe( false );
	} );

	it( 'keeps filling when slides size themselves', () => {
		expect(
			hasEmptyGutter( {
				activeIndex: 2,
				slideCount: 6,
				slidesPerView: 'auto',
			} ),
		).toBe( true );
	} );
} );
