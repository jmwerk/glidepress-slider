import { __, sprintf } from '@wordpress/i18n';
import {
	BlockControls,
	BlockSettingsMenuControls,
	InspectorControls,
	InnerBlocks,
	MediaPlaceholder,
	MediaUpload,
	MediaUploadCheck,
	useBlockProps,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import {
	Button,
	MenuItem,
	Modal,
	PanelBody,
	Placeholder,
	Spinner,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { Fragment, useMemo, useState } from '@wordpress/element';
import { cloneBlock, createBlock, parse } from '@wordpress/blocks';
import { useDispatch, useSelect } from '@wordpress/data';

import {
	CanvasArrows,
	CanvasPagination,
	CanvasPause,
	CanvasThumbs,
	EditorBar,
	OVERLAY,
	canvasOffset,
	minHeightFor,
	peekStyle,
	selectedChildOf,
} from './canvas';
import SlidesPanel from './slides-panel';
import { SLIDE_LAYOUTS, slideInLayout } from './slide-layouts';
import SliderPreview from './preview';
import { arrowStyleAttributes, arrowStyleOf } from './arrow-styles';
import { sliderChecks } from './checks';
import { colorSchemeAttributes, colorSchemeOf } from './color-schemes';
import {
	ArrowStyleControl,
	ColorSchemeControl,
	FirstRunTip,
	ResetSettings,
	SliderCheck,
	SliderTypeControl,
} from './controls';
import { correct } from './corrections';
import {
	useCanvasPaging,
	useDevice,
	useMediaSlides,
	useSettingsClipboard,
} from './hooks';
import {
	CONTROLS,
	DEFAULTS,
	DEVICES,
	isTicker,
	renderControl,
	slot,
} from './inspector';
import ShowOn from './show-on';
import {
	attributesForType,
	onTier,
	sliderTypeOf,
	tierAttribute,
} from './slider-type';
import { ArrowPreview, PaginationPreview } from './style-previews';
import { BlockAlignmentMatrixControl, BlockPatternsList, ToolsPanel } from './wp';

export { slotOptions } from './inspector';

const ALLOWED_BLOCKS = [
	'glidepress/slide',
	'glidepress/query',
	'glidepress/overlay',
];

/**
 * Whether a slider still holds only what inserting it created: template slides
 * with an empty image and an empty paragraph. Only then is offering to replace
 * it with a pattern safe — there is nothing of the author's to lose.
 *
 * @param {Object[]} blocks The slider's inner blocks.
 * @return {boolean} Whether nothing has been added or changed.
 */
export function isUntouchedSlider( blocks ) {
	const isEmpty = ( block ) => {
		if ( block.name === 'core/image' ) {
			return ! block.attributes.url && ! block.attributes.id;
		}
		if ( block.name === 'core/paragraph' ) {
			return ! String( block.attributes.content ?? '' ).trim();
		}
		return false;
	};

	return (
		blocks.length > 0 &&
		blocks.every(
			( slide ) =>
				slide.name === 'glidepress/slide' &&
				! slide.attributes.style &&
				slide.innerBlocks.every( isEmpty ),
		)
	);
}

const TEMPLATE = [
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
];

/**
 * The slider's track: every child but fixed content, which floats over it.
 *
 * @param {Object[]} blocks The slider's inner blocks.
 * @return {Object[]} Track items.
 */
const trackOf = ( blocks ) => blocks.filter( ( { name } ) => name !== OVERLAY );

/**
 * The slides a bulk action reaches: the slider's own, and the template slide of
 * each Query Slides block, which stands for every post it renders.
 *
 * @param {Object[]} blocks The slider's inner blocks.
 * @return {Object[]} Slide blocks.
 */
const slidesOf = ( blocks ) =>
	blocks.flatMap( ( block ) => {
		if ( block.name === 'glidepress/slide' ) {
			return [ block ];
		}
		return block.name === 'glidepress/query'
			? block.innerBlocks.filter( ( { name } ) => name === 'glidepress/slide' )
			: [];
	} );

export default function Edit( props ) {
	const { attributes, setAttributes, clientId, isSelected } = props;
	// Only what this component reads for itself: the previews, the canvas and
	// the panels it opens or closes. Everything a control needs, it reads from
	// `attributes` through its descriptor.
	const {
		effect,
		loop,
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

	// Every write goes through the corrections, so a change brings along the
	// settings it implies and an impossible combination is never saved.
	const update = ( change ) => setAttributes( correct( change, attributes ) );

	// getBlocks is memoised per parent, so this re-renders only when the
	// slider's own children change.
	const innerBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks?.( clientId ) ?? [],
		[ clientId ],
	);
	const track = useMemo( () => trackOf( innerBlocks ), [ innerBlocks ] );
	const slides = useMemo( () => slidesOf( innerBlocks ), [ innerBlocks ] );
	const hasOverlay = track.length !== innerBlocks.length;

	// Number of slides, used to mirror the pagination dots in the preview.
	const slideCount = track.length;

	const { selectedChild, childSelected, isDragging } = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );
			const selected = editor.getSelectedBlockClientId?.();
			return {
				selectedChild: selected
					? selectedChildOf(
						[ ...( editor.getBlockParents?.( selected ) ?? [] ), selected ],
						clientId,
					)
					: null,
				childSelected: !! editor.hasSelectedInnerBlock?.( clientId, true ),
				isDragging: !! editor.isDraggingBlocks?.(),
			};
		},
		[ clientId ],
	);

	// The patterns built for this block, offered while the slider is untouched.
	const { patterns, untouched } = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );

			return {
				patterns:
					editor.getPatternsByBlockTypes?.(
						'glidepress/slider',
						editor.getBlockRootClientId?.( clientId ),
					) ?? [],
				untouched: isUntouchedSlider(
					editor.getBlocks?.( clientId ) ?? [],
				),
			};
		},
		[ clientId ],
	);
	const {
		insertBlocks,
		replaceBlocks,
		selectBlock,
		updateBlockAttributes,
		moveBlocksUp,
		moveBlocksDown,
		moveBlocksToPosition,
		duplicateBlocks,
		removeBlock,
	} = useDispatch( blockEditorStore );
	const { createErrorNotice } =
		useDispatch( 'core/notices' ) ?? {};

	// The first-run tip, dismissed once per user (core/preferences, WP 6.0+).
	const tipDismissed = useSelect( ( select ) => {
		const preferences = select( 'core/preferences' );
		return preferences?.get
			? !! preferences.get( 'glidepress-slider', 'firstRunTipDismissed' )
			: true;
	}, [] );
	const { set: setPreference } = useDispatch( 'core/preferences' ) ?? {};

	const clipboard = useSettingsClipboard( attributes, update );

	const [ isChoosingPattern, setIsChoosingPattern ] = useState( false );
	const applyPattern = ( pattern ) =>
		replaceBlocks(
			clientId,
			( pattern.blocks ?? parse( pattern.content ) ).map( ( block ) =>
				cloneBlock( block ),
			),
		);

	const { addSlidesFromMedia, placeMedia, isUploading, setIsUploading } =
		useMediaSlides( clientId, untouched );

	// Local, like the preview flag: a choice about how this author is looking
	// at the block, not something to save into the post.
	const [ startEmpty, setStartEmpty ] = useState( false );
	const showPlaceholder = untouched && ! startEmpty;

	// The canvas shows the editor's preview device; the device names beside
	// each per-device setting switch it.
	const [ deviceType, setDevice ] = useDevice();

	// Editor-only state, deliberately not a block attribute. Attributes are
	// serialised into post content, so a preview flag kept there would change
	// the saved markup of every post and need a deprecation to go with it — for
	// something that describes how one author is looking at the block right
	// now. Local state also scopes it: previewing one slider leaves the others
	// editable.
	const [ isPreviewing, setIsPreviewing ] = useState( false );
	const [ showAll, setShowAll ] = useState( false );
	// Non-slide effects always render one slide per view on the frontend.
	const perView =
		effect === 'slide' ? onTier( attributes, 'slidesPerView', deviceType ) : 1;
	const perViewGap = onTier( attributes, 'spaceBetween', deviceType );
	const { offset, positions, trackIds, goTo, step, canPrev, canNext } =
		useCanvasPaging( { track, perView, loop, selectedChild, selectBlock } );

	// A new slide lands straight after the ones on screen, and is selected, so
	// the effect above pages to it.
	const addSlide = ( layout ) => {
		const after = trackIds[ Math.min( offset + perView, trackIds.length ) - 1 ];
		const index = after
			? innerBlocks.findIndex( ( block ) => block.clientId === after ) + 1
			: innerBlocks.length;
		insertBlocks( slideInLayout( layout ), index, clientId, true );
	};
	const addOverlay = () =>
		insertBlocks( createBlock( OVERLAY ), innerBlocks.length, clientId, true );

	// One content position for every slide; a slide can still set its own after.
	const positionsInUse = [
		...new Set( slides.map( ( slide ) => slide.attributes.contentPosition || '' ) ),
	];
	const sharedPosition =
		positionsInUse.length === 1 ? positionsInUse[ 0 ] : undefined;
	const setPositionOfAll = ( contentPosition ) =>
		updateBlockAttributes(
			slides.map( ( slide ) => slide.clientId ),
			{ contentPosition },
		);

	const context = { attributes, update, device: deviceType, onDevice: setDevice };
	const render = ( control ) => renderControl( control, context );
	const slotProps = { ...props, device: deviceType };
	const sliderType = sliderTypeOf( attributes );

	// The appearance panels sit in the Styles tab as ToolsPanels, as core's own
	// style tools do, so every value there can go back to its default.
	const stylePanelId = clientId;
	const renderStyle = ( control ) =>
		renderControl( control, context, stylePanelId );
	const resetAll = ( controls ) => () =>
		update(
			Object.fromEntries(
				controls.map( ( { attribute } ) => [
					attribute,
					DEFAULTS[ attribute ],
				] ),
			),
		);

	// Every setting back to its default; the slides and the slider's name stay.
	const resetSettings = () =>
		update(
			Object.fromEntries(
				Object.entries( DEFAULTS ).filter( ( [ name ] ) => name !== 'ariaLabel' ),
			),
		);

	// Arrows and the indicator per device, each straight under its own toggle.
	const showOnRow = ( key, label ) => {
		const attributeOf = ( tier ) => tierAttribute( `hide${ key }`, tier );
		return (
			<ShowOn
				key={ `show-on-${ key }` }
				label={ label }
				devices={ DEVICES }
				isShown={ ( tier ) => ! attributes[ attributeOf( tier ) ] }
				onToggle={ ( tier ) =>
					update( {
						[ attributeOf( tier ) ]: ! attributes[ attributeOf( tier ) ],
					} )
				}
			/>
		);
	};
	const controlsPanel = CONTROLS.controls.flatMap( ( control ) => {
		const element = render( control );
		if ( ! element ) {
			return [];
		}
		if ( control.attribute === 'arrows' && attributes.arrows && ! isTicker( attributes ) ) {
			return [ element, showOnRow( 'Arrows', __( 'Arrows on', 'glidepress-slider' ) ) ];
		}
		if ( control.attribute === 'pagination' && attributes.pagination && ! isTicker( attributes ) ) {
			return [ element, showOnRow( 'Pagination', __( 'Indicator on', 'glidepress-slider' ) ) ];
		}
		return [ element ];
	} );

	const checks = useMemo(
		() =>
			showPlaceholder ? [] : sliderChecks( attributes, track, selectedChild ),
		[ attributes, track, showPlaceholder, selectedChild ],
	);
	const checkHandlers = {
		'add-slide': () => addSlide(),
		'pause-button': () => update( { autoplayShowPauseButton: true } ),
		'slow-autoplay': () => update( { autoplayDelay: DEFAULTS.autoplayDelay } ),
		select: ( { target } ) => selectBlock( target ),
	};

	// The Settings panels, each with the 2.x slot names it took over.
	const panels = [
		{
			key: 'layout',
			title: __( 'Layout', 'glidepress-slider' ),
			slots: [ 'responsive', 'layout' ],
			children: [
				<FirstRunTip
					key="tip"
					isDismissed={ tipDismissed || ! setPreference }
					onDismiss={ () =>
						setPreference( 'glidepress-slider', 'firstRunTipDismissed', true )
					}
				/>,
				<SliderTypeControl
					key="type"
					value={ sliderType }
					onChange={ ( type ) => update( attributesForType( type, attributes ) ) }
				/>,
				...CONTROLS.layout.map( render ),
				<SliderCheck key="check" checks={ checks } handlers={ checkHandlers } />,
			],
		},
		{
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
					selected={ selectedChild }
					actions={ {
						select: ( id ) => selectBlock( id ),
						moveUp: ( id ) => moveBlocksUp( [ id ], clientId ),
						moveDown: ( id ) => moveBlocksDown( [ id ], clientId ),
						// Track positions skip fixed content; the block list counts it.
						moveTo: ( id, index ) =>
							moveBlocksToPosition(
								[ id ],
								clientId,
								clientId,
								innerBlocks.findIndex(
									( inner ) => inner.clientId === track[ index ].clientId,
								),
							),
						duplicate: ( id ) => duplicateBlocks( [ id ] ),
						remove: ( id ) => removeBlock( id, false ),
						add: addSlide,
						layouts: SLIDE_LAYOUTS,
						addImages: addSlidesFromMedia,
					} }
				/>,
			],
		},
		{
			key: 'motion',
			title: __( 'Motion', 'glidepress-slider' ),
			slots: [ 'transition', 'autoplay', 'motion' ],
			children: CONTROLS.motion.map( render ),
		},
		{
			key: 'controls',
			title: __( 'Controls', 'glidepress-slider' ),
			slots: [ 'navigation', 'controls' ],
			children: controlsPanel,
		},
		{
			key: 'advanced',
			title: __( 'More settings', 'glidepress-slider' ),
			slots: [ 'general', 'advanced' ],
			children: [
				...CONTROLS.advanced.map( render ),
				<ResetSettings key="reset" onReset={ resetSettings } />,
			],
		},
	]
		.map( ( panel ) => ( {
			...panel,
			children: [
				...panel.children.filter( Boolean ),
				...panel.slots.flatMap( ( name ) =>
					slot( name, slotProps ).map( ( element, i ) => (
						<Fragment key={ `${ name }-${ i }` }>{ element }</Fragment>
					) ),
				),
			],
		} ) )
		.filter( ( panel ) => panel.children.length > 0 );

	const minHeight = minHeightFor( attributes, deviceType );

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
			'--gp-editor-per-view': perView,
			'--gp-editor-gap': `${ perViewGap }px`,
			'--gp-editor-count': Math.max( track.length, 1 ),
			'--gp-editor-offset': offset,
			// Grid lines count from 1.
			'--gp-editor-overlay-start': offset + 1,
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
			perView,
			perViewGap,
			track.length,
			offset,
		],
	);

	const isCarousel = ! showAll && ! isPreviewing && ! showPlaceholder;

	// The arrows as the previewed device publishes them: their placement decides
	// where the canvas arrows sit and what room the slides give up, as save.js
	// and style-index.scss do. Where the slider has none, the canvas still needs
	// a way to page, so its arrows fall back to sitting over the slide edges.
	const arrowsShown =
		arrows && ! isTicker( attributes ) && ! onTier( attributes, 'hideArrows', deviceType );
	// Everything else the canvas draws, drawn only where the published slider has it.
	const paginationShown =
		pagination && ! isTicker( attributes ) && ! onTier( attributes, 'hidePagination', deviceType );
	const paginationBelow =
		paginationPlacement === 'below' && paginationType !== 'progressbar';
	const pauseShown =
		( isTicker( attributes ) || attributes.autoplay ) &&
		attributes.autoplayShowPauseButton;
	const isPeeking = attributes.overflow && effect === 'slide';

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
			pauseShown && 'glidepress-slider-editor--has-pause',
			attributes.thumbnails && 'glidepress-slider-editor--thumbnails',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: cssVars,
	} );

	// Until the slider or something in it is selected, the first click selects
	// the slider rather than whatever block sits under the pointer. Off while
	// blocks are dragged, so the slides stay drop targets, and over the
	// placeholder, whose buttons and file drop zone are the first step anyway.
	const shield = ! isSelected &&
		! childSelected &&
		! isDragging &&
		! showPlaceholder && (
		<div
			className="glidepress-slider-editor__shield"
			aria-hidden="true"
			onMouseDown={ ( event ) => {
				event.preventDefault();
				selectBlock( clientId );
			} }
		/>
	);

	const placeholder = isUploading ? (
		<Placeholder
			icon="images-alt2"
			label={ __( 'GlidePress Slider', 'glidepress-slider' ) }
			instructions={ __( 'Uploading…', 'glidepress-slider' ) }
		>
			<Spinner />
		</Placeholder>
	) : (
		<MediaPlaceholder
			icon="images-alt2"
			labels={ {
				title: __( 'GlidePress Slider', 'glidepress-slider' ),
				instructions: __(
					'Drop images here or choose them: each one becomes a slide. Or start with empty slides and add any blocks to them.',
					'glidepress-slider',
				),
			} }
			accept="image/*"
			allowedTypes={ [ 'image' ] }
			multiple
			onSelect={ placeMedia }
			onError={ ( message ) => {
				setIsUploading( false );
				createErrorNotice?.( message, { type: 'snackbar' } );
			} }
		>
			{ patterns.length > 0 && (
				<Button
					__next40pxDefaultSize
					variant="secondary"
					onClick={ () => setIsChoosingPattern( true ) }
				>
					{ __( 'Start from a pattern', 'glidepress-slider' ) }
				</Button>
			) }
			<Button
				__next40pxDefaultSize
				variant="tertiary"
				onClick={ () => setStartEmpty( true ) }
			>
				{ __( 'Start with empty slides', 'glidepress-slider' ) }
			</Button>
		</MediaPlaceholder>
	);

	return (
		<>
			{ clipboard.available && (
				<BlockSettingsMenuControls>
					{ ( { selectedClientIds, onClose } ) =>
						selectedClientIds.length === 1 &&
						selectedClientIds[ 0 ] === clientId && (
							<>
								<MenuItem
									onClick={ () => {
										clipboard.copy();
										onClose();
									} }
								>
									{ __( 'Copy slider settings', 'glidepress-slider' ) }
								</MenuItem>
								<MenuItem
									disabled={ ! clipboard.copied }
									onClick={ () => {
										clipboard.paste();
										onClose();
									} }
								>
									{ __( 'Paste slider settings', 'glidepress-slider' ) }
								</MenuItem>
							</>
						)
					}
				</BlockSettingsMenuControls>
			) }
			<BlockControls group="block">
				{ slides.length > 0 && (
					<BlockAlignmentMatrixControl
						label={ __(
							'Content position of every slide',
							'glidepress-slider',
						) }
						value={ sharedPosition || 'center center' }
						onChange={ setPositionOfAll }
					/>
				) }
			</BlockControls>
			<BlockControls>
				<ToolbarGroup>
					{ /* The text is the accessible name: `label` would
					     override it, and a whole sentence read out as a
					     button's name is worse than the short one it
					     replaced. The explanation goes in the tooltip's
					     description slot instead. */ }
					<ToolbarButton
						isPressed={ isPreviewing }
						onClick={ () => setIsPreviewing( ! isPreviewing ) }
						description={ __(
							'Show this slider as it will appear and behave on the published page. Editing is paused while it runs.',
							'glidepress-slider',
						) }
					>
						{ __( 'Live preview', 'glidepress-slider' ) }
					</ToolbarButton>
					<MediaUploadCheck>
						<MediaUpload
							multiple
							gallery={ false }
							allowedTypes={ [ 'image' ] }
							onSelect={ addSlidesFromMedia }
							render={ ( { open } ) => (
								<ToolbarButton
									icon="images-alt2"
									label={ __(
										'Add slides from images',
										'glidepress-slider',
									) }
									onClick={ open }
								/>
							) }
						/>
					</MediaUploadCheck>
				</ToolbarGroup>
				{ untouched && patterns.length > 0 && (
					<ToolbarGroup>
						<ToolbarButton
							icon="layout"
							label={ __( 'Start from a pattern', 'glidepress-slider' ) }
							onClick={ () => setIsChoosingPattern( true ) }
						/>
					</ToolbarGroup>
				) }
			</BlockControls>

			{ isChoosingPattern && (
				<Modal
					className="glidepress-pattern-modal"
					title={ __( 'Start from a pattern', 'glidepress-slider' ) }
					size="large"
					onRequestClose={ () => setIsChoosingPattern( false ) }
				>
					{ /* shownPatterns: WordPress 6.5 renders only the patterns
					     listed there; later versions ignore it. */ }
					<BlockPatternsList
						blockPatterns={ patterns }
						shownPatterns={ patterns }
						label={ __( 'Slider patterns', 'glidepress-slider' ) }
						onClickPattern={ ( pattern ) => {
							setIsChoosingPattern( false );
							applyPattern( pattern );
						} }
					/>
				</Modal>
			) }

			<InspectorControls>
				{ panels.map( ( panel ) => (
					<PanelBody
						key={ panel.key }
						title={ panel.title }
						initialOpen={ panel.key === 'layout' }
					>
						{ panel.children }
					</PanelBody>
				) ) }
			</InspectorControls>

			<InspectorControls group="styles">
				{ ( arrows || pagination ) && ! isTicker( attributes ) && (
					<PanelBody title={ __( 'Quick style', 'glidepress-slider' ) }>
						<ColorSchemeControl
							value={ colorSchemeOf( attributes ) }
							onChange={ ( scheme ) =>
								update( colorSchemeAttributes( scheme, attributes ) )
							}
						/>
					</PanelBody>
				) }
				{ arrows && ! isTicker( attributes ) && (
					<ToolsPanel
						label={ __( 'Arrows', 'glidepress-slider' ) }
						panelId={ stylePanelId }
						resetAll={ resetAll( CONTROLS.arrows ) }
					>
						<div className="glidepress-slider-editor__panel-preview">
							<ArrowPreview
								placement={ arrowPlacement }
								size={ arrowSize }
								radius={ arrowBorderRadius }
								color={ arrowColor }
								background={ arrowBackground }
							/>
						</div>
						<ArrowStyleControl
							value={ arrowStyleOf( attributes ) }
							onChange={ ( style ) =>
								update( arrowStyleAttributes( style, attributes ) )
							}
						/>
						{ CONTROLS.arrows.map( renderStyle ) }
					</ToolsPanel>
				) }

				{ pagination && ! isTicker( attributes ) && (
					<ToolsPanel
						label={ __( 'Position indicator', 'glidepress-slider' ) }
						panelId={ stylePanelId }
						resetAll={ resetAll( CONTROLS.pagination ) }
					>
						<div className="glidepress-slider-editor__panel-preview">
							<PaginationPreview
								type={ paginationType }
								size={ paginationSize }
								color={ paginationColor }
								colorInactive={ paginationColorInactive }
								count={ slideCount || 3 }
							/>
						</div>
						{ CONTROLS.pagination.map( renderStyle ) }
					</ToolsPanel>
				) }
			</InspectorControls>

			<div { ...blockProps }>
				{ isPreviewing && (
					<>
						{ /* The block's own exit, not just the toolbar's.
						     Clicking inside the frame lands in another
						     document, so it never selects this block — and a
						     click anywhere else deselects it and takes the
						     toolbar away. Without this the preview could be
						     entered and then not left. */ }
						<div className="glidepress-slider-editor__preview-bar">
							<span className="glidepress-slider-editor__label glidepress-slider-editor__label--live">
								{ __( 'Live preview', 'glidepress-slider' ) }
							</span>
							<Button
								variant="secondary"
								size="small"
								onClick={ () => setIsPreviewing( false ) }
							>
								{ __( 'Resume editing', 'glidepress-slider' ) }
							</Button>
						</div>
						<SliderPreview clientId={ clientId } />
					</>
				) }
				{ ! isPreviewing && (
					<>
						<span className="glidepress-slider-editor__label">
							{ __( 'GlidePress Slider', 'glidepress-slider' ) }
						</span>
						{ showPlaceholder && placeholder }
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
							{ isCarousel && attributes.thumbnails && (
								<CanvasThumbs
									track={ track }
									offset={ offset }
									onGo={ ( index ) =>
										goTo( canvasOffset( index, track.length, perView ) )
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
						{ isCarousel && isPeeking && (
							<style>
								{ peekStyle( `#block-${ clientId }`, offset, perView ) }
							</style>
						) }
						{ ! showPlaceholder && (
							<EditorBar
								offset={ offset }
								count={ track.length }
								perView={ perView }
								showAll={ showAll }
								hasOverlay={ hasOverlay }
								onAddSlide={ () => addSlide() }
								onAddOverlay={ addOverlay }
								onShowAll={ setShowAll }
								onStep={ isCarousel ? step : undefined }
								canPrev={ canPrev }
								canNext={ canNext }
							/>
						) }
					</>
				) }
				{ shield }
			</div>
		</>
	);
}
