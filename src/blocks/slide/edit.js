import { __ } from '@wordpress/i18n';
import {
	BlockControls,
	ColorPalette,
	InspectorControls,
	MediaUpload,
	MediaUploadCheck,
	store as blockEditorStore,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import { store as blocksStore } from '@wordpress/blocks';
import {
	BaseControl,
	Button,
	FocalPointPicker,
	PanelBody,
	Popover,
	TextControl,
	ToggleControl,
	ToolbarButton,
} from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';

import AutoplayTime from './autoplay-time';
import { getContentPositionClassName } from './content-position';
import ShowOn from '../slider/show-on';
import {
	BlockAlignmentMatrixControl,
	LinkControl,
	ToggleGroupControl,
	ToggleGroupControlOption,
	UnitControl,
	useMarkNotPersistent,
} from '../slider/wp';
import { Divider, ShapePicker } from './dividers';
import SlideNavigator from './navigator';
import {
	focalPointFromPosition,
	hasFocalPoint,
	positionFromFocalPoint,
} from './focal-point';

const DEVICES = [
	{ label: __( 'Mobile', 'glidepress-slider' ), value: 'Mobile' },
	{ label: __( 'Tablet', 'glidepress-slider' ), value: 'Tablet' },
	{ label: __( 'Desktop', 'glidepress-slider' ), value: 'Desktop' },
];

// The sensible per-unit starting values UnitControl applies when the user
// switches unit with the field empty.
const HEIGHT_UNITS = [
	{ value: 'px', label: 'px', default: 480 },
	{ value: '%', label: '%', default: 100 },
	{ value: 'em', label: 'em', default: 30 },
	{ value: 'rem', label: 'rem', default: 30 },
	{ value: 'vh', label: 'vh', default: 100 },
	{ value: 'vw', label: 'vw', default: 100 },
];

const TEMPLATE = [
	[ 'core/image' ],
	[
		'core/paragraph',
		{ placeholder: __( 'Slide content…', 'glidepress-slider' ) },
	],
];

export default function Edit( { attributes, clientId, setAttributes } ) {
	const {
		hideOnMobile,
		hideOnTablet,
		hideOnDesktop,
		slideHeight,
		matchBackgroundHeight,
		backgroundAspectRatio,
		spaceContentEvenly,
		contentSpacing,
		contentPosition,
		linkUrl,
		linkOpensInNewTab,
		linkLabel,
		linkToPost,
		dividerTop,
		dividerBottom,
		dividerColor,
	} = attributes;
	const [ isEditingLink, setIsEditingLink ] = useState( false );
	const [ linkAnchor, setLinkAnchor ] = useState( null );

	// spaceContentEvenly is the 2.2.0-beta.1 boolean this control shipped
	// as; reading it as 'evenly' keeps blocks saved with the beta valid.
	const distribution =
		contentSpacing || ( spaceContentEvenly ? 'evenly' : '' );

	// The block's Background support (Styles → Background); the Slide panel
	// offers the image too, written the same way.
	const backgroundImage = attributes.style?.background?.backgroundImage;
	const imageUrl = backgroundImage?.url;
	const imageId = backgroundImage?.id;

	const media = useSelect(
		( select ) =>
			imageId ? select( coreStore ).getEntityRecord( 'postType', 'attachment', imageId ) : null,
		[ imageId ],
	);

	// Keep the stored ratio in sync with the chosen background image. It
	// is saved as an attribute because the frontend cannot measure the
	// image before first paint — the slide would collapse until the
	// background finished loading.
	useEffect( () => {
		if ( ! matchBackgroundHeight || ! imageUrl ) {
			return;
		}
		const { width, height } = media?.media_details ?? {};
		if ( width && height ) {
			const ratio = `${ width } / ${ height }`;
			if ( ratio !== backgroundAspectRatio ) {
				setAttributes( { backgroundAspectRatio: ratio } );
			}
			return;
		}
		if ( imageId ) {
			// Library image whose media details are still loading.
			return;
		}
		// External URL with no attachment record: measure it directly.
		const img = new window.Image();
		img.onload = () => {
			if ( img.naturalWidth && img.naturalHeight ) {
				setAttributes( {
					backgroundAspectRatio: `${ img.naturalWidth } / ${ img.naturalHeight }`,
				} );
			}
		};
		img.src = imageUrl;
	}, [
		matchBackgroundHeight,
		imageUrl,
		imageId,
		media,
		backgroundAspectRatio,
		setAttributes,
	] );

	// A slide's first background image sizes it, unless a height is already set.
	// Only an image added now counts: a slide that opens with one keeps its
	// saved height mode, so opening a post never changes it.
	const hadImage = useRef( !! imageUrl );
	const markNotPersistent = useMarkNotPersistent();
	useEffect( () => {
		if ( imageUrl && ! hadImage.current && ! slideHeight && ! matchBackgroundHeight ) {
			// Part of the same undo step as the image itself.
			markNotPersistent();
			setAttributes( { matchBackgroundHeight: true } );
		}
		hadImage.current = !! imageUrl;
	}, [ imageUrl ] ); // eslint-disable-line react-hooks/exhaustive-deps

	const matchesBackground =
		matchBackgroundHeight && !! backgroundAspectRatio && !! imageUrl;

	// An explicit height beats the aspect-ratio match: once both width
	// (from Swiper) and height are determined, browsers ignore aspect-ratio.
	const wrapperStyle = {};
	if ( matchesBackground ) {
		wrapperStyle[ '--glidepress-slide-ratio' ] = backgroundAspectRatio;
	}
	if ( slideHeight ) {
		wrapperStyle.height = slideHeight;
	}

	// The two height attributes are mutually exclusive in the UI (a fixed
	// height would silently win over the ratio otherwise), presented as one
	// three-way mode. A fixed height with the field cleared falls back to
	// Auto, so 'fixed' is seeded with a value when selected.
	let heightMode = 'auto';
	if ( slideHeight ) {
		heightMode = 'fixed';
	} else if ( matchBackgroundHeight ) {
		heightMode = 'match';
	}

	const onHeightModeChange = ( mode ) => {
		if ( mode === 'fixed' ) {
			setAttributes( {
				matchBackgroundHeight: false,
				slideHeight: slideHeight || '480px',
			} );
			return;
		}
		setAttributes( {
			matchBackgroundHeight: mode === 'match',
			slideHeight: '',
		} );
	};

	let heightHelp = __(
		'Height follows the slide’s content.',
		'glidepress-slider',
	);
	if ( heightMode === 'fixed' ) {
		heightHelp = __(
			'Any CSS unit — 100vh fills the screen.',
			'glidepress-slider',
		);
	} else if ( heightMode === 'match' && imageUrl ) {
		heightHelp = __(
			'The slide adopts the background image’s aspect ratio so the whole image is visible.',
			'glidepress-slider',
		);
	} else if ( heightMode === 'match' ) {
		heightHelp = __(
			'Set a background image first (Styles → Background).',
			'glidepress-slider',
		);
	}

	let spacingHelp = __(
		'Blocks stack from the top with their usual spacing.',
		'glidepress-slider',
	);
	if ( distribution === 'between' ) {
		spacingHelp = __(
			'First block pinned to the very top, last to the very bottom, equal gaps between.',
			'glidepress-slider',
		);
	} else if ( distribution === 'evenly' ) {
		spacingHelp = __(
			'Equal gaps above, between and below the blocks.',
			'glidepress-slider',
		);
	}

	// The editor's device-preview toggle; a slide hidden on the previewed
	// device is dimmed rather than removed so it stays editable. The
	// store/selector is absent in some editors (widgets), hence the fallback.
	const deviceType = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.() ?? 'Desktop',
		[],
	);

	const hiddenByDevice = {
		Mobile: hideOnMobile,
		Tablet: hideOnTablet,
		Desktop: hideOnDesktop,
	};
	const hiddenEverywhere = hideOnMobile && hideOnTablet && hideOnDesktop;

	const blockProps = useBlockProps( {
		className: [
			'glidepress-slide',
			'swiper-slide',
			matchesBackground && 'glidepress-slide--match-bg',
			distribution && `glidepress-slide--space-${ distribution }`,
			getContentPositionClassName( contentPosition ),
			hiddenByDevice[ deviceType ] && 'glidepress-slide--editor-hidden',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: Object.keys( wrapperStyle ).length ? wrapperStyle : undefined,
	} );
	// The frontend only disambiguates a single level of slider nesting: at two
	// levels deep the keyboard focus-gating breaks down (focusin bubbles to
	// every slider ancestor, so one arrow key advances them all). A slide with
	// two slider ancestors already sits inside a nested slider, so forbid
	// dropping a further slider into it. Everything else stays allowed, and
	// ordinary slides (no restriction) are untouched.
	// The matrix has nothing to move around in an empty slide.
	const hasInnerBlocks = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlocks( clientId ).length > 0,
		[ clientId ],
	);

	// A Query Slides template renders once per post, so it can link each to its own.
	const isQueryTemplate = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlockParentsByBlockName(
				clientId,
				'glidepress/query',
			).length > 0,
		[ clientId ],
	);
	const isLinked = !! linkUrl || ( isQueryTemplate && linkToPost );

	const writeBackground = ( background ) => {
		const { background: _background, ...style } = attributes.style ?? {};
		if ( Object.keys( background ).length ) {
			style.background = background;
		}
		setAttributes( { style: Object.keys( style ).length ? style : undefined } );
	};

	// The focal point picker shows the image itself, so it stands in for the preview.
	const showFocalPoint = hasFocalPoint( attributes.style?.background );

	const setBackgroundImage = ( image ) => {
		// A new image starts centred: the old focal point was chosen for another picture.
		const { backgroundImage: _image, backgroundPosition: _position, ...background } =
			attributes.style?.background ?? {};
		if ( image?.url ) {
			background.backgroundImage = {
				...( image.id && { id: image.id } ),
				url: image.url,
				source: 'file',
				...( image.title && { title: image.title } ),
			};
		}
		writeBackground( background );
	};

	const allowedBlocks = useSelect(
		( select ) => {
			const depth = select( blockEditorStore ).getBlockParentsByBlockName(
				clientId,
				'glidepress/slider',
			).length;
			if ( depth < 2 ) {
				return undefined;
			}
			return select( blocksStore )
				.getBlockTypes()
				.map( ( { name } ) => name )
				.filter( ( name ) => name !== 'glidepress/slider' );
		},
		[ clientId ],
	);

	const { children, ...innerBlocksProps } = useInnerBlocksProps( blockProps, {
		template: TEMPLATE,
		allowedBlocks,
	} );

	return (
		<>
			<BlockControls group="block">
				<BlockAlignmentMatrixControl
					label={ __(
						'Change content position',
						'glidepress-slider',
					) }
					value={ contentPosition }
					onChange={ ( nextPosition ) =>
						setAttributes( {
							contentPosition: nextPosition,
						} )
					}
					isDisabled={ ! hasInnerBlocks }
				/>
				<ToolbarButton
					ref={ setLinkAnchor }
					icon="admin-links"
					label={ __( 'Link the slide', 'glidepress-slider' ) }
					isPressed={ isLinked }
					onClick={ () => setIsEditingLink( ( open ) => ! open ) }
				/>
			</BlockControls>
			{ isEditingLink && (
				<Popover
					anchor={ linkAnchor }
					placement="bottom"
					onClose={ () => setIsEditingLink( false ) }
					focusOnMount="firstElement"
				>
					{ isQueryTemplate && (
						<div className="glidepress-slide-link__option">
							<ToggleControl
								__nextHasNoMarginBottom
								label={ __( 'Link each slide to its post', 'glidepress-slider' ) }
								checked={ linkToPost }
								onChange={ ( val ) => setAttributes( { linkToPost: val } ) }
							/>
						</div>
					) }
					{ ! ( isQueryTemplate && linkToPost ) && (
						<LinkControl
							value={ { url: linkUrl, opensInNewTab: linkOpensInNewTab } }
							onChange={ ( { url = '', opensInNewTab = false } ) =>
								setAttributes( {
									linkUrl: url,
									linkOpensInNewTab: opensInNewTab,
								} )
							}
							onRemove={ () => {
								setAttributes( { linkUrl: '', linkOpensInNewTab: false } );
								setIsEditingLink( false );
							} }
						/>
					) }
					{ isLinked && (
						<div className="glidepress-slide-link__option">
							<TextControl
								__nextHasNoMarginBottom
								__next40pxDefaultSize
								label={ __( 'Link name', 'glidepress-slider' ) }
								help={ __(
									'What screen readers announce. Left empty, it is the post title or the slide’s first heading.',
									'glidepress-slider',
								) }
								value={ linkLabel }
								onChange={ ( val ) => setAttributes( { linkLabel: val } ) }
							/>
						</div>
					) }
				</Popover>
			) }
			<InspectorControls>
				<SlideNavigator clientId={ clientId } />
				<PanelBody
					title={ __( 'Slide', 'glidepress-slider' ) }
					initialOpen
				>
					<BaseControl
						__nextHasNoMarginBottom
						id={ `glidepress-slide-background-${ clientId }` }
						label={ __( 'Background image', 'glidepress-slider' ) }
					>
						<MediaUploadCheck>
							<MediaUpload
								allowedTypes={ [ 'image' ] }
								value={ imageId }
								onSelect={ setBackgroundImage }
								render={ ( { open } ) => (
									<div className="glidepress-slide-background">
										{ imageUrl && ! showFocalPoint && (
											<button
												type="button"
												className="glidepress-slide-background__preview"
												onClick={ open }
												aria-label={ __( 'Replace background image', 'glidepress-slider' ) }
											>
												<img src={ imageUrl } alt="" />
											</button>
										) }
										<div className="glidepress-slide-background__actions">
											<Button
												__next40pxDefaultSize
												variant="secondary"
												onClick={ open }
											>
												{ imageUrl
													? __( 'Replace', 'glidepress-slider' )
													: __( 'Choose image', 'glidepress-slider' ) }
											</Button>
											{ imageUrl && (
												<Button
													__next40pxDefaultSize
													variant="tertiary"
													isDestructive
													onClick={ () => setBackgroundImage( null ) }
												>
													{ __( 'Remove', 'glidepress-slider' ) }
												</Button>
											) }
										</div>
									</div>
								) }
							/>
						</MediaUploadCheck>
					</BaseControl>
					{ showFocalPoint && (
						<FocalPointPicker
							__nextHasNoMarginBottom
							className="glidepress-slide-focal-point"
							label={ __( 'Focal point', 'glidepress-slider' ) }
							help={ __(
								'The part of the image kept in view when the slide crops it.',
								'glidepress-slider',
							) }
							url={ imageUrl }
							value={ focalPointFromPosition(
								attributes.style?.background?.backgroundPosition,
							) }
							onChange={ ( point ) =>
								writeBackground( {
									...attributes.style?.background,
									backgroundPosition: positionFromFocalPoint( point ),
								} )
							}
						/>
					) }
					<ToggleGroupControl
						__nextHasNoMarginBottom
						isBlock
						label={ __( 'Height', 'glidepress-slider' ) }
						value={ heightMode }
						onChange={ onHeightModeChange }
					>
						<ToggleGroupControlOption
							value="auto"
							label={ __( 'Auto', 'glidepress-slider' ) }
						/>
						<ToggleGroupControlOption
							value="fixed"
							label={ __( 'Fixed', 'glidepress-slider' ) }
						/>
						<ToggleGroupControlOption
							value="match"
							label={ __( 'Match image', 'glidepress-slider' ) }
						/>
					</ToggleGroupControl>
					{ heightMode === 'fixed' && (
						<UnitControl
							__next40pxDefaultSize
							label={ __( 'Slide height', 'glidepress-slider' ) }
							hideLabelFromVision
							value={ slideHeight }
							units={ HEIGHT_UNITS }
							min={ 0 }
							onChange={ ( val ) =>
								setAttributes( { slideHeight: val ?? '' } )
							}
						/>
					) }
					{ /* Neither control has a help prop; mirror BaseControl's. */ }
					<p className="components-base-control__help">
						{ heightHelp }
					</p>
					<ToggleGroupControl
						__nextHasNoMarginBottom
						isBlock
						label={ __(
							'Vertical spacing',
							'glidepress-slider',
						) }
						value={ distribution || 'none' }
						onChange={ ( mode ) =>
							setAttributes( {
								contentSpacing: mode === 'none' ? '' : mode,
								spaceContentEvenly: false,
							} )
						}
					>
						<ToggleGroupControlOption
							value="none"
							label={ __( 'Normal', 'glidepress-slider' ) }
						/>
						<ToggleGroupControlOption
							value="between"
							label={ __( 'Between', 'glidepress-slider' ) }
						/>
						<ToggleGroupControlOption
							value="evenly"
							label={ __( 'Evenly', 'glidepress-slider' ) }
						/>
					</ToggleGroupControl>
					<p className="components-base-control__help">
						{ spacingHelp }
					</p>
					{ !! distribution && !! contentPosition && (
						<p className="components-base-control__help">
							{ __(
								'This overrides the vertical half of the content position; the horizontal half still applies.',
								'glidepress-slider',
							) }
						</p>
					) }
					<ShowOn
						label={ __( 'Show on', 'glidepress-slider' ) }
						devices={ DEVICES }
						isShown={ ( device ) => ! hiddenByDevice[ device ] }
						onToggle={ ( device ) =>
							setAttributes( {
								[ `hideOn${ device }` ]: ! hiddenByDevice[ device ],
							} )
						}
						help={ __(
							'Mobile is below 768px, tablet 768px to 1023px, desktop 1024px and up.',
							'glidepress-slider',
						) }
					/>
					{ /* All three tiers off is what hiding a slide means: no
					     attribute of its own, so the saved markup is the one
					     hiding per device already writes. */ }
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Hide this slide', 'glidepress-slider' ) }
						help={ __(
							'It stays here, dimmed, so you can bring it back; visitors do not see it.',
							'glidepress-slider',
						) }
						checked={ hiddenEverywhere }
						onChange={ ( hide ) =>
							setAttributes( {
								hideOnMobile: hide,
								hideOnTablet: hide,
								hideOnDesktop: hide,
							} )
						}
					/>
					<AutoplayTime
						clientId={ clientId }
						value={ attributes.autoplayDelay }
						onChange={ ( delay ) =>
							setAttributes( { autoplayDelay: delay } )
						}
					/>
				</PanelBody>
			</InspectorControls>
			<InspectorControls group="styles">
				<PanelBody
					title={ __( 'Shape dividers', 'glidepress-slider' ) }
					initialOpen={ !! ( dividerTop || dividerBottom ) }
				>
					<ShapePicker
						label={ __( 'Top', 'glidepress-slider' ) }
						value={ dividerTop }
						onChange={ ( val ) => setAttributes( { dividerTop: val } ) }
					/>
					<ShapePicker
						label={ __( 'Bottom', 'glidepress-slider' ) }
						value={ dividerBottom }
						onChange={ ( val ) => setAttributes( { dividerBottom: val } ) }
					/>
					{ ( dividerTop || dividerBottom ) && (
						<BaseControl
							__nextHasNoMarginBottom
							id="glidepress-slide-divider-color"
							label={ __( 'Divider color', 'glidepress-slider' ) }
							help={ __(
								'Usually the colour of what sits above or below the slider. Left unset, it is the theme’s base colour.',
								'glidepress-slider',
							) }
						>
							<ColorPalette
								value={ dividerColor }
								onChange={ ( val ) =>
									setAttributes( { dividerColor: val ?? '' } )
								}
							/>
						</BaseControl>
					) }
				</PanelBody>
			</InspectorControls>
			<div { ...innerBlocksProps }>
				{ children }
				<Divider shape={ dividerTop } edge="top" color={ dividerColor } />
				<Divider shape={ dividerBottom } edge="bottom" color={ dividerColor } />
			</div>
		</>
	);
}
