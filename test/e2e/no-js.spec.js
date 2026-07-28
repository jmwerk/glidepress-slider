/**
 * The fallback for a slider whose view script never runs.
 *
 * Saved markup is a flex row of full-width slides inside a clipped viewport,
 * which is the right holding state while view.js is on its way and a silent
 * content loss if it never arrives: slide 1 fills the viewport and slides 2..n
 * sit past the clip with nothing able to reach them. The stylesheet's
 * `scripting: none` block turns the viewport into a scroll-snap container for
 * the case CSS can detect, and these specs drive the page with scripting off to
 * check that every slide comes back.
 *
 * Reachability is asserted by scrolling the wheel, never by assigning
 * `scrollLeft`. That distinction is the whole test: an `overflow: hidden`
 * element is still a scroll container and still scrolls programmatically, so a
 * scripted scroll succeeds just as well on the broken rendering and proves
 * nothing about what a visitor can get to.
 *
 * `javaScriptEnabled: false` is what makes Chromium report `scripting: none`;
 * Playwright's evaluate, locator and input plumbing all run out of band and keep
 * working, so the measurements below are still available.
 */

const { test, expect } = require( '@playwright/test' );

const {
	KITCHEN_SINK,
	READY,
	expectNoHorizontalOverflow,
	gotoKitchenSink,
	slider,
	slides,
} = require( './support/helpers' );

/** Sub-pixel layout rounding. */
const SLACK = 1;

/**
 * Enough wheel travel to cross the longest fixture in the corpus, whichever
 * snap position a single notch happens to land on.
 */
const WHEEL_NOTCHES = 12;
const WHEEL_DELTA = 800;

/**
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {import('@playwright/test').Locator} The slider's own viewport.
 */
function viewport( sliderEl ) {
	return sliderEl.locator( ':scope > .swiper' );
}

/**
 * Every slider on the page, measured in one pass.
 *
 * Reads the block roots rather than a fixture list so a configuration added to
 * the corpus is covered here without touching this file.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<Object[]>} One record per slider, outermost first.
 */
function measureSliders( page ) {
	return page.evaluate( () => {
		return [ ...document.querySelectorAll( '.glidepress-slider' ) ].map(
			( root ) => {
				const box = root.querySelector( ':scope > .swiper' );
				const style = getComputedStyle( box );

				return {
					label: root.getAttribute( 'aria-label' ),
					overflowX: style.overflowX,
					overflowY: style.overflowY,
					snap: style.scrollSnapType,
					scrollWidth: box.scrollWidth,
					clientWidth: box.clientWidth,
					slides: box.querySelectorAll(
						':scope > .swiper-wrapper > .swiper-slide',
					).length,
				};
			},
		);
	} );
}

/**
 * Where a slide sits relative to its viewport, in viewport-local pixels.
 *
 * Both edges, so a caller can tell "fully inside" from "clipped at one end",
 * and the viewport's inline padding, which is the peek gutter the snapped slide
 * has to stay clear of.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @param {'first'|'last'}                     which
 * @return {Promise<Object>} Offsets from the viewport's left and right edges.
 */
function slideOffsets( sliderEl, which ) {
	return sliderEl.evaluate( ( root, end ) => {
		const box = root.querySelector( ':scope > .swiper' );
		const all = [
			...box.querySelectorAll( ':scope > .swiper-wrapper > .swiper-slide' ),
		];
		const slide = end === 'first' ? all[ 0 ] : all[ all.length - 1 ];

		const slideRect = slide.getBoundingClientRect();
		const boxRect = box.getBoundingClientRect();
		const style = getComputedStyle( box );

		return {
			fromLeft: slideRect.left - boxRect.left,
			fromRight: boxRect.right - slideRect.right,
			width: slideRect.width,
			paddingLeft: parseFloat( style.paddingLeft ),
			paddingRight: parseFloat( style.paddingRight ),
		};
	}, which );
}

/**
 * Scroll a slider the way a visitor would.
 *
 * @param {import('@playwright/test').Page}    page
 * @param {import('@playwright/test').Locator} sliderEl
 * @param {number}                             direction -1 back, 1 forward.
 */
async function wheel( page, sliderEl, direction ) {
	// Over the viewport itself, so the gesture is offered to this slider's
	// scroller first and only chains outward if it cannot take it.
	await viewport( sliderEl ).hover();

	for ( let notch = 0; notch < WHEEL_NOTCHES; notch++ ) {
		await page.mouse.wheel( WHEEL_DELTA * direction, 0 );
	}
}

