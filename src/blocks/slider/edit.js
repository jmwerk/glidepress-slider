import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	InnerBlocks,
	useBlockProps,
	PanelColorSettings,
} from '@wordpress/block-editor';
import {
	PanelBody,
	ToggleControl,
	RangeControl,
	SelectControl,
	TextControl,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';

const ALLOWED_BLOCKS = [ 'glidepress/slide' ];

const TEMPLATE = [
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
	[ 'glidepress/slide' ],
];

const EFFECT_OPTIONS = [
	{ label: __( 'Slide', 'glidepress-slider' ), value: 'slide' },
	{ label: __( 'Fade', 'glidepress-slider' ), value: 'fade' },
	{ label: __( 'Flip', 'glidepress-slider' ), value: 'flip' },
	{ label: __( 'Creative', 'glidepress-slider' ), value: 'creative' },
];

export default function Edit( { attributes, setAttributes } ) {
	const {
		ariaLabel,
		effect,
		speed,
		loop,
		autoplay,
		autoplayDelay,
		arrows,
		pagination,
		keyboard,
		overflow,
		equalHeight,
		slidesPerViewMobile,
		slidesPerViewTablet,
		slidesPerViewDesktop,
		spaceBetweenMobile,
		spaceBetweenTablet,
		spaceBetweenDesktop,
		arrowColor,
		arrowBackground,
		arrowBorderRadius,
		arrowSize,
		paginationColor,
		paginationColorInactive,
		paginationSize,
	} = attributes;

	const isSlideEffect = effect === 'slide';

	const cssVars = useMemo(
		() => ( {
			'--arrow-color': arrowColor,
			'--arrow-bg': arrowBackground,
			'--arrow-radius': `${ arrowBorderRadius }%`,
			'--arrow-size': `${ arrowSize }px`,
			'--pagination-color': paginationColor,
			'--pagination-color-inactive': paginationColorInactive,
			'--pagination-size': `${ paginationSize }px`,
		} ),
		[
			arrowColor,
			arrowBackground,
			arrowBorderRadius,
			arrowSize,
			paginationColor,
			paginationColorInactive,
			paginationSize,
		]
	);

	const blockProps = useBlockProps( {
		className: 'glidepress-slider-editor',
		style: cssVars,
	} );

	return (
		<>
			<InspectorControls>
				<PanelBody
					title={ __( 'General', 'glidepress-slider' ) }
					initialOpen
				>
					<TextControl
						__nextHasNoMarginBottom
						label={ __( 'ARIA Label', 'glidepress-slider' ) }
						value={ ariaLabel }
						onChange={ ( val ) =>
							setAttributes( { ariaLabel: val } )
						}
						help={ __(
							'Identifies the slider to screen readers.',
							'glidepress-slider'
						) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Loop', 'glidepress-slider' ) }
						checked={ loop }
						onChange={ ( val ) => setAttributes( { loop: val } ) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Equal height slides',
							'glidepress-slider'
						) }
						checked={ equalHeight }
						onChange={ ( val ) =>
							setAttributes( { equalHeight: val } )
						}
						disabled={ ! isSlideEffect }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Overflow / peek effect',
							'glidepress-slider'
						) }
						checked={ overflow }
						onChange={ ( val ) =>
							setAttributes( { overflow: val } )
						}
						disabled={ ! isSlideEffect }
						help={
							! isSlideEffect
								? __(
										'Only available with the Slide effect.',
										'glidepress-slider'
								  )
								: undefined
						}
					/>
				</PanelBody>

				<PanelBody
					title={ __( 'Transition', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<SelectControl
						__nextHasNoMarginBottom
						label={ __( 'Effect', 'glidepress-slider' ) }
						value={ effect }
						options={ EFFECT_OPTIONS }
						onChange={ ( val ) => setAttributes( { effect: val } ) }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Duration (ms)', 'glidepress-slider' ) }
						value={ speed }
						onChange={ ( val ) => setAttributes( { speed: val } ) }
						min={ 100 }
						max={ 2000 }
						step={ 50 }
					/>
				</PanelBody>

				<PanelBody
					title={ __( 'Autoplay', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Enable autoplay', 'glidepress-slider' ) }
						checked={ autoplay }
						onChange={ ( val ) =>
							setAttributes( { autoplay: val } )
						}
					/>
					{ autoplay && (
						<RangeControl
							__nextHasNoMarginBottom
							label={ __( 'Delay (ms)', 'glidepress-slider' ) }
							value={ autoplayDelay }
							onChange={ ( val ) =>
								setAttributes( { autoplayDelay: val } )
							}
							min={ 500 }
							max={ 10000 }
							step={ 500 }
						/>
					) }
				</PanelBody>

				<PanelBody
					title={ __( 'Navigation', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Show arrows', 'glidepress-slider' ) }
						checked={ arrows }
						onChange={ ( val ) => setAttributes( { arrows: val } ) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Show pagination', 'glidepress-slider' ) }
						checked={ pagination }
						onChange={ ( val ) =>
							setAttributes( { pagination: val } )
						}
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Keyboard navigation',
							'glidepress-slider'
						) }
						checked={ keyboard }
						onChange={ ( val ) =>
							setAttributes( { keyboard: val } )
						}
					/>
				</PanelBody>

				<PanelBody
					title={ __( 'Arrow Style', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Size (px)', 'glidepress-slider' ) }
						value={ arrowSize }
						onChange={ ( val ) =>
							setAttributes( { arrowSize: val } )
						}
						min={ 24 }
						max={ 80 }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Border radius (%)', 'glidepress-slider' ) }
						value={ arrowBorderRadius }
						onChange={ ( val ) =>
							setAttributes( { arrowBorderRadius: val } )
						}
						min={ 0 }
						max={ 50 }
					/>
				</PanelBody>

				<PanelColorSettings
					title={ __( 'Arrow Colors', 'glidepress-slider' ) }
					initialOpen={ false }
					colorSettings={ [
						{
							label: __( 'Icon', 'glidepress-slider' ),
							value: arrowColor,
							onChange: ( val ) =>
								setAttributes( {
									arrowColor: val || '#ffffff',
								} ),
						},
						{
							label: __( 'Background', 'glidepress-slider' ),
							value: arrowBackground,
							onChange: ( val ) =>
								setAttributes( {
									arrowBackground: val || 'rgba(0,0,0,0.5)',
								} ),
						},
					] }
				/>

				<PanelBody
					title={ __( 'Pagination Style', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Dot size (px)', 'glidepress-slider' ) }
						value={ paginationSize }
						onChange={ ( val ) =>
							setAttributes( { paginationSize: val } )
						}
						min={ 4 }
						max={ 24 }
					/>
				</PanelBody>

				<PanelColorSettings
					title={ __( 'Pagination Colors', 'glidepress-slider' ) }
					initialOpen={ false }
					colorSettings={ [
						{
							label: __( 'Active dot', 'glidepress-slider' ),
							value: paginationColor,
							onChange: ( val ) =>
								setAttributes( {
									paginationColor: val || '#007aff',
								} ),
						},
						{
							label: __( 'Inactive dot', 'glidepress-slider' ),
							value: paginationColorInactive,
							onChange: ( val ) =>
								setAttributes( {
									paginationColorInactive:
										val || 'rgba(0,0,0,0.3)',
								} ),
						},
					] }
				/>

				<PanelBody
					title={ __( 'Responsive', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					{ /* Mobile */ }
					<p
						className="components-base-control__label"
						style={ { fontWeight: 600 } }
					>
						{ __( 'Mobile (< 768px)', 'glidepress-slider' ) }
					</p>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Slides per view', 'glidepress-slider' ) }
						value={ slidesPerViewMobile }
						onChange={ ( val ) =>
							setAttributes( { slidesPerViewMobile: val } )
						}
						min={ 1 }
						max={ 6 }
						disabled={ ! isSlideEffect }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __(
							'Space between (px)',
							'glidepress-slider'
						) }
						value={ spaceBetweenMobile }
						onChange={ ( val ) =>
							setAttributes( { spaceBetweenMobile: val } )
						}
						min={ 0 }
						max={ 100 }
					/>

					{ /* Tablet */ }
					<p
						className="components-base-control__label"
						style={ { fontWeight: 600, marginTop: '16px' } }
					>
						{ __( 'Tablet (768px – 1023px)', 'glidepress-slider' ) }
					</p>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Slides per view', 'glidepress-slider' ) }
						value={ slidesPerViewTablet }
						onChange={ ( val ) =>
							setAttributes( { slidesPerViewTablet: val } )
						}
						min={ 1 }
						max={ 6 }
						disabled={ ! isSlideEffect }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __(
							'Space between (px)',
							'glidepress-slider'
						) }
						value={ spaceBetweenTablet }
						onChange={ ( val ) =>
							setAttributes( { spaceBetweenTablet: val } )
						}
						min={ 0 }
						max={ 100 }
					/>

					{ /* Desktop */ }
					<p
						className="components-base-control__label"
						style={ { fontWeight: 600, marginTop: '16px' } }
					>
						{ __( 'Desktop (≥ 1024px)', 'glidepress-slider' ) }
					</p>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Slides per view', 'glidepress-slider' ) }
						value={ slidesPerViewDesktop }
						onChange={ ( val ) =>
							setAttributes( { slidesPerViewDesktop: val } )
						}
						min={ 1 }
						max={ 6 }
						disabled={ ! isSlideEffect }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __(
							'Space between (px)',
							'glidepress-slider'
						) }
						value={ spaceBetweenDesktop }
						onChange={ ( val ) =>
							setAttributes( { spaceBetweenDesktop: val } )
						}
						min={ 0 }
						max={ 100 }
					/>
				</PanelBody>
			</InspectorControls>

			<div { ...blockProps }>
				<span className="glidepress-slider-editor__label">
					{ __( 'GlidePress Slider', 'glidepress-slider' ) }
				</span>
				<InnerBlocks
					allowedBlocks={ ALLOWED_BLOCKS }
					template={ TEMPLATE }
					orientation="horizontal"
				/>
			</div>
		</>
	);
}
