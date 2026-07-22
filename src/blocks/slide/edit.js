import { __ } from '@wordpress/i18n';
import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';

const TEMPLATE = [
	[ 'core/image' ],
	[
		'core/paragraph',
		{ placeholder: __( 'Slide content…', 'glidepress-slider' ) },
	],
];

export default function Edit() {
	const blockProps = useBlockProps( {
		className: 'glidepress-slide swiper-slide',
	} );
	const innerBlocksProps = useInnerBlocksProps( blockProps, {
		template: TEMPLATE,
	} );

	return <div { ...innerBlocksProps } />;
}
