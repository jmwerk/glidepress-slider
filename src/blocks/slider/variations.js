/**
 * Starting points in the inserter: search "ticker" or "carousel" and get a
 * slider already set up for it. A variation sets ordinary attribute values,
 * exactly what an author choosing them in the sidebar would save.
 *
 * The carousel and ticker recognise themselves (`isActive`), so the block card
 * and List View name them; they follow the same slider type the sidebar shows.
 *
 * Every one starts with equal-height slides. block.json keeps `false` as the
 * default because posts saved without the attribute depend on it; a new slider
 * gets `true` here instead, so slides of different heights do not shift the page.
 */
import { __, _x } from '@wordpress/i18n';

import { MULTIPLE, TICKER, sliderTypeOf } from './slider-type';

const SCOPE = [ 'inserter', 'block' ];

/** What every inserted slider starts with. */
const NEW_SLIDER = { equalHeight: true };

export const VARIATIONS = [
	{
		// Stands in for the block itself in the inserter, so a plain slider starts as the others do.
		name: 'slider',
		title: __( 'GlidePress Slider', 'glidepress-slider' ),
		description: _x(
			'A responsive, accessible slider powered by Swiper.js.',
			'block description',
			'glidepress-slider',
		),
		icon: 'slides',
		isDefault: true,
		attributes: NEW_SLIDER,
		scope: [ 'inserter' ],
	},
	{
		name: 'hero',
		title: __( 'Hero slider', 'glidepress-slider' ),
		description: __(
			'Full-width slides that take turns at the top of a page.',
			'glidepress-slider',
		),
		icon: 'cover-image',
		keywords: [ __( 'banner', 'glidepress-slider' ), __( 'header', 'glidepress-slider' ) ],
		attributes: {
			...NEW_SLIDER,
			ariaLabel: __( 'Highlights', 'glidepress-slider' ),
			autoplay: true,
			loop: true,
			minHeightMobile: '60vh',
			minHeightDesktop: '70vh',
		},
		scope: SCOPE,
	},
	{
		name: 'carousel',
		title: __( 'Carousel', 'glidepress-slider' ),
		description: __( 'Several slides side by side, such as cards.', 'glidepress-slider' ),
		icon: 'slides',
		keywords: [ __( 'cards', 'glidepress-slider' ), __( 'gallery', 'glidepress-slider' ) ],
		attributes: {
			...NEW_SLIDER,
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		isActive: ( attributes ) => sliderTypeOf( attributes ) === MULTIPLE,
		scope: SCOPE,
	},
	{
		name: 'ticker',
		title: __( 'Ticker', 'glidepress-slider' ),
		description: __(
			'A row that glides past without stopping, like a logo strip.',
			'glidepress-slider',
		),
		icon: 'leftright',
		keywords: [
			__( 'logos', 'glidepress-slider' ),
			__( 'marquee', 'glidepress-slider' ),
			__( 'clients', 'glidepress-slider' ),
		],
		attributes: {
			...NEW_SLIDER,
			ariaLabel: __( 'Logos', 'glidepress-slider' ),
			marquee: true,
			slidesPerViewMobile: 2,
			slidesPerViewTablet: 4,
			slidesPerViewDesktop: 5,
		},
		isActive: ( attributes ) => sliderTypeOf( attributes ) === TICKER,
		scope: SCOPE,
	},
	{
		name: 'posts',
		title: __( 'Post slider', 'glidepress-slider' ),
		description: __(
			'One slide per post, filled in automatically from your latest posts.',
			'glidepress-slider',
		),
		icon: 'admin-post',
		keywords: [ __( 'query', 'glidepress-slider' ), __( 'latest', 'glidepress-slider' ) ],
		attributes: {
			...NEW_SLIDER,
			ariaLabel: __( 'Latest posts', 'glidepress-slider' ),
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		innerBlocks: [ [ 'glidepress/query' ] ],
		scope: [ 'inserter' ],
	},
];
