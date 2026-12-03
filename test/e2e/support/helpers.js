/**
 * Shared helpers for the end-to-end specs.
 *
 * Sliders are addressed by their ARIA label, which is set per fixture in
 * src/blocks/test/support/fixtures.js. That keeps the specs and the seeded page
 * pointing at the same corpus: adding a configuration there makes it reachable
 * here, and renaming one fails loudly rather than silently matching nothing.
 */

const { execFileSync } = require( 'node:child_process' );
const path = require( 'node:path' );

const { expect } = require( '@playwright/test' );

/** The page `wp-env start` seeds via bin/seed-kitchen-sink.mjs. */
const KITCHEN_SINK = '/slider-kitchen-sink/';

/**
 * view.js writes this once a slider is live, and refuses to initialise a slider
 * that already carries it — so it doubles as the idempotency guard.
 */
const READY = 'data-glidepress-slider-ready';

/**
 * @param {import('@playwright/test').Page} page
 * @param {string}                          label The slider's aria-label.
 * @return {import('@playwright/test').Locator} The slider's block root.
 */
function slider( page, label ) {
	return page.locator( `.glidepress-slider[aria-label="${ label }"]` );
}

/**
 * A slider's own slides, excluding any belonging to a nested slider.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {import('@playwright/test').Locator} Slide elements.
 */
function slides( sliderEl ) {
	return sliderEl.locator(
		':scope > .swiper > .swiper-wrapper > .swiper-slide',
	);
}

/**
 * Index of the active slide among its siblings.
 *
 * Read from the DOM rather than Swiper's internal `activeIndex` so the
 * assertion reflects what a visitor sees. In loop mode Swiper reorders the live
 * elements, so this is a position in the current DOM order, which is what the
 * "did it move" assertions care about.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} Zero-based index, or -1 if there is no active slide.
 */
function activeIndex( sliderEl ) {
	return sliderEl.evaluate( ( el ) => {
		const wrapper = el.querySelector( ':scope > .swiper > .swiper-wrapper' );
		const all = [ ...wrapper.children ];

		return all.findIndex( ( slide ) =>
			slide.classList.contains( 'swiper-slide-active' ),
		);
	} );
}

/**
 * The text of the active slide, which survives loop reordering.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<string>} Trimmed heading text of the active slide.
 */
function activeSlideText( sliderEl ) {
	return sliderEl.evaluate( ( el ) => {
		const active = el.querySelector(
			':scope > .swiper > .swiper-wrapper > .swiper-slide.swiper-slide-active',
		);

		return active?.querySelector( 'h3' )?.textContent?.trim() ?? '';
	} );
}

/**
 * Open the kitchen sink and wait until every slider on it is live.
 *
 * @param {import('@playwright/test').Page} page
 */
async function gotoKitchenSink( page ) {
	await page.goto( KITCHEN_SINK, { waitUntil: 'load' } );
	await waitForSlidersReady( page );
}

/**
 * Bring every top-level slider near the viewport at least once.
 *
 * view.js holds off building Swiper until a slider is within 200px of the
 * viewport, so on a page this tall most of them never would be without this —
 * the kitchen sink stacks 20+ configurations, one after another, deliberately
 * so every one of them can be looked at, not because any spec cares which are
 * "above the fold". Nested sliders are left alone: one sits on whichever slide
 * of its parent is already active, so it comes into view (or not) along with
 * the parent's own bounding box rather than needing a jump of its own — and
 * jumping to one directly would target a bounding box a Swiper transform can
 * have pushed off to the side, scrolling to a position nothing is actually at.
 *
 * @param {import('@playwright/test').Page} page
 */
async function primeLazySliders( page ) {
	await page.evaluate( async () => {
		const nextFrame = () =>
			new Promise( ( resolve ) => requestAnimationFrame( resolve ) );

		const topLevel = [
			...document.querySelectorAll( '.glidepress-slider' ),
		].filter(
			( el ) => ! el.parentElement?.closest( '.glidepress-slider' ),
		);

		for ( const el of topLevel ) {
			el.scrollIntoView( { block: 'center' } );
			// Two frames: the observer's callback is queued a frame after the
			// scroll it answers, same as any other layout-driven callback.
			await nextFrame();
			await nextFrame();
		}

		window.scrollTo( 0, 0 );
		await nextFrame();
	} );
}

/**
 * @param {import('@playwright/test').Page} page
 */
async function waitForSlidersReady( page ) {
	await primeLazySliders( page );

	// Every block root on the page must pick up the ready flag. Comparing the
	// two counts (rather than waiting on one element) also catches a slider that
	// silently fails to initialise.
	await expect
		.poll(
			() =>
				page.evaluate(
					( attr ) => {
						const all = document.querySelectorAll(
							'.glidepress-slider',
						);
						const ready = document.querySelectorAll(
							`.glidepress-slider[${ attr }]`,
						);

						return all.length > 0 && all.length === ready.length;
					},
					READY,
				),
			{ timeout: 20_000 },
		)
		.toBe( true );

	// Swiper sizes itself from layout, which settles a frame after init.
	await page.waitForTimeout( 250 );
}

/**
 * Assert the document does not scroll sideways.
 *
 * The 2.5.1 peek regression: revealing the neighbouring slides by dropping the
 * clip let every following slide render across the page, and the document
 * itself grew wider than the window.
 *
 * @param {import('@playwright/test').Page} page
 */
async function expectNoHorizontalOverflow( page ) {
	const overflow = await page.evaluate( () => {
		const doc = document.documentElement;

		return {
			scrollWidth: doc.scrollWidth,
			clientWidth: doc.clientWidth,
		};
	} );

	// One pixel of slack for sub-pixel layout rounding.
	expect( overflow.scrollWidth ).toBeLessThanOrEqual(
		overflow.clientWidth + 1,
	);
}

/**
 * Which slide of the author's run is showing, counted from the saved order.
 *
 * The movement signal for a looping slider. `activeIndex` cannot serve: it reads
 * a position in the current DOM order, and a peeking loop re-seats the active
 * slide into the same slot after every move — the slider advances while its
 * position does not budge.
 *
 * @param {import('@playwright/test').Locator} sliderEl
 * @return {Promise<number>} Zero-based index into the slides as authored.
 */
function realIndex( sliderEl ) {
	return sliderEl.evaluate(
		( el ) => el.querySelector( ':scope > .swiper' )?.swiper?.realIndex ?? -1,
	);
}

/**
 * Run a WP-CLI command in the wp-env site.
 *
 * Through node, not npx: Windows cannot spawn npx's .cmd shim without a shell.
 *
 * @param {string[]} args A wp-cli invocation.
 * @return {string} Its stdout.
 */
function wpCli( args ) {
	const wpEnv = path.join(
		path.dirname( require.resolve( '@wordpress/env/package.json' ) ),
		'bin/wp-env',
	);
	return execFileSync(
		process.execPath,
		[ wpEnv, 'run', 'cli', '--', 'wp', ...args ],
		{ encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'pipe' ] },
	);
}

module.exports = {
	KITCHEN_SINK,
	READY,
	activeIndex,
	activeSlideText,
	realIndex,
	expectNoHorizontalOverflow,
	gotoKitchenSink,
	slider,
	slides,
	waitForSlidersReady,
	wpCli,
};
