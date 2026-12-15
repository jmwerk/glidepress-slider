/**
 * Turns a pattern definition (see `patterns.js`) into a real block tree.
 *
 * Shared by the generator and the tests so both build the same blocks from the
 * same data.
 *
 * Visible strings pass through `wrap`, which lets the generator swap in a
 * placeholder it can later replace with an `esc_html__()` call. The tests pass
 * the identity function and get plain text, so they validate the same structure
 * without the PHP.
 */

import { createBlock } from '@wordpress/blocks';

const DEFAULT_TEXT =
	'Replace this with whatever the slide should say. A slide accepts any blocks.';

/**
 * Slide-level keys that are attributes rather than content.
 *
 * @type {string[]}
 */
const SLIDE_ATTRIBUTES = [
	'slideHeight',
	'contentPosition',
	'contentSpacing',
	'hideOnMobile',
	'hideOnTablet',
	'hideOnDesktop',
];

/**
 * @param {Object} pattern The pattern definition.
 * @return {string} The file name its markup is written to.
 */
export function patternFileName( pattern ) {
	return `${ pattern.slug.replace( /^glidepress\//, '' ) }.php`;
}

/**
 * @param {Object}                   pattern A pattern definition.
 * @param {(text: string) => string} [wrap]  Applied to every visible string.
 * @return {Object} A glidepress/slider block.
 */
export function buildPattern( pattern, wrap = ( text ) => text ) {
	const slides = pattern.slides.map( ( slide ) => {
		const attributes = {};

		for ( const key of SLIDE_ATTRIBUTES ) {
			if ( slide[ key ] !== undefined ) {
				attributes[ key ] = slide[ key ];
			}
		}

		return createBlock( 'glidepress/slide', attributes, [
			createBlock( 'core/heading', {
				content: wrap( slide.title ),
				level: 3,
			} ),
			createBlock( 'core/paragraph', {
				content: wrap( slide.text ?? DEFAULT_TEXT ),
			} ),
		] );
	} );

	return createBlock(
		'glidepress/slider',
		{ ...pattern.attributes },
		slides,
	);
}
