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

import { Marked } from 'marked';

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
const PLAYGROUND =
	'https://playground.wordpress.net/?plugin=glidepress-slider&url=%2Fwp-admin%2Fpost-new.php';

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
	return { html: marked.parse( source ), title, headings };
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

const NAV = [
	[ '/docs/guide/getting-started/', 'Guide' ],
	[ '/docs/#extending-the-plugin', 'Developers' ],
	[ '/changelog/', 'Changelog' ],
];

/**
 * @param {Object}  page
 * @param {string}  page.title       Page title.
 * @param {string}  page.description Meta description.
 * @param {string}  page.path        URL path.
 * @param {string}  page.body        Main content.
 * @param {boolean} [page.sliders]   Whether to load the slider runtime.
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
<meta name="theme-color" content="#1e1b4b">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
${ sliders ? SLIDER_HEAD : '' }
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
	<div class="wrap site-header__inner">
		<a class="brand" href="/"><img src="/assets/icon.svg" alt="" width="32" height="32"><span>GlidePress Slider</span></a>
		<nav class="site-nav" aria-label="Main">
			${ NAV.map( ( [ url, label ] ) => `<a href="${ url }"${ url === current ? ' aria-current="page"' : '' }>${ label }</a>` ).join( '\n\t\t\t' ) }
			<a class="button button--small" href="${ WPORG }">Get it free</a>
		</nav>
	</div>
</header>
<main id="main">
${ body }
</main>
<footer class="site-footer">
	<div class="wrap site-footer__inner">
		<p><img src="/assets/icon.svg" alt="" width="24" height="24"> GlidePress Slider is free software, released under the GPL.</p>
		<nav aria-label="Footer">
			<a href="/docs/">Documentation</a>
			<a href="/changelog/">Changelog</a>
			<a href="${ WPORG }">WordPress.org</a>
		</nav>
	</div>
</footer>
</body>
</html>
`;
}

/** The plugin's own front end: its styles, strings-free script and on-demand features. */
const FEATURES = readdirSync( join( ROOT, 'build/blocks/slider/features' ) )
	.filter( ( name ) => name.endsWith( '.js' ) )
	.map( ( name ) => name.replace( /\.js$/, '' ) );
const SLIDER_HEAD = `<link rel="stylesheet" href="/assets/glidepress/slider.css">
<link rel="stylesheet" href="/assets/glidepress/slide.css">
<link rel="stylesheet" href="/assets/glidepress/effects.css">
<link rel="stylesheet" href="/assets/glidepress/thumbnails.css">
<script>window.glidepressSliderFeatureUrls=${ JSON.stringify(
	Object.fromEntries( FEATURES.map( ( name ) => [ name, `${ BASE }assets/glidepress/features/${ name }.js` ] ) ),
) };</script>
<script src="/assets/glidepress/view.js" defer></script>`;

/**
 * @param {string} markup Serialized block markup.
 * @return {string} The markup without block comments, as WordPress renders it.
 */
const blockHtml = ( markup ) => markup.replace( /<!-- \/?wp:[^>]*-->\n?/g, '' );

