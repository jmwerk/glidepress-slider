import { __ } from '@wordpress/i18n';
import {
	BlockControls,
	useBlockProps,
	useInnerBlocksProps,
	/* eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- no stable equivalent; core/cover uses this same control. */
	__experimentalBlockAlignmentMatrixControl as BlockAlignmentMatrixControl,
} from '@wordpress/block-editor';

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
