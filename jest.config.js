/**
 * Jest configuration.
 *
 * `@wordpress/scripts` 36 switched `test-unit-js` to Vitest and stopped shipping its
 * Jest config, so this suite runs through `test-unit-jest` on the published
 * WordPress preset, as the scripts migration guide's "keep Jest" path describes.
 *
 * The serialization tests import the real `@wordpress/blocks` so they can
 * register the blocks and run save output through the actual parser. That drags
 * in `uuid`, which is ESM-only in every build it ships.
 *
 * Transforming it needs both halves below: the ignore pattern lets Babel see it
 * at all, and the explicit preset is what actually compiles it. The root
 * `.babelrc` cannot do that job — Babel restricts a file-relative config to its
 * own package, so it never applies to anything under node_modules.
 */

const presetConfig = require( '@wordpress/jest-preset-default/jest-preset' );

module.exports = {
	preset: '@wordpress/jest-preset-default',
	// Jest appends this to the preset's own globals setup rather than replacing it.
	setupFiles: [
		require.resolve( './src/blocks/test/support/setup-globals.js' ),
	],
	testPathIgnorePatterns: [
		...presetConfig.testPathIgnorePatterns,
		'<rootDir>/build/',
	],
	transform: {
		// `.cjs`/`.mjs` matter as much as `.js` here: the @wordpress packages
		// resolve to their `.cjs` builds, and the ESM-only leaves they require
		// (uuid, marked, …) ship `.mjs`.
		'\\.[cm]?[jt]sx?$': [
			'babel-jest',
			{ presets: [ '@wordpress/babel-preset-default' ] },
		],
	},
	// Nothing in node_modules can be skipped. @wordpress/blocks is CommonJS
	// itself but requires a chain of ESM-only packages that varies by version,
	// and they appear at nested node_modules paths that an exception pattern
	// cannot reliably target. Jest caches transforms, so this costs one slow run.
	transformIgnorePatterns: [],
};
