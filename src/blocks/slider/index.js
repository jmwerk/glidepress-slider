import {
	createBlock,
	createBlocksFromInnerBlocksTemplate,
	registerBlockType,
} from '@wordpress/blocks';
import { __ } from '@wordpress/i18n';
import './editor.scss';
import metadata from './block.json';
import { coversMatch, sliderFromCovers } from './cover';
import Edit from './edit';
import { ksesStripped } from './kses-stripped';
import Save from './save';
import { VARIATIONS } from './variations';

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

function pickImageAttributes( attributes = {} ) {
	return IMAGE_ATTRIBUTES.reduce( ( picked, key ) => {
		if ( attributes[ key ] !== undefined ) {
			picked[ key ] = attributes[ key ];
		}
		return picked;
	}, {} );
}

function sliderDefaults( imageCount ) {
	const multiUp = imageCount >= 3;
	return {
		effect: 'slide',
		// A new slider, so it starts with equal heights as an inserted one does (variations.js).
		equalHeight: true,
		slidesPerViewMobile: 1,
		slidesPerViewTablet: multiUp ? 2 : 1,
		slidesPerViewDesktop: multiUp ? 3 : 1,
	};
}

function slideFromImage( imageAttributes ) {
	return createBlock(
		'glidepress/slide',
		{},
		createBlocksFromInnerBlocksTemplate( [
			[ 'core/image', pickImageAttributes( imageAttributes ) ],
		] ),
	);
}

function sliderFromImages( imageAttributesList ) {
	return createBlock(
		'glidepress/slider',
		sliderDefaults( imageAttributesList.length ),
		imageAttributesList.map( slideFromImage ),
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
const PRE_2_6_ATTRIBUTES = {
	...metadata.attributes,
	arrowPlacement: {
		...metadata.attributes.arrowPlacement,
		default: 'overlay',
	},
};

/**
 * The last two: the same saves as an author's kses pass used to leave them
 * (see kses-stripped.js), for sliders saved before includes/Kses.php.
 */
const deprecated = [
	{
		attributes: PRE_2_6_ATTRIBUTES,
		supports: metadata.supports,
		save: Save,
	},
	{
		attributes: metadata.attributes,
		supports: metadata.supports,
		save: ksesStripped( Save ),
	},
	{
		attributes: PRE_2_6_ATTRIBUTES,
		supports: metadata.supports,
		save: ksesStripped( Save ),
	},
];

/**
 * A finished-looking slide for the inserter's preview.
 *
 * @param {string} gradient Background.
 * @param {string} heading  Heading text.
 * @param {string} text     Paragraph text.
 * @return {Object} Block description.
 */
const exampleSlide = ( gradient, heading, text ) => ( {
	name: 'glidepress/slide',
	attributes: {
		style: { color: { gradient, text: '#ffffff' } },
		slideHeight: '260px',
		contentPosition: 'center center',
	},
	innerBlocks: [
		{
			name: 'core/heading',
			attributes: { content: heading, textAlign: 'center' },
		},
		{
			name: 'core/paragraph',
			attributes: { content: text, align: 'center' },
		},
	],
} );

const EXAMPLE = {
	innerBlocks: [
		exampleSlide(
			'linear-gradient(135deg, #2b1d6b 0%, #2f6fd6 100%)',
			__( 'Glide into view', 'glidepress-slider' ),
			__( 'Any blocks, on every slide.', 'glidepress-slider' ),
		),
		exampleSlide(
			'linear-gradient(135deg, #0f5b52 0%, #3bb39f 100%)',
			__( 'Second slide', 'glidepress-slider' ),
			__( 'Swipe, arrows or autoplay.', 'glidepress-slider' ),
		),
	],
};

registerBlockType( metadata.name, {
	edit: Edit,
	save: Save,
	deprecated,
	example: EXAMPLE,
	variations: VARIATIONS,
	transforms: {
		from: [
			{
				type: 'block',
				blocks: [ 'core/gallery' ],
				transform: ( attributes, innerBlocks ) =>
					sliderFromImages(
						innerBlocks
							.filter(
								( block ) => block.name === 'core/image',
							)
							.map( ( block ) => block.attributes ),
					),
			},
			{
				type: 'block',
				blocks: [ 'core/image' ],
				isMultiBlock: true,
				transform: ( attributesList ) =>
					sliderFromImages( attributesList ),
			},
			{
				type: 'block',
				blocks: [ 'core/cover' ],
				isMultiBlock: true,
				isMatch: coversMatch,
				transform: sliderFromCovers,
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
								( block ) => block.name === 'core/image',
							),
						)
						// Drop slides that hold no image.
						.filter( Boolean )
						.map( ( image ) =>
							createBlock(
								'core/image',
								pickImageAttributes( image.attributes ),
							),
						);
					return createBlock( 'core/gallery', {}, images );
				},
			},
		],
	},
} );
