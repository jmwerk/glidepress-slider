import { useBlockProps, InnerBlocks } from '@wordpress/block-editor';

import {
	toColor,
	toEffect,
	toLength,
	toNumber,
	toPaginationType,
} from './config';
import { COLOR_FALLBACKS, clampArgs, effectConfig } from './schema';

export default function Save( { attributes } ) {
	const {
		ariaLabel,
		effect,
		speed,
		loop,
		autoplay,
		autoplayDelay,
		autoplayPauseOnHover,
		autoplayShowPauseButton,
		autoplayReducedMotion,
		autoplayCountdown,
		slowZoom,
		arrows,
		arrowPlacement,
		pagination,
		paginationType,
		paginationPlacement,
		overflow,
		equalHeight,
		draggable,
		slidesPerViewMobile,
		slidesPerViewTablet,
		slidesPerViewDesktop,
		slidesPerGroupMobile,
		slidesPerGroupTablet,
		slidesPerGroupDesktop,
		spaceBetweenMobile,
		spaceBetweenTablet,
		spaceBetweenDesktop,
		arrowColor,
		arrowBackground,
		arrowBorderRadius,
		arrowSize,
		paginationColor,
		paginationColorInactive,
		paginationSize,
		keyboard,
		thumbnails,
		thumbnailSize,
		marquee,
		marqueeSpeed,
		marqueeReverse,
		hashNavigation,
		randomOrder,
		centeredSlides,
		freeMode,
		vertical,
		mousewheel,
	} = attributes;

	const safeEffect = toEffect( effect );
	const isSlideEffect = safeEffect === 'slide';
	const safePaginationType = toPaginationType( paginationType );

	// A marquee only makes sense as a sliding row, and it has no use for steps:
	// it never stops on a slide, so arrows and pagination would only fight it.
	const isMarquee = Boolean( marquee ) && isSlideEffect;
	const showArrows = arrows && ! isMarquee;
	// A marquee sets its own pace and position, so it takes none of these three.
	const isCentered = Boolean( centeredSlides ) && isSlideEffect && ! isMarquee;
	const isFree = Boolean( freeMode ) && isSlideEffect && ! isMarquee;
	const hasWheel = Boolean( mousewheel ) && ! isMarquee;
	// Up and down instead of across: a sliding row only, and with nothing peeking.
	const isVertical = Boolean( vertical ) && isSlideEffect && ! isMarquee;
	const isPeeking = overflow && ! isVertical;
	const showPagination = pagination && ! isMarquee;

	// Per device, emitted only where set, so a slider using none saves as before.
	const tiers = [
		[ 'mobile', 'm', 'Mobile' ],
		[ 'tablet', 't', 'Tablet' ],
		[ 'desktop', 'd', 'Desktop' ],
	];
	const minHeights = Object.fromEntries(
		tiers
			.map( ( [ , short, name ] ) => [
				`--gp-min-height-${ short }`,
				toLength( attributes[ `minHeight${ name }` ] ),
			] )
			.filter( ( [ , value ] ) => value ),
	);
	const hiddenControls = tiers.flatMap( ( [ tier, , name ] ) => [
		showArrows &&
			attributes[ `hideArrows${ name }` ] &&
			`glidepress-slider--hide-arrows-${ tier }`,
		showPagination &&
			attributes[ `hidePagination${ name }` ] &&
			`glidepress-slider--hide-pagination-${ tier }`,
	] );

	// How many slides one arrow, swipe or keyboard step advances, per tier.
	// Capped at that tier's slides per view so a step can never skip past a
	// slide the visitor has not seen; the single-slide effects pin it to 1.
	const group = ( perGroup, perView ) =>
		isSlideEffect ? Math.min( perGroup, perView ) : 1;
	const groups = {
		mobile: group( slidesPerGroupMobile, slidesPerViewMobile ),
		tablet: group( slidesPerGroupTablet, slidesPerViewTablet ),
		desktop: group( slidesPerGroupDesktop, slidesPerViewDesktop ),
	};
	// Emitted at every tier or none. Swiper merges a breakpoint's params over
	// the base, so a tier still stepping one at a time has to say so once any
	// other tier steps further, or it inherits the wider group. Staying silent
	// when no tier groups keeps pre-2.4 saves byte-identical, so the added
	// attributes need no deprecation; a missing key defaults back to 1.
	const grouped = Object.values( groups ).some( ( value ) => value > 1 );

	const swiperConfig = {
		effect: safeEffect,
		speed,
		loop,
		slidesPerView: slidesPerViewMobile,
		...( grouped && { slidesPerGroup: groups.mobile } ),
		spaceBetween: spaceBetweenMobile,
		autoHeight: ! equalHeight && ! isVertical,
		keyboard: { enabled: keyboard, onlyInViewport: true },
		// Swiper drags by default, so only the disabled case is emitted; the
		// key stays absent for a draggable slider, keeping pre-existing saves
		// byte-identical. sanitizeSwiperConfig defaults a missing value to true.
		...( ! draggable && { allowTouchMove: false } ),
		// Only emitted for a non-default type: omitting it for 'bullets' keeps
		// the serialized config byte-identical to pre-2.4 saves, so existing
		// posts validate without a deprecation. view.js/sanitizeSwiperConfig
		// default a missing value back to 'bullets'.
		...( safePaginationType !== 'bullets' && {
			paginationType: safePaginationType,
		} ),
		breakpoints: {
			768: {
				slidesPerView: isSlideEffect ? slidesPerViewTablet : 1,
				...( grouped && { slidesPerGroup: groups.tablet } ),
				spaceBetween: spaceBetweenTablet,
			},
			1024: {
				slidesPerView: isSlideEffect ? slidesPerViewDesktop : 1,
				...( grouped && { slidesPerGroup: groups.desktop } ),
				spaceBetween: spaceBetweenDesktop,
			},
		},
		...( ( autoplay || isMarquee ) && {
			autoplay: {
				delay: autoplayDelay,
				disableOnInteraction: false,
				pauseOnMouseEnter: autoplayPauseOnHover,
				showPauseButton: autoplayShowPauseButton,
				// Only when on, so existing saves stay byte-identical. A marquee never takes it.
				...( autoplayReducedMotion &&
					! isMarquee && { reducedMotion: true } ),
				...( autoplayCountdown && ! isMarquee && { countdown: true } ),
				...( slowZoom && ! isMarquee && { zoom: true } ),
			},
		} ),
		// Inert in the payload: sanitizeSwiperConfig rebuilds these from
		// `effect` and never reads what is stored here. They stay because
		// dropping them would change the saved markup, which costs a
		// deprecation — fold that into the next intentional markup change.
		...effectConfig( safeEffect ),
		...( isPeeking && { watchSlidesProgress: true } ),
		// The peek slots sit outside the slides Swiper sizes itself against
		// (they are the viewport's padding), so in loop mode it keeps no
		// wrap-around slide positioned in them — the first slide shows nothing
		// to its left, the last nothing to its right. Keep one extra looped
		// slide on each side so both peeks fill.
		...( isPeeking && loop && { loopAdditionalSlides: 1 } ),
		// Only when on, like every option added since 2.4: existing saves stay byte-identical.
		...( thumbnails && { thumbnails: true } ),
		...( hashNavigation && { hashNavigation: true } ),
		...( randomOrder && { shuffle: true } ),
		...( isCentered && { centeredSlides: true } ),
		...( isFree && { freeMode: true } ),
		...( hasWheel && { mousewheel: true } ),
		...( isVertical && { direction: 'vertical' } ),
		...( isMarquee && {
			marquee: {
				speed: toNumber( marqueeSpeed, clampArgs( 'marqueeSpeed' ) ),
				...( marqueeReverse && { reverse: true } ),
			},
		} ),
	};

	// Colours and lengths land in an inline `style` attribute, so validate
	// them here rather than trusting whatever is stored on the block.
	const cssVars = {
		'--arrow-color': toColor( arrowColor, COLOR_FALLBACKS.arrowColor ),
		'--arrow-bg': toColor(
			arrowBackground,
			COLOR_FALLBACKS.arrowBackground,
		),
		'--arrow-radius': `${ toNumber(
			arrowBorderRadius,
			clampArgs( 'arrowBorderRadius' ),
		) }%`,
		'--arrow-size': `${ toNumber( arrowSize, clampArgs( 'arrowSize' ) ) }px`,
		'--pagination-color': toColor(
			paginationColor,
			COLOR_FALLBACKS.paginationColor,
		),
		'--pagination-color-inactive': toColor(
			paginationColorInactive,
			COLOR_FALLBACKS.paginationColorInactive,
		),
		'--pagination-size': `${ toNumber(
			paginationSize,
			clampArgs( 'paginationSize' ),
		) }px`,
		...( thumbnails && {
			'--thumb-size': `${ toNumber(
				thumbnailSize,
				clampArgs( 'thumbnailSize' ),
			) }px`,
		} ),
		...minHeights,
	};

	const classes = [
		'glidepress-slider',
		`glidepress-slider--${ safeEffect }`,
		isPeeking && 'glidepress-slider--overflow',
		equalHeight && 'glidepress-slider--equal-height',
		// Only the non-default 'below' emits a class; 'overlay' leaves the class
		// list untouched so pre-2.4 markup stays byte-identical.
		paginationPlacement === 'below' &&
			'glidepress-slider--pagination-below',
		// Arrow placement only matters when arrows render. The default is
		// 'inset' from 2.6.0, so unlike the options above this one does emit a
		// class by default, and a slider saved before the change — which stored
		// no placement and rendered as overlay — no longer matches this save.
		// The deprecation in index.js parses those against the old default and
		// keeps them valid.
		showArrows &&
			arrowPlacement === 'inset' &&
			'glidepress-slider--arrows-inset',
		showArrows &&
			arrowPlacement === 'gutter' &&
			'glidepress-slider--arrows-gutter',
		// Lets the stylesheet hold the strip's room open until view.js builds it.
		thumbnails && 'glidepress-slider--thumbnails',
		isMarquee && 'glidepress-slider--marquee',
		// Lets the stylesheet centre the first slide before Swiper builds.
		isCentered && 'glidepress-slider--centered',
		isVertical && 'glidepress-slider--vertical',
		...hiddenControls,
	]
		.filter( Boolean )
		.join( ' ' );

	const blockProps = useBlockProps.save( {
		className: classes,
		style: cssVars,
		'data-swiper-config': JSON.stringify( swiperConfig ),
		role: 'region',
		// A region with an empty name is worse than a generic one; the
		// frontend script swaps in a localised default when this is blank.
		'aria-label': ariaLabel?.trim() || 'Slider',
		'aria-roledescription': 'carousel',
	} );

	return (
		<div { ...blockProps }>
			<div className="swiper">
				<div className="swiper-wrapper">
					<InnerBlocks.Content />
				</div>
			</div>

			{ showArrows && (
				<>
					<button
						className="glidepress-slider__prev"
						type="button"
						aria-label="Previous slide"
					>
						<svg
							viewBox="0 0 24 24"
							xmlns="http://www.w3.org/2000/svg"
							aria-hidden="true"
							focusable="false"
						>
							<path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z" />
						</svg>
					</button>
					<button
						className="glidepress-slider__next"
						type="button"
						aria-label="Next slide"
					>
						<svg
							viewBox="0 0 24 24"
							xmlns="http://www.w3.org/2000/svg"
							aria-hidden="true"
							focusable="false"
						>
							<path d="M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z" />
						</svg>
					</button>
				</>
			) }

			{ /* Swiper renders focusable <button> bullets in here, so this
			     must stay exposed to assistive technology. */ }
			{ showPagination && (
				<div className="glidepress-slider__pagination" />
			) }
		</div>
	);
}
