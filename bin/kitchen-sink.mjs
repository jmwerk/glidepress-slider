#!/usr/bin/env node
/**
 * Generates the block markup for the "Slider Kitchen Sink" page that
 * `wp-env start` seeds into the local site — one slider per configuration
 * the block can be put into, so a change can be eyeballed against all of
 * them at once.
 *
 * The markup here has to match what the blocks' own save.js would have
 * written, or the editor flags every slider as invalid. Anything added
 * below should be checked by opening the page in the editor, not just on
 * the frontend.
 *
 * Usage: node bin/kitchen-sink.mjs  (prints post content to stdout)
 */

const SLIDE_COLORS = [ '#1e3a8a', '#9d174d', '#065f46', '#7c2d12', '#3730a3' ];

/**
 * Mirrors the serialized attribute comment WordPress writes: defaults are
 * left out, everything else lands as compact JSON.
 *
 * @param {Object} attributes
 * @return {string} The ` {...}` suffix for a block comment, or ''.
 */
function attributeComment( attributes ) {
	const entries = Object.entries( attributes ).filter(
		( [ , value ] ) => value !== undefined
	);

	return entries.length
		? ` ${ JSON.stringify( Object.fromEntries( entries ) ) }`
		: '';
}

/**
 * @param {Object} style A React-style object.
 * @return {string} The inline declaration React would have rendered.
 */
function inlineStyle( style ) {
	return Object.entries( style )
		.map( ( [ property, value ] ) => `${ property }:${ value }` )
		.join( ';' );
}

/**
 * Builds the `data-swiper-config` payload. Key order matters — the editor
 * compares this attribute as a string — so it follows save.js exactly.
 *
 * @param {Object} a Slider attributes, defaults already applied.
 * @return {Object} The Swiper config object.
 */
function swiperConfig( a ) {
	const isSlideEffect = a.effect === 'slide';
	const group = ( perGroup, perView ) =>
		isSlideEffect ? Math.min( perGroup, perView ) : 1;
	const groups = {
		mobile: group( a.slidesPerGroupMobile, a.slidesPerViewMobile ),
		tablet: group( a.slidesPerGroupTablet, a.slidesPerViewTablet ),
		desktop: group( a.slidesPerGroupDesktop, a.slidesPerViewDesktop ),
	};
	const grouped = Object.values( groups ).some( ( value ) => value > 1 );

	return {
		effect: a.effect,
		speed: a.speed,
		loop: a.loop,
		slidesPerView: a.slidesPerViewMobile,
		...( grouped && { slidesPerGroup: groups.mobile } ),
		spaceBetween: a.spaceBetweenMobile,
		autoHeight: ! a.equalHeight,
		keyboard: { enabled: a.keyboard, onlyInViewport: true },
		...( ! a.draggable && { allowTouchMove: false } ),
		...( a.paginationType !== 'bullets' && {
			paginationType: a.paginationType,
		} ),
		breakpoints: {
			768: {
				slidesPerView: isSlideEffect ? a.slidesPerViewTablet : 1,
				...( grouped && { slidesPerGroup: groups.tablet } ),
				spaceBetween: a.spaceBetweenTablet,
			},
			1024: {
				slidesPerView: isSlideEffect ? a.slidesPerViewDesktop : 1,
				...( grouped && { slidesPerGroup: groups.desktop } ),
				spaceBetween: a.spaceBetweenDesktop,
			},
		},
		...( a.autoplay && {
			autoplay: {
				delay: a.autoplayDelay,
				disableOnInteraction: false,
				pauseOnMouseEnter: a.autoplayPauseOnHover,
				showPauseButton: a.autoplayShowPauseButton,
			},
		} ),
		...( a.effect === 'fade' && { fadeEffect: { crossFade: true } } ),
		...( a.effect === 'flip' && { flipEffect: { slideShadows: false } } ),
		...( a.effect === 'creative' && {
			creativeEffect: {
				prev: { shadow: false, translate: [ '-120%', 0, -500 ] },
				next: { translate: [ '120%', 0, 0 ] },
			},
		} ),
		...( a.overflow && { watchSlidesProgress: true } ),
		...( a.overflow && a.loop && { loopAdditionalSlides: 1 } ),
	};
}

