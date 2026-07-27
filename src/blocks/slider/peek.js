/**
 * The measurements overflow/peek mode runs on: which slides are peeking, and
 * how much room the peek has outside the block.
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
 * @typedef {Object} Breakout
 * @property {number} start Room outside the block's leading edge, in px.
 * @property {number} end   Room outside its trailing edge.
 */

/**
 * How far the peek gutters have to reach on each side to run to the screen
 * edges.
 *
 * Measured from where the block actually sits rather than written in CSS:
 * `100vw` counts the scrollbar gutter, and `calc(50vw - 50%)` takes the block
 * for centred on the page. Both hang the viewport past the screen edge in cases
 * a slider really meets — a scrollbar, a sidebar, an off-centre column — and a
 * viewport past the edge scrolls the document sideways, which is the thing the
 * peek is clipped to prevent.
 *
 * Rounded down and floored at zero for the same reason: a fraction over hangs
 * out, and a block already at the screen edge (a full-width one) has no room to
 * break out into and keeps its peek inside its own box.
 *
 * @param {Object}  block
 * @param {number}  block.left      Distance from the left edge of the page.
 * @param {number}  block.right     Distance from the left edge of the page to
 *                                  the block's right edge.
 * @param {number}  block.pageWidth The page's own width, scrollbar excluded.
 * @param {boolean} [block.rtl]     Whether the block reads right to left.
 * @return {Breakout} Room on each side, as logical sides.
 */
export function measureBreakout( { left, right, pageWidth, rtl = false } ) {
	const before = Math.max( 0, Math.floor( left ) );
	const after = Math.max( 0, Math.floor( pageWidth - right ) );

	// The rules these feed are logical (`margin-inline`, `padding-inline`) and
	// the measurements physical, so RTL swaps which side is which.
	return rtl
		? { start: after, end: before }
		: { start: before, end: after };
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
