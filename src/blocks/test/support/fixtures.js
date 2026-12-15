/**
 * The shared corpus of slider configurations.
 *
 * One list, two consumers:
 *
 * - `serialization.test.js` round-trips every entry through the real save
 *   components and the real parser, so a markup change that would invalidate
 *   published posts fails the build.
 * - `bin/kitchen-sink.mjs` serializes the same entries into the page wp-env
 *   seeds, so the thing a human eyeballs is the thing the tests cover.
 *
 * Fixtures are plain data. `heading` and `notes` exist for the kitchen-sink
 * page and are ignored by the tests; everything else describes the blocks.
 */

const SLIDE_COLORS = [ '#1e3a8a', '#9d174d', '#065f46', '#7c2d12', '#3730a3' ];

/**
 * A 1600×900 placeholder served from this checkout, so the plugin still makes no
 * external requests. Not a data: URI, as it once was: kses strips one from an
 * inline background, so the kitchen sink rendered no image at all. Assumes wp-env
 * mounts the checkout as `glidepress-slider`; under another folder name it 404s.
 */
const BACKDROP_IMAGE_URL =
	'/wp-content/plugins/glidepress-slider/test/fixtures/backdrop.svg';

const THUMB_IMAGE_URL = '/wp-includes/images/w-logo-blue.png';

/**
 * The nine values the toolbar's alignment matrix can produce, in reading order.
 */
