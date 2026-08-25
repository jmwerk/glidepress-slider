/**
 * Playwright configuration for the end-to-end suite.
 *
 * These specs drive the "Slider Kitchen Sink" page that `wp-env start` seeds.
 * Almost all of them drive its *frontend* and need no session at all; the one
 * exception is editor-preview.spec.js, which logs in because the live preview
 * only exists inside the editor. Still plain @playwright/test rather than
 * WordPress's own e2e-test-utils-playwright package: one spec doing its own
 * three-line login is a smaller dependency than the whole editor fixture suite,
 * and the rest of the specs would carry it for nothing. Editor-side behaviour
 * otherwise stays covered by the block validity tests in src/blocks/test/.
 *
 * The suite exists because the things that actually broke in 2.5.1, 2.6.0 and
 * 2.6.1 were layout and runtime failures — peek gutters escaping the container,
 * a full-width block stopping short of one screen edge, pagination misaligned
 * under gutter arrows — and none of them are reachable from a unit test.
 */

const { defineConfig, devices } = require( '@playwright/test' );

const BASE_URL = process.env.WP_BASE_URL ?? 'http://localhost:8888';

module.exports = defineConfig( {
	testDir: './test/e2e',
	// Sliders animate, resize and rebuild on breakpoint changes; a little
	// headroom beats a flaky suite.
	timeout: 45_000,
	expect: { timeout: 10_000 },

	// One worker by default. Every spec but rtl.spec.js only reads the
	// frontend or mutates the editor's in-memory state without saving, so
	// those are safe to fan out — CI does, passing --workers and
	// --fully-parallel on the command line for everything except that one
	// file. rtl.spec.js switches the site language for the duration of its
	// file, global state a concurrent worker would see mid-flight, so it
	// always runs alone regardless of what invoked it. This default keeps
	// local runs (a single file, `-g` for one case) simple and flake-free
	// without needing to know any of that.
	fullyParallel: false,
	workers: 1,

	forbidOnly: !! process.env.CI,
	retries: process.env.CI ? 1 : 0,

	reporter: process.env.CI
		? [ [ 'github' ], [ 'html', { open: 'never' } ] ]
		: [ [ 'list' ] ],

	use: {
		baseURL: BASE_URL,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},

	projects: [
		{
			name: 'chromium',
			use: { ...devices[ 'Desktop Chrome' ] },
		},
	],
} );
