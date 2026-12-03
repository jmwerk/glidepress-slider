/**
 * Starting layouts for a new slide. Each is an inner-blocks template of core
 * blocks, so a slide made from one saves exactly as the same blocks added by
 * hand would.
 */
import { __ } from '@wordpress/i18n';
import { createBlock, createBlocksFromInnerBlocksTemplate } from '@wordpress/blocks';

export const SLIDE_LAYOUTS = [
	{
		name: 'image',
		title: __( 'Image and text', 'glidepress-slider' ),
		icon: 'format-image',
		// No template of its own: the slide block's default is image and text.
	},
	{
		name: 'call-to-action',
		title: __( 'Heading, text and button', 'glidepress-slider' ),
		icon: 'megaphone',
		template: [
			[ 'core/heading', { placeholder: __( 'Heading', 'glidepress-slider' ) } ],
			[ 'core/paragraph', { placeholder: __( 'Text…', 'glidepress-slider' ) } ],
			[ 'core/buttons', {}, [ [ 'core/button' ] ] ],
		],
	},
	{
		name: 'quote',
		title: __( 'Quote', 'glidepress-slider' ),
		icon: 'format-quote',
		template: [
			[
				'core/quote',
				{},
				[ [ 'core/paragraph', { placeholder: __( 'Quote…', 'glidepress-slider' ) } ] ],
			],
		],
	},
	{
		name: 'text',
		title: __( 'Text only', 'glidepress-slider' ),
		icon: 'editor-paragraph',
		template: [ [ 'core/paragraph', { placeholder: __( 'Slide content…', 'glidepress-slider' ) } ] ],
	},
];

/**
 * A new slide in a layout.
 *
 * @param {string} [name] Layout name; the default layout when omitted or unknown.
 * @return {Object} The slide block.
 */
export function slideInLayout( name ) {
	const template = SLIDE_LAYOUTS.find( ( layout ) => layout.name === name )?.template;
	return createBlock(
		'glidepress/slide',
		{},
		template ? createBlocksFromInnerBlocksTemplate( template ) : [],
	);
}