const SLIDER_DEFAULTS = {
	ariaLabel: 'Image Slider',
	effect: 'slide',
	speed: 300,
	loop: false,
	autoplay: false,
	autoplayDelay: 5000,
	autoplayPauseOnHover: true,
	autoplayShowPauseButton: true,
	arrows: true,
	arrowPlacement: 'inset',
	pagination: true,
	paginationType: 'bullets',
	paginationPlacement: 'overlay',
	keyboard: true,
	draggable: true,
	overflow: false,
	equalHeight: false,
	slidesPerViewMobile: 1,
	slidesPerViewTablet: 1,
	slidesPerViewDesktop: 1,
	slidesPerGroupMobile: 1,
	slidesPerGroupTablet: 1,
	slidesPerGroupDesktop: 1,
	spaceBetweenMobile: 20,
	spaceBetweenTablet: 30,
	spaceBetweenDesktop: 40,
	arrowColor: '#ffffff',
	arrowBackground: 'rgba(0,0,0,0.5)',
	arrowBorderRadius: 50,
	arrowSize: 44,
	paginationColor: '#007aff',
	paginationColorInactive: 'rgba(0,0,0,0.3)',
	paginationSize: 8,
};

const ARROW_SVG = {
	prev: 'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z',
	next: 'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z',
};

/**
 * @param {'prev'|'next'} direction
 * @return {string} One arrow button, as save.js renders it.
 */
function arrowButton( direction ) {
	const label = direction === 'prev' ? 'Previous slide' : 'Next slide';

	return (
		`<button class="glidepress-slider__${ direction }" type="button" aria-label="${ label }">` +
		'<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
		`<path d="${ ARROW_SVG[ direction ] }"/></svg></button>`
	);
}

/**
 * @param {Object} slide
 * @param {number} index
 * @return {string} A serialized glidepress/slide block.
 */
function renderSlide( slide, index ) {
	const {
		title,
		text = 'Slide content for the kitchen sink page.',
		background = SLIDE_COLORS[ index % SLIDE_COLORS.length ],
		// A nested slider, already serialized. Only one level deep is
		// supported — see the allowedBlocks gate in the slide's edit.js.
		nested,
		...attributes
	} = slide;

	const classes = [
		'wp-block-glidepress-slide',
		'swiper-slide',
		attributes.contentSpacing &&
			`glidepress-slide--space-${ attributes.contentSpacing }`,
		attributes.contentPosition &&
			`glidepress-slide--position-${ attributes.contentPosition.replace(
				' ',
				'-'
			) }`,
		attributes.hideOnMobile && 'glidepress-slide--hide-mobile',
		attributes.hideOnTablet && 'glidepress-slide--hide-tablet',
		attributes.hideOnDesktop && 'glidepress-slide--hide-desktop',
		'has-text-color',
		'has-background',
	]
		.filter( Boolean )
		.join( ' ' );

	const style = inlineStyle( {
		...( attributes.slideHeight && { height: attributes.slideHeight } ),
		color: '#ffffff',
		'background-color': background,
		'padding-top': '3rem',
		'padding-right': '2rem',
		'padding-bottom': '3rem',
		'padding-left': '2rem',
	} );

	const blockAttributes = {
		...attributes,
		style: {
			color: { text: '#ffffff', background },
			spacing: {
				padding: {
					top: '3rem',
					right: '2rem',
					bottom: '3rem',
					left: '2rem',
				},
			},
		},
	};

	return [
		`<!-- wp:glidepress/slide${ attributeComment( blockAttributes ) } -->`,
		`<div class="${ classes }" style="${ style }" aria-roledescription="slide">`,
		`<!-- wp:heading {"level":3} --><h3 class="wp-block-heading">${ title }</h3><!-- /wp:heading -->`,
		`<!-- wp:paragraph --><p>${ text }</p><!-- /wp:paragraph -->`,
		nested || '',
		'</div>',
		'<!-- /wp:glidepress/slide -->',
	]
		.filter( Boolean )
		.join( '\n' );
}

/**
 * @param {Object}   variant
 * @param {Object}   variant.attributes Non-default slider attributes.
 * @param {Object[]} variant.slides     Slide definitions.
 * @return {string} A serialized glidepress/slider block.
 */
