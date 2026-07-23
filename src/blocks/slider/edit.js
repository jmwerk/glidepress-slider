import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	InnerBlocks,
	useBlockProps,
	ColorPalette,
} from '@wordpress/block-editor';
import {
	BaseControl,
	PanelBody,
	ToggleControl,
	RangeControl,
	SelectControl,
	TextControl,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { useSelect } from '@wordpress/data';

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

const OVERFLOW_HELP = __(
	'Only available with the Slide effect.',
	'glidepress-slider'
);

const ARROW_PATHS = {
	prev: 'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z',
	next: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
};

// Checkerboard backdrop so both light and dark colors stay visible.
const PREVIEW_STYLE = {
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	gap: '12px',
	padding: '16px',
	marginBottom: '16px',
	borderRadius: '4px',
	border: '1px solid #ddd',
	background:
		'repeating-conic-gradient(#e8e8e8 0% 25%, #f8f8f8 0% 50%) 0 0 / 16px 16px',
};

function ArrowPreview( { size, radius, color, background } ) {
	const arrowStyle = {
		display: 'inline-flex',
		alignItems: 'center',
		justifyContent: 'center',
		width: `${ size }px`,
		height: `${ size }px`,
		borderRadius: `${ radius }%`,
		background,
		color,
	};

	return (
		<div style={ PREVIEW_STYLE } aria-hidden="true">
			{ [ 'prev', 'next' ].map( ( direction ) => (
				<span key={ direction } style={ arrowStyle }>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ {
							width: '55%',
							height: '55%',
							fill: 'currentColor',
							display: 'block',
						} }
					>
						<path d={ ARROW_PATHS[ direction ] } />
					</svg>
				</span>
			) ) }
		</div>
	);
}

// BaseControl's `label` prop needs an `id` pointing at a single labellable
// element, but ColorPalette renders a group of swatch buttons — so label the
// group itself via `aria-label` and render the visible text separately.
function LabeledColorPalette( { label, value, onChange } ) {
	return (
		<BaseControl __nextHasNoMarginBottom>
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<ColorPalette
				aria-label={ label }
				value={ value }
				onChange={ onChange }
			/>
		</BaseControl>
	);
}

function PaginationPreview( { size, color, colorInactive, count } ) {
	return (
		<div style={ { ...PREVIEW_STYLE, gap: '6px' } } aria-hidden="true">
			{ Array.from( { length: count }, ( _, i ) => (
				<span
					key={ i }
					style={ {
						display: 'block',
						width: `${ size }px`,
						height: `${ size }px`,
						borderRadius: '50%',
						background: i === 0 ? color : colorInactive,
						transform: i === 0 ? 'scale(1.25)' : undefined,
					} }
				/>
			) ) }
		</div>
	);
}

