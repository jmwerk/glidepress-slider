/**
 * The canvas: the block wrapper's classes and layout properties, and the stage,
 * which is the slides plus the controls the published slider has on the
 * previewed device. The paging maths is canvas.js; this file wires it into the block.
 */
import { InnerBlocks, useBlockProps } from '@wordpress/block-editor';
import { useMemo } from '@wordpress/element';

import {
	CanvasArrows,
	CanvasPagination,
	CanvasCountdown,
	CanvasPause,
	CanvasThumbs,
	EditorBar,
	canvasOffset,
	centredScreenful,
	minHeightFor,
	peekStyle,
} from './canvas';
import { frameCss } from './frame';
import { isTicker } from './panels/conditions';
import { onTier } from './slider-type';

const ALLOWED_BLOCKS = [
	'glidepress/slide',
	'glidepress/query',
	'glidepress/overlay',
];

const TEMPLATE = [
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
];

/**
 * The block wrapper's props, and what the canvas draws on the previewed device.
 *
 * @param {Object}   canvas
 * @param {Object}   canvas.attributes      The slider's attributes.
 * @param {string}   canvas.device          Previewed device tier.
 * @param {Object[]} canvas.track           The slides, without fixed content.
 * @param {number}   canvas.offset          First slide on the canvas.
 * @param {number}   canvas.perView         Slides on the canvas.
 * @param {number}   canvas.perViewGap      Gap between them, in px.
 * @param {boolean}  canvas.isPreviewing    Whether the live preview runs instead.
 * @param {boolean}  canvas.showAll         Whether every slide shows, in a grid.
 * @param {boolean}  canvas.showPlaceholder Whether the placeholder covers it.
 * @param {boolean}  canvas.centered        Whether the current slide sits in the middle.
 * @return {Object} blockProps, plus the flags CanvasStage draws from.
 */
