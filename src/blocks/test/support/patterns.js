/**
 * The shipped block patterns, as data.
 *
 * Same shape as `fixtures.js`, and consumed the same way: `bin/generate-patterns.cjs`
 * serializes these through the blocks' real save components into `patterns/*.php`,
 * and `patterns.test.js` checks both that they round-trip valid and that the
 * committed PHP still matches what the generator produces. A pattern therefore
 * cannot drift from `save.js` the way hand-written markup would.
 *
 * `slug`, `title` and `description` are the WordPress pattern header fields.
 * Every visible string is emitted as a `__()` call in the generated PHP, so the
 * patterns are translatable even though the markup around them is generated.
 */

/**
 * @param {number} count
 * @param {string} label
 * @return {Object[]} Plain numbered slides.
 */
function slides( count, label ) {
	return Array.from( { length: count }, ( _, index ) => ( {
		title: `${ label } ${ index + 1 }`,
	} ) );
}

export const PATTERNS = [
	{
		slug: 'glidepress/hero',
		title: 'Full-screen hero slider',
		description:
			'A full-bleed slider of screen-height slides, cross-fading between them.',
		categories: [ 'glidepress', 'banner' ],
		keywords: [ 'hero', 'banner', 'header' ],
		viewportWidth: 1400,
		attributes: {
			ariaLabel: 'Hero slider',
			effect: 'fade',
			align: 'full',
			arrowPlacement: 'overlay',
			speed: 600,
		},
		slides: [
			{
				title: 'Tell them what you do',
				text: 'One clear sentence, and a slide tall enough to give it room.',
				slideHeight: '100vh',
				contentPosition: 'center center',
			},
			{
				title: 'Then why it matters',
				text: 'Keep each slide to a single idea; the visitor is reading at a glance.',
				slideHeight: '100vh',
				contentPosition: 'center center',
			},
			{
				title: 'Then what to do next',
				text: 'End on the action you want them to take.',
				slideHeight: '100vh',
				contentPosition: 'center center',
			},
		],
	},
	{
		slug: 'glidepress/testimonials',
		title: 'Testimonial rotator',
		description:
			'Quotes shown one at a time on mobile and three at a time on desktop, all matched to the tallest.',
		categories: [ 'glidepress', 'text' ],
		keywords: [ 'testimonial', 'quote', 'review' ],
		attributes: {
			ariaLabel: 'Testimonials',
			arrows: false,
			equalHeight: true,
			paginationPlacement: 'below',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			spaceBetweenDesktop: 30,
		},
		slides: [
			{
				title: 'Ada Lovelace',
				text: 'Short quotes work best here — two lines, three at most, so every card stays readable.',
			},
			{
				title: 'Grace Hopper',
				text: 'Equal height is on, so the shorter quotes stretch to match the longest one.',
			},
			{
				title: 'Alan Turing',
				text: 'The pagination sits below the slides rather than over them, which suits text.',
			},
			{
				title: 'Katherine Johnson',
				text: 'Add or remove slides freely; the per-breakpoint counts do the rest.',
			},
		],
	},
	{
		slug: 'glidepress/logos',
		title: 'Logo strip',
		description:
			'A continuously looping row of logos or client names, with the arrows out in the gutters.',
		categories: [ 'glidepress' ],
		keywords: [ 'logo', 'clients', 'partners', 'marquee' ],
		attributes: {
			ariaLabel: 'Logos',
			loop: true,
			autoplay: true,
			autoplayDelay: 2500,
			arrowPlacement: 'gutter',
			pagination: false,
			equalHeight: true,
			slidesPerViewMobile: 2,
			slidesPerViewTablet: 4,
			slidesPerViewDesktop: 6,
			spaceBetweenMobile: 16,
			spaceBetweenTablet: 24,
			spaceBetweenDesktop: 32,
		},
		slides: slides( 8, 'Client' ),
	},
	{
		slug: 'glidepress/showcase',
		title: 'Image showcase with peek',
		description:
			'A looping carousel that reveals a sliver of the neighbouring slides, with a progress bar beneath.',
		categories: [ 'glidepress', 'gallery' ],
		keywords: [ 'gallery', 'carousel', 'images', 'peek' ],
		attributes: {
			ariaLabel: 'Showcase',
			overflow: true,
			loop: true,
			align: 'wide',
			paginationType: 'progressbar',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 2,
		},
		slides: slides( 5, 'Project' ),
	},
	{
		slug: 'glidepress/cards',
		title: 'Card carousel',
		description:
			'Cards advancing a full row at a time, one up on mobile and three on desktop.',
		categories: [ 'glidepress' ],
		keywords: [ 'cards', 'features', 'grid' ],
		attributes: {
			ariaLabel: 'Cards',
			equalHeight: true,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			slidesPerGroupTablet: 2,
			slidesPerGroupDesktop: 3,
			spaceBetweenDesktop: 30,
		},
		slides: [
			{
				title: 'Advances a row at a time',
				text: 'Slides to advance is set to match slides per view, so nothing is skipped past.',
			},
			{
				title: 'Equal height',
				text: 'Every card matches the tallest, whatever you put inside it.',
			},
			{
				title: 'Any blocks you like',
				text: 'A slide accepts arbitrary inner blocks — swap this text for anything.',
			},
			{
				title: 'Responsive by breakpoint',
				text: 'One card on mobile, two on tablet, three on desktop.',
			},
			{
				title: 'Keyboard and screen reader',
				text: 'Arrow keys move between cards and each one is announced.',
			},
			{
				title: 'Add or remove freely',
				text: 'The counts adapt; there is nothing per-slide to keep in step.',
			},
		],
	},
];
