/**
 * Loads individual core blocks.
 *
 * Two things make this less direct than it looks:
 *
 * - The package root cannot be imported. `@wordpress/block-library`'s index
 *   pulls in every block in the library, and the first one that reaches for an
 *   editor-only dependency (core/accordion, via core-data and `@wordpress/sync`)
 *   takes the whole import down.
 * - The per-block files are not in the package's `exports` map, which only
 *   publishes `./build-module/*`. Requiring the CommonJS build by absolute path
 *   sidesteps that, and — unlike the ESM build — keeps everything in one module
 *   graph, so the blocks register into the same registry the callers use rather
 *   than a second copy of it.
 *
 * These are the real core blocks, not stubs, so markup generated from them
 * matches what core itself saves. A stub whose output drifted would make every
 * heading and paragraph on the seeded kitchen-sink page show as invalid.
 */

const path = require( 'path' );

// Loaded at import, not lazily inside beforeAll: block-editor's CommonJS build has an import
// cycle that warns `memo: … received: undefined` on first load, and jest-console fails a test
// for a console.error during its hooks but not for one while the test file is being imported.
require( '@wordpress/block-editor' );

const PACKAGE_ROOT = path.dirname(
	require.resolve( '@wordpress/block-library/package.json' ),
);

/**
 * @param {string} name Unprefixed block name, e.g. 'paragraph'.
 * @return {{metadata: Object, settings: Object}} The block's registration pair.
 */
function loadCoreBlock( name ) {
	const { metadata, settings } = require(
		path.join( PACKAGE_ROOT, 'build', name, 'index.cjs' ),
	);

	return { metadata, settings };
}

module.exports = { loadCoreBlock };
