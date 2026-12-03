/**
 * Block registration for the serialization tests.
 *
 * These tests exist to protect block validity: `save.js` output is the contract
 * every published post was parsed against, so the only useful test is one that
 * runs the *real* save components through the *real* parser. That means
 * registering the blocks exactly as WordPress does — from their block.json
 * metadata, with their deprecations and transforms — rather than a stand-in.
 *
 * The plugin's own `index.js` modules are imported for their side effect for
 * that reason: they carry the deprecation list and the gallery transforms, and
 * a hand-rolled registration here would be a second source of truth of exactly
 * the kind these tests exist to eliminate.
 */

import {
	getBlockTypes,
	registerBlockType,
	setDefaultBlockName,
	setGroupingBlockName,
	unregisterBlockType,
	unstable__bootstrapServerSideBlockDefinitions as bootstrapServerSideBlockDefinitions,
} from '@wordpress/blocks';

import sliderMetadata from '../../slider/block.json';
import slideMetadata from '../../slide/block.json';
import queryMetadata from '../../query/block.json';
import overlayMetadata from '../../overlay/block.json';
import { loadCoreBlock } from './core-blocks';

/**
 * Core blocks the fixtures and transforms actually use. See `core-blocks.js`
 * for why they are loaded one at a time.
 */
const CORE_BLOCKS = [ 'paragraph', 'heading', 'image', 'gallery', 'buttons', 'button' ];

/**
 * Register the GlidePress blocks plus the core blocks the fixtures rely on.
 *
 * Call from `beforeAll`. Pair with {@link unregisterAllBlocks} in `afterAll`.
 */
export function registerBlocks() {
	for ( const block of CORE_BLOCKS ) {
		const { metadata, settings } = loadCoreBlock( block );
		registerBlockType( metadata, settings );
	}

	// `parse()` consults both when it meets content that is not already wrapped
	// in a block comment, so they have to be set for inner blocks to round-trip
	// the way they do in the editor. registerCoreBlocks() would normally do it;
	// it is explicit here because only a subset of the library is registered.
	setDefaultBlockName( 'core/paragraph' );
	setGroupingBlockName( 'core/group' );

	// Both blocks call `registerBlockType( metadata.name, { … } )`, passing only
	// the name — title, attributes and supports come from PHP's
	// register_block_type() reading block.json and handing the definition to the
	// editor. Nothing does that here, so without this the blocks would register
	// with no attributes at all and every fixture would serialize empty.
	//
	// This is the same channel WordPress itself uses to deliver those
	// server-side definitions, so the blocks end up registered exactly as they
	// are in a real editor.
	bootstrapServerSideBlockDefinitions( {
		[ sliderMetadata.name ]: sliderMetadata,
		[ slideMetadata.name ]: slideMetadata,
		[ queryMetadata.name ]: queryMetadata,
		[ overlayMetadata.name ]: overlayMetadata,
	} );

	// Side-effect imports: each module calls registerBlockType at import time,
	// bringing its deprecations and transforms with it.
	require( '../../slider/index.js' );
	require( '../../slide/index.js' );
	require( '../../query/index.js' );
	require( '../../overlay/index.js' );
	require( '../../legacy/index.js' );
}

/**
 * Tear every registered block back down so suites cannot leak into each other.
 */
export function unregisterAllBlocks() {
	getBlockTypes().forEach( ( { name } ) => unregisterBlockType( name ) );
	setDefaultBlockName( undefined );
	setGroupingBlockName( undefined );
}
