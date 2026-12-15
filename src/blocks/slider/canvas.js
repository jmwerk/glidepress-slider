/**
 * The editor canvas as a slider: one screenful of slides at a time, with arrows,
 * dots and a bar that pages through the rest.
 *
 * Editor-only. Nothing here reaches save.js, so none of it is part of the markup
 * contract. Swiper stays out of the canvas (it would rewrite nodes React owns);
 * the track is a CSS grid shifted by `--gp-editor-offset`, laid out in
 * editor.scss, so paging needs no measuring.
 */

import { __, sprintf } from '@wordpress/i18n';
import { Button } from '@wordpress/components';

import { TIERS, tierAttribute } from './slider-type';

export const OVERLAY = 'glidepress/overlay';

/** Chevrons, shared with the sidebar's arrow preview. */
export const ARROW_PATHS = {
	prev: 'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z',
	next: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
};

// The frontend toggle's pause glyph (autoplay-control.js).
const PAUSE_PATH = 'M6 19h4V5H6v14zm8-14v14h4V5h-4z';

/**
 * The image a slide's thumbnail shows, as thumbnails.js picks it on the
 * frontend: the slide's first image, else its background.
 *
 * @param {Object} block A track item, with its inner blocks.
 * @return {string} Image URL, or '' for a slide with neither.
 */
export function thumbnailOf( block ) {
	const firstImage = ( blocks ) => {
		for ( const inner of blocks ?? [] ) {
			if ( inner.name === 'core/image' && inner.attributes.url ) {
				return inner.attributes.url;
			}
			const nested = firstImage( inner.innerBlocks );
			if ( nested ) {
				return nested;
			}
		}
		return '';
	};

	return (
		firstImage( block.innerBlocks ) ||
		block.attributes?.style?.background?.backgroundImage?.url ||
		''
	);
}

/**
 * The minimum height a device resolves to: its own, else the next smaller
 * device's, as the frontend's custom properties fall back.
 *
 * @param {Object} attributes Slider attributes.
 * @param {string} device     Mobile, Tablet or Desktop.
 * @return {string} A length, or '' for none.
 */
export function minHeightFor( attributes, device ) {
	return (
		TIERS
			.slice( 0, TIERS.indexOf( device ) + 1 )
			.map( ( tier ) => attributes[ tierAttribute( 'minHeight', tier ) ] )
			.filter( Boolean )
			.pop() ?? ''
	);
}

/**
 * CSS dimming the slides outside the screenful, as the frontend dims peeked
 * slides. Track items are counted past fixed content, which sits in the same
 * list but is not a slide.
 *
 * @param {string} scope   Selector for the slider's block wrapper.
 * @param {number} offset  First item on screen.
 * @param {number} perView Items on screen.
 * @return {string} A style sheet.
 */
export function peekStyle( scope, offset, perView ) {
	const item = `:not(.wp-block-${ OVERLAY.replace( '/', '-' ) })`;
	const list = `${ scope } > .glidepress-slider-editor__stage > .block-editor-inner-blocks > .block-editor-block-list__layout > .block-editor-block-list__block${ item }`;
	return `${ list }:is(:nth-child(-n+${ Math.max( 0, offset ) } of ${ item }), :nth-child(n+${
		offset + perView + 1
	} of ${ item })) { opacity: 0.7; }`;
}

/**
 * The slides wholly on screen when the slider centres its current one: the one
 * at `offset` and as many whole slides as fit either side of it.
 *
 * @param {number} offset  The centred slide.
 * @param {number} perView Slides per screenful.
 * @return {{first: number, count: number}} First slide wholly on screen, and how many are.
 */
export function centredScreenful( offset, perView ) {
	const side = Math.floor( ( perView - 1 ) / 2 );
	return { first: offset - side, count: ( side * 2 ) + 1 };
}

