/**
 * Turns a fixture (see `fixtures.js`) into a real block tree.
 *
 * Shared by the serialization tests and `bin/kitchen-sink.mjs` so both produce
 * the same blocks from the same data, and neither hand-writes markup.
 */

import { createBlock } from '@wordpress/blocks';

const DEFAULT_TEXT = 'Slide content for the kitchen sink page.';

/**
 * Slide-level keys that are block attributes in their own right. Everything
 * else in a fixture slide describes its content or its block supports.
 *
 * @type {string[]}
 */
export const SLIDE_ATTRIBUTES = [
	'slideHeight',
	'matchBackgroundHeight',
	'backgroundAspectRatio',
	'contentPosition',
	'contentSpacing',
	'spaceContentEvenly',
	'hideOnMobile',
	'hideOnTablet',
	'hideOnDesktop',
	'dividerTop',
	'dividerBottom',
	'dividerColor',
	'linkUrl',
	'linkOpensInNewTab',
	'linkLabel',
	'autoplayDelay',
];

/**
 * Build the `style` attribute a slide carries via block supports.
 *
 * Every slide gets white text on a colour so the seeded page is legible, and
 * padding so the content position control has room to move things around.
 *
 * @param {Object} slide      Fixture slide.
 * @param {string} background Background colour for this slide's index.
 * @return {Object} The block's `style` attribute.
 */
function slideStyle( slide, background ) {
	return {
		color: { text: '#ffffff', ...( slide.gradient ? { gradient: slide.gradient } : { background } ) },
		spacing: {
			padding: {
				top: '3rem',
				right: '2rem',
				bottom: '3rem',
				left: '2rem',
			},
		},
		...( slide.backgroundImage && {
			background: { backgroundImage: slide.backgroundImage },
		} ),
	};
}

/**
 * @param {Object}                    slide         Fixture slide.
 * @param {number}                    index         Position within its slider.
 * @param {(index: number) => string} backgroundFor Maps an index to a background colour.
 * @return {Object} A glidepress/slide block.
 */
function buildSlide( slide, index, backgroundFor ) {
	const attributes = {};
	for ( const key of SLIDE_ATTRIBUTES ) {
		if ( slide[ key ] !== undefined ) {
			attributes[ key ] = slide[ key ];
		}
	}

	attributes.style = slideStyle( slide, backgroundFor( index ) );

	const inner = [
		createBlock( 'core/heading', { content: slide.title, level: 3 } ),
		createBlock( 'core/paragraph', {
			content: slide.text ?? DEFAULT_TEXT,
		} ),
		// `image`: a core/image block's attributes, such as an expand-on-click one.
		...( slide.image ? [ createBlock( 'core/image', slide.image ) ] : [] ),
	];

	// Nesting is limited to one level by the slide block's allowedBlocks gate,
	// so a nested fixture never carries slides that nest again.
	if ( slide.nested ) {
		inner.push( buildSlider( slide.nested, backgroundFor ) );
	}

	return createBlock( 'glidepress/slide', attributes, inner );
}

/**
 * @param {Object}                    fixture       A fixture, or a nested slider definition.
 * @param {(index: number) => string} backgroundFor Maps a slide index to a background colour.
 * @return {Object} A glidepress/slider block.
 */
export function buildSlider( fixture, backgroundFor ) {
	return createBlock(
		'glidepress/slider',
		{ ...fixture.attributes },
		[
			...fixture.slides.map( ( slide, index ) =>
				buildSlide( slide, index, backgroundFor ),
			),
			...( fixture.overlay ? [ buildOverlay( fixture.overlay ) ] : [] ),
		],
	);
}

/**
 * @param {Object} overlay Its `attributes`, `title` and optional `button` text.
 * @return {Object} A glidepress/overlay block.
 */
function buildOverlay( overlay ) {
	return createBlock( 'glidepress/overlay', { ...overlay.attributes }, [
		createBlock( 'core/heading', { content: overlay.title, level: 2 } ),
		...( overlay.button
			? [
				createBlock( 'core/buttons', {}, [
					createBlock( 'core/button', {
						text: overlay.button,
						url: '#overlay-button',
					} ),
				] ),
			]
			: [] ),
	] );
}