function renderSlider( { attributes = {}, slides } ) {
	const a = { ...SLIDER_DEFAULTS, ...attributes };

	const classes = [
		'wp-block-glidepress-slider',
		attributes.align && `align${ attributes.align }`,
		'glidepress-slider',
		`glidepress-slider--${ a.effect }`,
		a.overflow && 'glidepress-slider--overflow',
		a.equalHeight && 'glidepress-slider--equal-height',
		a.paginationPlacement === 'below' &&
			'glidepress-slider--pagination-below',
		a.arrows &&
			a.arrowPlacement === 'inset' &&
			'glidepress-slider--arrows-inset',
		a.arrows &&
			a.arrowPlacement === 'gutter' &&
			'glidepress-slider--arrows-gutter',
	]
		.filter( Boolean )
		.join( ' ' );

	const style = inlineStyle( {
		'--arrow-color': a.arrowColor,
		'--arrow-bg': a.arrowBackground,
		'--arrow-radius': `${ a.arrowBorderRadius }%`,
		'--arrow-size': `${ a.arrowSize }px`,
		'--pagination-color': a.paginationColor,
		'--pagination-color-inactive': a.paginationColorInactive,
		'--pagination-size': `${ a.paginationSize }px`,
	} );

	const config = JSON.stringify( swiperConfig( a ) )
		.replace( /&/g, '&amp;' )
		.replace( /"/g, '&quot;' );

	return [
		`<!-- wp:glidepress/slider${ attributeComment( attributes ) } -->`,
		`<div class="${ classes }" style="${ style }" data-swiper-config="${ config }" role="region" aria-label="${ a.ariaLabel }" aria-roledescription="carousel">`,
		'<div class="swiper"><div class="swiper-wrapper">',
		slides.map( renderSlide ).join( '\n' ),
		'</div></div>',
		a.arrows ? arrowButton( 'prev' ) + arrowButton( 'next' ) : '',
		a.pagination ? '<div class="glidepress-slider__pagination"></div>' : '',
		'</div>',
		'<!-- /wp:glidepress/slider -->',
	]
		.filter( Boolean )
		.join( '\n' );
}

/**
 * @param {Object} variant
 * @param {string} variant.heading Section heading above the slider.
 * @param {string} variant.notes   What this configuration demonstrates.
 * @return {string} Heading, description and the serialized slider block.
 */
function renderVariant( variant ) {
	return [
		`<!-- wp:heading --><h2 class="wp-block-heading">${ variant.heading }</h2><!-- /wp:heading -->`,
		`<!-- wp:paragraph --><p><em>${ variant.notes }</em></p><!-- /wp:paragraph -->`,
		renderSlider( variant ),
	].join( '\n' );
}

/**
 * @param {number} count
 * @param {string} label
 * @return {Object[]} Plain numbered slides.
 */
function slides( count, label = 'Slide' ) {
	return Array.from( { length: count }, ( _, index ) => ( {
		title: `${ label } ${ index + 1 }`,
	} ) );
}

// The nine values the toolbar's alignment matrix can produce, in reading
// order, so the slider walks the grid row by row.
const CONTENT_POSITIONS = [
	'top left',
	'top center',
	'top right',
	'center left',
	'center center',
	'center right',
	'bottom left',
	'bottom center',
	'bottom right',
];

const VARIANTS = [
	{
		heading: 'Defaults',
		notes: 'Every attribute left at its block.json default: slide effect, inset arrows, overlay bullets.',
		attributes: { ariaLabel: 'Defaults' },
		slides: slides( 3 ),
	},
	{
		heading: 'Effect: fade',
		notes: 'Cross-fades between slides; slides-per-view is pinned to 1 for every non-slide effect.',
		attributes: { ariaLabel: 'Fade effect', effect: 'fade' },
		slides: slides( 3 ),
	},
	{
		heading: 'Effect: flip',
		notes: 'Flip effect with slide shadows off.',
		attributes: { ariaLabel: 'Flip effect', effect: 'flip' },
		slides: slides( 3 ),
	},
	{
		heading: 'Effect: creative',
		notes: 'Creative effect — the outgoing slide translates back and away.',
		attributes: { ariaLabel: 'Creative effect', effect: 'creative' },
		slides: slides( 3 ),
	},
	{
		heading: 'Arrows: overlay placement',
		notes: 'Arrows sit on top of the slide edges (the pre-2.6 default).',
		attributes: { ariaLabel: 'Overlay arrows', arrowPlacement: 'overlay' },
		slides: slides( 3 ),
	},
	{
		heading: 'Arrows: gutter placement',
		notes: 'Arrows move outside the slides — check they stay inside the viewport at every width.',
		attributes: { ariaLabel: 'Gutter arrows', arrowPlacement: 'gutter' },
		slides: slides( 3 ),
	},
	{
		heading: 'Arrows: off',
		notes: 'No arrow buttons at all; keyboard and drag still navigate.',
		attributes: { ariaLabel: 'No arrows', arrows: false },
		slides: slides( 3 ),
	},
	{
		heading: 'Arrows: custom colours and size',
		notes: 'Square 64px arrows with a custom colour pair, driven entirely by CSS variables.',
		attributes: {
			ariaLabel: 'Styled arrows',
			arrowColor: '#111111',
			arrowBackground: '#facc15',
			arrowBorderRadius: 0,
			arrowSize: 64,
		},
		slides: slides( 3 ),
	},
	{
		heading: 'Pagination: fraction',
		notes: 'Fraction counter instead of bullets.',
		attributes: { ariaLabel: 'Fraction pagination', paginationType: 'fraction' },
		slides: slides( 4 ),
	},
	{
		heading: 'Pagination: progress bar',
		notes: 'Progress bar pagination.',
		attributes: {
			ariaLabel: 'Progressbar pagination',
			paginationType: 'progressbar',
		},
		slides: slides( 4 ),
	},
	{
		heading: 'Pagination: below the slider',
		notes: 'Bullets placed under the slides rather than overlaid, with a custom colour and size.',
		attributes: {
			ariaLabel: 'Pagination below',
			paginationPlacement: 'below',
			paginationColor: '#dc2626',
			paginationColorInactive: 'rgba(0,0,0,0.15)',
			paginationSize: 16,
		},
		slides: slides( 4 ),
	},
	{
		heading: 'Pagination: off',
		notes: 'Arrows only.',
		attributes: { ariaLabel: 'No pagination', pagination: false },
		slides: slides( 3 ),
	},
	{
		heading: 'Autoplay with pause button',
		notes: 'Loops on a 2s delay, pauses on hover, and exposes the pause control.',
		attributes: {
			ariaLabel: 'Autoplay',
			autoplay: true,
			autoplayDelay: 2000,
			loop: true,
			speed: 600,
		},
		slides: slides( 4 ),
	},
	{
		heading: 'Autoplay without pause button or hover pause',
		notes: 'The accessibility escape hatches turned off — useful for checking the fallbacks, not for shipping.',
		attributes: {
			ariaLabel: 'Autoplay bare',
			autoplay: true,
			autoplayDelay: 3000,
			autoplayPauseOnHover: false,
			autoplayShowPauseButton: false,
			loop: true,
		},
		slides: slides( 4 ),
	},
	{
		heading: 'Multi-slide: responsive per-view',
		notes: '1 slide on mobile, 2 on tablet, 3 on desktop, with per-tier gaps.',
		attributes: {
			ariaLabel: 'Responsive per view',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			spaceBetweenMobile: 10,
			spaceBetweenTablet: 20,
			spaceBetweenDesktop: 30,
		},
		slides: slides( 6 ),
	},
	{
		heading: 'Multi-slide: grouped stepping',
		notes: 'Advances a full page at a time — the group is capped at that tier’s slides per view.',
		attributes: {
			ariaLabel: 'Grouped stepping',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			slidesPerGroupTablet: 2,
			slidesPerGroupDesktop: 3,
		},
		slides: slides( 6 ),
	},
	{
		heading: 'Overflow peek',
		notes: 'Neighbouring slides peek in from both sides; combined with loop so both peeks stay filled.',
		attributes: {
			ariaLabel: 'Overflow peek',
			overflow: true,
			loop: true,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		slides: slides( 6 ),
	},
	{
		heading: 'Equal height',
		notes: 'Slides share the tallest height instead of the slider resizing per slide — compare with the next one.',
		attributes: { ariaLabel: 'Equal height', equalHeight: true },
		slides: [
			{ title: 'Short slide' },
			{
				title: 'Tall slide',
				text: 'This slide carries a lot more copy so the height difference is obvious. '.repeat(
					4
				),
			},
			{ title: 'Short again' },
		],
	},
	{
		heading: 'Auto height (default)',
		notes: 'The same uneven slides with equal height off — the slider resizes as you navigate.',
		attributes: { ariaLabel: 'Auto height' },
		slides: [
			{ title: 'Short slide' },
			{
				title: 'Tall slide',
				text: 'This slide carries a lot more copy so the height difference is obvious. '.repeat(
					4
				),
			},
			{ title: 'Short again' },
		],
	},
	{
		heading: 'Interaction off',
		notes: 'Keyboard and dragging both disabled — arrows and bullets are the only way through.',
		attributes: {
			ariaLabel: 'No keyboard or drag',
			keyboard: false,
			draggable: false,
		},
		slides: slides( 3 ),
	},
	{
		heading: 'Slide options: fixed height and content distribution',
		notes: 'Per-slide height plus both content spacing options (evenly and between).',
		attributes: { ariaLabel: 'Slide options', equalHeight: true },
		slides: [
			{
				title: 'Fixed 400px height',
				slideHeight: '400px',
			},
			{
				title: 'Content spaced evenly',
				slideHeight: '400px',
				contentSpacing: 'evenly',
			},
			{
				title: 'Content spaced between',
				slideHeight: '400px',
				contentSpacing: 'between',
			},
		],
	},
	{
		heading: 'Slide options: content position',
		notes: 'All nine positions from the toolbar matrix, one per slide, on a fixed height so the vertical half is visible. The heading and paragraph should sit in the named corner or edge.',
		attributes: { ariaLabel: 'Content position', equalHeight: true },
		slides: CONTENT_POSITIONS.map( ( contentPosition ) => ( {
			title: contentPosition,
			text: 'Short line, so the horizontal alignment is obvious.',
			slideHeight: '360px',
			contentPosition,
		} ) ),
	},
	{
		heading: 'Slide options: content position + vertical spacing',
		notes: 'Both controls at once. Between/Evenly own the vertical axis, so all three slides distribute identically top-to-bottom while the position still decides left/centre/right.',
		attributes: { ariaLabel: 'Position and spacing', equalHeight: true },
		slides: [
			{
				title: 'Between + top left',
				slideHeight: '360px',
				contentSpacing: 'between',
				contentPosition: 'top left',
			},
			{
				title: 'Between + center center',
				slideHeight: '360px',
				contentSpacing: 'between',
				contentPosition: 'center center',
			},
			{
				title: 'Evenly + bottom right',
				slideHeight: '360px',
				contentSpacing: 'evenly',
				contentPosition: 'bottom right',
			},
		],
	},
	{
		heading: 'Slide options: responsive visibility',
		notes: 'One slide per breakpoint is hidden — resize and the slide count should change.',
		attributes: { ariaLabel: 'Responsive visibility' },
		slides: [
			{ title: 'Always visible' },
			{ title: 'Hidden on mobile', hideOnMobile: true },
			{ title: 'Hidden on tablet', hideOnTablet: true },
			{ title: 'Hidden on desktop', hideOnDesktop: true },
		],
	},
	{
		heading: 'Alignment: wide',
		notes: 'Wide alignment inside a theme that supports it.',
		attributes: { ariaLabel: 'Wide alignment', align: 'wide' },
		slides: slides( 3 ),
	},
	{
		heading: 'Alignment: full',
		notes: 'Full-bleed slider — check the arrows and gutters at the viewport edge.',
		attributes: { ariaLabel: 'Full alignment', align: 'full' },
		slides: slides( 3 ),
	},
	{
		heading: 'Nested slider (one level)',
		notes: 'A slider inside the middle slide — the deepest nesting the block allows. Arrow keys and drags should only move the slider the focus or pointer is actually in.',
		attributes: { ariaLabel: 'Outer slider', equalHeight: true },
		slides: [
			{ title: 'Outer slide 1' },
			{
				title: 'Outer slide 2',
				text: 'This slide holds a second slider, styled differently so the two are easy to tell apart.',
				nested: renderSlider( {
					attributes: {
						ariaLabel: 'Inner slider',
						paginationPlacement: 'below',
						paginationColor: '#facc15',
						arrowBackground: '#facc15',
						arrowColor: '#111111',
						arrowSize: 32,
					},
					slides: slides( 3, 'Inner slide' ),
				} ),
			},
			{ title: 'Outer slide 3' },
		],
	},
	{
		heading: 'Nested slider with autoplay inside',
		notes: 'The inner slider autoplays while the outer one stays put — checks that pause-on-hover and the pause button act on the right slider.',
		attributes: { ariaLabel: 'Outer static slider', equalHeight: true },
		slides: [
			{ title: 'Outer slide 1' },
			{
				title: 'Outer slide 2',
				text: 'The inner slider below runs on a 2s autoplay loop.',
				nested: renderSlider( {
					attributes: {
						ariaLabel: 'Inner autoplay slider',
						autoplay: true,
						autoplayDelay: 2000,
						loop: true,
						effect: 'fade',
					},
					slides: slides( 3, 'Inner slide' ),
				} ),
			},
		],
	},
	{
		heading: 'Single slide',
		notes: 'Edge case: nothing to navigate to. Arrows and bullets should not trap focus.',
		attributes: { ariaLabel: 'Single slide' },
		slides: slides( 1 ),
	},
];

const intro = [
	'<!-- wp:paragraph --><p>Auto-generated by <code>bin/kitchen-sink.mjs</code> when <code>wp-env start</code> runs. Edits here are overwritten on the next start — change the generator instead.</p><!-- /wp:paragraph -->',
];

process.stdout.write(
	[ ...intro, ...VARIANTS.map( renderVariant ) ].join( '\n\n' ) + '\n'
);
