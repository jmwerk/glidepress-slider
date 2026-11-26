import { __ } from '@wordpress/i18n';
import {
	BlockControls,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';

import { BlockAlignmentMatrixControl } from '../slider/wp';
import { getOverlayPositionClassName } from './position';

const TEMPLATE = [
	[
		'core/heading',
		{ placeholder: __( 'Fixed headline…', 'glidepress-slider' ) },
	],
	[ 'core/buttons', {}, [ [ 'core/button' ] ] ],
];

export default function Edit( { attributes, setAttributes } ) {
	const blockProps = useBlockProps( {
		className: [
			'glidepress-overlay',
			getOverlayPositionClassName( attributes.contentPosition ),
		].join( ' ' ),
	} );
	const innerBlocksProps = useInnerBlocksProps( blockProps, {
		template: TEMPLATE,
	} );

	return (
		<>
			<BlockControls group="block">
				<BlockAlignmentMatrixControl
					label={ __( 'Change content position', 'glidepress-slider' ) }
					value={ attributes.contentPosition }
					onChange={ ( contentPosition ) =>
						setAttributes( { contentPosition } )
					}
				/>
			</BlockControls>
			<div { ...innerBlocksProps } />
		</>
	);
}
