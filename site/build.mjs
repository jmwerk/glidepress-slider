#!/usr/bin/env node
/**
 * Builds the GlidePress Slider website into site/dist/.
 *
 * Everything on it comes from this repository, so it can't drift from the plugin:
 * - the docs and changelog are rendered from docs/ and CHANGELOG.md;
 * - the live sliders are serialized by the blocks' own save components
 *   (site/demos.cjs) and run on the plugin's own build/ front-end files.
 *
 * Usage: node site/build.mjs [--serve]   (run `npm run build` first)
 */

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { gzipSync } from 'node:zlib';

import { Marked } from 'marked';

import { art, withArt } from './art.mjs';
import { blueprint } from './playground.mjs';

const SITE = dirname( fileURLToPath( import.meta.url ) );
const ROOT = resolve( SITE, '..' );
const OUT = join( SITE, 'dist' );
const SERVE = process.argv.includes( '--serve' );
// Where the site is published. GitHub Pages serves it under /glidepress-slider/ until
// glidepress.jmwerk.com points at it; SITE_URL overrides (CI sets it from Pages itself).
const SITE_URL = (
	process.env.SITE_URL ||
	( SERVE ? 'http://localhost:4321/' : 'https://jmwerk.github.io/glidepress-slider/' )
).replace( /\/?$/, '/' );
const BASE = new URL( SITE_URL ).pathname;
const ORIGIN = SITE_URL.slice( 0, -1 );
const WPORG = 'https://wordpress.org/plugins/glidepress-slider/';
const PLAYGROUND = 'https://playground.wordpress.net/';

/**
 * Playground fetches the published blueprint.json; it can't reach one on this machine, so
 * a local build carries the whole thing in the link.
 *
 * @param {Object} plan The blueprint.
 * @return {string} Where "Try it in your browser" goes.
 */
const playgroundUrl = ( plan ) =>
	new URL( SITE_URL ).hostname === 'localhost'
		? `${ PLAYGROUND }#${ encodeURIComponent( JSON.stringify( plan ) ) }`
		: `${ PLAYGROUND }?blueprint-url=${ encodeURIComponent( `${ SITE_URL }blueprint.json` ) }`;