export default function Edit( { attributes, setAttributes, clientId } ) {
	const {
		ariaLabel,
		effect,
		speed,
		loop,
		autoplay,
		autoplayDelay,
		autoplayPauseOnHover,
		autoplayShowPauseButton,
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

	// Number of slides, used to mirror the pagination dots in the preview.
	const slideCount = useSelect(
		( select ) => select( 'core/block-editor' ).getBlockCount( clientId ),
		[ clientId ]
	);

	// The editor's device-preview toggle; the canvas mirrors the responsive
	// slides-per-view value for whichever device is being previewed. The
	// store/selector is absent in some editors (widgets), hence the fallback.
	const deviceType = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.() ?? 'Desktop',
		[]
	);

	const perViewByDevice = {
		Mobile: slidesPerViewMobile,
		Tablet: slidesPerViewTablet,
		Desktop: slidesPerViewDesktop,
	};
	const gapByDevice = {
		Mobile: spaceBetweenMobile,
		Tablet: spaceBetweenTablet,
		Desktop: spaceBetweenDesktop,
	};

	// Non-slide effects always render one slide per view on the frontend.
	const perView = isSlideEffect
		? perViewByDevice[ deviceType ] ?? slidesPerViewDesktop
		: 1;
	const perViewGap = gapByDevice[ deviceType ] ?? spaceBetweenDesktop;

	const cssVars = useMemo(
		() => ( {
			'--arrow-color': arrowColor,
			'--arrow-bg': arrowBackground,
			'--arrow-radius': `${ arrowBorderRadius }%`,
			'--arrow-size': `${ arrowSize }px`,
			'--pagination-color': paginationColor,
			'--pagination-color-inactive': paginationColorInactive,
			'--pagination-size': `${ paginationSize }px`,
			'--gp-editor-per-view': perView,
			'--gp-editor-gap': `${ perViewGap }px`,
		} ),
		[
			arrowColor,
			arrowBackground,
			arrowBorderRadius,
			arrowSize,
			paginationColor,
			paginationColorInactive,
			paginationSize,
			perView,
			perViewGap,
		]
	);

	const blockProps = useBlockProps( {
		// Mirrors save.js, which keys the frontend class off `equalHeight`
		// alone, so the canvas and the published page always agree.
		className: [
			'glidepress-slider-editor',
			equalHeight && 'glidepress-slider-editor--equal-height',
		]
			.filter( Boolean )
			.join( ' ' ),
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
							isSlideEffect ? undefined : OVERFLOW_HELP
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
						<>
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
							<ToggleControl
								__nextHasNoMarginBottom
								label={ __(
									'Pause on hover',
									'glidepress-slider'
								) }
								checked={ autoplayPauseOnHover }
								onChange={ ( val ) =>
									setAttributes( {
										autoplayPauseOnHover: val,
									} )
								}
								help={ __(
									'Pause autoplay while the pointer is over the slider.',
									'glidepress-slider'
								) }
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={ __(
									'Show pause button',
									'glidepress-slider'
								) }
								checked={ autoplayShowPauseButton }
								onChange={ ( val ) =>
									setAttributes( {
										autoplayShowPauseButton: val,
									} )
								}
								help={ __(
									'Show a visible pause/play button so visitors can stop the slideshow (WCAG 2.2.2).',
									'glidepress-slider'
								) }
							/>
						</>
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

				{ arrows && (
					<PanelBody
						title={ __( 'Arrow Style', 'glidepress-slider' ) }
						initialOpen={ false }
					>
						<ArrowPreview
							size={ arrowSize }
							radius={ arrowBorderRadius }
							color={ arrowColor }
							background={ arrowBackground }
						/>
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
							label={ __(
								'Border radius (%)',
								'glidepress-slider'
							) }
							value={ arrowBorderRadius }
							onChange={ ( val ) =>
								setAttributes( { arrowBorderRadius: val } )
							}
							min={ 0 }
							max={ 50 }
						/>
						<LabeledColorPalette
							label={ __( 'Icon color', 'glidepress-slider' ) }
							value={ arrowColor }
							onChange={ ( val ) =>
								setAttributes( {
									arrowColor: val || '#ffffff',
								} )
							}
						/>
						<LabeledColorPalette
							label={ __(
								'Background color',
								'glidepress-slider'
							) }
							value={ arrowBackground }
							onChange={ ( val ) =>
								setAttributes( {
									arrowBackground: val || 'rgba(0,0,0,0.5)',
								} )
							}
						/>
					</PanelBody>
				) }

				{ pagination && (
					<PanelBody
						title={ __( 'Pagination Style', 'glidepress-slider' ) }
						initialOpen={ false }
					>
						<PaginationPreview
							size={ paginationSize }
							color={ paginationColor }
							colorInactive={ paginationColorInactive }
							count={ slideCount || 3 }
						/>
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
						<LabeledColorPalette
							label={ __(
								'Active dot color',
								'glidepress-slider'
							) }
							value={ paginationColor }
							onChange={ ( val ) =>
								setAttributes( {
									paginationColor: val || '#007aff',
								} )
							}
						/>
						<LabeledColorPalette
							label={ __(
								'Inactive dot color',
								'glidepress-slider'
							) }
							value={ paginationColorInactive }
							onChange={ ( val ) =>
								setAttributes( {
									paginationColorInactive:
										val || 'rgba(0,0,0,0.3)',
								} )
							}
						/>
					</PanelBody>
				) }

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
