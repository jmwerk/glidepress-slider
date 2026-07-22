import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import { PanelBody, ToggleControl } from '@wordpress/components';
import { useSelect } from '@wordpress/data';

const TEMPLATE = [
	[ 'core/image' ],
	[
		'core/paragraph',
		{ placeholder: __( 'Slide content…', 'glidepress-slider' ) },
	],
];

export default function Edit( { attributes, setAttributes } ) {
	const { hideOnMobile, hideOnTablet, hideOnDesktop } = attributes;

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
			hiddenByDevice[ deviceType ] && 'glidepress-slide--editor-hidden',
		]
			.filter( Boolean )
			.join( ' ' ),
	} );
	const innerBlocksProps = useInnerBlocksProps( blockProps, {
		template: TEMPLATE,
	} );

	return (
		<>
			<InspectorControls>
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
