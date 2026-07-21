/**
 * Attribute and markup compatibility for sliders authored with 1.x.
 *
 * 1.x registered `jw/slider` and `jw/slide`. 2.0 renamed both, which would
 * leave every existing slider as an unrecognised block. To avoid that, the
 * old names stay registered (hidden from the inserter) with a deprecation
 * entry matching the exact 1.x markup, so stored content still validates and
 * is migrated to the current save output on next save.
 */

import { InnerBlocks } from '@wordpress/block-editor';

import { toColor, toEffect, toNumber } from '../slider/config';

/**
 * The complete 1.x `jw/slider` attribute schema.
 *
 * Reproduced verbatim — a deprecation only matches if the attribute
 * definitions line up with what the stored markup was parsed against.
 */
export const LEGACY_SLIDER_ATTRIBUTES = {
	hasAutoscroll: { type: 'boolean', default: false },
	hasLoop: { type: 'boolean', default: false },
	hasOverflow: { type: 'boolean', default: false },
	hasEqualHeight: { type: 'boolean', default: false },
	autoscrollDuration: { type: 'number', default: 5000 },
	breakpointMobile: { type: 'number', default: 576 },
	breakpointDesktop: { type: 'number', default: 1400 },
	slidesOnMobile: { type: 'number', default: 1 },
	slidesOnDesktop: { type: 'number', default: 1 },
	spaceBetweenMobile: { type: 'number', default: 40 },
	spaceBetweenDesktop: { type: 'number', default: 40 },
	jsonConfigs: { type: 'string' },
	hasArrows: { type: 'boolean', default: true },
	hasPagination: { type: 'boolean', default: true },
	arrowColor: { type: 'string', default: '#ffffff' },
	arrowBackground: { type: 'string', default: 'rgba(0,0,0,0.5)' },
	arrowBackgroundRadius: { type: 'number', default: 50 },
	arrowSize: { type: 'number', default: 44 },
	paginationColor: { type: 'string', default: '#007aff' },
	paginationColorInactive: { type: 'string', default: 'rgba(0,0,0,0.5)' },
	paginationSize: { type: 'number', default: 8 },
	enableKeyboardNavigation: { type: 'boolean', default: true },
	reducedMotion: { type: 'string', default: 'no-preference' },
	ariaLabel: { type: 'string', default: 'Image Slider' },
	transitionEffect: { type: 'string', default: 'slide' },
	transitionDuration: { type: 'number', default: 300 },
	fadeEffect: { type: 'object', default: { crossFade: true } },
	flipEffect: {
		type: 'object',
		default: { slideShadows: true, limitRotation: true },
	},
	creativeEffect: {
		type: 'object',
		default: {
			prev: { shadow: true, translate: [ 0, 0, -400 ] },
			next: { translate: [ '100%', 0, 0 ] },
		},
	},
};

/**
 * Translate 1.x attributes into their 2.0 equivalents.
 *
 * A few 1.x settings have no 2.0 counterpart and are intentionally dropped:
 * the author-defined breakpoints (2.0 uses fixed 768/1024 tiers), the
 * per-effect option objects (2.0 applies sensible fixed values), the
 * pre-rendered `jsonConfigs` string, and `reducedMotion` (now handled at
 * runtime via `prefers-reduced-motion`).
 *
 * @param {Object} attributes 1.x attributes.
 * @return {Object} 2.0 attributes.
 */
