/**
 * Cover blocks to slides: the Cover's image becomes the slide's background, its
 * blocks the slide's content.
 *
 * A video Cover is not offered the transform (a slide background is an image).
 * The Cover's dim overlay has no slide equivalent and is dropped; its content
 * position, minimum height and focal point carry over.
 */

import { createBlock } from '@wordpress/blocks';

/**
 * Whether every Cover in a selection can become a slide.
 *
 * @param {Object[]} list Cover attributes.
 * @return {boolean} Whether to offer the transform.
 */
export const coversMatch = ( list ) =>
	list.every( ( attributes ) => attributes.backgroundType !== 'video' );

/**
 * The slide attributes a Cover's own attributes translate to.
 *
 * @param {Object} cover Cover attributes.
 * @return {Object} Slide attributes.
 */
export function slideAttributesFromCover( cover = {} ) {
	const slide = {};
	const background = {};

	if ( cover.url && ! cover.useFeaturedImage ) {
		background.backgroundImage = {
			...( cover.id && { id: cover.id } ),
			url: cover.url,
			source: 'file',
		};
		if ( cover.focalPoint ) {
			const percent = ( value ) => `${ Math.round( value * 100 ) }%`;
			background.backgroundPosition = `${ percent( cover.focalPoint.x ) } ${ percent( cover.focalPoint.y ) }`;
		}
	}

	// Without an image, the Cover's overlay colour is the whole look.
	const color = {};
	if ( ! background.backgroundImage ) {
		if ( cover.overlayColor ) {
			slide.backgroundColor = cover.overlayColor;
		} else if ( cover.customOverlayColor ) {
			color.background = cover.customOverlayColor;
		}
		if ( cover.gradient ) {
			slide.gradient = cover.gradient;
		} else if ( cover.customGradient ) {
			color.gradient = cover.customGradient;
		}
	}

	const style = {
		...( Object.keys( background ).length && { background } ),
		...( Object.keys( color ).length && { color } ),
	};
	if ( Object.keys( style ).length ) {
		slide.style = style;
	}

	// A Cover's minimum height is the nearest thing a slide has to its fixed height.
	if ( cover.minHeight ) {
		slide.slideHeight = `${ cover.minHeight }${ cover.minHeightUnit || 'px' }`;
	}
	if ( cover.contentPosition ) {
		slide.contentPosition = cover.contentPosition;
	}

	return slide;
}

/**
 * One slide per Cover, in a slider.
 *
 * @param {Object[]}   covers      Cover attributes.
 * @param {Object[][]} innerBlocks Each Cover's blocks.
 * @return {Object} A slider block.
 */
export function sliderFromCovers( covers, innerBlocks ) {
	return createBlock(
		'glidepress/slider',
		// A new slider, so it starts with equal heights as an inserted one does (variations.js).
		{ equalHeight: true },
		covers.map( ( cover, i ) =>
			createBlock(
				'glidepress/slide',
				slideAttributesFromCover( cover ),
				innerBlocks[ i ]?.length
					? innerBlocks[ i ]
					: [ createBlock( 'core/paragraph' ) ],
			),
		),
	);
}
