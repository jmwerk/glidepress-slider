/**
 * Which slides are peeking, in overflow mode.
 *
 * The peek room is the viewport's own padding (see the `--overflow` rules), so
 * a peeked slide is one that does not sit entirely inside the viewport's
 * content box — which, with slides-per-view above one, is several slides wide.
 *
 * Derived from Swiper's layout numbers rather than its `swiper-slide-visible`
 * class: that class counts a partly-shown slide as visible, so the two peeks
 * would be classified differently depending on which side they hang off.
 * `getBoundingClientRect` is no use either — it folds in the scale transform
 * the caller applies from this result.
 */

/**
 * Slide widths are fractional; without a little slack the last slide of a full
 * row can measure a fraction past the edge and be treated as peeked.
 */
const TOLERANCE = 2;

/**
 * @typedef {Object} PeekMeasurement
 * @property {number}  index        Position in the slide list.
 * @property {boolean} isInView     Whether the slide sits entirely in view.
 * @property {boolean} isLeftOfView Which gutter it hangs into, as a physical
 *                                  side — the leading one is on the left until
 *                                  RTL swaps the two over.
 */

/**
 * @param {Object}   layout                Swiper's current layout numbers.
 * @param {number}   layout.slideCount     How many slides there are.
 * @param {number[]} layout.offsets        Each slide's `swiperSlideOffset`.
 * @param {number[]} layout.sizes          Swiper's `slidesSizesGrid`.
 * @param {number}   layout.translate      Swiper's current translate.
 * @param {number}   layout.size           The viewport's size along the axis.
 * @param {boolean}  [layout.rtlTranslate] Whether Swiper flipped the sign.
 * @return {PeekMeasurement[]} One entry per slide.
 */
export function measurePeek( {
	slideCount,
	offsets,
	sizes,
	translate,
	size,
	rtlTranslate = false,
} ) {
	return Array.from( { length: slideCount }, ( _, index ) => {
		const offset = offsets[ index ];
		const slideSize = sizes[ index ];

		if ( typeof offset !== 'number' || typeof slideSize !== 'number' ) {
			return { index, isInView: false, isLeftOfView: false };
		}

		// Distance from the viewport's leading edge to the slide's, in the
		// reading direction — Swiper flips the sign of its translate in RTL.
		const before = rtlTranslate ? offset - translate : translate + offset;

		return {
			index,
			isInView:
				before >= -TOLERANCE &&
				before + slideSize <= size + TOLERANCE,
			isLeftOfView: ( before < 0 ) !== Boolean( rtlTranslate ),
		};
	} );
}

/**
 * Whether any slide measured as fully in view.
 *
 * A slider measured mid-layout can report nothing as fitting; dimming every
 * slide including the one being read is worse than dimming none, so the caller
 * falls back to the active slide when this is false.
 *
 * @param {PeekMeasurement[]} measured
 * @return {boolean} True when at least one slide fits.
 */
export function hasSlideInView( measured ) {
	return measured.some( ( entry ) => entry.isInView );
}
