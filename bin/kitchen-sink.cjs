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

// @wordpress/babel-preset-default, not the root .babelrc's plain preset-react:
// it points the JSX runtime at @wordpress/element. Under the stock preset, JSX
// compiles to `React.createElement`, `save.js` never imports React, and the
// resulting ReferenceError is swallowed by the block serializer — every slider
// silently serializes as an empty self-closing block.
require( '@babel/register' ).default( {
	presets: [ '@wordpress/babel-preset-default' ],
	// The preset leaves ESM alone for webpack's benefit. Left that way, Node 24
	// would satisfy the `import`s through require-of-ESM and pull in the
	// packages' `build-module` builds — a second, separate block registry from
	// the CommonJS one this script registers into.
	plugins: [ '@babel/plugin-transform-modules-commonjs' ],
	// The blocks live outside bin/, so Babel's inferred root would miss them.
	rootMode: 'upward-optional',
	cwd: __dirname + '/..',
	only: [ __dirname + '/../src' ],
	// The root .babelrc would otherwise be merged in on top of the preset above.
	babelrc: false,
	configFile: false,
} );

// @wordpress/block-editor reads `window` at import time, so a DOM has to exist
// before anything below is required. Nothing here touches it — the save
// components render to a string — but the modules will not load without it.
const { JSDOM, VirtualConsole } = require( 'jsdom' );

// The editor packages ship stylesheets jsdom's CSS parser chokes on. Nothing
// here renders, so the warnings are pure noise on stderr — and this script's
// output is piped into wp-cli by bin/seed-kitchen-sink.mjs.
const virtualConsole = new VirtualConsole();

const { window: domWindow } = new JSDOM( '', {
	url: 'http://localhost/',
	virtualConsole,
} );

global.window = domWindow;
global.self = domWindow;

// Copy the whole window surface rather than a hand-picked list. The editor
// packages and their dependencies reach for browser globals at import time
// (MutationObserver, requestIdleCallback, CSS, …) and the set moves with every
// upgrade, so enumerating it would be a standing maintenance tax.
for ( const key of Object.getOwnPropertyNames( domWindow ) ) {
	if ( key in global || key.startsWith( '_' ) ) {
		continue;
	}

	const value = domWindow[ key ];
	global[ key ] = typeof value === 'function' ? value.bind( domWindow ) : value;
}

const {
	registerBlockType,
	serialize,
	setDefaultBlockName,
} = require( '@wordpress/blocks' );

const sliderMetadata = require( '../src/blocks/slider/block.json' );
const slideMetadata = require( '../src/blocks/slide/block.json' );
const SliderSave = require( '../src/blocks/slider/save' ).default;
const SlideSave = require( '../src/blocks/slide/save' ).default;
const overlayMetadata = require( '../src/blocks/overlay/block.json' );
const OverlaySave = require( '../src/blocks/overlay/save' ).default;

const {
	buildKitchenSinkBlocks,
} = require( '../src/blocks/test/support/kitchen-sink-page.js' );
const { loadCoreBlock } = require( '../src/blocks/test/support/core-blocks.js' );

/**
 * Register just enough to serialize.
 *
 * Only the save halves are needed, which is why `index.js` is deliberately not
 * imported: it pulls in `edit.js` and an SCSS import that mean nothing outside
 * webpack. The tests cover the full registration, including deprecations and
 * transforms; this script only has to render.
 */
function register() {
	for ( const block of [ 'paragraph', 'heading', 'image', 'buttons', 'button' ] ) {
		const { metadata, settings } = loadCoreBlock( block );
		registerBlockType( metadata, settings );
	}

	registerBlockType( sliderMetadata, { edit: () => null, save: SliderSave } );
	registerBlockType( slideMetadata, { edit: () => null, save: SlideSave } );
	registerBlockType( overlayMetadata, { edit: () => null, save: OverlaySave } );

	setDefaultBlockName( 'core/paragraph' );
}

register();
process.stdout.write( serialize( buildKitchenSinkBlocks() ) + '\n' );