const read = ( path ) => readFileSync( path, 'utf8' ).replace( /\r\n/g, '\n' );
const escape = ( value ) =>
	String( value ).replace( /[&<>"']/g, ( c ) => `&#${ c.charCodeAt( 0 ) };` );

/** GitHub's heading anchors, so links written for GitHub keep working here. */
const slug = ( text ) =>
	text
		.trim()
		.toLowerCase()
		.replace( /<[^>]+>/g, '' )
		.replace( /[^\w\- ]/g, '' )
		.replace( / /g, '-' );

/**
 * @param {string} file A Markdown file, relative to the repository root.
 * @return {string} Its URL on the site.
 */
function urlOf( file ) {
	const path = file.split( sep ).join( '/' );
	if ( path === 'CHANGELOG.md' ) {
		return '/changelog/';
	}
	if ( path === 'docs/README.md' ) {
		return '/docs/';
	}
	return '/' + path.replace( /\.md$/, '/' );
}

/**
 * Markdown to HTML, with GitHub-style heading anchors and links between Markdown
 * files rewritten to the site's URLs.
 *
 * @param {string} source Markdown.
 * @param {string} file   Its path, relative to the repository root.
 * @return {{ html: string, title: string, headings: Object[] }} The page.
 */
function render( source, file ) {
	let title = '';
	const headings = [];
	const marked = new Marked( {
		gfm: true,
		renderer: {
			heading( { tokens, depth } ) {
				const html = this.parser.parseInline( tokens );
				const id = slug( html );
				if ( depth === 1 ) {
					title ||= html.replace( /<[^>]+>/g, '' );
					return `<h1>${ html }</h1>\n`;
				}
				if ( depth === 2 ) {
					headings.push( { id, text: html.replace( /<[^>]+>/g, '' ) } );
				}
				return `<h${ depth } id="${ id }"><a class="anchor" href="#${ id }" aria-hidden="true" tabindex="-1">#</a>${ html }</h${ depth }>\n`;
			},
			link( { href, title: linkTitle, tokens } ) {
				const text = this.parser.parseInline( tokens );
				let target = href;
				if ( ! /^[a-z]+:|^#|^\//i.test( href ) ) {
					const [ path, hash ] = href.split( '#' );
					const resolved = normalize( join( dirname( file ), path ) );
					target = path.endsWith( '.md' )
						? urlOf( resolved ) + ( hash ? `#${ hash }` : '' )
						: `https://github.com/jmwerk/glidepress-slider/blob/main/${ resolved.split( sep ).join( '/' ) }`;
				}
				const external = /^https?:/.test( target ) && ! target.startsWith( ORIGIN );
				return `<a href="${ escape( target ) }"${ linkTitle ? ` title="${ escape( linkTitle ) }"` : '' }${ external ? ' rel="noopener"' : '' }>${ text }</a>`;
			},
		},
	} );
	// Long code lines scroll sideways, so the keyboard has to be able to reach them.
	const html = marked.parse( source ).replaceAll( '<pre>', '<pre tabindex="0">' );
	return { html, title, headings };
}

/**
 * The docs navigation, read from docs/README.md: each `##` is a group, each link
 * in it a page.
 *
 * @return {{ title: string, items: { url: string, label: string }[] }[]} Groups.
 */
function docsNav() {
	const groups = [];
	for ( const line of read( join( ROOT, 'docs/README.md' ) ).split( '\n' ) ) {
		const group = line.match( /^## (.+)/ );
		if ( group ) {
			groups.push( { title: group[ 1 ], items: [] } );
			continue;
		}
		const link = line.match( /^\s*(?:\d+\.|-)\s+\[([^\]]+)\]\(([^)#]+\.md)\)/ );
		if ( link && groups.length ) {
			groups.at( -1 ).items.push( {
				label: link[ 1 ],
				url: urlOf( normalize( join( 'docs', link[ 2 ] ) ) ),
			} );
		}
	}
	return groups;
}

const HUMANS = `/* HUMANS */
  Made by: jmwerk
  Source: https://github.com/jmwerk/glidepress-slider

/* NON-HUMANS */
  Lead slider: the cat
  Brass section: one trombone, slightly out of tune
  Ice consultant: the penguin
  Quality control: the snail (review still in progress)

/* THANKS */
  Swiper, for the gliding: https://swiperjs.com/
  Besley and Archivo, for the letters

/* NOTE */
  The banana was like that when we got here.
`;

const NAV = [
	[ '/docs/guide/getting-started/', 'Guide' ],
	[ '/docs/#extending-the-plugin', 'Developers' ],
	[ '/changelog/', 'Changelog' ],
];

/**
 * For whoever opens the inspector, which squashes line breaks and runs of spaces: so one
 * comment a line. After the head, where it shows without anything being opened.
 */
const HELLO = [
	'(")> oh, hello',
	'____(")>',
	'__________(")>',
	'_________________(")> wheee',
	'Try the console. Try typing “whee”. Try poking things.',
].map( ( line ) => `<!-- ${ line } -->` ).join( '\n' );

/**
 * @param {Object}  page
 * @param {string}  page.title       Page title.
 * @param {string}  page.description Meta description.
 * @param {string}  page.path        URL path.
 * @param {string}  page.body        Main content.
 * @param {boolean} [page.sliders]   Whether to load the slider runtime and the home page's script.
 * @param {string}  [page.current]   Header link to mark current.
 * @return {string} A full HTML document.
 */
function layout( { title, description, path, body, sliders = false, current = '' } ) {
	const fullTitle = title ? `${ title } · GlidePress Slider` : 'GlidePress Slider';
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ escape( fullTitle ) }</title>
<meta name="description" content="${ escape( description ) }">
<link rel="canonical" href="${ ORIGIN }${ path }">
<meta property="og:title" content="${ escape( fullTitle ) }">
<meta property="og:description" content="${ escape( description ) }">
<meta property="og:image" content="${ ORIGIN }/assets/og.png">
<meta property="og:type" content="website">
<meta name="theme-color" content="#ffb92e">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/besley-var-normal.woff2" as="font" type="font/woff2" crossorigin>
${ sliders ? SLIDER_HEAD : '' }
<script src="/assets/eggs.js" type="module"></script>
<link rel="stylesheet" href="/assets/site.css">
</head>
${ HELLO }
<body class="${ sliders ? 'home' : 'page' }">
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
	<div class="wrap site-header__inner">
		<a class="brand" href="/">GlidePress</a>
		<nav class="site-nav" aria-label="Main">
			${ NAV.map( ( [ url, label ] ) => `<a href="${ url }"${ url === current ? ' aria-current="page"' : '' }>${ label }</a>` ).join( '\n\t\t\t' ) }
			<a class="button button--small" href="${ WPORG }">Get it free</a>
		</nav>
	</div>
	${ sliders ? '' : `<!-- The snail finishes the page when you do. It has feelings. -->
	<div class="reading-snail">${ art( 'snail' ) }</div>` }
</header>
<main id="main">
${ body }
</main>
<footer class="site-footer">
	<div class="wrap site-footer__inner">
		<p>GlidePress Slider is free software, released under the GPL. No snails were hurried.</p>
		<nav aria-label="Footer">
			<a href="/docs/">Documentation</a>
			<a href="/changelog/">Changelog</a>
			<a href="${ WPORG }">WordPress.org</a>
		</nav>
	</div>
</footer>
<!-- Break glass in case of penguin. -->
<template id="penguin">${ art( 'penguin' ) }</template>
</body>
</html>
`;
}

/** The plugin's own front end: its styles, strings-free script and on-demand features. */
const FEATURES = readdirSync( join( ROOT, 'build/blocks/slider/features' ) )
	.filter( ( name ) => name.endsWith( '.js' ) )
	.map( ( name ) => name.replace( /\.js$/, '' ) );
// Every stylesheet the front end can ask for, main one first, so one split out later is picked up too.
const SLIDER_STYLES = [
	[ 'build/blocks/slider/style-index.css', 'slider.css' ],
	[ 'build/blocks/slide/style-index.css', 'slide.css' ],
	[ 'build/blocks/overlay/style-index.css', 'overlay.css' ],
	...readdirSync( join( ROOT, 'build/blocks/slider' ) )
		.filter( ( name ) => name.endsWith( '.css' ) && ! /^(style-)?index|-rtl\.css$/.test( name ) )
		.map( ( name ) => [ `build/blocks/slider/${ name }`, name ] ),
];
const SLIDER_HEAD = `${ SLIDER_STYLES.map( ( [ , name ] ) => `<link rel="stylesheet" href="/assets/glidepress/${ name }">` ).join( '\n' ) }
<script>window.glidepressSliderFeatureUrls=${ JSON.stringify(
	Object.fromEntries( FEATURES.map( ( name ) => [ name, `${ BASE }assets/glidepress/features/${ name }.js` ] ) ),
) };</script>
<script src="/assets/site.js" defer></script>
<script src="/assets/toys.js" type="module"></script>
<script src="/assets/glidepress/view.js" defer></script>`;

/**
 * @param {string} markup Serialized block markup.
 * @return {string} The markup without block comments, as WordPress renders it.
 */
const blockHtml = ( markup ) =>
	withArt( markup.replace( /<!-- \/?wp:[^>]*-->\n?/g, '' ) )
		.replace( '[wporg]', WPORG );

/** The lab's buttons: each setup's name, and where its setting is in the sidebar. */
const LAB = [
	[ 'single', 'Single', 'Choose <b>Single</b> under Slider type. One slide at a time.' ],
	[ 'fade', 'Fade', 'A Single slider with its Transition set to <b>Fade</b>.' ],
	[ 'flip', 'Flip', 'A Single slider with its Transition set to <b>Flip</b>.' ],
	[ 'push', 'Push back', 'A Single slider with its Transition set to <b>Push back</b>.' ],
	[ 'vertical', 'Up and down', 'Turn on <b>Slide up and down</b> in the Layout panel.' ],
	[ 'carousel', 'Carousel', 'Choose <b>Carousel</b> under Slider type. Three across on a big screen, one on a phone.' ],
	[ 'centred', 'Centred', 'A Carousel with <b>Centre the current slide</b> turned on.' ],
	[ 'edges', 'Edges showing', 'A Carousel with <b>Show edges of the next slides</b> turned on.' ],
	[ 'ticker', 'Ticker', 'Choose <b>Ticker</b> under Slider type. It glides until someone presses pause.' ],
];
const LAB_START = 'carousel';

function home( demos ) {
	const viewSize = Math.round( gzipSync( readFileSync( join( ROOT, 'build/blocks/slider/view.js' ) ) ).length / 1024 );
	return `
<section class="hero" aria-label="Introduction">
	${ blockHtml( demos.hero ).replace( '[playground]', () => escape( playgroundUrl( blueprint( demos.playground ) ) ) ) }
	<button class="sound" type="button" hidden>Turn sound on</button>
</section>

<section class="lab">
	<div class="wrap">
		<h2>Same six slides. Push the buttons.</h2>
		<p class="intro">These are real GlidePress sliders, and each button is a setting you’ll find in the block’s sidebar. The drawings do things too, so give them a poke.</p>
		<div class="lab__buttons" role="group" aria-label="Slider setup" hidden>
			${ LAB.map( ( [ id, label ] ) => `<button type="button" data-setup="${ id }" aria-pressed="${ id === LAB_START }">${ label }</button>` ).join( '\n\t\t\t' ) }
		</div>
		${ LAB.map( ( [ id, , note ] ) => `<div class="lab__setup" data-setup="${ id }"${ id === LAB_START ? '' : ' hidden' }>
			<p class="lab__note">${ note }</p>
			${ blockHtml( demos.lab[ id ] ) }
		</div>` ).join( '\n\t\t' ) }
	</div>
</section>

<section class="more-things">
	${ blockHtml( demos.ticker ) }
</section>

<section class="grown-up">
	<div class="wrap">
		<h2>And now, the grown-up part</h2>
		<dl>
			<div><dt>It stops when it’s told to.</dt><dd>Anything that moves by itself gets a pause button. Visitors who ask their device for less motion get a gentle fade, and no autoplay. <a href="/docs/guide/accessibility/">How it handles accessibility</a></dd></div>
			<div><dt>It only shows up where it’s needed.</dt><dd>The script is about ${ viewSize } kB compressed, and loads only on pages with a slider. Sliders further down wait until someone scrolls near them. <a href="/docs/guide/faq/#does-it-slow-my-site-down">What that does for speed</a></dd></div>
			<div><dt>It tells you when something’s off.</dt><dd>Too much text for the time it’s on screen? An image nobody described? The Slider check says so while you work, and most problems have a one-click fix. <a href="/docs/guide/accessibility/#the-slider-check">What it checks</a></dd></div>
			<div><dt>It can write its own slides.</dt><dd>Design one slide and it repeats for every post, product or project you point it at. <a href="/docs/guide/posts-as-slides/">Slides from your posts</a></dd></div>
			<div><dt>It knows a phone from a desktop.</dt><dd>Set how many slides show, how tall they are and whether there are arrows, separately for each. <a href="/docs/guide/layout/">Layout and devices</a></dd></div>
			<div><dt>It lets developers in.</dt><dd>PHP filters, JavaScript events and the whole Swiper instance are there when you want them. <a href="/docs/developers/php-filters/">Developer reference</a></dd></div>
		</dl>
	</div>
</section>

<section class="finish">
	<div class="wrap">
		<h2>It’s free. All of it.</h2>
		<p>There’s no paid version, no account to make and no settings page to get lost in. Install it, add a slider, put something silly on it.</p>
		<p class="actions">
			<a class="button" href="${ WPORG }">Get it on WordPress.org</a>
			<a class="button button--outline" href="/docs/guide/getting-started/">Read the guide</a>
		</p>
	</div>
	${ art( 'sled' ) }
</section>
`;
}

function docsPage( { html, headings }, path, nav ) {
	const toc = headings.length > 1
		? `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${ headings.map( ( h ) => `<li><a href="#${ h.id }">${ escape( h.text ) }</a></li>` ).join( '' ) }</ul></nav>`
		: '';
	const sidebar = nav
		.map(
			( group ) =>
				`<p class="docs-nav__group">${ escape( group.title ) }</p><ul>${ group.items
					.map( ( item ) => `<li><a href="${ item.url }"${ item.url === path ? ' aria-current="page"' : '' }>${ escape( item.label ) }</a></li>` )
					.join( '' ) }</ul>`,
		)
		.join( '' );
	return `
<div class="wrap docs">
	<nav class="docs-nav" aria-label="Documentation"><a class="docs-nav__home" href="/docs/">Documentation</a>${ sidebar }</nav>
	<article class="prose">${ html }</article>
	${ toc }
</div>`;
}

/**
 * Write a page, with its root-relative links moved under the site's base path.
 *
 * @param {string} path URL path from the site's root.
 * @param {string} html The page.
 */
function write( path, html ) {
	const file = join( OUT, path, path.endsWith( '.html' ) ? '' : 'index.html' );
	mkdirSync( dirname( file ), { recursive: true } );
	writeFileSync( file, html.replace( /\b(href|src)="\/(?!\/)/g, `$1="${ BASE }` ) );
}

function build() {
	if ( ! existsSync( join( ROOT, 'build/blocks/slider/view.js' ) ) ) {
		throw new Error( 'Run `npm run build` first: the site uses the plugin\'s compiled front end.' );
	}
	rmSync( OUT, { recursive: true, force: true } );
	mkdirSync( OUT, { recursive: true } );

	// Static assets, the brand icon and the plugin's front end.
	cpSync( join( SITE, 'src/assets' ), join( OUT, 'assets' ), { recursive: true } );
	cpSync( join( ROOT, 'tools/brand/icon.svg' ), join( OUT, 'assets/icon.svg' ) );
	const plugin = join( OUT, 'assets/glidepress' );
	mkdirSync( join( plugin, 'features' ), { recursive: true } );
	for ( const [ from, to ] of [
		[ 'build/blocks/slider/view.js', 'view.js' ],
		...SLIDER_STYLES,
		...FEATURES.map( ( name ) => [ `build/blocks/slider/features/${ name }.js`, `features/${ name }.js` ] ),
	] ) {
		cpSync( join( ROOT, from ), join( plugin, to ) );
	}

	const demos = JSON.parse(
		execFileSync( process.execPath, [ join( SITE, 'demos.cjs' ) ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ),
	);
	writeFileSync( join( OUT, 'blueprint.json' ), JSON.stringify( blueprint( demos.playground ) ) );
	write( '/', layout( {
		title: '',
		description: 'A free, accessible slider block for WordPress: any blocks on any slide, with keyboard, screen-reader and reduced-motion support built in.',
		path: '/',
		body: home( demos ),
		sliders: true,
	} ) );

	const nav = docsNav();
	const pages = [ 'docs/README.md' ];
	const walk = ( dir ) => {
		for ( const entry of readdirSync( join( ROOT, dir ), { withFileTypes: true } ) ) {
			const path = join( dir, entry.name );
			if ( entry.isDirectory() ) {
				walk( path );
			} else if ( extname( entry.name ) === '.md' && path !== normalize( 'docs/README.md' ) ) {
				pages.push( path );
			}
		}
	};
	walk( 'docs' );
	for ( const file of pages ) {
		const page = render( read( join( ROOT, file ) ), file );
		const path = urlOf( file );
		const lede = read( join( ROOT, file ) ).split( '\n' ).find( ( line ) => /^[A-Z*]/.test( line ) ) ?? '';
		write( path, layout( {
			title: page.title,
			description: lede.replace( /[*`[\]]|\(.*?\)/g, '' ).slice( 0, 155 ),
			path,
			body: docsPage( page, path, nav ),
			current: path.startsWith( '/docs/developers/' ) ? '/docs/#extending-the-plugin' : '/docs/guide/getting-started/',
		} ) );
	}

	const changelog = render( read( join( ROOT, 'CHANGELOG.md' ) ), 'CHANGELOG.md' );
	write( '/changelog/', layout( {
		title: 'Changelog',
		description: 'Every release of GlidePress Slider.',
		path: '/changelog/',
		body: `<div class="wrap narrow"><article class="prose">${ changelog.html }</article></div>`,
		current: '/changelog/',
	} ) );

	write( '/404.html', layout( {
		title: 'Not found',
		description: 'This page does not exist.',
		path: '/404.html',
		body: '<div class="wrap narrow prose"><div class="slippery"><h1>This page slid away</h1>' + art( 'banana' ) + '</div><p>It may have moved when the documentation was reorganised. Try the <a href="/docs/">documentation</a> or the <a href="/">home page</a>.</p></div>',
	} ) );

	writeFileSync( join( OUT, 'robots.txt' ), `# Robots are welcome to slide.\nUser-agent: *\nAllow: /\nSitemap: ${ ORIGIN }/sitemap.xml\n` );
	writeFileSync( join( OUT, 'humans.txt' ), HUMANS );
	const urls = [ '/', '/changelog/', ...pages.map( urlOf ) ];
	writeFileSync(
		join( OUT, 'sitemap.xml' ),
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${ urls.map( ( u ) => `\t<url><loc>${ ORIGIN }${ u }</loc></url>` ).join( '\n' ) }\n</urlset>\n`,
	);

	return urls.length;
}

const count = build();
console.log( `Built ${ count } pages into ${ relative( ROOT, OUT ) }/` );

if ( SERVE ) {
	const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
	createServer( ( request, response ) => {
		const path = decodeURIComponent( new URL( request.url, 'http://localhost' ).pathname );
		let file = normalize( join( OUT, path ) );
		if ( ! file.startsWith( OUT ) ) {
			response.writeHead( 403 ).end();
			return;
		}
		if ( existsSync( join( file, 'index.html' ) ) ) {
			file = join( file, 'index.html' );
		}
		const found = existsSync( file ) && extname( file );
		let body;
		try {
			body = readFileSync( found ? file : join( OUT, '404.html' ) );
		} catch {
			// Another build has just emptied dist/.
			response.writeHead( 503, { 'retry-after': '1' } ).end( 'Rebuilding. Try again in a second.' );
			return;
		}
		response.writeHead( found ? 200 : 404, { 'content-type': TYPES[ extname( found ? file : '.html' ) ] ?? 'application/octet-stream' } );
		response.end( body );
	} ).listen( 4321, () => console.log( 'Serving http://localhost:4321' ) );
}
