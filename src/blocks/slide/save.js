import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';

import { getContentPositionClassName } from './content-position';

export default function Save( { attributes } ) {
	const {
		hideOnMobile,
		hideOnTablet,
		hideOnDesktop,
		slideHeight,
		matchBackgroundHeight,
		backgroundAspectRatio,
		spaceContentEvenly,
		contentSpacing,
		contentPosition,
	} = attributes;

	// spaceContentEvenly is the 2.2.0-beta.1 boolean this control shipped
	// as; reading it as 'evenly' keeps blocks saved with the beta valid.
	const distribution =
		contentSpacing || ( spaceContentEvenly ? 'evenly' : '' );

	// The ratio was measured in the editor (see edit.js) — the frontend
	// can't measure a background image before first paint. Only emitted
	// while a background image is actually set, so a stale ratio left
	// behind after the image is removed doesn't shape an imageless slide.
	const hasBackgroundImage = !! attributes.style?.background?.backgroundImage?.url;
	const matchesBackground =
		matchBackgroundHeight && backgroundAspectRatio && hasBackgroundImage;

	// An explicit height beats the aspect-ratio match: once both width
	// (from Swiper) and height are determined, browsers ignore aspect-ratio.
	const wrapperStyle = {};
	if ( matchesBackground ) {
		wrapperStyle[ '--glidepress-slide-ratio' ] = backgroundAspectRatio;
	}
	if ( slideHeight ) {
		wrapperStyle.height = slideHeight;
	}

	const blockProps = useBlockProps.save( {
		// The hide classes are read by view.js, which detaches matching
		// slides before Swiper initialises, and by the stylesheet's no-JS
		// fallback media queries.
		className: [
			'swiper-slide',
			matchesBackground && 'glidepress-slide--match-bg',
			distribution && `glidepress-slide--space-${ distribution }`,
			getContentPositionClassName( contentPosition ),
			hideOnMobile && 'glidepress-slide--hide-mobile',
			hideOnTablet && 'glidepress-slide--hide-tablet',
			hideOnDesktop && 'glidepress-slide--hide-desktop',
		]
			.filter( Boolean )
			.join( ' ' ),
		style: Object.keys( wrapperStyle ).length ? wrapperStyle : undefined,
		'aria-roledescription': 'slide',
	} );
	const innerBlocksProps = useInnerBlocksProps.save( blockProps );

	return <div { ...innerBlocksProps } />;
}
