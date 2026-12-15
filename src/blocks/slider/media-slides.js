/**
 * Slides made from images picked in the Media Library.
 */

import { createBlock } from '@wordpress/blocks';

/**
 * One slide per picked image, the image as its background and its caption, if
 * it has one, as its text.
 *
 * The image is set as the slide's background rather than placed in it, which
 * is what a hero or a photo slider wants and what Slides.php then draws with
 * srcset. Every slide holds a paragraph, empty or not, because a slide with no
 * inner blocks at all would be filled with the slide's default template. A file
 * picked twice still makes one slide.
 *
 * @param {Object|Object[]} media What MediaUpload's onSelect hands over.
 * @return {Object[]} Slide blocks, in the order picked.
 */
export function slidesFromMedia( media ) {
	const seen = new Set();

	return ( Array.isArray( media ) ? media : [ media ] )
		.filter( ( item ) => {
			if ( ! item?.url || ( item.type && item.type !== 'image' ) ) {
				return false;
			}
			const key = item.id ?? item.url;
			if ( seen.has( key ) ) {
				return false;
			}
			seen.add( key );
			return true;
		} )
		.map( ( item ) =>
			createBlock(
				'glidepress/slide',
				{
					style: {
						background: {
							backgroundImage: {
								...( item.id && { id: item.id } ),
								url: item.url,
								source: 'file',
								...( item.title && { title: item.title } ),
							},
						},
					},
					...( item.width &&
						item.height && {
						backgroundAspectRatio: `${ item.width } / ${ item.height }`,
					} ),
				},
				[
					createBlock( 'core/paragraph', {
						content: String( item.caption ?? '' ).trim(),
					} ),
				],
			),
		);
}

/**
 * The picked files that have no slide yet, each with the next file in the list
 * that has one: the slide to insert in front of, so slides keep the list's
 * order however the upload reports its files.
 *
 * @param {Object[]}                items  Picked files, in order, each with an attachment id.
 * @param {(id: number) => ?string} placed Given an id, the clientId of its live slide, or null.
 * @return {Array<{item: Object, before: (number|null)}>} Files to place.
 */
export function unplacedMedia( items, placed ) {
	return items.flatMap( ( item, i ) => {
		if ( placed( item.id ) ) {
			return [];
		}
		const next = items.slice( i + 1 ).find( ( later ) => placed( later.id ) );
		return [ { item, before: next ? next.id : null } ];
	} );
}
