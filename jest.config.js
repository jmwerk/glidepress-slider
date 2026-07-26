/**
 * Jest configuration.
 *
 * The stock @wordpress/scripts unit config is enough for plain helper modules,
 * but the serialization tests import the real `@wordpress/blocks` so they can
 * register the blocks and run save output through the actual parser. That drags
 * in `uuid`, which is ESM-only in every build it ships.
 *
 * Transforming it needs both halves below: the ignore pattern lets Babel see it
 * at all, and the explicit transform is what actually compiles it. The root
 * `.babelrc` cannot do that job — Babel restricts a file-relative config to its
 * own package, so it never applies to anything under node_modules.
 */

const path = require( 'path' );

const defaultConfig = require( '@wordpress/scripts/config/jest-unit.config.js' );
const presetConfig = require( '@wordpress/jest-preset-default/jest-preset.js' );

module.exports = {
	...defaultConfig,
	// Appended, never replaced: setting `setupFiles` here would drop the
	// preset's own globals setup, which the @wordpress packages rely on.
	setupFiles: [
		...presetConfig.setupFiles,
		require.resolve( './src/blocks/test/support/setup-globals.js' ),
	],
	transform: {
		// `.cjs`/`.mjs` matter as much as `.js` here: the @wordpress packages
		// resolve to their `.cjs` builds, and the ESM-only leaves they require
		// (uuid, marked, …) ship `.mjs`.
		'\\.[cm]?[jt]sx?$': path.join(
			path.dirname( require.resolve( '@wordpress/scripts/package.json' ) ),
			'config',
			'babel-transform.js',
		),
	},
	// Nothing in node_modules can be skipped. @wordpress/blocks is CommonJS
	// itself but requires a chain of ESM-only packages that varies by version,
	// and they appear at nested node_modules paths that an exception pattern
	// cannot reliably target. Jest caches transforms, so this costs one slow run.
	transformIgnorePatterns: [],
};