/**
 * The first track position the canvas shows: `current`, held back so the last
 * screenful is full rather than trailing empty space after the last slide.
 *
 * @param {number} current Requested position.
 * @param {number} count   Track items.
 * @param {number} perView Items per screenful.
 * @return {number} Position, from 0.
 */
export function canvasOffset( current, count, perView ) {
	const last = Math.max( 0, count - Math.max( 1, perView ) );
	return Math.min( Math.max( 0, current ), last );
}

/**
 * Where a step from `offset` lands, wrapping when the slider loops.
 *
 * @param {number}  offset  Current position.
 * @param {number}  step    +1 or -1.
 * @param {number}  count   Track items.
 * @param {number}  perView Items per screenful.
 * @param {boolean} loop    Whether to wrap past either end.
 * @return {number} New position.
 */
export function stepOffset( offset, step, count, perView, loop ) {
	const last = canvasOffset( Infinity, count, perView );
	const next = offset + step;
	if ( loop && last > 0 ) {
		if ( next > last ) {
			return 0;
		}
		if ( next < 0 ) {
			return last;
		}
	}
	return canvasOffset( next, count, perView );
}

/**
 * The slider's own child that holds the selected block, or null when the
 * selection is elsewhere (or is the slider itself).
 *
 * @param {string[]} chain    The selected block's parents, outermost first, then the block.
 * @param {string}   sliderId The slider's clientId.
 * @return {string|null} That child's clientId.
 */
export function selectedChildOf( chain, sliderId ) {
	const at = chain.indexOf( sliderId );
	return at === -1 ? null : chain[ at + 1 ] ?? null;
}

/**
 * Position that brings track item `index` into view, keeping `offset` when the
 * item is already on screen so selecting a visible slide never jolts the track.
 *
 * @param {number} index   Track item to show.
 * @param {number} offset  Current position.
 * @param {number} perView Items per screenful.
 * @return {number} Position.
 */
export function revealOffset( index, offset, perView ) {
	if ( index >= offset && index < offset + perView ) {
		return offset;
	}
	return index < offset ? index : index - perView + 1;
}

function Chevron( { direction } ) {
	return (
		<svg
			viewBox="0 0 24 24"
			xmlns="http://www.w3.org/2000/svg"
			aria-hidden="true"
			focusable="false"
		>
			<path d={ ARROW_PATHS[ direction ] } />
		</svg>
	);
}

/**
 * Previous / next over the canvas, drawn with the slider's own arrow styles.
 *
 * @param {Object}                      props
 * @param {boolean}                     props.canPrev Whether there is somewhere to go back to.
 * @param {boolean}                     props.canNext Whether there is somewhere to go on to.
 * @param {(direction: number) => void} props.onStep  Given -1 or +1.
 * @return {Element} The two buttons.
 */
export function CanvasArrows( { canPrev, canNext, onStep } ) {
	return (
		<>
			<button
				type="button"
				className="glidepress-slider-editor__arrow glidepress-slider-editor__arrow--prev"
				aria-label={ __( 'Previous slide', 'glidepress-slider' ) }
				disabled={ ! canPrev }
				onClick={ () => onStep( -1 ) }
			>
				<Chevron direction="prev" />
			</button>
			<button
				type="button"
				className="glidepress-slider-editor__arrow glidepress-slider-editor__arrow--next"
				aria-label={ __( 'Next slide', 'glidepress-slider' ) }
				disabled={ ! canNext }
				onClick={ () => onStep( 1 ) }
			>
				<Chevron direction="next" />
			</button>
		</>
	);
}

/**
 * One dot per position the track can stop at.
 *
 * @param {Object}                     props
 * @param {number}                     props.positions How many positions there are.
 * @param {number}                     props.offset    The current one.
 * @param {(position: number) => void} props.onGo      Given a position.
 * @return {Element|null} The dots, or nothing for a single position.
 */
