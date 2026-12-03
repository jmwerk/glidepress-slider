#!/usr/bin/env node
/**
 * Generates the block markup for the "Slider Kitchen Sink" page that
 * `wp-env start` seeds into the local site — one slider per configuration the
 * block can be put into, so a change can be eyeballed against all of them at
 * once.
 *
 * The markup is produced by the blocks' own `save.js`, run through the same
 * `serialize()` the editor uses. Nothing here writes HTML by hand, so the page
 * cannot drift from what the blocks actually save, and the configurations are
 * the ones `src/blocks/test/support/fixtures.js` already round-trips under test.
 *
 * CommonJS, and `.cjs` rather than `.mjs`, because @babel/register hooks
 * `require` — that is what lets this script import the blocks' JSX sources
 * directly instead of the compiled bundle in build/.
 *
 * Usage: node bin/kitchen-sink.cjs  (prints post content to stdout)
 */

const { serialize } = require( './lib/block-env.cjs' );
const {
	buildKitchenSinkBlocks,
} = require( '../src/blocks/test/support/kitchen-sink-page.js' );

process.stdout.write( serialize( buildKitchenSinkBlocks() ) + '\n' );
