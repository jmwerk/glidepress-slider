import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import {
	PanelBody,
	ToggleControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- no stable unit input exists; this is the same control core's min-height support uses.
	__experimentalUnitControl as UnitControl,
} from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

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

export default function Edit( { attributes, setAttributes } ) {
	const {
		hideOnMobile,
		hideOnTablet,
		hideOnDesktop,
		slideHeight,
		matchBackgroundHeight,
		backgroundAspectRatio,
		spaceContentEvenly,
	} = attributes;

	// Set via the block's Background support (Styles → Background).
	const backgroundImage = attributes.style?.background?.backgroundImage;
	const imageUrl = backgroundImage?.url;
	const imageId = backgroundImage?.id;

	const media = useSelect(
		( select ) =>
			imageId ? select( coreStore ).getMedia( imageId ) : null,
		[ imageId ]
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

	let matchHelp = __(
		'Set a background image first (Styles → Background).',
		'glidepress-slider'
	);
	if ( imageUrl ) {
		matchHelp = __(
			'Size the slide to the image’s aspect ratio so the whole image is visible.',
			'glidepress-slider'
		);
	}

	// The editor's device-preview toggle; a slide hidden on the previewed
	// device is dimmed rather than removed so it stays editable. The
	// store/selector is absent in some editors (widgets), hence the fallback.
	const deviceType = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.() ?? 'Desktop',
		[]
	);

	const hiddenByDevice = {
		Mobile: hideOnMobile,
		Tablet: hideOnTablet,
		Desktop: hideOnDesktop,
	};

	const blockProps = useBlockProps( {
		className: [
			'glidepress-slide',
			'swiper-slide',
			matchesBackground && 'glidepress-slide--match-bg',
			spaceContentEvenly && 'glidepress-slide--space-evenly',
			hiddenByDevice[ deviceType ] && 'glidepress-slide--editor-hidden',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: Object.keys( wrapperStyle ).length ? wrapperStyle : undefined,
	} );
	const innerBlocksProps = useInnerBlocksProps( blockProps, {
		template: TEMPLATE,
	} );

	return (
		<>
			<InspectorControls>
				<PanelBody
					title={ __( 'Slide layout', 'glidepress-slider' ) }
					initialOpen
				>
					<UnitControl
						__next40pxDefaultSize
						label={ __( 'Slide height', 'glidepress-slider' ) }
						value={ slideHeight }
						units={ HEIGHT_UNITS }
						min={ 0 }
						onChange={ ( val ) =>
							setAttributes( { slideHeight: val ?? '' } )
						}
					/>
					{ /* UnitControl has no help prop; mirror BaseControl's. */ }
					<p className="components-base-control__help">
						{ __(
							'Fixed height in any unit — 100vh fills the screen. Leave empty for automatic height. Overrides the background-image match below.',
							'glidepress-slider'
						) }
					</p>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Match background image height',
							'glidepress-slider'
						) }
						checked={ matchBackgroundHeight }
						disabled={ ! imageUrl }
						onChange={ ( val ) =>
							setAttributes( { matchBackgroundHeight: val } )
						}
						help={ matchHelp }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Space content evenly',
							'glidepress-slider'
						) }
						checked={ spaceContentEvenly }
						onChange={ ( val ) =>
							setAttributes( { spaceContentEvenly: val } )
						}
						help={ __(
							'Distribute the slide’s blocks evenly from top to bottom.',
							'glidepress-slider'
						) }
					/>
				</PanelBody>
				<PanelBody
					title={ __( 'Responsive visibility', 'glidepress-slider' ) }
					initialOpen
				>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Hide on mobile', 'glidepress-slider' ) }
						checked={ hideOnMobile }
						onChange={ ( val ) =>
							setAttributes( { hideOnMobile: val } )
						}
						help={ __( '< 768px', 'glidepress-slider' ) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Hide on tablet', 'glidepress-slider' ) }
						checked={ hideOnTablet }
						onChange={ ( val ) =>
							setAttributes( { hideOnTablet: val } )
						}
						help={ __( '768px – 1023px', 'glidepress-slider' ) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Hide on desktop', 'glidepress-slider' ) }
						checked={ hideOnDesktop }
						onChange={ ( val ) =>
							setAttributes( { hideOnDesktop: val } )
						}
						help={ __( '≥ 1024px', 'glidepress-slider' ) }
					/>
					{ hideOnMobile && hideOnTablet && hideOnDesktop && (
						<p style={ { color: '#cc1818', marginBottom: 0 } }>
							{ __(
								'This slide is hidden on every screen size.',
								'glidepress-slider'
							) }
						</p>
					) }
				</PanelBody>
			</InspectorControls>
			<div { ...innerBlocksProps } />
		</>
	);
}
