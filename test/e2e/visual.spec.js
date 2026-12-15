/**
 * Screenshot comparison for the layout modes.
 *
 * Deliberately narrow. Screenshots are the most maintenance-heavy kind of test
 * — every legitimate style change invalidates them, and a baseline generated on
 * one platform rarely matches another — so this covers only the handful of
 * layouts that have actually regressed: arrow placement (2.6.0, 2.6.1), peek
 * (2.5.1), equal height (2.7.0) and pagination placement (2.6.1) — plus the
 * autoplay countdown, whose acceptance asked for one, and the frame, which sits
 * on the viewport the peek breakout widens.
 *
 * Baselines are platform-specific — font rendering differs enough between macOS
 * and Linux that one platform's PNG will never match the other's — and only the
 * Linux set (`…-chromium-linux.png`) is committed. The CI runner is the single
 * environment that re-records them, so it is the only one where they can be
 * trusted to be current; a second committed set is a second set to remember to
 * regenerate, and the one nobody runs on CI silently rots until it fails for
 * whoever happens to work on that platform.
 *
 * A test whose baseline does not exist for the current platform skips rather
 * than fails, so these are simply inert off Linux — screenshots are covered on
 * CI, and .gitignore keeps a locally regenerated PNG from being committed.
 *
 * To refresh the Linux set, run the CI workflow's `update_snapshots` dispatch
 * and commit the PNGs it uploads.
 */

const { existsSync } = require( 'node:fs' );
const { join } = require( 'node:path' );

const { test, expect } = require( '@playwright/test' );

const { gotoKitchenSink, slider } = require( './support/helpers' );

const SNAPSHOT_DIR = join( __dirname, 'visual.spec.js-snapshots' );

/** One representative slider per layout mode worth pinning. */
const CASES = [
	{ name: 'arrows-inset', label: 'Defaults' },
	{ name: 'arrows-overlay', label: 'Overlay arrows' },
	{ name: 'arrows-gutter', label: 'Gutter arrows' },
	{ name: 'overflow-peek', label: 'Peek' },
	{ name: 'equal-height', label: 'Equal height' },
	{ name: 'pagination-below', label: 'Pagination below' },
	{ name: 'pagination-progressbar', label: 'Progress pagination' },
	{ name: 'framed', label: 'Framed' },
	{ name: 'framed-peek', label: 'Framed peek' },
	{ name: 'autoplay-countdown', label: 'Autoplay countdown' },
	{ name: 'vertical-carousel', label: 'Vertical carousel' },
];

test.describe( 'visual layout', () => {
	test.beforeEach( async ( { page } ) => {
		// Autoplay, transitions and the peek scaling all animate. Reduced motion
		// collapses the manual transition to a near-instant jump and stops
		// autoplay outright, which is exactly the still page a screenshot needs.
		await page.emulateMedia( { reducedMotion: 'reduce' } );
		await gotoKitchenSink( page );
	} );

	for ( const { name, label } of CASES ) {
		test( name, async ( { page }, testInfo ) => {
			const baseline = join(
				SNAPSHOT_DIR,
				`${ name }-${ testInfo.project.name }-${ process.platform }.png`,
			);

			// `updateSnapshots` defaults to 'missing', not to a falsy value, so
			// this has to name the modes that mean "the run was asked to
			// regenerate" — `! testInfo.config.updateSnapshots` is false by
			// default and would never skip anything. The escape hatch is what
			// the CI dispatch re-records through, and it still works locally
			// for eyeballing a diff; .gitignore is what stops the PNG landing.
			const regenerating = [ 'all', 'changed' ].includes(
				testInfo.config.updateSnapshots,
			);

			test.skip(
				! existsSync( baseline ) && ! regenerating,
				`Screenshots are baselined on Linux CI only — no ${ process.platform } baseline for "${ name }".`,
			);

			const el = slider( page, label );
			await el.scrollIntoViewIfNeeded();

			// Let the peek scaling and any autoHeight measurement settle.
			await page.waitForTimeout( 400 );

			await expect( el ).toHaveScreenshot( `${ name }.png`, {
				// Sub-pixel text rendering differs slightly between runs even on
				// one machine; this is tight enough to catch a layout shift and
				// loose enough not to fail on a font hint.
				maxDiffPixelRatio: 0.02,
				animations: 'disabled',
				caret: 'hide',
			} );
		} );
	}
} );