export function mapLegacyAttributes( attributes = {} ) {
	const {
		ariaLabel,
		transitionEffect,
		transitionDuration,
		hasLoop,
		hasAutoscroll,
		autoscrollDuration,
		hasArrows,
		hasPagination,
		enableKeyboardNavigation,
		hasOverflow,
		hasEqualHeight,
		slidesOnMobile,
		slidesOnDesktop,
		spaceBetweenMobile,
		spaceBetweenDesktop,
		arrowColor,
		arrowBackground,
		arrowBackgroundRadius,
		arrowSize,
		paginationColor,
		paginationColorInactive,
		paginationSize,
	} = attributes;

	const perView = ( value, fallback ) =>
		toNumber( value, { min: 1, max: 6, fallback } );
	const gap = ( value, fallback ) =>
		toNumber( value, { min: 0, max: 100, fallback } );

	return {
		ariaLabel: ariaLabel?.trim() || 'Slider',
		effect: toEffect( transitionEffect ),
		speed: toNumber( transitionDuration, {
			min: 100,
			max: 2000,
			fallback: 300,
		} ),
		loop: hasLoop === true,
		autoplay: hasAutoscroll === true,
		autoplayDelay: toNumber( autoscrollDuration, {
			min: 500,
			max: 10000,
			fallback: 5000,
		} ),
		arrows: hasArrows !== false,
		pagination: hasPagination !== false,
		keyboard: enableKeyboardNavigation !== false,
		overflow: hasOverflow === true,
		equalHeight: hasEqualHeight === true,
		slidesPerViewMobile: perView( slidesOnMobile, 1 ),
		// 1.x had a single "desktop" tier; it seeds both 2.0 tiers.
		slidesPerViewTablet: perView( slidesOnDesktop, 1 ),
		slidesPerViewDesktop: perView( slidesOnDesktop, 1 ),
		spaceBetweenMobile: gap( spaceBetweenMobile, 20 ),
		spaceBetweenTablet: gap( spaceBetweenDesktop, 30 ),
		spaceBetweenDesktop: gap( spaceBetweenDesktop, 40 ),
		arrowColor: toColor( arrowColor, '#ffffff' ),
		arrowBackground: toColor( arrowBackground, 'rgba(0,0,0,0.5)' ),
		// 1.x expressed this as px on a 44px button; 2.0 uses a percentage.
		// Clamping to the 0–50% range keeps fully-round arrows round.
		arrowBorderRadius: toNumber( arrowBackgroundRadius, {
			min: 0,
			max: 50,
			fallback: 50,
		} ),
		arrowSize: toNumber( arrowSize, { min: 24, max: 80, fallback: 44 } ),
		paginationColor: toColor( paginationColor, '#007aff' ),
		paginationColorInactive: toColor(
			paginationColorInactive,
			'rgba(0,0,0,0.3)'
		),
		paginationSize: toNumber( paginationSize, {
			min: 4,
			max: 24,
			fallback: 8,
		} ),
	};
}

/**
 * The exact markup 1.x wrote to post content.
 *
 * Do not "clean this up" — it has to match stored content byte for byte or
 * the deprecation stops matching and blocks show as invalid.
 *
 * @param {Object} props
 * @param {Object} props.attributes
 * @return {JSX.Element} 1.x markup.
 */
export function LegacySliderSave( { attributes } ) {
	return (
		<div
			className={ `jw-slider swiper-container${
				attributes.hasOverflow &&
				attributes.transitionEffect === 'slide'
					? ' jw-slider--overflow'
					: ''
			}${
				attributes.hasEqualHeight ? ' jw-slider--equal-height' : ''
			} jw-slider--effect-${ attributes.transitionEffect }` }
			data-config={ attributes.jsonConfigs }
			style={ {
				'--arrow-color': attributes.arrowColor,
				'--arrow-background': attributes.arrowBackground,
				'--arrow-background-radius': `${ attributes.arrowBackgroundRadius }px`,
				'--arrow-size': `${ attributes.arrowSize }px`,
				'--pagination-color': attributes.paginationColor,
				'--pagination-inactive-color':
					attributes.paginationColorInactive,
				'--pagination-size': `${ attributes.paginationSize }px`,
				'--transition-duration': `${ attributes.transitionDuration }ms`,
			} }
			role="region"
			aria-label={ attributes.ariaLabel }
			data-reduced-motion={ attributes.reducedMotion }
		>
			<div className="swiper-wrapper">
				<InnerBlocks.Content />
			</div>
			{ attributes.hasArrows && (
				<>
					<button
						className="swiper-button-prev"
						aria-label="Previous slide"
						type="button"
					></button>
					<button
						className="swiper-button-next"
						aria-label="Next slide"
						type="button"
					></button>
				</>
			) }
			{ attributes.hasPagination && (
				<div className="swiper-pagination" role="tablist"></div>
			) }
		</div>
	);
}

/**
 * The exact markup 1.x wrote for a single slide.
 *
 * @return {JSX.Element} 1.x markup.
 */
export function LegacySlideSave() {
	return (
		<div className="jw-slide swiper-slide">
			<InnerBlocks.Content />
		</div>
	);
}
