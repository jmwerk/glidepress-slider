#!/usr/bin/env node
/**
 * The live sliders on the website, serialized by the blocks' own save
 * components (bin/lib/block-env.cjs), so they are exactly what the plugin saves
 * and run on the plugin's own front-end script.
 *
 * Usage: node site/demos.cjs  (prints a JSON object of name → markup)
 */

const { createBlock, serialize } = require( '../bin/lib/block-env.cjs' );

const heading = ( content, level = 2 ) => createBlock( 'core/heading', { content, level } );
const text = ( content ) => createBlock( 'core/paragraph', { content } );
const button = ( label, url ) =>
	createBlock( 'core/buttons', {}, [
		createBlock( 'core/button', {
			text: label,
			url,
			style: { color: { background: '#ffffff', text: '#1e1b4b' } },
		} ),
	] );

/**
 * @param {Object}   style     Slide `style` attribute.
 * @param {Object[]} blocks    Inner blocks.
 * @param {Object}   [extra]   Other slide attributes.
 * @return {Object} A glidepress/slide block.
 */
const slide = ( style, blocks, extra = {} ) =>
	createBlock( 'glidepress/slide', { style, ...extra }, blocks );

const gradient = ( from, to ) => ( {
	color: { gradient: `linear-gradient(135deg, ${ from } 0%, ${ to } 100%)`, text: '#ffffff' },
	spacing: { padding: { top: '3rem', right: '3rem', bottom: '3rem', left: '3rem' } },
} );

const card = {
	color: { background: '#eef2ff', text: '#1e1b4b' },
	spacing: { padding: { top: '1.75rem', right: '1.75rem', bottom: '1.75rem', left: '1.75rem' } },
};

const demos = {
	hero: createBlock(
		'glidepress/slider',
		{
			ariaLabel: 'Hero example',
			effect: 'fade',
			autoplay: true,
			autoplayDelay: 6000,
			loop: true,
			arrowPlacement: 'overlay',
			align: 'wide',
			hideArrowsMobile: true,
			paginationColor: '#ffffff',
			paginationColorInactive: 'rgba(255,255,255,0.45)',
		},
		[
			slide(
				gradient( '#1e1b4b', '#2563eb' ),
				[
					heading( 'Slides hold any blocks' ),
					text( 'Headings, images, buttons, columns, even another slider. If it’s a block, it can go on a slide.' ),
					button( 'Read the guide', '/docs/guide/getting-started/' ),
				],
				{ slideHeight: '420px', contentPosition: 'center left' },
			),
			slide(
				gradient( '#0f766e', '#0ea5e9' ),
				[
					heading( 'Built for every visitor' ),
					text( 'Keyboard, screen readers and reduced motion are handled for you. The pause button is right there.' ),
					button( 'How it’s accessible', '/docs/guide/accessibility/' ),
				],
				{ slideHeight: '420px', contentPosition: 'center left' },
			),
			slide(
				gradient( '#6d28d9', '#db2777' ),
				[
					heading( 'Light on the page' ),
					text( 'The script loads only where a slider is, and only the features each slider uses.' ),
					button( 'See what’s new', '/changelog/' ),
				],
				{ slideHeight: '420px', contentPosition: 'center left' },
			),
		],
	),

	carousel: createBlock(
		'glidepress/slider',
		{
			ariaLabel: 'Carousel example',
			slidesPerViewMobile: 1,
			slidesPerViewTablet: 2,
			slidesPerViewDesktop: 3,
			equalHeight: true,
			align: 'wide',
			loop: true,
			paginationPlacement: 'below',
			arrowPlacement: 'gutter',
			paginationColorInactive: '#94a3b8',
		},
		[
			[ 'Single', 'One slide at a time, for heroes, testimonials and galleries.' ],
			[ 'Carousel', 'Several side by side, one to six per device, moving one or a group at a time.' ],
			[ 'Ticker', 'A continuous glide for logos and mentions, with a pause button that stops it on the spot.' ],
			[ 'Slides from posts', 'Design one slide; Query Slides repeats it for each post.' ],
			[ 'Fixed content', 'A headline or button that stays put while the slides change beneath it.' ],
			[ 'Thumbnails', 'A strip of small images under the slider, built from each slide.' ],
		].map( ( [ title, body ] ) => slide( card, [ heading( title, 3 ), text( body ) ] ) ),
	),

	ticker: createBlock(
		'glidepress/slider',
		{
			ariaLabel: 'Ticker example',
			marquee: true,
			marqueeSpeed: 3500,
			slidesPerViewMobile: 2,
			slidesPerViewTablet: 3,
			slidesPerViewDesktop: 5,
		},
		[ 'Northfield', 'Lumen', 'Cobalt & Co', 'Meridian', 'Harbor', 'Brightwell', 'Atlas' ].map(
			( name ) =>
				slide(
					{ color: { text: '#312e81' } },
					[ createBlock( 'core/paragraph', { content: name, align: 'center' } ) ],
					{ contentPosition: 'center center' },
				),
		),
	),
};

process.stdout.write(
	JSON.stringify(
		Object.fromEntries(
			Object.entries( demos ).map( ( [ name, block ] ) => [ name, serialize( block ) ] ),
		),
	),
);
