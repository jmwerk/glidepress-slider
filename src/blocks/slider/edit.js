import { __, sprintf } from '@wordpress/i18n';
import {
	BlockControls,
	BlockSettingsMenuControls,
	InspectorControls,
	MediaPlaceholder,
	MediaUpload,
	MediaUploadCheck,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import {
	Button,
	MenuItem,
	Modal,
	Placeholder,
	Spinner,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useMemo, useState } from '@wordpress/element';
import { cloneBlock, createBlock, parse } from '@wordpress/blocks';
import { useDispatch, useSelect } from '@wordpress/data';

import { OVERLAY, centredScreenful, selectedChildOf } from './canvas';
import { slideInLayout } from './slide-layouts';
import SliderPreview from './preview';
import { sliderChecks, spokenName } from './checks';
import { correct } from './corrections';
import {
	useCanvasPaging,
	useDevice,
	useMediaSlides,
	useSettingsClipboard,
} from './hooks';
import { DEFAULTS, renderControl } from './inspector';
import {
	SettingsPanels,
	StylePanels,
	controlsPanel,
	layoutPanel,
	morePanel,
	motionPanel,
	slidesPanel,
} from './panels';
import { PresetsModal, presetChange, usePresets } from './presets';
import { onTier } from './slider-type';
import { CanvasShield, CanvasStage, useCanvas } from './stage';
import { BlockAlignmentMatrixControl, BlockPatternsList } from './wp';

export { slotOptions } from './inspector';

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
	// Only what this component reads for itself; the canvas (stage.js) and each
	// control read the rest from `attributes`.
	const { effect, loop } = attributes;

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

	// Joined into one string so useSelect compares by value, not by a new array each call.
	const otherNames = useSelect(
		( select ) => {
			const editor = select( blockEditorStore );
			return ( editor.getBlocksByName?.( 'glidepress/slider' ) ?? [] )
				.filter( ( id ) => id !== clientId )
				.map( ( id ) => spokenName( editor.getBlockAttributes( id )?.ariaLabel ) )
				.join( '\n' );
		},
		[ clientId ],
	);
	const slides = useMemo( () => slidesOf( innerBlocks ), [ innerBlocks ] );
	const hasOverlay = track.length !== innerBlocks.length;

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
	const editor = useDispatch( blockEditorStore );
	const { insertBlocks, replaceBlocks, selectBlock, updateBlockAttributes } = editor;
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
	const presets = usePresets();
	const presetList = [ ...presets.theme, ...presets.mine ];
	// 'save', 'manage' or false.
	const [ presetsDialog, setPresetsDialog ] = useState( false );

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
	// As save.js decides it: centring is for a sliding row, never a ticker.
	const centered = Boolean( attributes.centeredSlides ) && effect === 'slide' && ! attributes.marquee;
	const paging = useCanvasPaging( {
		track,
		// Centred, every slide is a position of its own.
		perView: centered ? 1 : perView,
		loop,
		selectedChild,
		selectBlock,
	} );
	const { offset, trackIds } = paging;
	const screenful = centered
		? centredScreenful( offset, perView )
		: { first: offset, count: perView };

	// A new slide lands straight after the ones on screen, and is selected, so
	// the effect above pages to it.
	const addSlide = ( layout ) => {
		const after = trackIds[ Math.min( offset + ( centered ? 1 : perView ), trackIds.length ) - 1 ];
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

	const checks = useMemo(
		() =>
			showPlaceholder
				? []
				: sliderChecks(
					attributes,
					track,
					selectedChild,
					otherNames ? otherNames.split( '\n' ) : [],
				),
		[ attributes, track, showPlaceholder, selectedChild, otherNames ],
	);
	const checkHandlers = {
		'add-slide': () => addSlide(),
		'pause-button': () => update( { autoplayShowPauseButton: true } ),
		'slow-autoplay': () => update( { autoplayDelay: DEFAULTS.autoplayDelay } ),
		select: ( { target } ) => selectBlock( target ),
	};

	const panels = [
		layoutPanel( {
			context,
			render,
			tipDismissed: tipDismissed || ! setPreference,
			onDismissTip: () =>
				setPreference( 'glidepress-slider', 'firstRunTipDismissed', true ),
			checks,
			handlers: checkHandlers,
		} ),
		slidesPanel( {
			clientId,
			innerBlocks,
			track,
			offset: screenful.first,
			perView: screenful.count,
			selected: selectedChild,
			editor,
			addSlide,
			addImages: addSlidesFromMedia,
		} ),
		motionPanel( { render } ),
		controlsPanel( { context, render } ),
		morePanel( { context, render } ),
	];

	const canvas = useCanvas( {
		attributes,
		device: deviceType,
		track,
		offset,
		perView,
		perViewGap,
		isPreviewing,
		showAll,
		showPlaceholder,
		centered,
	} );

	// Until the slider or something in it is selected, the first click selects
	// the slider rather than whatever block sits under the pointer. Off while
	// blocks are dragged, so the slides stay drop targets, and over the
	// placeholder, whose buttons and file drop zone are the first step anyway.
	const shield = ! isSelected &&
		! childSelected &&
		! isDragging &&
		! showPlaceholder && <CanvasShield onSelect={ () => selectBlock( clientId ) } />;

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
								<MenuItem
									onClick={ () => {
										setPresetsDialog( 'save' );
										onClose();
									} }
								>
									{ __( 'Save as a preset…', 'glidepress-slider' ) }
								</MenuItem>
								{ presets.mine.length > 0 && (
									<MenuItem
										onClick={ () => {
											setPresetsDialog( 'manage' );
											onClose();
										} }
									>
										{ __( 'Manage presets…', 'glidepress-slider' ) }
									</MenuItem>
								) }
								{ /* Not a MenuGroup: nested in the slot's own group, it indents. */ }
								{ presetList.map( ( preset, index ) => (
									<MenuItem
										key={ index }
										onClick={ () => {
											// Through correct(), as every write is.
											setAttributes( presetChange( preset, attributes ) );
											presets.applied( preset.title );
											onClose();
										} }
									>
										{ sprintf(
											/* translators: %s: preset name */
											__( 'Apply preset: %s', 'glidepress-slider' ),
											preset.title,
										) }
									</MenuItem>
								) ) }
							</>
						)
					}
				</BlockSettingsMenuControls>
			) }
			{ presetsDialog && (
				<PresetsModal
					presets={ presets }
					attributes={ attributes }
					manage={ presetsDialog === 'manage' }
					onClose={ () => setPresetsDialog( false ) }
				/>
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
				<SettingsPanels
					panels={ panels }
					slotProps={ { ...props, device: deviceType } }
				/>
			</InspectorControls>

			<InspectorControls group="styles">
				{ /* The appearance panels sit in the Styles tab as ToolsPanels, as
				     core's own style tools do, keyed on this block. */ }
				<StylePanels
					context={ context }
					panelId={ clientId }
					slideCount={ track.length }
				/>
			</InspectorControls>

			<div { ...canvas.blockProps }>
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
						<CanvasStage
							clientId={ clientId }
							canvas={ canvas }
							attributes={ attributes }
							track={ track }
							perView={ perView }
							paging={ paging }
							showPlaceholder={ showPlaceholder }
							showAll={ showAll }
							hasOverlay={ hasOverlay }
							onAddSlide={ () => addSlide() }
							onAddOverlay={ addOverlay }
							onShowAll={ setShowAll }
						/>
					</>
				) }
				{ shield }
			</div>
		</>
	);
}