export const CONTENT_POSITIONS = [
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

/**
 * Plain numbered slides.
 *
 * @param {number} count
 * @param {string} [label]
 * @return {Object[]} Slide definitions.
 */
export function slides( count, label = 'Slide' ) {
	return Array.from( { length: count }, ( _, index ) => ( {
		title: `${ label } ${ index + 1 }`,
	} ) );
}

/**
 * The colour a slide at a given index takes, so the two consumers agree.
 *
 * @param {number} index
 * @return {string} Hex colour.
 */
export function slideBackground( index ) {
	return SLIDE_COLORS[ index % SLIDE_COLORS.length ];
}

export const FIXTURES = [
	{
		name: 'defaults',
		heading: 'Defaults',
		notes: 'Every attribute left at its block.json default: slide effect, inset arrows, overlay bullets.',
		attributes: { ariaLabel: 'Defaults' },
		slides: slides( 3 ),
	},
	{
		name: 'single-slide',
		heading: 'Single slide',
		notes: 'One slide: arrows and pagination still render, but there is nowhere to go.',
		attributes: { ariaLabel: 'Single slide' },
		slides: slides( 1 ),
	},

	// ─── Effects ──────────────────────────────────────────────────────────────
	{
		name: 'effect-fade',
		heading: 'Effect: fade',
		notes: 'Cross-fades between slides; slides-per-view is pinned to 1 for every non-slide effect.',
		attributes: { ariaLabel: 'Fade effect', effect: 'fade' },
		slides: slides( 3 ),
	},
	{
		name: 'effect-flip',
		heading: 'Effect: flip',
		notes: 'Flip effect with slide shadows off.',
		attributes: { ariaLabel: 'Flip effect', effect: 'flip' },
		slides: slides( 3 ),
	},
	{
		name: 'effect-creative',
		heading: 'Effect: creative',
		notes: 'Creative effect with the plugin’s fixed translate values.',
		attributes: { ariaLabel: 'Creative effect', effect: 'creative' },
		slides: slides( 3 ),
	},
	{
		// A non-slide effect must pin every tier to one slide per view and a
		// group of one, whatever the responsive attributes say.
		name: 'effect-fade-with-multi-view-attributes',
		attributes: {
			ariaLabel: 'Fade with per-view set',
			effect: 'fade',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			slidesPerGroupDesktop: 3,
		},
		slides: slides( 4 ),
	},

	// ─── Arrows ───────────────────────────────────────────────────────────────
	{
		name: 'arrows-overlay',
		heading: 'Arrows: overlay placement',
		notes: 'Arrows sit on top of the slides — the pre-2.6.0 default.',
		attributes: { ariaLabel: 'Overlay arrows', arrowPlacement: 'overlay' },
		slides: slides( 3 ),
	},
	{
		name: 'arrows-gutter',
		heading: 'Arrows: gutter placement',
		notes: 'Slides narrow so the arrows sit in a column to either side.',
		attributes: { ariaLabel: 'Gutter arrows', arrowPlacement: 'gutter' },
		slides: slides( 3 ),
	},
	{
		// Gutter arrows plus autoplay. In 2.6.0 the pause button sat out in the
		// gutter, in exactly the space the next arrow occupies, so the two
		// overlapped on a short slider — this is the combination that shows it.
		name: 'arrows-gutter-autoplay',
		heading: 'Arrows: gutter, with autoplay',
		notes: 'Gutter arrows alongside the autoplay pause button, which must sit clear of the next arrow.',
		attributes: {
			ariaLabel: 'Gutter autoplay',
			arrowPlacement: 'gutter',
			autoplay: true,
			autoplayDelay: 3000,
		},
		slides: slides( 3 ),
	},
	{
		name: 'arrows-off',
		heading: 'Arrows: off',
		notes: 'No arrows; the placement attribute must emit no class when arrows are hidden.',
		attributes: { ariaLabel: 'No arrows', arrows: false },
		slides: slides( 3 ),
	},
	{
		// Arrows off but a non-default placement stored: the class is keyed off
		// `arrows &&`, so neither placement class may appear.
		name: 'arrows-off-with-gutter-placement',
		attributes: {
			ariaLabel: 'No arrows, gutter stored',
			arrows: false,
			arrowPlacement: 'gutter',
		},
		slides: slides( 3 ),
	},
	{
		name: 'arrows-custom-style',
		heading: 'Arrows: custom colours and size',
		notes: 'Non-default arrow colour, background, size and radius, all serialized as custom properties.',
		attributes: {
			ariaLabel: 'Styled arrows',
			arrowColor: '#111111',
			arrowBackground: '#facc15',
			arrowSize: 64,
			arrowBorderRadius: 12,
		},
		slides: slides( 3 ),
	},

	// ─── Pagination ───────────────────────────────────────────────────────────
	{
		name: 'pagination-fraction',
		heading: 'Pagination: fraction',
		notes: 'A “1 / N” counter instead of bullets.',
		attributes: {
			ariaLabel: 'Fraction pagination',
			paginationType: 'fraction',
		},
		slides: slides( 4 ),
	},
	{
		name: 'pagination-progressbar',
		heading: 'Pagination: progress bar',
		notes: 'A progress bar pinned to the bottom edge; it has no placement choice.',
		attributes: {
			ariaLabel: 'Progress pagination',
			paginationType: 'progressbar',
		},
		slides: slides( 4 ),
	},
	{
		name: 'pagination-below',
		heading: 'Pagination: below the slider',
		notes: 'Bullets render in normal flow under the slides rather than overlaid.',
		attributes: {
			ariaLabel: 'Pagination below',
			paginationPlacement: 'below',
		},
		slides: slides( 3 ),
	},
	{
		name: 'pagination-fraction-below',
		attributes: {
			ariaLabel: 'Fraction below',
			paginationType: 'fraction',
			paginationPlacement: 'below',
		},
		slides: slides( 3 ),
	},
	{
		// The progress bar ignores placement, so 'below' must still not emit the
		// pagination-below class alongside it in a way that contradicts the type.
		name: 'pagination-progressbar-below',
		attributes: {
			ariaLabel: 'Progress below',
			paginationType: 'progressbar',
			paginationPlacement: 'below',
		},
		slides: slides( 3 ),
	},
	{
		name: 'pagination-off',
		heading: 'Pagination: off',
		notes: 'No pagination element is rendered at all.',
		attributes: { ariaLabel: 'No pagination', pagination: false },
		slides: slides( 3 ),
	},
	{
		name: 'pagination-custom-style',
		attributes: {
			ariaLabel: 'Styled pagination',
			paginationColor: '#dc2626',
			paginationColorInactive: 'rgba(255,255,255,0.4)',
			paginationSize: 16,
		},
		slides: slides( 3 ),
	},

	// ─── Autoplay ─────────────────────────────────────────────────────────────
	{
		name: 'autoplay-with-pause-button',
		heading: 'Autoplay with pause button',
		notes: 'Autoplays every 2.5s, pauses on hover, and renders the WCAG 2.2.2 pause control at runtime.',
		attributes: {
			ariaLabel: 'Autoplay',
			autoplay: true,
			autoplayDelay: 2500,
			loop: true,
		},
		slides: slides( 3 ),
	},
	{
		name: 'autoplay-without-pause-button',
		heading: 'Autoplay without pause button or hover pause',
		notes: 'Both autoplay conveniences off, so only the arrows and keyboard interrupt it.',
		attributes: {
			ariaLabel: 'Autoplay bare',
			autoplay: true,
			autoplayDelay: 3000,
			autoplayPauseOnHover: false,
			autoplayShowPauseButton: false,
		},
		slides: slides( 3 ),
	},

	{
		name: 'autoplay-reduced-motion',
		heading: 'Autoplay kept for reduced motion',
		notes: 'Keeps advancing for a visitor who prefers reduced motion, by fading instead of sliding.',
		attributes: {
			ariaLabel: 'Autoplay reduced motion',
			autoplay: true,
			autoplayDelay: 2500,
			autoplayReducedMotion: true,
		},
		slides: slides( 3 ),
	},

	{
		name: 'autoplay-slide-times',
		heading: 'Autoplay with a time per slide',
		notes: 'The slider waits 3s on a slide, but the first slide has its own 1s and the third its own 6s.',
		attributes: {
			ariaLabel: 'Autoplay slide times',
			autoplay: true,
			autoplayDelay: 3000,
		},
		slides: [
			{ title: 'Slide 1', autoplayDelay: 1000 },
			{ title: 'Slide 2' },
			{ title: 'Slide 3', autoplayDelay: 6000 },
		],
	},

	{
		name: 'autoplay-countdown',
		heading: 'Autoplay countdown',
		notes: 'A bar along the top fills while each slide waits; the third slide takes 6s.',
		attributes: {
			ariaLabel: 'Autoplay countdown',
			autoplay: true,
			autoplayDelay: 3000,
			autoplayCountdown: true,
		},
		slides: [
			{ title: 'Slide 1' },
			{ title: 'Slide 2' },
			{ title: 'Slide 3', autoplayDelay: 6000 },
		],
	},

	{
		name: 'slow-zoom',
		heading: 'Slow zoom',
		notes: 'The background image of the slide on screen grows a little while it waits; the second slide takes 6s. Plays for reduced-motion visitors, but never zooms for them.',
		attributes: {
			ariaLabel: 'Slow zoom',
			autoplay: true,
			autoplayDelay: 3000,
			autoplayReducedMotion: true,
			slowZoom: true,
		},
		slides: [
			{
				title: 'Zoom 1',
				backgroundImage: { url: BACKDROP_IMAGE_URL, id: 42, source: 'file' },
			},
			{
				title: 'Zoom 2',
				autoplayDelay: 6000,
				backgroundImage: { url: BACKDROP_IMAGE_URL, id: 42, source: 'file' },
			},
			{
				title: 'Zoom 3',
				backgroundImage: { url: BACKDROP_IMAGE_URL, id: 42, source: 'file' },
			},
		],
	},

	{
		name: 'slide-links',
		heading: 'Slide links',
		notes: 'Every slide has an address: #slide-links-3 opens the third.',
		attributes: {
			ariaLabel: 'Slide links',
			anchor: 'slide-links',
			hashNavigation: true,
			loop: true,
		},
		slides: slides( 3 ),
	},

	{
		name: 'random-order',
		heading: 'Random order',
		notes: 'A new order on every load, shuffled before the first paint.',
		attributes: {
			ariaLabel: 'Random order',
			randomOrder: true,
		},
		slides: slides( 5 ),
	},

	{
		name: 'shape-dividers',
		heading: 'Shape dividers',
		notes: 'A wave along the bottom of the first slide, a tilt at the top of the second.',
		attributes: { ariaLabel: 'Shape dividers' },
		slides: [
			{ title: 'Wave below', dividerBottom: 'wave', dividerColor: '#ffffff' },
			{ title: 'Tilt above', dividerTop: 'tilt' },
			{ title: 'Plain' },
		],
	},
	{
		name: 'image-lightbox',
		heading: 'Expand on click',
		notes: 'Core’s image lightbox, inside a looping slider: each image opens itself, not a moved copy.',
		attributes: { ariaLabel: 'Image lightbox', loop: true },
		slides: [ 1, 2, 3 ].map( ( n ) => ( {
			title: `Lightbox ${ n }`,
			image: {
				url: BACKDROP_IMAGE_URL,
				alt: `Lightbox image ${ n }`,
				lightbox: { enabled: true },
			},
		} ) ),
	},
	{
		// Few slides, wide gutters: track.js repeats the run, so the lightbox
		// has to open from a copy as well as from an original.
		name: 'image-lightbox-peek',
		heading: 'Expand on click: peeking loop',
		notes: 'The lightbox inside a peeking loop, whose wide-screen gutters are fed by copies of the slides.',
		attributes: { ariaLabel: 'Image lightbox peek', loop: true, overflow: true },
		slides: [ 1, 2, 3 ].map( ( n ) => ( {
			title: `Lightbox peek ${ n }`,
			image: {
				url: BACKDROP_IMAGE_URL,
				alt: `Lightbox peek image ${ n }`,
				lightbox: { enabled: true },
			},
		} ) ),
	},
	{
		name: 'fixed-overlay',
		heading: 'Fixed content',
		notes: 'A headline and button stay put, bottom left, while the slides change beneath them.',
		attributes: { ariaLabel: 'Fixed content', loop: true, minHeightMobile: '360px' },
		// Each slide's own text keeps to the opposite corner, clear of the overlay.
		slides: [ 1, 2, 3 ].map( ( n ) => ( {
			title: `Slide ${ n }`,
			text: 'Changes with each slide.',
			contentPosition: 'top right',
		} ) ),
		overlay: {
			attributes: {
				contentPosition: 'bottom left',
				style: { color: { text: '#ffffff' } },
			},
			title: 'Always here',
			button: 'Get in touch',
		},
	},
	{
		name: 'per-device-controls',
		heading: 'Per-device height and controls',
		notes: 'Arrows hidden on mobile, pagination hidden on desktop; at least 320px tall, 480px from tablet up.',
		attributes: {
			ariaLabel: 'Per-device controls',
			hideArrowsMobile: true,
			hidePaginationDesktop: true,
			minHeightMobile: '320px',
			minHeightTablet: '480px',
		},
		slides: slides( 3 ),
	},
	{
		name: 'linked-slides',
		heading: 'Linked slides',
		notes: 'Each slide opens its link from anywhere on it; the second is named for screen readers.',
		attributes: {
			ariaLabel: 'Linked slides',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 2,
		},
		slides: [
			{ title: 'Linked 1', linkUrl: '#linked-one' },
			{ title: 'Linked 2', linkUrl: '#linked-two', linkLabel: 'Read about two' },
			{ title: 'Linked 3', linkUrl: '#linked-three' },
		],
	},

	// ─── Thumbnails ───────────────────────────────────────────────────────────
	// A file WordPress ships, so thumbnails can be told apart from the 16:9 backdrop.
	{
		name: 'thumbnails',
		heading: 'Thumbnail navigation',
		notes: 'A looping slider with its thumbnail strip: background slides show their image, plain ones their number.',
		attributes: {
			ariaLabel: 'Thumbnails',
			loop: true,
			thumbnails: true,
			thumbnailSize: 56,
		},
		slides: [
			{
				title: 'Thumb 1',
				backgroundImage: { url: THUMB_IMAGE_URL, id: 42, source: 'file' },
			},
			{ title: 'Thumb 2' },
			{
				title: 'Thumb 3',
				backgroundImage: { url: THUMB_IMAGE_URL, id: 42, source: 'file' },
			},
			{ title: 'Thumb 4' },
		],
	},

	// ─── Marquee ──────────────────────────────────────────────────────────────
	{
		name: 'marquee',
		heading: 'Marquee',
		notes: 'A continuous logo-strip glide, three slides at a time on desktop. Arrows and pagination stay off even though both attributes are on.',
		attributes: {
			ariaLabel: 'Marquee',
			marquee: true,
			marqueeSpeed: 2000,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		slides: slides( 5, 'Logo' ),
	},

	// ─── Responsive ───────────────────────────────────────────────────────────
	{
		name: 'multi-view-responsive',
		heading: 'Multi-slide: responsive per-view',
		notes: '1 / 2 / 3 slides per view across mobile, tablet and desktop.',
		attributes: {
			ariaLabel: 'Responsive per view',
			align: 'wide',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		slides: slides( 6 ),
	},
	{
		// slidesPerGroup is emitted at every tier or none, so a single grouped
		// tier has to force the other two to state their group explicitly.
		name: 'grouped-stepping-one-tier',
		attributes: {
			ariaLabel: 'Grouped desktop only',
			slidesPerViewDesktop: 3,
			slidesPerGroupDesktop: 3,
		},
		slides: slides( 6 ),
	},
	{
		name: 'grouped-stepping-all-tiers',
		heading: 'Multi-slide: grouped stepping',
		notes: 'Each step advances a full screenful rather than one slide.',
		attributes: {
			ariaLabel: 'Grouped stepping',
			align: 'wide',
			slidesPerViewMobile: 2,
			slidesPerViewTablet: 3,
			slidesPerViewDesktop: 4,
			slidesPerGroupMobile: 2,
			slidesPerGroupTablet: 3,
			slidesPerGroupDesktop: 4,
		},
		slides: slides( 8 ),
	},
	{
		// The group is capped at that tier's per-view: a group of 4 on a tier
		// showing 2 must serialize as 2.
		name: 'grouped-stepping-over-capped',
		attributes: {
			ariaLabel: 'Group over per-view',
			slidesPerViewMobile: 2,
			slidesPerGroupMobile: 4,
			slidesPerViewTablet: 3,
			slidesPerGroupTablet: 6,
		},
		slides: slides( 6 ),
	},

	// ─── Layout modes ─────────────────────────────────────────────────────────
	{
		name: 'overflow-peek',
		heading: 'Overflow peek',
		notes: 'Neighbouring slides peek into the slider’s gutters.',
		attributes: { ariaLabel: 'Peek', overflow: true },
		slides: slides( 5 ),
	},
	{
		// overflow + loop is the combination that adds loopAdditionalSlides.
		name: 'overflow-peek-loop',
		heading: 'Overflow peek with loop',
		notes: 'Peek plus loop, which fills both gutters from the first paint.',
		attributes: { ariaLabel: 'Peek loop', overflow: true, loop: true },
		slides: slides( 5 ),
	},
	{
		// The fewest slides that still loop. The peek buffer has to give way
		// here: with it, Swiper's wrap shift runs off the end of the run and
		// "next" from the first slide lands on the third.
		name: 'overflow-peek-loop-tight',
		heading: 'Overflow peek with loop: three slides',
		notes: 'The tightest slide count a peeking loop can carry.',
		attributes: { ariaLabel: 'Peek loop tight', overflow: true, loop: true },
		slides: slides( 3 ),
	},
	{
		// One slide over a viewport's worth, so only one gutter can hold
		// anything — and it has to be the same one after every move.
		name: 'overflow-peek-loop-pair',
		heading: 'Overflow peek with loop: two slides',
		notes: 'Two slides: the peek can only ever fill the gutter ahead.',
		attributes: { ariaLabel: 'Peek loop pair', overflow: true, loop: true },
		slides: slides( 2 ),
	},
	{
		name: 'centered',
		heading: 'Centred slides',
		notes: 'Three on screen with the current slide in the middle; it opens on slide 1 with nothing to its left.',
		attributes: {
			ariaLabel: 'Centred',
			centeredSlides: true,
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 3,
			slidesPerViewDesktop: 3,
		},
		slides: slides( 6 ),
	},
	{
		name: 'centered-peek-loop',
		heading: 'Centred slides with peek and loop',
		notes: 'Centred, looping and peeking: both gutters stay filled on every move.',
		attributes: {
			ariaLabel: 'Centred peek loop',
			centeredSlides: true,
			overflow: true,
			loop: true,
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		slides: slides( 8 ),
	},
	{
		name: 'free-mode',
		heading: 'Free scrolling',
		notes: 'A swipe carries on with its momentum and can stop between slides.',
		attributes: {
			ariaLabel: 'Free scrolling',
			freeMode: true,
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
		},
		slides: slides( 6 ),
	},
	{
		name: 'mousewheel',
		heading: 'Trackpad paging',
		notes: 'A sideways trackpad swipe pages through; scrolling up and down still scrolls the page.',
		attributes: { ariaLabel: 'Trackpad paging', mousewheel: true },
		slides: slides( 4 ),
	},
	{
		name: 'vertical',
		heading: 'Vertical',
		notes: 'Pages up and down through a fixed height; the arrow keys move it only while focused.',
		attributes: { ariaLabel: 'Vertical', vertical: true, minHeightMobile: '320px' },
		slides: slides( 4 ),
	},
	{
		name: 'vertical-carousel',
		heading: 'Vertical carousel',
		notes: 'Two slides stacked on tablet and up, looping, with no peeking edges.',
		attributes: {
			ariaLabel: 'Vertical carousel',
			vertical: true,
			loop: true,
			overflow: true,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 2,
			spaceBetweenTablet: 16,
			spaceBetweenDesktop: 16,
			minHeightMobile: '240px',
		},
		slides: slides( 5 ),
	},
	{
		name: 'equal-height',
		heading: 'Equal height',
		notes: 'Every slide stretches to the tallest; autoHeight is off in the saved config.',
		attributes: { ariaLabel: 'Equal height', equalHeight: true },
		slides: [
			{ title: 'Short' },
			{
				title: 'Tall',
				text: 'A much longer body so this slide is clearly the tallest of the three and the others stretch to match it.',
			},
			{ title: 'Short again' },
		],
	},
	{
		name: 'interaction-off',
		heading: 'Interaction off',
		notes: 'Drag, swipe and keyboard navigation all disabled; only the arrows and bullets move it.',
		attributes: {
			ariaLabel: 'No interaction',
			draggable: false,
			keyboard: false,
		},
		slides: slides( 3 ),
	},
	{
		name: 'align-wide',
		heading: 'Alignment: wide',
		notes: 'Wide alignment via block supports.',
		attributes: { ariaLabel: 'Wide', align: 'wide' },
		slides: slides( 3 ),
	},
	{
		name: 'align-full',
		heading: 'Alignment: full',
		notes: 'Full-bleed alignment; the block must reach both screen edges.',
		attributes: { ariaLabel: 'Full', align: 'full' },
		slides: slides( 3 ),
	},

	// ─── Slide-level options ──────────────────────────────────────────────────
	{
		name: 'slide-heights-and-spacing',
		heading: 'Slide options: fixed height and content distribution',
		notes: 'A fixed-height slide, a “between” distribution and an “evenly” distribution.',
		attributes: { ariaLabel: 'Slide heights' },
		slides: [
			{ title: 'Fixed 420px', slideHeight: '420px' },
			{
				title: 'Between',
				slideHeight: '420px',
				contentSpacing: 'between',
			},
			{
				title: 'Evenly',
				slideHeight: '420px',
				contentSpacing: 'evenly',
			},
			{ title: 'Viewport height', slideHeight: '60vh' },
		],
	},
	{
		name: 'slide-match-background-height',
		heading: 'Slide options: match background image height',
		notes: 'The slide adopts the background image’s aspect ratio, measured in the editor.',
		attributes: { ariaLabel: 'Match background' },
		slides: [
			{
				title: 'Matched',
				matchBackgroundHeight: true,
				backgroundAspectRatio: '1600 / 900',
				backgroundImage: {
					url: BACKDROP_IMAGE_URL,
					id: 42,
					source: 'file',
				},
			},
			{
				// matchBackgroundHeight on but no image: the class and custom
				// property must both stay off.
				title: 'Matched but imageless',
				matchBackgroundHeight: true,
				backgroundAspectRatio: '1600 / 900',
			},
			{
				// An explicit height must win over the ratio match.
				title: 'Height beats ratio',
				slideHeight: '300px',
				matchBackgroundHeight: true,
				backgroundAspectRatio: '1600 / 900',
				backgroundImage: {
					url: BACKDROP_IMAGE_URL,
					id: 42,
					source: 'file',
				},
			},
		],
	},
	{
		name: 'slide-content-positions',
		heading: 'Slide options: content position',
		notes: 'The nine alignment-matrix positions, one per slide, in reading order.',
		attributes: { ariaLabel: 'Content positions' },
		slides: CONTENT_POSITIONS.map( ( contentPosition ) => ( {
			title: contentPosition,
			slideHeight: '360px',
			contentPosition,
		} ) ),
	},
	{
		name: 'slide-position-with-spacing',
		heading: 'Slide options: content position + vertical spacing',
		notes: 'Vertical spacing keeps the vertical axis; the position supplies only the horizontal half.',
		attributes: { ariaLabel: 'Position and spacing' },
		slides: [
			{
				title: 'Between + top right',
				slideHeight: '360px',
				contentSpacing: 'between',
				contentPosition: 'top right',
			},
			{
				title: 'Evenly + center center',
				slideHeight: '360px',
				contentSpacing: 'evenly',
				contentPosition: 'center center',
			},
		],
	},
	{
		name: 'slide-legacy-space-evenly-boolean',
		// The 2.2.0-beta.1 boolean that `contentSpacing` replaced. Blocks saved
		// with the beta must still render as 'evenly'.
		attributes: { ariaLabel: 'Legacy evenly boolean' },
		slides: [
			{
				title: 'Beta boolean',
				slideHeight: '360px',
				spaceContentEvenly: true,
			},
		],
	},
	{
		name: 'slide-responsive-visibility',
		heading: 'Slide options: responsive visibility',
		notes: 'One slide hidden per device tier, plus one visible everywhere.',
		attributes: { ariaLabel: 'Responsive visibility' },
		slides: [
			{ title: 'Always visible' },
			{ title: 'Hidden on mobile', hideOnMobile: true },
			{ title: 'Hidden on tablet', hideOnTablet: true },
			{ title: 'Hidden on desktop', hideOnDesktop: true },
			{
				title: 'Hidden everywhere',
				hideOnMobile: true,
				hideOnTablet: true,
				hideOnDesktop: true,
			},
		],
	},

	{
		name: 'slide-responsive-autoplay',
		heading: 'Slide options: responsive visibility with autoplay',
		notes: 'Autoplay with a slide hidden on mobile, so crossing 768px rebuilds it: a visitor’s pause and current slide must both survive.',
		attributes: { ariaLabel: 'Responsive autoplay', autoplay: true, autoplayDelay: 3000 },
		slides: [
			{ title: 'Autoplay 1' },
			{ title: 'Autoplay 2', hideOnMobile: true },
			{ title: 'Autoplay 3' },
			{ title: 'Autoplay 4' },
		],
	},

	// ─── Nesting ──────────────────────────────────────────────────────────────
	{
		name: 'nested-slider',
		heading: 'Nested slider (one level)',
		notes: 'A slider inside a slide. Each initialises and navigates independently.',
		attributes: { ariaLabel: 'Outer slider' },
		slides: [
			{
				title: 'Outer slide with a nested slider',
				nested: {
					attributes: {
						ariaLabel: 'Inner slider',
						arrowPlacement: 'gutter',
						paginationPlacement: 'below',
					},
					slides: slides( 3, 'Inner' ),
				},
			},
			{ title: 'Plain outer slide' },
		],
	},
	{
		// The outer slider has keyboard navigation switched off while the inner
		// one has it on. Handing the keys back when focus leaves the inner
		// slider must respect that: Swiper's `enable()` ignores its own params,
		// so a careless restore would switch the outer slider's keyboard on.
		name: 'nested-outer-keyboard-off',
		heading: 'Nested slider, outer keyboard off',
		notes: 'Keyboard navigation is off on the outer slider and on for the inner one. Arrow keys must move the inner slider while focus is inside it, and nothing at all once focus leaves.',
		attributes: { ariaLabel: 'Outer no keyboard', keyboard: false },
		slides: [
			{
				title: 'Outer slide',
				nested: {
					attributes: { ariaLabel: 'Inner keyboard on' },
					slides: slides( 3, 'Keyed' ),
				},
			},
			{ title: 'Second outer slide' },
		],
	},
	{
		// The inner slider hides a slide below 768px, so crossing that
		// breakpoint tears its instance down and rebuilds it — while the
		// visitor may still be focused inside it, with no focus event to say so.
		name: 'nested-responsive-inner',
		heading: 'Nested slider that rebuilds on a breakpoint',
		notes: 'The inner slider drops a slide below 768px, so it is destroyed and rebuilt when the viewport crosses that width. It must keep the arrow keys if the visitor is still inside it.',
		attributes: { ariaLabel: 'Outer rebuilding' },
		slides: [
			{
				title: 'Outer slide',
				nested: {
					attributes: { ariaLabel: 'Inner rebuilding' },
					slides: [
						{ title: 'Rebuilt 1' },
						{ title: 'Rebuilt 2' },
						{ title: 'Rebuilt 3', hideOnMobile: true },
					],
				},
			},
			{ title: 'Second outer slide' },
		],
	},
	{
		name: 'nested-slider-autoplay',
		heading: 'Nested slider with autoplay inside',
		notes: 'The inner slider autoplays while the outer one stays still.',
		attributes: { ariaLabel: 'Outer static' },
		slides: [
			{
				title: 'Outer slide',
				nested: {
					attributes: {
						ariaLabel: 'Inner autoplay',
						autoplay: true,
						autoplayDelay: 2000,
						loop: true,
					},
					slides: slides( 3, 'Inner' ),
				},
			},
			{ title: 'Second outer slide' },
		],
	},

	// Last, so the screenshot cases above keep the page offsets their baselines were taken at.
	{
		name: 'marquee-reverse-peek',
		heading: 'Marquee: reversed, one slide with edges',
		notes: 'Glides right, one slide on screen with the next ones showing at the edges, all at full strength. No pause button.',
		attributes: {
			ariaLabel: 'Marquee reversed',
			marquee: true,
			marqueeSpeed: 3000,
			marqueeReverse: true,
			overflow: true,
			autoplayShowPauseButton: false,
		},
		slides: slides( 5, 'Logo' ),
	},

	// ─── Frame ────────────────────────────────────────────────────────────────
	// After the screenshot cases above, for the same reason as the marquee.
	{
		name: 'framed',
		heading: 'Framed',
		notes: 'A background, border, rounded corners, shadow and padding around the slides, not the whole block.',
		attributes: {
			ariaLabel: 'Framed',
			style: {
				color: { background: '#fff4d6' },
				border: { width: '3px', color: '#1e3a8a', radius: '16px' },
				shadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
				spacing: { padding: { top: '24px', bottom: '24px' } },
			},
		},
		slides: slides( 3 ),
	},
	{
		name: 'framed-peek',
		heading: 'Framed peek',
		notes: 'A frame on a peeking loop: it stretches with the gutters to the screen edges.',
		attributes: {
			ariaLabel: 'Framed peek',
			overflow: true,
			loop: true,
			style: {
				color: { background: '#fff4d6' },
				border: { radius: '16px' },
				spacing: { padding: { top: '16px', bottom: '16px' } },
			},
		},
		slides: slides( 5 ),
	},
	{
		name: 'palette-colors',
		heading: 'Controls in palette colours',
		notes: 'Arrows and dots use the theme palette (base, contrast, accent 1) as presets, so editing the palette in the Site Editor recolours them.',
		attributes: {
			ariaLabel: 'Palette colours',
			arrowColor: 'var(--wp--preset--color--base)',
			arrowBackground: 'var(--wp--preset--color--contrast)',
			paginationColor: 'var(--wp--preset--color--accent-1)',
			paginationColorInactive: 'var(--wp--preset--color--contrast)',
		},
		slides: slides( 3 ),
	},
	{
		name: 'inset-gradients',
		heading: 'Gradients under Inset arrows',
		notes: 'Each gradient runs once from edge to edge, under the arrows too: on the second slide, and on the fixed content.',
		attributes: { ariaLabel: 'Inset gradients', minHeightMobile: '320px' },
		slides: [
			{ title: 'Slide 1' },
			{ title: 'Slide 2', gradient: 'linear-gradient(90deg,#1e3a8a 0%,#9d174d 100%)' },
		],
		overlay: {
			attributes: {
				contentPosition: 'bottom center',
				style: {
					color: {
						text: '#ffffff',
						gradient: 'linear-gradient(90deg,rgba(0,0,0,0.7) 0%,rgba(0,0,0,0) 100%)',
					},
				},
			},
			title: 'Fixed gradient',
		},
	},
];
