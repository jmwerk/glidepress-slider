import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';

import { getOverlayPositionClassName } from './position';

export default function Save( { attributes } ) {
	const blockProps = useBlockProps.save( {
		className: [
			'glidepress-overlay',
			getOverlayPositionClassName( attributes.contentPosition ),
		].join( ' ' ),
	} );

	return <div { ...useInnerBlocksProps.save( blockProps ) } />;
}