export function useCanvas( {
	attributes,
	device,
	track,
	offset,
	perView,
	perViewGap,
	isPreviewing,
	showAll,
	showPlaceholder,
	centered = false,
} ) {
	const {
		effect,
		arrows,
		arrowPlacement,
		pagination,
		paginationType,
		paginationPlacement,
		equalHeight,
		arrowColor,
		arrowBackground,
		arrowBorderRadius,
		arrowSize,
		paginationColor,
		paginationColorInactive,
		paginationSize,
	} = attributes;

	const minHeight = minHeightFor( attributes, device );
	const isVertical = Boolean( attributes.vertical ) && effect === 'slide' && ! isTicker( attributes );

	const cssVars = useMemo(
		() => ( {
			'--arrow-color': arrowColor,
			'--arrow-bg': arrowBackground,
			'--arrow-radius': `${ arrowBorderRadius }%`,
			'--arrow-size': `${ arrowSize }px`,
			'--pagination-color': paginationColor,
			'--pagination-color-inactive': paginationColorInactive,
			'--pagination-size': `${ paginationSize }px`,
			'--thumb-size': `${ attributes.thumbnailSize }px`,
			'--gp-editor-min-height': minHeight || undefined,
			// Each slide's height when stacked, as style-index.scss sets it.
			'--gp-editor-slide-height': isVertical ? minHeight || '480px' : undefined,
			'--gp-editor-per-view': perView,
			'--gp-editor-gap': `${ perViewGap }px`,
			'--gp-editor-count': Math.max( track.length, 1 ),
			'--gp-editor-offset': offset,
			// Centred, the track sits back by half a screenful less the one slide.
			'--gp-editor-center': centered ? ( perView - 1 ) / 2 : undefined,
			// Grid lines count from 1; centred, the fixed content starts at the
			// first whole slide on screen.
			'--gp-editor-overlay-start':
				Math.max( 0, centered ? centredScreenful( offset, perView ).first : offset ) + 1,
		} ),
		[
			arrowColor,
			arrowBackground,
			arrowBorderRadius,
			arrowSize,
			paginationColor,
			paginationColorInactive,
			paginationSize,
			attributes.thumbnailSize,
			minHeight,
			isVertical,
			perView,
			perViewGap,
			track.length,
			offset,
			centered,
		],
	);

	const isCarousel = ! showAll && ! isPreviewing && ! showPlaceholder;

	// The arrows as the previewed device publishes them: their placement decides
	// where the canvas arrows sit and what room the slides give up, as save.js
	// and style-index.scss do. Where the slider has none, the canvas still needs
	// a way to page, so its arrows fall back to sitting over the slide edges.
	const arrowsShown =
		arrows && ! isTicker( attributes ) && ! onTier( attributes, 'hideArrows', device );
	// Everything else the canvas draws, drawn only where the published slider has it.
	const paginationShown =
		pagination && ! isTicker( attributes ) && ! onTier( attributes, 'hidePagination', device );
	const paginationBelow =
		paginationPlacement === 'below' && paginationType !== 'progressbar';
	const pauseShown =
		( isTicker( attributes ) || attributes.autoplay ) &&
		attributes.autoplayShowPauseButton;
	const countdownShown =
		attributes.autoplay && attributes.autoplayCountdown && ! isTicker( attributes );
	const isPeeking = attributes.overflow && effect === 'slide' && ! isVertical;

	const blockProps = useBlockProps( {
		// Mirrors save.js, which keys the frontend classes off `equalHeight`
		// and `paginationPlacement`, so the canvas and the published page
		// always agree.
		className: [
			'glidepress-slider-editor',
			isPreviewing && 'glidepress-slider-editor--previewing',
			isCarousel && 'glidepress-slider-editor--carousel',
			showAll && ! isPreviewing && 'glidepress-slider-editor--all',
			arrowsShown &&
				`glidepress-slider-editor--arrows-${ arrowPlacement }`,
			equalHeight && 'glidepress-slider-editor--equal-height',
			paginationPlacement === 'below' &&
				'glidepress-slider-editor--pagination-below',
			isPeeking && 'glidepress-slider-editor--overflow',
			isVertical && 'glidepress-slider-editor--vertical',
			pauseShown && 'glidepress-slider-editor--has-pause',
			attributes.thumbnails && 'glidepress-slider-editor--thumbnails',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: cssVars,
	} );

	return {
		blockProps,
		isCarousel,
		arrowsShown,
		paginationShown,
		paginationBelow,
		pauseShown,
		countdownShown,
		isPeeking,
		centered,
	};
}

/**
 * Takes the first click while neither the slider nor anything in it is
 * selected, so it selects the slider rather than whatever block sits under the
 * pointer.
 *
 * @param {Object}     props
 * @param {() => void} props.onSelect Selects the slider.
 * @return {Element} The shield.
 */
export function CanvasShield( { onSelect } ) {
	return (
		<div
			className="glidepress-slider-editor__shield"
			aria-hidden="true"
			onMouseDown={ ( event ) => {
				event.preventDefault();
				onSelect();
			} }
		/>
	);
}

/**
 * The slides and the canvas controls, then the editor bar.
 *
 * @param {Object}                     props
 * @param {string}                     props.clientId        The slider.
 * @param {Object}                     props.canvas          From useCanvas().
 * @param {Object}                     props.attributes      The slider's attributes.
 * @param {Object[]}                   props.track           The slides, without fixed content.
 * @param {number}                     props.perView         Slides on the canvas.
 * @param {Object}                     props.paging          From useCanvasPaging().
 * @param {boolean}                    props.showPlaceholder Whether the placeholder covers it.
 * @param {boolean}                    props.showAll         Whether every slide shows, in a grid.
 * @param {boolean}                    props.hasOverlay      Whether fixed content exists.
 * @param {() => void}                 props.onAddSlide      Adds a slide after the ones on screen.
 * @param {() => void}                 props.onAddOverlay    Adds fixed content.
 * @param {(showAll: boolean) => void} props.onShowAll       Turns the grid of every slide on or off.
 * @return {Element} The stage.
 */
export function CanvasStage( {
	clientId,
	canvas,
	attributes,
	track,
	perView,
	paging,
	showPlaceholder,
	showAll,
	hasOverlay,
	onAddSlide,
	onAddOverlay,
	onShowAll,
} ) {
	const {
		isCarousel,
		arrowsShown,
		paginationShown,
		paginationBelow,
		pauseShown,
		countdownShown,
		isPeeking,
		centered,
	} = canvas;
	// Centred, every slide is a position of its own.
	const pagingPerView = centered ? 1 : perView;
	const screenful = centered
		? centredScreenful( paging.offset, perView )
		: { first: paging.offset, count: perView };
	const { offset, positions, goTo, step, canPrev, canNext } = paging;
	const { paginationType } = attributes;
	// The block list stands in for the published viewport, which carries the frame.
	const frame = frameCss(
		attributes,
		`#block-${ clientId } > .glidepress-slider-editor__stage > .block-editor-inner-blocks`,
	);

	return (
		<>
			{ /* Mounted under the placeholder too, hidden: its
			     template is what creates the starter slides the
			     placeholder replaces. */ }
			<div
				className="glidepress-slider-editor__stage"
				hidden={ showPlaceholder }
			>
				<InnerBlocks
					allowedBlocks={ ALLOWED_BLOCKS }
					template={ TEMPLATE }
					orientation="horizontal"
					renderAppender={ isCarousel ? false : undefined }
				/>
				{ isCarousel && arrowsShown && positions > 1 && (
					<CanvasArrows
						canPrev={ canPrev }
						canNext={ canNext }
						onStep={ step }
					/>
				) }
				{ isCarousel && paginationShown && ! paginationBelow && (
					<CanvasPagination
						type={ paginationType }
						positions={ positions }
						offset={ offset }
						onGo={ goTo }
					/>
				) }
				{ isCarousel && pauseShown && <CanvasPause /> }
				{ isCarousel && countdownShown && <CanvasCountdown /> }
				{ isCarousel && attributes.thumbnails && (
					<CanvasThumbs
						track={ track }
						offset={ offset }
						onGo={ ( index ) =>
							goTo( canvasOffset( index, track.length, pagingPerView ) )
						}
					/>
				) }
			</div>
			{ isCarousel && paginationShown && paginationBelow && (
				<CanvasPagination
					type={ paginationType }
					positions={ positions }
					offset={ offset }
					onGo={ goTo }
				/>
			) }
			{ frame && <style>{ frame }</style> }
			{ isCarousel && isPeeking && (
				<style>
					{ peekStyle( `#block-${ clientId }`, screenful.first, screenful.count ) }
				</style>
			) }
			{ ! showPlaceholder && (
				<EditorBar
					offset={ offset }
					count={ track.length }
					perView={ perView }
					centered={ centered }
					showAll={ showAll }
					hasOverlay={ hasOverlay }
					onAddSlide={ onAddSlide }
					onAddOverlay={ onAddOverlay }
					onShowAll={ onShowAll }
					onStep={ isCarousel ? step : undefined }
					canPrev={ canPrev }
					canNext={ canNext }
				/>
			) }
		</>
	);
}