export function CanvasDots( { positions, offset, onGo } ) {
	if ( positions < 2 ) {
		return null;
	}
	return (
		<div
			className="glidepress-slider-editor__dots"
			role="group"
			aria-label={ __( 'Slide positions', 'glidepress-slider' ) }
		>
			{ Array.from( { length: positions }, ( _, i ) => (
				<button
					key={ i }
					type="button"
					className="glidepress-slider-editor__dot"
					aria-label={ sprintf(
						/* translators: %d: slide number */
						__( 'Show slide %d', 'glidepress-slider' ),
						i + 1,
					) }
					aria-current={ i === offset ? 'true' : undefined }
					onClick={ () => onGo( i ) }
				/>
			) ) }
		</div>
	);
}

/**
 * The position indicator as it publishes: dots, "2 / 5" or a progress bar.
 *
 * @param {Object}                     props
 * @param {string}                     props.type      bullets, fraction or progressbar.
 * @param {number}                     props.positions How many positions there are.
 * @param {number}                     props.offset    The current one.
 * @param {(position: number) => void} props.onGo      Given a position.
 * @return {Element|null} The indicator.
 */
export function CanvasPagination( { type, positions, offset, onGo } ) {
	if ( type === 'fraction' ) {
		return (
			<div
				className="glidepress-slider-editor__pagination glidepress-slider-editor__pagination--fraction"
				aria-hidden="true"
			>
				<span className="glidepress-slider-editor__pagination-current">
					{ offset + 1 }
				</span>
				{ ` / ${ Math.max( positions, 1 ) }` }
			</div>
		);
	}
	if ( type === 'progressbar' ) {
		return (
			<div
				className="glidepress-slider-editor__pagination glidepress-slider-editor__pagination--progressbar"
				aria-hidden="true"
			>
				<span
					className="glidepress-slider-editor__pagination-fill"
					style={ {
						transform: `scaleX(${ ( offset + 1 ) / Math.max( positions, 1 ) })`,
					} }
				/>
			</div>
		);
	}
	return (
		<div className="glidepress-slider-editor__pagination">
			<CanvasDots positions={ positions } offset={ offset } onGo={ onGo } />
		</div>
	);
}

/**
 * The autoplay pause button, drawn where it publishes. Decorative here: the
 * canvas never plays.
 *
 * @return {Element} The button's look.
 */
export function CanvasPause() {
	return (
		<span className="glidepress-slider-editor__pause" aria-hidden="true">
			<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" focusable="false">
				<path d={ PAUSE_PATH } />
			</svg>
		</span>
	);
}

/**
 * The autoplay countdown bar, drawn empty where it publishes: the canvas never plays.
 *
 * @return {Element} The bar's look.
 */
export function CanvasCountdown() {
	return <span className="glidepress-slider-editor__countdown" aria-hidden="true" />;
}

/**
 * The thumbnail strip, built from the track as the frontend builds it.
 *
 * @param {Object}                  props
 * @param {Object[]}                props.track  Track items.
 * @param {number}                  props.offset First item on screen.
 * @param {(index: number) => void} props.onGo   Given a track index.
 * @return {Element} The strip.
 */
export function CanvasThumbs( { track, offset, onGo } ) {
	return (
		<div
			className="glidepress-slider-editor__thumbs"
			role="group"
			aria-label={ __( 'Slide thumbnails', 'glidepress-slider' ) }
		>
			{ track.map( ( block, i ) => {
				const url = thumbnailOf( block );
				return (
					<button
						key={ block.clientId }
						type="button"
						className="glidepress-slider-editor__thumb"
						aria-label={ sprintf(
							/* translators: %d: slide number */
							__( 'Show slide %d', 'glidepress-slider' ),
							i + 1,
						) }
						aria-current={ i === offset ? 'true' : undefined }
						onClick={ () => onGo( i ) }
					>
						{ url ? <img src={ url } alt="" /> : i + 1 }
					</button>
				);
			} ) }
		</div>
	);
}

