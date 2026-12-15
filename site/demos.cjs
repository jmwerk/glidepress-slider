#!/usr/bin/env node
/**
 * The live sliders on the website, serialized by the blocks' own save
 * components (bin/lib/block-env.cjs), so they are exactly what the plugin saves
 * and run on the plugin's own front-end script.
 *
 * A paragraph holding `[art:name]` becomes that drawing (site/art.mjs).
 *
 * Usage: node site/demos.cjs  (prints a JSON object of name → markup)
 */

const { createBlock, serialize } = require( '../bin/lib/block-env.cjs' );

const INK = '#211a66';
const WHITE = '#ffffff';

const heading = ( content, level = 2 ) => createBlock( 'core/heading', { content, level } );
const text = ( content, className ) => createBlock( 'core/paragraph', { content, className } );
const art = ( name ) => text( `[art:${ name }]` );
const button = ( label, url, className ) => createBlock( 'core/button', { text: label, url, className } );

const slide = ( background, className, blocks ) =>
	createBlock(
		'glidepress/slide',
		{ className, style: { color: { background, text: INK } } },
		blocks,
	);

const controls = {
	arrowBackground: INK,
	arrowColor: WHITE,
	paginationColor: INK,
	paginationColorInactive: 'rgba(33,26,102,0.3)',
};

const hero = createBlock(
	'glidepress/slider',
	{
		...controls,
		ariaLabel: 'Things that slide',
		align: 'full',
		loop: true,
		speed: 900,
		equalHeight: true,
		pagination: false,
		arrowPlacement: 'overlay',
		arrowSize: 64,
		spaceBetweenMobile: 0,
		spaceBetweenTablet: 0,
		spaceBetweenDesktop: 0,
	},
	[
		...[
			[ 'trombone', '#ffb92e', 'Trombones slide.' ],
			[ 'penguin', '#6fd0ea', 'Penguins slide.' ],
			[ 'playground', '#ff7f61', 'Cats slide, if they feel like it.' ],
			[ 'curling', '#ffa6cc', 'Curling stones slide.' ],
		].map( ( [ name, color, caption ] ) =>
			slide( color, `scene scene--${ name }`, [ art( name ), text( caption, 'scene__caption' ) ] ),
		),
		createBlock( 'glidepress/overlay', { contentPosition: 'center left' }, [
			heading( 'Some things are just meant to slide.', 1 ),
			text( 'GlidePress is a free slider block for WordPress. Put anything you like on a slide, and it works for everyone who visits.' ),
			createBlock( 'core/buttons', {}, [
				button( 'Get it on WordPress.org', '[wporg]' ),
				button( 'Try it in your browser', '[playground]', 'is-style-outline' ),
			] ),
		] ),
	],
);

const CARDS = [
	[ 'banana', '#6fd0ea', 'Banana peel', 'Slides once. People remember it.' ],
	[ 'butter', '#ffa6cc', 'Butter', 'Give it a warm pan and stand back.' ],
	[ 'abacus', '#ffb92e', 'Abacus beads', 'Slide a few and you’ve done your taxes.' ],
	[ 'sled', '#6fd0ea', 'Sled', 'Excellent at going down. Less so at going up.' ],
	[ 'snail', '#ffb92e', 'Snail', 'Technically sliding. Please be patient.' ],
	[ 'puzzle', '#ff7f61', 'Sliding puzzle', 'One move from finished since 1880.' ],
];

/** The same six slides under different settings; the page's buttons swap between them. */
const VARIANTS = {
	single: {},
	fade: { effect: 'fade', speed: 700 },
	flip: { effect: 'flip', speed: 700 },
	push: { effect: 'creative', speed: 700 },
	vertical: { vertical: true, minHeightMobile: '440px', minHeightTablet: '460px', minHeightDesktop: '460px' },
	carousel: { slidesPerViewTablet: 2, slidesPerViewDesktop: 3 },
	centred: { slidesPerViewTablet: 2, slidesPerViewDesktop: 3, centeredSlides: true },
	edges: { slidesPerViewTablet: 2, slidesPerViewDesktop: 3, overflow: true },
	ticker: { marquee: true, marqueeSpeed: 4500, slidesPerViewTablet: 2, slidesPerViewDesktop: 4 },
};

const lab = Object.fromEntries(
	Object.entries( VARIANTS ).map( ( [ name, attributes ] ) => [
		name,
		createBlock(
			'glidepress/slider',
			{
				...controls,
				ariaLabel: `Sample slider: ${ name }`,
				loop: true,
				speed: 500,
				equalHeight: true,
				arrowPlacement: 'overlay',
				arrowSize: 52,
				paginationPlacement: 'below',
				paginationSize: 12,
				spaceBetweenMobile: 16,
				spaceBetweenTablet: 20,
				spaceBetweenDesktop: 24,
				...attributes,
			},
			CARDS.map( ( [ image, color, title, line ] ) =>
				slide( color, 'card', [ art( image ), heading( title, 3 ), text( line ) ] ),
			),
		),
	] ),
);

/*
 * Four words a slide, each row as long as the next (19.9em, give or take 0.04) so one gap
 * fits them all. Swapping a word means rebalancing: see `.more-things` in site.css.
 */
const MORE_THINGS = [
	[ 'Luges', 'Air hockey', 'Drawers', 'Ice cubes' ],
	[ 'Socks', 'Bolts', 'Barn doors', 'Shuffleboard' ],
	[ 'Sardines', 'Sash windows', 'Seals', 'Otters' ],
	[ 'Trays', 'Soap', 'Hockey pucks', 'Toboggans' ],
];

