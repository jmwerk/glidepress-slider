import { useBlockProps, InnerBlocks } from '@wordpress/block-editor';

const TEMPLATE = [
	[
		'core/group',
		{ layout: { type: 'constrained' } },
		[
			[ 'core/image' ],
			[ 'core/paragraph', { placeholder: 'Slide content…' } ],
		],
	],
];

export default function Edit() {
	const blockProps = useBlockProps( {
		className: 'glidepress-slide swiper-slide',
	} );

	return (
		<div { ...blockProps }>
			<InnerBlocks template={ TEMPLATE } />
		</div>
	);
}
