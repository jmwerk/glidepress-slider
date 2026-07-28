import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	InnerBlocks,
	useBlockProps,
	ColorPalette,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	PanelBody,
	ToggleControl,
	RangeControl,
	SelectControl,
	TextControl,
	/* eslint-disable @wordpress/no-unsafe-wp-apis -- no stable equivalents exist; core's own tools use these controls. */
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	/* eslint-enable @wordpress/no-unsafe-wp-apis */
} from '@wordpress/components';
import { useMemo, useState } from '@wordpress/element';
import { useSelect } from '@wordpress/data';

import { COLOR_FALLBACKS, rangeProps } from './schema';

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

const PAGINATION_TYPE_OPTIONS = [
	{ label: __( 'Bullets', 'glidepress-slider' ), value: 'bullets' },
	{ label: __( 'Fraction', 'glidepress-slider' ), value: 'fraction' },
	{ label: __( 'Progress', 'glidepress-slider' ), value: 'progressbar' },
];

const PAGINATION_PLACEMENT_OPTIONS = [
	{ label: __( 'Over slides', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Below slides', 'glidepress-slider' ), value: 'below' },
];

const ARROW_PLACEMENT_OPTIONS = [
	{ label: __( 'Overlay', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Inset', 'glidepress-slider' ), value: 'inset' },
	{ label: __( 'Gutter', 'glidepress-slider' ), value: 'gutter' },
];

const RESPONSIVE_DEVICE_OPTIONS = [
	{ label: __( 'Mobile', 'glidepress-slider' ), value: 'Mobile' },
	{ label: __( 'Tablet', 'glidepress-slider' ), value: 'Tablet' },
	{ label: __( 'Desktop', 'glidepress-slider' ), value: 'Desktop' },
];

// The breakpoint each device covers, shown under the switcher so the two
// controls below it always say which screens they affect.
const DEVICE_RANGE_HELP = {
	Mobile: __( 'Applies below 768px.', 'glidepress-slider' ),
	Tablet: __( 'Applies from 768px to 1023px.', 'glidepress-slider' ),
	Desktop: __( 'Applies at 1024px and up.', 'glidepress-slider' ),
};

const PER_VIEW_ATTRIBUTE = {
	Mobile: 'slidesPerViewMobile',
	Tablet: 'slidesPerViewTablet',
	Desktop: 'slidesPerViewDesktop',
};

const PER_GROUP_ATTRIBUTE = {
	Mobile: 'slidesPerGroupMobile',
	Tablet: 'slidesPerGroupTablet',
	Desktop: 'slidesPerGroupDesktop',
};

const SPACE_BETWEEN_ATTRIBUTE = {
	Mobile: 'spaceBetweenMobile',
	Tablet: 'spaceBetweenTablet',
	Desktop: 'spaceBetweenDesktop',
};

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

// A mini slider showing where the arrows land for the chosen placement, and
// what they look like (size, radius, colour). Placement is the setting that
// most needs seeing, and drawing the arrows styled lets this double as the
// appearance preview. A grey bar stands in for the slide's content: under the
// arrows for 'overlay', pushed clear for 'inset', filling a narrowed slide for
// 'gutter'.
function ArrowPreview( { placement, size, radius, color, background } ) {
	const isGutter = placement === 'gutter';
	const isInset = placement === 'inset';

	// The room a 'gutter' arrow reserves beside the slides, and the distance an
	// 'inset' slide's content is pushed in: the button plus a little breathing
	// space, echoing the stylesheet's --gp-arrow-clearance.
	const clearance = size + 12;

	const arrowStyle = {
		position: 'absolute',
		top: '50%',
		transform: 'translateY(-50%)',
		zIndex: 2,
		display: 'inline-flex',
		alignItems: 'center',
		justifyContent: 'center',
		width: `${ size }px`,
		height: `${ size }px`,
		borderRadius: `${ radius }%`,
		background,
		color,
	};

	const svgStyle = {
		width: '55%',
		height: '55%',
		fill: 'currentColor',
		display: 'block',
	};

	return (
		<div style={ { ...PREVIEW_STYLE, display: 'block' } } aria-hidden="true">
			<div
				style={ {
					position: 'relative',
					display: 'flex',
					alignItems: 'center',
					minHeight: `${ size + 8 }px`,
				} }
			>
				<span
					style={ {
						...arrowStyle,
						insetInlineStart: isGutter ? '0' : '4px',
					} }
				>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ svgStyle }
					>
						<path d={ ARROW_PATHS.prev } />
					</svg>
				</span>

				<div
					style={ {
						flex: '1 1 auto',
						height: `${ size }px`,
						borderRadius: '4px',
						background: '#dfe4ec',
						overflow: 'hidden',
						display: 'flex',
						alignItems: 'center',
						marginInline: isGutter ? `${ clearance }px` : 0,
					} }
				>
					<div
						style={ {
							flex: '1 1 auto',
							height: '8px',
							borderRadius: '4px',
							background: '#9aa7ba',
							marginInline: isInset ? `${ clearance }px` : '8px',
						} }
					/>
				</div>

				<span
					style={ {
						...arrowStyle,
						insetInlineEnd: isGutter ? '0' : '4px',
					} }
				>
					<svg
						viewBox="0 0 24 24"
						xmlns="http://www.w3.org/2000/svg"
						focusable="false"
						style={ svgStyle }
					>
						<path d={ ARROW_PATHS.next } />
					</svg>
				</span>
			</div>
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

// A control label with a trailing info icon that reveals its explanation on
// hover or focus, replacing the help text that used to sit beneath each
// setting. The trigger is a real Button, so it carries its own accessible
// tooltip and keyboard focus; per the HTML spec, clicking an interactive
// element inside a <label> does not activate the labelled control, so the
// icon can live inside the label without toggling it.
function HintLabel( { text, hint } ) {
	return (
		<span className="glidepress-hint">
			{ text }
			<Button
				className="glidepress-hint__icon"
				icon="info-outline"
				iconSize={ 16 }
				label={ hint }
				showTooltip
				tooltipPosition="top center"
			/>
		</span>
	);
}

// Mirrors the three frontend pagination types so the sidebar preview matches
// what publishes: dots, a "1 / N" fraction, or a part-filled progress bar.
function PaginationPreview( { type, size, color, colorInactive, count } ) {
	if ( type === 'fraction' ) {
		return (
			<div style={ PREVIEW_STYLE } aria-hidden="true">
				<span style={ { fontSize: '16px', fontWeight: 600 } }>
					<span style={ { color } }>1</span>
					<span style={ { color: colorInactive } }>
						{ ` / ${ count }` }
					</span>
				</span>
			</div>
		);
	}

	if ( type === 'progressbar' ) {
		return (
			<div style={ PREVIEW_STYLE } aria-hidden="true">
				<span
					style={ {
						position: 'relative',
						width: '80%',
						height: '4px',
						borderRadius: '2px',
						overflow: 'hidden',
						background: colorInactive,
					} }
				>
					<span
						style={ {
							position: 'absolute',
							inset: 0,
							width: `${ 100 / Math.max( count, 1 ) }%`,
							background: color,
						} }
					/>
				</span>
			</div>
		);
	}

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
		arrowPlacement,
		pagination,
		paginationType,
		paginationPlacement,
		keyboard,
		draggable,
		overflow,
		equalHeight,
		slidesPerViewMobile,
		slidesPerViewTablet,
		slidesPerViewDesktop,
		slidesPerGroupMobile,
		slidesPerGroupTablet,
		slidesPerGroupDesktop,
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
		[ clientId ],
	);

	// The editor's device-preview toggle; the canvas mirrors the responsive
	// slides-per-view value for whichever device is being previewed. The
	// store/selector is absent in some editors (widgets), hence the fallback.
	const deviceType = useSelect(
		( select ) => select( 'core/editor' )?.getDeviceType?.() ?? 'Desktop',
		[],
	);

	// Which device the Responsive panel is editing. Seeded once from the
	// editor's preview as a convenience, then wholly inspector-local: it
	// never dispatches setDeviceType, so switching it leaves the canvas
	// preview alone (and it does not follow later preview changes either).
	const [ responsiveDevice, setResponsiveDevice ] = useState( deviceType );

	const perViewByDevice = {
		Mobile: slidesPerViewMobile,
		Tablet: slidesPerViewTablet,
		Desktop: slidesPerViewDesktop,
	};
	const perGroupByDevice = {
		Mobile: slidesPerGroupMobile,
		Tablet: slidesPerGroupTablet,
		Desktop: slidesPerGroupDesktop,
	};
	const gapByDevice = {
		Mobile: spaceBetweenMobile,
		Tablet: spaceBetweenTablet,
		Desktop: spaceBetweenDesktop,
	};

	const selectedPerView = perViewByDevice[ responsiveDevice ];

	// Lowering slides per view drags the group down with it: advancing by more
	// than a screenful would step over slides nobody ever sees.
	const onPerViewChange = ( val ) =>
		setAttributes( {
			[ PER_VIEW_ATTRIBUTE[ responsiveDevice ] ]: val,
			...( perGroupByDevice[ responsiveDevice ] > val && {
				[ PER_GROUP_ATTRIBUTE[ responsiveDevice ] ]: val,
			} ),
		} );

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
		],
	);

	const blockProps = useBlockProps( {
		// Mirrors save.js, which keys the frontend classes off `equalHeight`
		// and `paginationPlacement`, so the canvas and the published page
		// always agree.
		className: [
			'glidepress-slider-editor',
			equalHeight && 'glidepress-slider-editor--equal-height',
			paginationPlacement === 'below' &&
				'glidepress-slider-editor--pagination-below',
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
						label={
							<HintLabel
								text={ __( 'ARIA Label', 'glidepress-slider' ) }
								hint={ __(
									'The accessible name announced to screen readers for the whole slider.',
									'glidepress-slider',
								) }
							/>
						}
						value={ ariaLabel }
						onChange={ ( val ) =>
							setAttributes( { ariaLabel: val } )
						}
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __( 'Loop', 'glidepress-slider' ) }
								hint={ __(
									'Continue from the last slide back to the first instead of stopping at the end.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ loop }
						onChange={ ( val ) => setAttributes( { loop: val } ) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Equal height slides',
									'glidepress-slider',
								) }
								hint={ __(
									'Stretch every slide to match the tallest one. Slide effect only.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ equalHeight }
						onChange={ ( val ) =>
							setAttributes( { equalHeight: val } )
						}
						disabled={ ! isSlideEffect }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Overflow / peek effect',
									'glidepress-slider',
								) }
								hint={ __(
									'Reveal a sliver of the neighbouring slides on each side. Slide effect only.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ overflow }
						onChange={ ( val ) =>
							setAttributes( { overflow: val } )
						}
						disabled={ ! isSlideEffect }
					/>
				</PanelBody>

				<PanelBody
					title={ __( 'Transition', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<SelectControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __( 'Effect', 'glidepress-slider' ) }
								hint={ __(
									'The animation used when moving from one slide to the next.',
									'glidepress-slider',
								) }
							/>
						}
						value={ effect }
						options={ EFFECT_OPTIONS }
						onChange={ ( val ) => setAttributes( { effect: val } ) }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __( 'Duration (ms)', 'glidepress-slider' ) }
								hint={ __(
									'How long each slide transition takes, in milliseconds.',
									'glidepress-slider',
								) }
							/>
						}
						value={ speed }
						onChange={ ( val ) => setAttributes( { speed: val } ) }
						{ ...rangeProps( 'speed' ) }
					/>
				</PanelBody>

				<PanelBody
					title={ __( 'Autoplay', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Enable autoplay',
									'glidepress-slider',
								) }
								hint={ __(
									'Advance the slides automatically without visitor interaction.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ autoplay }
						onChange={ ( val ) =>
							setAttributes( { autoplay: val } )
						}
					/>
					{ autoplay && (
						<>
							<RangeControl
								__nextHasNoMarginBottom
								label={
									<HintLabel
										text={ __(
											'Delay (ms)',
											'glidepress-slider',
										) }
										hint={ __(
											'How long each slide stays on screen before the next advances.',
											'glidepress-slider',
										) }
									/>
								}
								value={ autoplayDelay }
								onChange={ ( val ) =>
									setAttributes( { autoplayDelay: val } )
								}
								{ ...rangeProps( 'autoplayDelay' ) }
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={
									<HintLabel
										text={ __(
											'Pause on hover',
											'glidepress-slider',
										) }
										hint={ __(
											'Pause autoplay while the pointer is over the slider.',
											'glidepress-slider',
										) }
									/>
								}
								checked={ autoplayPauseOnHover }
								onChange={ ( val ) =>
									setAttributes( {
										autoplayPauseOnHover: val,
									} )
								}
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={
									<HintLabel
										text={ __(
											'Show pause button',
											'glidepress-slider',
										) }
										hint={ __(
											'Show a visible pause/play button so visitors can stop the slideshow (WCAG 2.2.2).',
											'glidepress-slider',
										) }
									/>
								}
								checked={ autoplayShowPauseButton }
								onChange={ ( val ) =>
									setAttributes( {
										autoplayShowPauseButton: val,
									} )
								}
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
						label={
							<HintLabel
								text={ __( 'Show arrows', 'glidepress-slider' ) }
								hint={ __(
									'Display the previous and next arrow buttons.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ arrows }
						onChange={ ( val ) => setAttributes( { arrows: val } ) }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Show pagination',
									'glidepress-slider',
								) }
								hint={ __(
									'Display the slide-position indicator (bullets, fraction or progress bar).',
									'glidepress-slider',
								) }
							/>
						}
						checked={ pagination }
						onChange={ ( val ) =>
							setAttributes( { pagination: val } )
						}
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Keyboard navigation',
									'glidepress-slider',
								) }
								hint={ __(
									'Let visitors move between slides with the left and right arrow keys.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ keyboard }
						onChange={ ( val ) =>
							setAttributes( { keyboard: val } )
						}
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Drag and swipe',
									'glidepress-slider',
								) }
								hint={ __(
									'Let visitors change slides by dragging with the mouse or swiping on touch.',
									'glidepress-slider',
								) }
							/>
						}
						checked={ draggable }
						onChange={ ( val ) =>
							setAttributes( { draggable: val } )
						}
					/>
				</PanelBody>

				{ arrows && (
					<PanelBody
						title={ __( 'Arrows', 'glidepress-slider' ) }
						initialOpen={ false }
					>
						<ArrowPreview
							placement={ arrowPlacement }
							size={ arrowSize }
							radius={ arrowBorderRadius }
							color={ arrowColor }
							background={ arrowBackground }
						/>
						<ToggleGroupControl
							__nextHasNoMarginBottom
							isBlock
							label={
								<HintLabel
									text={ __(
										'Placement',
										'glidepress-slider',
									) }
									hint={ __(
										'Overlay: arrows sit on top of the slides and can cover edge content. Inset: slides stay full width and their content is padded inward so the arrows clear it. Gutter: the slides are narrowed so the arrows sit in the gutters to either side. Inset and Gutter keep the arrows on screen at any width.',
										'glidepress-slider',
									) }
								/>
							}
							value={ arrowPlacement }
							onChange={ ( val ) =>
								setAttributes( { arrowPlacement: val } )
							}
						>
							{ ARROW_PLACEMENT_OPTIONS.map( ( option ) => (
								<ToggleGroupControlOption
									key={ option.value }
									value={ option.value }
									label={ option.label }
								/>
							) ) }
						</ToggleGroupControl>
						<RangeControl
							__nextHasNoMarginBottom
							label={
								<HintLabel
									text={ __( 'Size (px)', 'glidepress-slider' ) }
									hint={ __(
										'Width and height of the round arrow buttons.',
										'glidepress-slider',
									) }
								/>
							}
							value={ arrowSize }
							onChange={ ( val ) =>
								setAttributes( { arrowSize: val } )
							}
							{ ...rangeProps( 'arrowSize' ) }
						/>
						<RangeControl
							__nextHasNoMarginBottom
							label={
								<HintLabel
									text={ __(
										'Border radius (%)',
										'glidepress-slider',
									) }
									hint={ __(
										'Corner rounding of the arrow buttons; 50% makes a full circle.',
										'glidepress-slider',
									) }
								/>
							}
							value={ arrowBorderRadius }
							onChange={ ( val ) =>
								setAttributes( { arrowBorderRadius: val } )
							}
							{ ...rangeProps( 'arrowBorderRadius' ) }
						/>
						<LabeledColorPalette
							label={
								<HintLabel
									text={ __(
										'Icon color',
										'glidepress-slider',
									) }
									hint={ __(
										'Colour of the arrow glyph.',
										'glidepress-slider',
									) }
								/>
							}
							value={ arrowColor }
							onChange={ ( val ) =>
								setAttributes( {
									arrowColor:
										val || COLOR_FALLBACKS.arrowColor,
								} )
							}
						/>
						<LabeledColorPalette
							label={
								<HintLabel
									text={ __(
										'Background color',
										'glidepress-slider',
									) }
									hint={ __(
										'Colour of the circle behind each arrow.',
										'glidepress-slider',
									) }
								/>
							}
							value={ arrowBackground }
							onChange={ ( val ) =>
								setAttributes( {
									arrowBackground:
										val || COLOR_FALLBACKS.arrowBackground,
								} )
							}
						/>
					</PanelBody>
				) }

				{ pagination && (
					<PanelBody
						title={ __( 'Pagination', 'glidepress-slider' ) }
						initialOpen={ false }
					>
						<PaginationPreview
							type={ paginationType }
							size={ paginationSize }
							color={ paginationColor }
							colorInactive={ paginationColorInactive }
							count={ slideCount || 3 }
						/>
						<ToggleGroupControl
							__nextHasNoMarginBottom
							isBlock
							label={
								<HintLabel
									text={ __( 'Type', 'glidepress-slider' ) }
									hint={ __(
										'Show bullets, a “1 / N” fraction, or a progress bar.',
										'glidepress-slider',
									) }
								/>
							}
							value={ paginationType }
							onChange={ ( val ) =>
								setAttributes( { paginationType: val } )
							}
						>
							{ PAGINATION_TYPE_OPTIONS.map( ( option ) => (
								<ToggleGroupControlOption
									key={ option.value }
									value={ option.value }
									label={ option.label }
								/>
							) ) }
						</ToggleGroupControl>
						{ /* The progress bar always hugs the bottom edge of the
						     slider, so it has no placement choice. */ }
						{ paginationType !== 'progressbar' && (
							<ToggleGroupControl
								__nextHasNoMarginBottom
								isBlock
								label={
									<HintLabel
										text={ __(
											'Placement',
											'glidepress-slider',
										) }
										hint={ __(
											'Overlay the indicator on the slides or place it in flow below them.',
											'glidepress-slider',
										) }
									/>
								}
								value={ paginationPlacement }
								onChange={ ( val ) =>
									setAttributes( {
										paginationPlacement: val,
									} )
								}
							>
								{ PAGINATION_PLACEMENT_OPTIONS.map(
									( option ) => (
										<ToggleGroupControlOption
											key={ option.value }
											value={ option.value }
											label={ option.label }
										/>
									),
								) }
							</ToggleGroupControl>
						) }
						{ paginationType === 'bullets' && (
							<RangeControl
								__nextHasNoMarginBottom
								label={
									<HintLabel
										text={ __(
											'Dot size (px)',
											'glidepress-slider',
										) }
										hint={ __(
											'Diameter of each pagination bullet.',
											'glidepress-slider',
										) }
									/>
								}
								value={ paginationSize }
								onChange={ ( val ) =>
									setAttributes( { paginationSize: val } )
								}
								{ ...rangeProps( 'paginationSize' ) }
							/>
						) }
						<LabeledColorPalette
							label={
								<HintLabel
									text={ __(
										'Active dot color',
										'glidepress-slider',
									) }
									hint={ __(
										'Colour of the indicator for the current slide.',
										'glidepress-slider',
									) }
								/>
							}
							value={ paginationColor }
							onChange={ ( val ) =>
								setAttributes( {
									paginationColor:
										val || COLOR_FALLBACKS.paginationColor,
								} )
							}
						/>
						<LabeledColorPalette
							label={
								<HintLabel
									text={ __(
										'Inactive dot color',
										'glidepress-slider',
									) }
									hint={ __(
										'Colour of the indicator for the other slides.',
										'glidepress-slider',
									) }
								/>
							}
							value={ paginationColorInactive }
							onChange={ ( val ) =>
								setAttributes( {
									paginationColorInactive:
										val ||
										COLOR_FALLBACKS.paginationColorInactive,
								} )
							}
						/>
					</PanelBody>
				) }

				<PanelBody
					title={ __( 'Responsive', 'glidepress-slider' ) }
					initialOpen={ false }
				>
					<ToggleGroupControl
						__nextHasNoMarginBottom
						isBlock
						label={
							<HintLabel
								text={ __( 'Device', 'glidepress-slider' ) }
								hint={ __(
									'Choose which breakpoint the settings below apply to. This does not change the editor’s device preview.',
									'glidepress-slider',
								) }
							/>
						}
						value={ responsiveDevice }
						onChange={ setResponsiveDevice }
					>
						{ RESPONSIVE_DEVICE_OPTIONS.map( ( option ) => (
							<ToggleGroupControlOption
								key={ option.value }
								value={ option.value }
								label={ option.label }
							/>
						) ) }
					</ToggleGroupControl>
					{ /* Visible rather than a tooltip: it reflects the current
					     selection, so it has to change with it. */ }
					<p className="components-base-control__help">
						{ DEVICE_RANGE_HELP[ responsiveDevice ] }
					</p>
					<RangeControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Slides per view',
									'glidepress-slider',
								) }
								hint={ __(
									'How many slides are visible at once on the selected device. Slide effect only.',
									'glidepress-slider',
								) }
							/>
						}
						value={ selectedPerView }
						onChange={ onPerViewChange }
						{ ...rangeProps( 'slidesPerView' ) }
						disabled={ ! isSlideEffect }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Slides to advance',
									'glidepress-slider',
								) }
								hint={ __(
									'How many slides each arrow, swipe or keyboard step moves. Never more than are on screen, so it needs more than one slide per view.',
									'glidepress-slider',
								) }
							/>
						}
						value={ perGroupByDevice[ responsiveDevice ] }
						onChange={ ( val ) =>
							setAttributes( {
								[ PER_GROUP_ATTRIBUTE[ responsiveDevice ] ]:
									val,
							} )
						}
						min={ rangeProps( 'slidesPerGroup' ).min }
						// Capped at this tier's slides per view, so a step can
						// never jump over a slide nobody has seen.
						max={ Math.max( selectedPerView, 1 ) }
						disabled={ ! isSlideEffect || selectedPerView < 2 }
					/>
					<RangeControl
						__nextHasNoMarginBottom
						label={
							<HintLabel
								text={ __(
									'Space between (px)',
									'glidepress-slider',
								) }
								hint={ __(
									'Gap between slides on the selected device.',
									'glidepress-slider',
								) }
							/>
						}
						value={ gapByDevice[ responsiveDevice ] }
						onChange={ ( val ) =>
							setAttributes( {
								[ SPACE_BETWEEN_ATTRIBUTE[
									responsiveDevice
								] ]: val,
							} )
						}
						{ ...rangeProps( 'spaceBetween' ) }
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
