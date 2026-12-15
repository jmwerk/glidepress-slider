/**
 * The Slides panel: the track as a list, acting only through block-editor actions.
 */
import { __, sprintf } from '@wordpress/i18n';

import SlidesPanel from '../slides-panel';
import { SLIDE_LAYOUTS } from '../slide-layouts';

/**
 * @param {Object}                           panel
 * @param {string}                           panel.clientId    The slider.
 * @param {Object[]}                         panel.innerBlocks The slider's children, fixed content included.
 * @param {Object[]}                         panel.track       The slides, without fixed content.
 * @param {number}                           panel.offset      First slide on the canvas.
 * @param {number}                           panel.perView     Slides on the canvas.
 * @param {?string}                          panel.selected    Selected track item.
 * @param {Object}                           panel.editor      core/block-editor actions.
 * @param {(layout?: string) => void}        panel.addSlide    Adds a slide, in a layout.
 * @param {(media: Object|Object[]) => void} panel.addImages   Adds a slide per image.
 * @return {Object} The panel.
 */
export function slidesPanel( {
	clientId,
	innerBlocks,
	track,
	offset,
	perView,
	selected,
	editor,
	addSlide,
	addImages,
} ) {
	return {
		key: 'slides',
		title: sprintf(
			/* translators: %d: number of slides */
			__( 'Slides (%d)', 'glidepress-slider' ),
			track.length,
		),
		slots: [],
		children: [
			<SlidesPanel
				key="slides"
				track={ track }
				offset={ offset }
				perView={ perView }
				selected={ selected }
				actions={ {
					select: ( id ) => editor.selectBlock( id ),
					moveUp: ( id ) => editor.moveBlocksUp( [ id ], clientId ),
					moveDown: ( id ) => editor.moveBlocksDown( [ id ], clientId ),
					// Track positions skip fixed content; the block list counts it.
					moveTo: ( id, index ) =>
						editor.moveBlocksToPosition(
							[ id ],
							clientId,
							clientId,
							innerBlocks.findIndex(
								( inner ) => inner.clientId === track[ index ].clientId,
							),
						),
					duplicate: ( id ) => editor.duplicateBlocks( [ id ] ),
					remove: ( id ) => editor.removeBlock( id, false ),
					add: addSlide,
					layouts: SLIDE_LAYOUTS,
					addImages,
				} }
			/>,
		],
	};
}