/**
 * Where the canvas is, and the actions that add to it.
 *
 * @param {Object}                      props
 * @param {number}                      props.offset       First item on screen, from 0.
 * @param {number}                      props.count        Track items.
 * @param {number}                      props.perView      Items per screenful.
 * @param {boolean}                     [props.centered]   Whether `offset` is the slide in the middle.
 * @param {boolean}                     props.showAll      Whether every slide is laid out at once.
 * @param {boolean}                     props.hasOverlay   Whether the slider has fixed content yet.
 * @param {() => void}                  props.onAddSlide   Adds a slide after the ones on screen.
 * @param {() => void}                  props.onAddOverlay Adds fixed content.
 * @param {(showAll: boolean) => void}  props.onShowAll    Given the new showAll value.
 * @param {(direction: number) => void} [props.onStep]     Given -1 or +1; paging works here even
 *                                                         when the slider publishes no arrows.
 * @param {boolean}                     [props.canPrev]    Whether there is somewhere to go back to.
 * @param {boolean}                     [props.canNext]    Whether there is somewhere to go on to.
 * @return {Element} The bar.
 */
export function EditorBar( {
	offset,
	count,
	perView,
	centered = false,
	showAll,
	hasOverlay,
	onAddSlide,
	onAddOverlay,
	onShowAll,
	onStep,
	canPrev,
	canNext,
} ) {
	const screenful = centered
		? centredScreenful( offset, perView )
		: { first: offset, count: perView };
	const first = Math.max( 0, screenful.first );
	const last = Math.min( count, screenful.first + screenful.count );
	let position = sprintf(
		/* translators: %d: number of slides */
		__( '%d slides', 'glidepress-slider' ),
		count,
	);
	if ( ! showAll && count > 0 ) {
		position =
			last - first > 1
				? sprintf(
					/* translators: 1: first slide on screen, 2: last slide on screen, 3: number of slides */
					__( 'Slides %1$d–%2$d of %3$d', 'glidepress-slider' ),
					first + 1,
					last,
					count,
				)
				: sprintf(
					/* translators: 1: slide on screen, 2: number of slides */
					__( 'Slide %1$d of %2$d', 'glidepress-slider' ),
					first + 1,
					count,
				);
	}

	return (
		<div className="glidepress-slider-editor__bar">
			{ onStep && ! showAll && count > ( centered ? 1 : perView ) && (
				<span className="glidepress-slider-editor__paging">
					<Button
						size="compact"
						icon={ <Chevron direction="prev" /> }
						label={ __( 'Show earlier slides', 'glidepress-slider' ) }
						disabled={ ! canPrev }
						accessibleWhenDisabled
						onClick={ () => onStep( -1 ) }
					/>
					<Button
						size="compact"
						icon={ <Chevron direction="next" /> }
						label={ __( 'Show later slides', 'glidepress-slider' ) }
						disabled={ ! canNext }
						accessibleWhenDisabled
						onClick={ () => onStep( 1 ) }
					/>
				</span>
			) }
			<span className="glidepress-slider-editor__position" aria-live="polite">
				{ position }
			</span>
			<Button
				size="compact"
				variant="secondary"
				icon="plus-alt2"
				onClick={ onAddSlide }
			>
				{ __( 'Slide', 'glidepress-slider' ) }
			</Button>
			{ ! hasOverlay && (
				<Button
					size="compact"
					variant="tertiary"
					onClick={ onAddOverlay }
					label={ __(
						'Add content that stays put over every slide',
						'glidepress-slider',
					) }
					showTooltip
				>
					{ __( 'Fixed content', 'glidepress-slider' ) }
				</Button>
			) }
			<Button
				size="compact"
				variant="tertiary"
				isPressed={ showAll }
				onClick={ () => onShowAll( ! showAll ) }
				className="glidepress-slider-editor__show-all"
			>
				{ __( 'Show all slides', 'glidepress-slider' ) }
			</Button>
		</div>
	);
}
