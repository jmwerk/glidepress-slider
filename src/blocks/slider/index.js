import {
	createBlock,
	createBlocksFromInnerBlocksTemplate,
	registerBlockType,
} from '@wordpress/blocks';
import './editor.scss';
import metadata from './block.json';
import Edit from './edit';
import Save from './save';

/**
 * core/image attributes worth carrying across a conversion: the image itself
 * and its link settings. Everything else (alignment, sizing, styles) is left
 * to the block's own defaults on the other side.
 */
const IMAGE_ATTRIBUTES = [
	'id',
	'url',
	'alt',
	'caption',
	'sizeSlug',
	'href',
	'linkClass',
	'linkDestination',
	'linkTarget',
	'rel',
];

/**
 * Copy only the image attributes we preserve across a conversion.
 *
 * @param {Object} attributes Source core/image attributes.
 * @return {Object} The subset listed in IMAGE_ATTRIBUTES that is present.
 */
function pickImageAttributes( attributes = {} ) {
	return IMAGE_ATTRIBUTES.reduce( ( picked, key ) => {
		if ( attributes[ key ] !== undefined ) {
			picked[ key ] = attributes[ key ];
		}
		return picked;
	}, {} );
}

/**
 * Sensible slider defaults for a set of converted images. With three or more
 * images the slider shows a growing number per view up the breakpoints;
 * otherwise it shows one across the board.
 *
 * @param {number} imageCount Number of images being converted.
 * @return {Object} Slider block attributes.
 */
function sliderDefaults( imageCount ) {
	const multiUp = imageCount >= 3;
	return {
		effect: 'slide',
		slidesPerViewMobile: 1,
		slidesPerViewTablet: multiUp ? 2 : 1,
		slidesPerViewDesktop: multiUp ? 3 : 1,
	};
}

/**
 * Wrap a single image in a slide.
 *
 * @param {Object} imageAttributes core/image attributes to preserve.
 * @return {Object} A glidepress/slide block containing the image.
 */
function slideFromImage( imageAttributes ) {
	return createBlock(
		'glidepress/slide',
		{},
		createBlocksFromInnerBlocksTemplate( [
			[ 'core/image', pickImageAttributes( imageAttributes ) ],
		] )
	);
}

/**
 * Build a slider from a list of image attributes, one slide per image.
 *
 * @param {Object[]} imageAttributesList core/image attributes, in order.
 * @return {Object} A glidepress/slider block.
 */
function sliderFromImages( imageAttributesList ) {
	return createBlock(
		'glidepress/slider',
		sliderDefaults( imageAttributesList.length ),
		imageAttributesList.map( slideFromImage )
	);
}

/**
 * 2.6.0 made 'inset' the default arrow placement. A slider saved before that
 * stored no placement at all — the old default, 'overlay', emitted nothing — so
 * it now parses as 'inset' and the current save gives it an arrows-inset class
 * its stored markup does not carry, which reads as an invalid block.
 *
 * Parsing those posts against the old default restores the match, and the block
 * loads with 'overlay' set explicitly, so it keeps rendering as it always has
 * and the editor writes that placement out on the next save. Nothing about the
 * markup changed, only which value fills the gap when the attribute is absent —
 * so the current save doubles as the deprecated one.
 */
const deprecated = [
	{
		attributes: {
			...metadata.attributes,
			arrowPlacement: {
				...metadata.attributes.arrowPlacement,
				default: 'overlay',
			},
		},
		supports: metadata.supports,
		save: Save,
	},
];

registerBlockType( metadata.name, {
	edit: Edit,
	save: Save,
	deprecated,
	transforms: {
		from: [
			{
				type: 'block',
				blocks: [ 'core/gallery' ],
				transform: ( attributes, innerBlocks ) =>
					sliderFromImages(
						innerBlocks
							.filter(
								( block ) => block.name === 'core/image'
							)
							.map( ( block ) => block.attributes )
					),
			},
			{
				type: 'block',
				blocks: [ 'core/image' ],
				isMultiBlock: true,
				transform: ( attributesList ) =>
					sliderFromImages( attributesList ),
			},
		],
		to: [
			{
				type: 'block',
				blocks: [ 'core/gallery' ],
				transform: ( attributes, innerBlocks ) => {
					const images = innerBlocks
						.map( ( slide ) =>
							slide.innerBlocks.find(
								( block ) => block.name === 'core/image'
							)
						)
						// Drop slides that hold no image.
						.filter( Boolean )
						.map( ( image ) =>
							createBlock(
								'core/image',
								pickImageAttributes( image.attributes )
							)
						);
					return createBlock( 'core/gallery', {}, images );
				},
			},
		],
	},
} );
