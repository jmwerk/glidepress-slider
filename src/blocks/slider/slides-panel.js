/**
 * Every slide at a glance, in the slider's sidebar: what each one shows, which
 * are on the canvas now, and the moves an author makes most — pick, reorder,
 * duplicate, remove and add. All of it acts on the block list, so it saves no
 * differently from doing the same thing on the canvas.
 */
import { __, sprintf } from '@wordpress/i18n';
import { Button, DropdownMenu } from '@wordpress/components';
import { MediaUpload, MediaUploadCheck } from '@wordpress/block-editor';
import { useState } from '@wordpress/element';

import { thumbnailOf } from './canvas';

const QUERY = 'glidepress/query';

/**
 * The words a slide starts with, for its row: its first heading or paragraph,
 * without markup.
 *
 * @param {Object} block A track item, with its inner blocks.
 * @return {string} Text, or ''.
 */
export function slideText( block ) {
	for ( const inner of block.innerBlocks ?? [] ) {
		const raw = inner.attributes?.content;
		if ( raw !== undefined && raw !== null ) {
			const text = String( raw?.text ?? raw )
				.replace( /<[^>]*>/g, '' )
				.replace( /\s+/g, ' ' )
				.trim();
			if ( text ) {
				return text;
			}
		}
		const nested = slideText( inner );
		if ( nested ) {
			return nested;
		}
	}
	return '';
}

/**
 * The swatch a slide without an image shows: its background colour.
 *
 * @param {Object} attributes Slide attributes.
 * @return {string|undefined} A CSS background.
 */
function swatchOf( attributes = {} ) {
	const { style = {}, backgroundColor, gradient } = attributes;
	return (
		style.color?.gradient ||
		style.color?.background ||
		( gradient && `var(--wp--preset--gradient--${ gradient })` ) ||
		( backgroundColor && `var(--wp--preset--color--${ backgroundColor })` ) ||
		undefined
	);
}

/**
 * @param {Object}   props
 * @param {Object[]} props.track    Track items, with inner blocks.
 * @param {number}   props.offset   First item on the canvas.
 * @param {number}   props.perView  Items on the canvas.
 * @param {?string}  props.selected The track item holding the selection.
 * @param {Object}   props.actions  select, moveUp, moveDown, duplicate, remove
 *                                  (each given a clientId), add, and addImages
 *                                  (given picked media).
 * @return {Element} The list.
 */
export default function SlidesPanel( {
	track,
	offset,
	perView,
	selected,
	actions,
} ) {
	// Drag a row onto another to put it there; the menu does the same by keyboard.
	const [ dragged, setDragged ] = useState( null );
	const [ over, setOver ] = useState( null );
	const endDrag = () => {
		setDragged( null );
		setOver( null );
	};

	return (
		<div className="glidepress-slides">
			{ track.length > 0 && (
				<ol className="glidepress-slides__list">
					{ track.map( ( block, i ) => {
						const isQuery = block.name === QUERY;
						const image = ! isQuery && thumbnailOf( block );
						const text = isQuery
							? __( 'One slide per post', 'glidepress-slider' )
							: slideText( block );
						const name = sprintf(
							/* translators: %d: slide number */
							__( 'Slide %d', 'glidepress-slider' ),
							i + 1,
						);
						const onScreen = i >= offset && i < offset + perView;

						return (
							<li
								key={ block.clientId }
								className={ [
									'glidepress-slides__item',
									onScreen && 'is-on-screen',
									selected === block.clientId && 'is-selected',
									dragged === block.clientId && 'is-dragged',
									over === i && dragged !== block.clientId && 'is-drop-target',
								]
									.filter( Boolean )
									.join( ' ' ) }
								draggable={ track.length > 1 }
								onDragStart={ ( event ) => {
									event.dataTransfer.effectAllowed = 'move';
									// Firefox starts no drag without data.
									event.dataTransfer.setData( 'text/plain', name );
									setDragged( block.clientId );
								} }
								onDragOver={ ( event ) => {
									if ( dragged ) {
										event.preventDefault();
										setOver( i );
									}
								} }
								onDrop={ ( event ) => {
									event.preventDefault();
									if ( dragged && dragged !== block.clientId ) {
										actions.moveTo( dragged, i );
									}
									endDrag();
								} }
								onDragEnd={ endDrag }
							>
								<Button
									className="glidepress-slides__select"
									onClick={ () => actions.select( block.clientId ) }
									aria-current={
										selected === block.clientId ? 'true' : undefined
									}
								>
									<span
										className="glidepress-slides__swatch"
										style={ { background: swatchOf( block.attributes ) } }
										aria-hidden="true"
									>
										{ image && <img src={ image } alt="" /> }
									</span>
									<span className="glidepress-slides__text">
										<span className="glidepress-slides__name">
											{ isQuery
												? __( 'Posts', 'glidepress-slider' )
												: name }
										</span>
										{ text && (
											<span className="glidepress-slides__excerpt">
												{ text }
											</span>
										) }
									</span>
								</Button>
								<DropdownMenu
									icon="ellipsis"
									label={ sprintf(
										/* translators: %s: slide name, like "Slide 2" */
										__( '%s options', 'glidepress-slider' ),
										name,
									) }
									toggleProps={ { size: 'small' } }
									controls={ [
										{
											title: __( 'Move earlier', 'glidepress-slider' ),
											icon: 'arrow-up-alt2',
											isDisabled: i === 0,
											onClick: () => actions.moveUp( block.clientId ),
										},
										{
											title: __( 'Move later', 'glidepress-slider' ),
											icon: 'arrow-down-alt2',
											isDisabled: i === track.length - 1,
											onClick: () => actions.moveDown( block.clientId ),
										},
										{
											title: __( 'Duplicate', 'glidepress-slider' ),
											icon: 'admin-page',
											onClick: () => actions.duplicate( block.clientId ),
										},
										{
											title: __( 'Remove', 'glidepress-slider' ),
											icon: 'trash',
											onClick: () => actions.remove( block.clientId ),
										},
									] }
								/>
							</li>
						);
					} ) }
				</ol>
			) }
			<div className="glidepress-slides__add">
				<Button
					__next40pxDefaultSize
					variant="secondary"
					icon="plus-alt2"
					onClick={ () => actions.add() }
				>
					{ __( 'Add slide', 'glidepress-slider' ) }
				</Button>
				{ actions.layouts?.length > 0 && (
					<DropdownMenu
						icon="layout"
						label={ __( 'Add a slide with a layout', 'glidepress-slider' ) }
						toggleProps={ { __next40pxDefaultSize: true, variant: 'secondary' } }
						controls={ actions.layouts.map( ( layout ) => ( {
							title: layout.title,
							icon: layout.icon,
							onClick: () => actions.add( layout.name ),
						} ) ) }
					/>
				) }
				<MediaUploadCheck>
					<MediaUpload
						multiple
						gallery={ false }
						allowedTypes={ [ 'image' ] }
						onSelect={ actions.addImages }
						render={ ( { open } ) => (
							<Button __next40pxDefaultSize variant="tertiary" onClick={ open }>
								{ __( 'Add from images', 'glidepress-slider' ) }
							</Button>
						) }
					/>
				</MediaUploadCheck>
			</div>
		</div>
	);
}
