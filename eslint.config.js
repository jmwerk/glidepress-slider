/**
 * ESLint flat config.
 *
 * Replaces `.eslintrc.json`. ESLint 10 — which arrives with `@wordpress/scripts`
 * 33 — dropped eslintrc support entirely, and it does so quietly: the old file
 * is ignored rather than rejected. Left unmigrated, `bin/` and `tools/` would
 * start being linted despite their ignore entries, and the Playwright specs
 * would lose the globals their `page.evaluate()` callbacks depend on, while
 * `lint-js` fell back to `@wordpress/scripts`' own default config.
 *
 * The WordPress ESLint plugin now ships flat configs directly, so each section
 * below is the flat equivalent of the eslintrc block it replaces.
 */

const globals = require( 'globals' );
const wpPlugin = require( '@wordpress/eslint-plugin' );
const jestPlugin = require( 'eslint-plugin-jest' );

module.exports = [
	// Was: ignorePatterns. `**/` rather than the old leading-slash form because
	// flat config resolves globs against the config file's directory.
	{
		ignores: [
			'**/build/**',
			'**/node_modules/**',
			'**/vendor/**',
			// Node tooling: release, packaging and the kitchen-sink generator.
			// Written for Node rather than the browser, and never bundled.
			'bin/**',
			'tools/**',
			// The website's build script and its output.
			'site/**',
			// Generated output.
			'coverage/**',
			'test-results/**',
			'playwright-report/**',
			'**/*.spec.js-snapshots/**',
		],
	},

	// Was: extends recommended-with-formatting. "with-formatting" keeps ESLint's
	// own formatting rules rather than handing formatting to Prettier, which is
	// how this codebase has always been formatted.
	...wpPlugin.configs[ 'recommended-with-formatting' ],

	// Was: parserOptions.babelOptions.configFile. The source uses JSX and needs
	// the project's Babel config to parse.
	{
		languageOptions: {
			parserOptions: {
				babelOptions: {
					configFile: './.babelrc',
				},
			},
		},
	},

	// Was: settings["import/resolver"]. Block entry points import their SCSS
	// (`import './editor.scss'`), which the import plugin cannot resolve unless
	// the extension is registered.
	{
		settings: {
			'import/resolver': {
				node: {
					extensions: [ '.js', '.jsx', '.mjs', '.json', '.scss' ],
				},
			},
		},
	},

	// Was: the test-unit override. Jest globals for the block validity suite
	// and the helper modules beside it. The plugin's `test-unit` preset targets
	// Vitest since @wordpress/eslint-plugin 27, so Jest's own preset is used.
	{
		...jestPlugin.configs[ 'flat/recommended' ],
		files: [ '**/test/**/*.js', '**/*.test.js' ],
	},

	// Was: the hand-rolled test/e2e override, which enabled browser and node
	// environments together and switched off the Jest rules that misfire on
	// Playwright. The plugin now ships a preset for exactly this, so the
	// hand-rolled rule list goes away.
	//
	// Ordered after the Jest config because `**/test/**/*.js` also matches these
	// files, and the later config wins.
	...wpPlugin.configs[ 'test-playwright' ].map( ( config ) => ( {
		...config,
		files: [ 'test/e2e/**/*.js' ],
	} ) ),

	{
		files: [ 'test/e2e/**/*.js' ],
		languageOptions: {
			// A Playwright spec runs in Node, but its `page.evaluate()`
			// callbacks are serialised and executed in the browser, so browser
			// globals are legitimate in the same file.
			globals: { ...globals.browser },
		},
		rules: {
			// This suite waits on things with no event to await: CSS
			// transitions, Swiper's rAF-coalesced measurement, and the
			// destroy/rebuild it performs when the viewport crosses a
			// breakpoint. Where an observable signal exists the specs poll for
			// it with `expect.poll`; the remaining waits are settle time, which
			// is what this rule exists to discourage and what this suite
			// genuinely needs.
			'playwright/no-wait-for-timeout': 'off',

			// The sweep in navigation.spec.js decides per slider whether it is
			// eligible (keyboard on, no autoplay, more than one slide) by
			// reading each slider's own Swiper params, so that adding a fixture
			// extends the test for free. That branching is the design.
			'playwright/no-conditional-in-test': 'off',

			// visual.spec.js skips a screenshot when no baseline exists for the
			// current platform, so a machine that has never generated one does
			// not fail over it. Deliberate, and explained at the call site.
			'playwright/no-skipped-test': 'off',

			// Some specs assert through a helper (expectNoHorizontalOverflow),
			// which the rule cannot see into.
			'playwright/expect-expect': [
				'warn',
				{
					assertFunctionNames: [
						'expectNoHorizontalOverflow',
						'waitForSlidersReady',
					],
				},
			],
		},
	},

	{
		// Config files legitimately reach for build-time packages that arrive
		// through @wordpress/scripts rather than being declared directly.
		files: [ '*.config.js', 'jest.config.js' ],
		rules: {
			'import/no-extraneous-dependencies': 'off',
		},
	},

];