test.describe( 'without scripting', () => {
	test.use( { javaScriptEnabled: false } );

	test.beforeEach( async ( { page } ) => {
		await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );
	} );

	test( 'the view script really did not run', async ( { page } ) => {
		// The guard for everything below: if view.js had run, the sliders would
		// work for the ordinary reason and these specs would prove nothing.
		await expect(
			page.locator( `.glidepress-slider[${ READY }]` ),
		).toHaveCount( 0 );

		// And there is something to fall back for: sliders on the page, with
		// slides laid out past the edge of the box that shows them.
		const measured = await measureSliders( page );
		expect( measured.length ).toBeGreaterThan( 0 );

		const overflowing = measured.filter(
			( one ) =>
				one.slides > 1 && one.scrollWidth > one.clientWidth + SLACK,
		);
		expect( overflowing.length ).toBeGreaterThan( 0 );
	} );

	test( 'every viewport becomes a horizontal scroller', async ( {
		page,
	} ) => {
		const measured = await measureSliders( page );
		expect( measured.length ).toBeGreaterThan( 0 );

		for ( const one of measured ) {
			expect(
				one.overflowX,
				`${ one.label }: viewport must scroll on the inline axis`,
			).toBe( 'auto' );

			// The block axis stays clipped exactly as it is with the script
			// running — the fallback must not open a vertical scrollbar the
			// scripted rendering would never have shown.
			expect( one.overflowY, one.label ).toBe( 'hidden' );
			expect( one.snap, one.label ).toBe( 'x mandatory' );
		}
	} );

	// One representative of each layout that positions the viewport
	// differently: plain, the padded peek gutters, and the gutter arrows that
	// pull the viewport in from both edges.
	for ( const label of [ 'Defaults', 'Peek', 'Gutter arrows' ] ) {
		test( `a visitor can reach the last slide and come back: ${ label }`, async ( {
			page,
		} ) => {
			const sliderEl = slider( page, label );
			await expect( slides( sliderEl ) ).not.toHaveCount( 0 );

			// Starts where it always did, with the last slide off to the side.
			expect(
				( await slideOffsets( sliderEl, 'last' ) ).fromRight,
			).toBeLessThan( 0 );

			await wheel( page, sliderEl, 1 );

			// Poll rather than measure once: the snap animation settles a few
			// frames after the last notch is delivered.
			await expect
				.poll(
					async () =>
						( await slideOffsets( sliderEl, 'last' ) ).fromRight,
					{ message: `${ label }: last slide never came into view` },
				)
				.toBeGreaterThanOrEqual( -SLACK );

			await wheel( page, sliderEl, -1 );

			await expect
				.poll(
					async () =>
						( await slideOffsets( sliderEl, 'first' ) ).fromLeft,
					{ message: `${ label }: could not scroll back` },
				)
				.toBeGreaterThanOrEqual( -SLACK );
		} );
	}

	test( 'the peek gutters survive the snap', async ( { page } ) => {
		// scroll-padding is what keeps a snapped slide on the content column
		// instead of flush against the gutter, which would collect the whole
		// peek on the trailing side. Measured at the far end, where the leading
		// gutter has a neighbour in it to show.
		const sliderEl = slider( page, 'Peek' );
		const before = await slideOffsets( sliderEl, 'last' );
		expect( before.paddingLeft ).toBeGreaterThan( 0 );

		await wheel( page, sliderEl, 1 );

		await expect
			.poll( async () => {
				const { fromLeft, fromRight, paddingLeft } =
					await slideOffsets( sliderEl, 'last' );

				return {
					// Both halves are needed. On its own the gutter check is
					// satisfied by the broken rendering too, where the slide is
					// parked far off to the trailing side and so trivially more
					// than one gutter clear of the leading edge.
					inView: fromRight >= -SLACK,
					clearsGutter: fromLeft >= paddingLeft - SLACK,
				};
			} )
			.toEqual( { inView: true, clearsGutter: true } );
	} );

	test( 'the dead controls are taken out', async ( { page } ) => {
		// The arrows call into a Swiper instance that was never constructed and
		// the pagination is an empty container until one fills it — for the
		// progress bar, a visible unfilled track.
		const sliderEl = slider( page, 'Defaults' );

		await expect(
			sliderEl.locator( ':scope > .glidepress-slider__prev' ),
		).toBeHidden();
		await expect(
			sliderEl.locator( ':scope > .glidepress-slider__next' ),
		).toBeHidden();
		await expect(
			sliderEl.locator( ':scope > .glidepress-slider__pagination' ),
		).toBeHidden();

		await expect(
			slider( page, 'Progress pagination' ).locator(
				':scope > .glidepress-slider__pagination',
			),
		).toBeHidden();
	} );

	test( 'the page still does not scroll sideways', async ( { page } ) => {
		// The peek viewport widens itself and is pulled back out with negative
		// margins; making it scrollable must not let that escape into the
		// document, which is the 2.5.1 regression in a different guise.
		await expectNoHorizontalOverflow( page );
	} );
} );

test.describe( 'with scripting', () => {
	test( 'the fallback leaves the scripted rendering alone', async ( {
		page,
	} ) => {
		// `scripting: none` is the whole reason the fallback costs nothing on a
		// healthy page load: it never matches, so there is no window in which
		// the viewport is a scroll container and no scrollbar to flash. Asserted
		// rather than assumed, because a `:not(.swiper-initialized)` variant —
		// which would also cover a script that loaded and then failed — behaves
		// differently here, and this is the line between them.
		await gotoKitchenSink( page );

		const measured = await measureSliders( page );
		expect( measured.length ).toBeGreaterThan( 0 );

		for ( const one of measured ) {
			expect( one.overflowX, one.label ).toBe( 'hidden' );
			expect( one.snap, one.label ).toBe( 'none' );
		}
	} );
} );
