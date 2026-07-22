import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';

export default function Save( { attributes } ) {
	const { hideOnMobile, hideOnTablet, hideOnDesktop } = attributes;

	const blockProps = useBlockProps.save( {
		// The hide classes are read by view.js, which detaches matching
		// slides before Swiper initialises, and by the stylesheet's no-JS
		// fallback media queries.
		className: [
			'swiper-slide',
			hideOnMobile && 'glidepress-slide--hide-mobile',
			hideOnTablet && 'glidepress-slide--hide-tablet',
			hideOnDesktop && 'glidepress-slide--hide-desktop',
		]
			.filter( Boolean )
			.join( ' ' ),
		'aria-roledescription': 'slide',
	} );
	const innerBlocksProps = useInnerBlocksProps.save( blockProps );

	return <div { ...innerBlocksProps } />;
}