function home( demos ) {
	return `
<section class="hero">
	<div class="wrap hero__inner">
		<p class="eyebrow">A free slider block for WordPress</p>
		<h1>Sliders that work for every visitor.</h1>
		<p class="lede">Put any blocks on any slide. GlidePress handles the keyboard, screen readers and reduced motion, and loads only on the pages that use it.</p>
		<p class="actions">
			<a class="button" href="${ WPORG }">Get it on WordPress.org</a>
			<a class="button button--ghost" href="${ PLAYGROUND }">Try it in your browser</a>
		</p>
	</div>
</section>
<section class="demo demo--hero" aria-label="A Single slider">
	${ blockHtml( demos.hero ) }
</section>

<section class="section">
	<div class="wrap">
		<h2 class="section__title">Three kinds of slider, one question</h2>
		<p class="section__lede">The sidebar starts by asking what you're building, then shows only the settings that kind uses.</p>
		<div class="demo demo--carousel">${ blockHtml( demos.carousel ) }</div>
		<p class="caption">A Carousel: three slides on desktop, two on tablet, one on phones.</p>
		<div class="demo demo--ticker">${ blockHtml( demos.ticker ) }</div>
		<p class="caption">A Ticker: a continuous glide. Its pause button stops it on the spot.</p>
	</div>
</section>

<section class="section section--alt">
	<div class="wrap">
		<h2 class="section__title">Everything a slider should do, and nothing it shouldn't</h2>
		<ul class="features">
			<li><h3>Accessible by default</h3><p>Named regions, labelled controls, keyboard support and a pause button. A Slider check flags what's missing, with one-click fixes.</p><a href="/docs/guide/accessibility/">Accessibility</a></li>
			<li><h3>Light on the page</h3><p>Loads only where a slider is. Sliders below the fold wait until visitors scroll near them, and the first image is fetched early.</p><a href="/docs/guide/faq/#does-it-slow-my-site-down">Performance</a></li>
			<li><h3>Made for the block editor</h3><p>Edit slides in place, reorder them in a Slides panel, copy settings between sliders, and watch a live preview.</p><a href="/docs/guide/getting-started/">Getting started</a></li>
			<li><h3>Slides from your posts</h3><p>Design one slide and Query Slides repeats it for each post, with the post's image, title and link.</p><a href="/docs/guide/posts-as-slides/">Slides from posts</a></li>
			<li><h3>Right on every device</h3><p>Slides on screen, spacing, height, arrows and dots per device, previewed in the editor as you change them.</p><a href="/docs/guide/layout/">Layout and devices</a></li>
			<li><h3>Open to developers</h3><p>PHP filters, a ready event with the Swiper instance, and add-on features that load only where they're used.</p><a href="/docs/developers/php-filters/">Developer reference</a></li>
		</ul>
	</div>
</section>

<section class="section cta">
	<div class="wrap cta__inner">
		<h2>Free, with no upsell.</h2>
		<p>No settings pages, no accounts, no data collected. Install it and add a slider.</p>
		<p class="actions">
			<a class="button" href="${ WPORG }">Get it on WordPress.org</a>
			<a class="button button--ghost" href="/docs/guide/getting-started/">Read the guide</a>
		</p>
	</div>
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
		[ 'build/blocks/slider/style-index.css', 'slider.css' ],
		[ 'build/blocks/slide/style-index.css', 'slide.css' ],
		[ 'build/blocks/slider/effects.css', 'effects.css' ],
		[ 'build/blocks/slider/thumbnails.css', 'thumbnails.css' ],
		...FEATURES.map( ( name ) => [ `build/blocks/slider/features/${ name }.js`, `features/${ name }.js` ] ),
	] ) {
		cpSync( join( ROOT, from ), join( plugin, to ) );
	}

	const demos = JSON.parse(
		execFileSync( process.execPath, [ join( SITE, 'demos.cjs' ) ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ),
	);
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
		body: '<div class="wrap narrow prose"><h1>That page isn\'t here</h1><p>It may have moved when the documentation was reorganised. Try the <a href="/docs/">documentation</a> or the <a href="/">home page</a>.</p></div>',
	} ) );

	writeFileSync( join( OUT, 'robots.txt' ), `User-agent: *\nAllow: /\nSitemap: ${ ORIGIN }/sitemap.xml\n` );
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
	const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' };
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
		response.writeHead( found ? 200 : 404, { 'content-type': TYPES[ extname( found ? file : '.html' ) ] ?? 'application/octet-stream' } );
		response.end( readFileSync( found ? file : join( OUT, '404.html' ) ) );
	} ).listen( 4321, () => console.log( 'Serving http://localhost:4321' ) );
}
