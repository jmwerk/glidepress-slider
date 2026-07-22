/**
 * Registers the 1.x block names so existing content keeps working.
 *
 * Both blocks are hidden from the inserter — they exist only to parse, render
 * and convert content that predates 2.0.
 */

import { __ } from '@wordpress/i18n';
import { createBlock, registerBlockType } from '@wordpress/blocks';
import {
	InnerBlocks,
	useBlockProps,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { Button, Notice } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';

import SliderSave from '../slider/save';
import SlideSave from '../slide/save';
import {
	LEGACY_SLIDER_ATTRIBUTES,
	LegacySlideSave,
	LegacySliderSave,
	mapLegacyAttributes,
} from './migrate';

/**
 * Rebuild a legacy block tree using the 2.0 block names.
 *
 * @param {Object[]} innerBlocks Legacy inner blocks.
 * @return {Object[]} Converted inner blocks.
 */
function convertSlides( innerBlocks = [] ) {
	return innerBlocks.map( ( block ) => {
		if ( block.name !== 'jw/slide' ) {
			return block;
		}

		return createBlock(
			'glidepress/slide',
			{},
			convertSlides( block.innerBlocks )
		);
	} );
}

/**
 * Editor placeholder offering a one-click upgrade to the 2.0 block.
 *
 * @param {Object} props
 * @param {Object} props.attributes
 * @param {string} props.clientId
 * @return {JSX.Element} Element to render.
 */
function LegacySliderEdit( { attributes, clientId } ) {
	const blockProps = useBlockProps( {
		className: 'glidepress-slider-editor glidepress-slider-editor--legacy',
	} );

	const { replaceBlocks } = useDispatch( blockEditorStore );
	const innerBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks( clientId ),
		[ clientId ]
	);

	const convert = () =>
		replaceBlocks(
			clientId,
			createBlock(
				'glidepress/slider',
				mapLegacyAttributes( attributes ),
				convertSlides( innerBlocks )
			)
		);

	return (
		<div { ...blockProps }>
			<Notice status="warning" isDismissible={ false }>
				<p>
					{ __(
						'This slider was built with GlidePress Slider 1.x. It still works, but converting it enables the 2.0 settings.',
						'glidepress-slider'
					) }
				</p>
				<Button variant="primary" onClick={ convert }>
					{ __(
						'Convert to GlidePress Slider',
						'glidepress-slider'
					) }
				</Button>
			</Notice>
			<InnerBlocks allowedBlocks={ [ 'jw/slide' ] } />
		</div>
	);
}

/**
 * Editor view for a 1.x slide.
 *
 * @return {JSX.Element} Element to render.
 */
function LegacySlideEdit() {
	const blockProps = useBlockProps( {
		className: 'glidepress-slide swiper-slide',
	} );

	return (
		<div { ...blockProps }>
			<InnerBlocks />
		</div>
	);
}

registerBlockType( 'jw/slider', {
	apiVersion: 3,
	title: __( 'GlidePress Slider (1.x)', 'glidepress-slider' ),
	description: __(
		'A slider created with GlidePress Slider 1.x. Convert it to the current block to unlock the 2.0 settings.',
		'glidepress-slider'
	),
	category: 'media',
	icon: 'slides',
	textdomain: 'glidepress-slider',
	attributes: LEGACY_SLIDER_ATTRIBUTES,
	supports: {
		inserter: false,
		html: false,
		reusable: false,
	},
	edit: LegacySliderEdit,
	// Re-saving a 1.x slider emits current markup, so the frontend only has
	// to deal with legacy markup until the post is next opened and saved.
	save: ( { attributes } ) =>
		SliderSave( { attributes: mapLegacyAttributes( attributes ) } ),
	deprecated: [
		{
			attributes: LEGACY_SLIDER_ATTRIBUTES,
			supports: { html: false },
			save: LegacySliderSave,
		},
	],
	transforms: {
		to: [
			{
				type: 'block',
				blocks: [ 'glidepress/slider' ],
				transform: ( attributes, innerBlocks ) =>
					createBlock(
						'glidepress/slider',
						mapLegacyAttributes( attributes ),
						convertSlides( innerBlocks )
					),
			},
		],
	},
} );

registerBlockType( 'jw/slide', {
	apiVersion: 3,
	title: __( 'GlidePress Slide (1.x)', 'glidepress-slider' ),
	category: 'media',
	icon: 'format-image',
	textdomain: 'glidepress-slider',
	parent: [ 'jw/slider' ],
	attributes: {},
	supports: {
		inserter: false,
		html: false,
		reusable: false,
	},
	edit: LegacySlideEdit,
	save: SlideSave,
	deprecated: [
		{
			attributes: {},
			supports: { html: false },
			save: LegacySlideSave,
		},
	],
	transforms: {
		to: [
			{
				type: 'block',
				blocks: [ 'glidepress/slide' ],
				transform: ( attributes, innerBlocks ) =>
					createBlock( 'glidepress/slide', {}, innerBlocks ),
			},
		],
	},
} );