const ticker = createBlock(
	'glidepress/slider',
	{
		ariaLabel: 'More things that slide',
		align: 'full',
		marquee: true,
		marqueeSpeed: 14000,
		arrowBackground: '#ffb92e',
		arrowColor: INK,
		slidesPerViewMobile: 2,
		slidesPerViewTablet: 2,
		slidesPerViewDesktop: 2,
		spaceBetweenMobile: 0,
		spaceBetweenTablet: 0,
		spaceBetweenDesktop: 0,
	},
	MORE_THINGS.map( ( names ) => createBlock( 'glidepress/slide', {}, names.map( ( name ) => text( name ) ) ) ),
);

/*
 * The page "Try it in your browser" opens on (site/playground.mjs). It runs on the
 * released plugin, so only settings the WordPress.org version already has.
 */
const picture = ( name ) => `https://uploads.invalid/${ name }.svg`;
const pad = ( size ) => ( { padding: { top: size, right: size, bottom: size, left: size } } );
const tryControls = { ...controls, loop: true, equalHeight: true, align: 'wide' };

const tryPage = [
	text( 'This is a real WordPress editor, running in your browser. <strong>Click any slider</strong> and its settings appear on the right. Change the type, the text, the colors, anything. It all stays in your browser, so there’s nothing to break.' ),
	heading( 'One at a time' ),
	createBlock(
		'glidepress/slider',
		{
			...tryControls,
			ariaLabel: 'Meant to slide',
			autoplay: true,
			autoplayDelay: 6000,
			autoplayCountdown: true,
			minHeightMobile: '420px',
			minHeightTablet: '440px',
			minHeightDesktop: '480px',
		},
		[
			[ 'penguin', '#6fd0ea', 'Penguins slide.', 'They make it look easy, too.' ],
			[ 'playground', '#ff7f61', 'Cats slide.', 'If they feel like it.' ],
			[ 'curling', '#ffa6cc', 'Curling stones slide.', 'Sweeping is optional.' ],
		].map( ( [ name, background, title, line ] ) =>
			createBlock(
				'glidepress/slide',
				{
					contentPosition: 'center left',
					style: {
						color: { background, text: INK },
						background: { backgroundImage: { url: picture( `scene-${ name }` ), source: 'file', title: name }, backgroundSize: 'cover' },
						spacing: pad( '3rem' ),
					},
				},
				[
					createBlock( 'core/heading', { content: title, style: { typography: { fontSize: '3.25rem', fontWeight: '800' } } } ),
					text( line ),
				],
			),
		),
	),
	heading( 'A few at a time' ),
	createBlock(
		'glidepress/slider',
		{
			...tryControls,
			ariaLabel: 'Things that slide',
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			spaceBetweenMobile: 16,
			spaceBetweenTablet: 20,
			spaceBetweenDesktop: 24,
			paginationPlacement: 'below',
		},
		CARDS.map( ( [ name, background, title, line ] ) =>
			createBlock( 'glidepress/slide', { style: { color: { background, text: INK }, spacing: pad( '1.5rem' ) } }, [
				createBlock( 'core/image', { url: picture( name ), alt: title } ),
				heading( title, 3 ),
				text( line ),
			] ),
		),
	),
	heading( 'Up and down' ),
	createBlock(
		'glidepress/slider',
		{
			...tryControls,
			ariaLabel: 'How to go down a hill',
			vertical: true,
			minHeightMobile: '320px',
			minHeightTablet: '340px',
			minHeightDesktop: '360px',
		},
		[
			[ '#6fd0ea', 'Climb the hill.', 'This is the slow part.' ],
			[ '#ffb92e', 'Sit on the sled.', 'Facing forward, ideally.' ],
			[ '#ffa6cc', 'Regret nothing.', 'Then climb the hill again.' ],
		].map( ( [ background, title, line ] ) =>
			createBlock(
				'glidepress/slide',
				{ contentPosition: 'center center', style: { color: { background, text: INK }, spacing: pad( '3rem' ) } },
				[ heading( title ), text( line ) ],
			),
		),
	),
	heading( 'Never stopping' ),
	createBlock(
		'glidepress/slider',
		{ ...tryControls, ariaLabel: 'More things that slide', marquee: true, marqueeSpeed: 4000, slidesPerViewMobile: 1, slidesPerViewTablet: 2, slidesPerViewDesktop: 4, spaceBetweenMobile: 12, spaceBetweenTablet: 12, spaceBetweenDesktop: 12 },
		[ 'Otters', 'Drawers', 'Luges', 'Trays', 'Socks', 'Seals', 'Soap', 'Skis' ].map( ( name, i ) =>
			createBlock(
				'glidepress/slide',
				{ contentPosition: 'center center', style: { color: { background: [ '#ffb92e', '#6fd0ea', '#ffa6cc', '#ff7f61' ][ i % 4 ], text: INK }, spacing: pad( '1.25rem' ) } },
				[ heading( name, 3 ) ],
			),
		),
	),
	heading( 'Your turn' ),
	text( 'Press the + button, search for “slider”, and put something silly on it.' ),
];

process.stdout.write(
	JSON.stringify( {
		hero: serialize( hero ),
		ticker: serialize( ticker ),
		playground: serialize( tryPage ),
		lab: Object.fromEntries( Object.entries( lab ).map( ( [ name, block ] ) => [ name, serialize( block ) ] ) ),
	} ),
);
