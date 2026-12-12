/**
 * The Styles tab: a quick colour scheme, then the arrows' and the position
 * indicator's appearance as ToolsPanels, so every value can go back to its default.
 */
import { __ } from '@wordpress/i18n';
import { PanelBody } from '@wordpress/components';

import { arrowStyleAttributes, arrowStyleOf } from '../arrow-styles';
import { colorSchemeAttributes, colorSchemeOf } from '../color-schemes';
import { ArrowStyleControl, ColorSchemeControl } from '../controls';
import { DEFAULTS, renderControl } from '../inspector';
import { fromPresetColor, usePalette } from '../preset-colors';
import { ArrowPreview, PaginationPreview } from '../style-previews';
import { ToolsPanel } from '../wp';
import { isTicker } from './conditions';

const PAGINATION_TYPE_OPTIONS = [
	{ label: __( 'Dots', 'glidepress-slider' ), value: 'bullets' },
	{ label: __( 'Numbers', 'glidepress-slider' ), value: 'fraction' },
	{ label: __( 'Progress bar', 'glidepress-slider' ), value: 'progressbar' },
];

const PAGINATION_PLACEMENT_OPTIONS = [
	{ label: __( 'Over slides', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Below slides', 'glidepress-slider' ), value: 'below' },
];

const ARROW_PLACEMENT_OPTIONS = [
	{ label: __( 'Over', 'glidepress-slider' ), value: 'overlay' },
	{ label: __( 'Inset', 'glidepress-slider' ), value: 'inset' },
	{ label: __( 'Outside', 'glidepress-slider' ), value: 'gutter' },
];

/** @type {import('../inspector').ControlDescriptor[]} */
export const ARROWS = [
	{
		attribute: 'arrowPlacement',
		type: 'choice',
		label: __( 'Placement', 'glidepress-slider' ),
		hint: __(
			'Over: on top of the slides. Inset: slides stay full width and their content moves in to clear the arrows. Outside: slides narrow so the arrows sit beside them.',
			'glidepress-slider',
		),
		options: ARROW_PLACEMENT_OPTIONS,
	},
	{
		attribute: 'arrowSize',
		type: 'range',
		label: __( 'Size (px)', 'glidepress-slider' ),
	},
	{
		attribute: 'arrowBorderRadius',
		type: 'range',
		label: __( 'Corner rounding (%)', 'glidepress-slider' ),
		hint: __( '50% makes a circle.', 'glidepress-slider' ),
	},
	{
		attribute: 'arrowColor',
		type: 'color',
		label: __( 'Arrow color', 'glidepress-slider' ),
	},
	{
		attribute: 'arrowBackground',
		type: 'color',
		label: __( 'Background color', 'glidepress-slider' ),
	},
];

/** @type {import('../inspector').ControlDescriptor[]} */
export const PAGINATION = [
	{
		attribute: 'paginationType',
		type: 'choice',
		label: __( 'Style', 'glidepress-slider' ),
		options: PAGINATION_TYPE_OPTIONS,
	},
	{
		attribute: 'paginationPlacement',
		type: 'choice',
		label: __( 'Placement', 'glidepress-slider' ),
		options: PAGINATION_PLACEMENT_OPTIONS,
		// The progress bar always hugs the bottom edge of the slider, so it
		// has no placement choice.
		showIf: ( { paginationType } ) => paginationType !== 'progressbar',
	},
	{
		attribute: 'paginationSize',
		type: 'range',
		label: __( 'Dot size (px)', 'glidepress-slider' ),
		showIf: ( { paginationType } ) => paginationType === 'bullets',
	},
	{
		attribute: 'paginationColor',
		type: 'color',
		label: __( 'Current slide color', 'glidepress-slider' ),
	},
	{
		attribute: 'paginationColorInactive',
		type: 'color',
		label: __( 'Other slides color', 'glidepress-slider' ),
	},
];

/**
 * @param {Object} props
 * @param {Object} props.context    See renderControl().
 * @param {string} props.panelId    The slider's client ID, which the ToolsPanels key on.
 * @param {number} props.slideCount Slides, for the indicator preview.
 * @return {Element} The Styles tab's panels.
 */
export function StylePanels( { context, panelId, slideCount } ) {
	const { attributes, update } = context;
	const {
		arrows,
		arrowPlacement,
		arrowSize,
		arrowBorderRadius,
		arrowColor,
		arrowBackground,
		pagination,
		paginationType,
		paginationSize,
		paginationColor,
		paginationColorInactive,
	} = attributes;

	const palette = usePalette();
	const shown = ( color ) => fromPresetColor( color, palette );
	const renderStyle = ( control ) => renderControl( control, context, panelId );
	const resetAll = ( controls ) => () =>
		update(
			Object.fromEntries(
				controls.map( ( { attribute } ) => [ attribute, DEFAULTS[ attribute ] ] ),
			),
		);

	return (
		<>
			{ ( arrows || pagination ) && ! isTicker( attributes ) && (
				<PanelBody title={ __( 'Quick style', 'glidepress-slider' ) }>
					<ColorSchemeControl
						value={ colorSchemeOf( attributes, palette ) }
						onChange={ ( scheme ) =>
							update( colorSchemeAttributes( scheme, attributes, palette ) )
						}
					/>
				</PanelBody>
			) }
			{ arrows && ! isTicker( attributes ) && (
				<ToolsPanel
					label={ __( 'Arrows', 'glidepress-slider' ) }
					panelId={ panelId }
					resetAll={ resetAll( ARROWS ) }
				>
					<div className="glidepress-slider-editor__panel-preview">
						<ArrowPreview
							placement={ arrowPlacement }
							size={ arrowSize }
							radius={ arrowBorderRadius }
							color={ shown( arrowColor ) }
							background={ shown( arrowBackground ) }
						/>
					</div>
					<ArrowStyleControl
						value={ arrowStyleOf( attributes ) }
						onChange={ ( style ) =>
							update( arrowStyleAttributes( style, attributes ) )
						}
					/>
					{ ARROWS.map( renderStyle ) }
				</ToolsPanel>
			) }
			{ pagination && ! isTicker( attributes ) && (
				<ToolsPanel
					label={ __( 'Position indicator', 'glidepress-slider' ) }
					panelId={ panelId }
					resetAll={ resetAll( PAGINATION ) }
				>
					<div className="glidepress-slider-editor__panel-preview">
						<PaginationPreview
							type={ paginationType }
							size={ paginationSize }
							color={ shown( paginationColor ) }
							colorInactive={ shown( paginationColorInactive ) }
							count={ slideCount || 3 }
						/>
					</div>
					{ PAGINATION.map( renderStyle ) }
				</ToolsPanel>
			) }
		</>
	);
}
