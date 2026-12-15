/**
 * Renders the WordPress.org directory artwork from the files beside this one:
 *   node tools/brand/render.cjs
 * Writes banner-1544x500, banner-772x250, icon-256x256 and icon-128x128 PNGs,
 * plus icon.svg, into .wordpress-org/, which release.yml's deploy step uploads.
 * The banner uses the website's drawings and fonts, so the two stay one brand.
 */

const { chromium } = require( '@playwright/test' );
const { copyFileSync, mkdirSync, readFileSync } = require( 'fs' );
const { join } = require( 'path' );

const ROOT = join( __dirname, '..', '..' );
const OUT = join( ROOT, '.wordpress-org' );
const FONTS = [
	[ 'Besley', 'italic', 'besley-var-italic.woff2' ],
	[ 'Archivo', 'normal', 'archivo-var-normal.woff2' ],
];

const fontFaces = () =>
	FONTS.map( ( [ family, style, file ] ) => {
		const data = readFileSync( join( ROOT, 'site/src/assets/fonts', file ) ).toString( 'base64' );
		return `@font-face{font-family:${ family };font-style:${ style };font-weight:400 900;src:url(data:font/woff2;base64,${ data })}`;
	} ).join( '' );

( async () => {
	const { art } = await import( '../../site/art.mjs' );
	const icon = readFileSync( join( __dirname, 'icon.svg' ), 'utf8' );
	const banner = readFileSync( join( __dirname, 'banner.html' ), 'utf8' )
		.replace( '<style>', `<style>${ fontFaces() }` )
		.replace( /^(.*)\[art:(\w+)\]/gm, ( whole, before, name ) =>
			before.startsWith( '<!--' ) ? whole : before + art( name ),
		);
	const iconPage = `<style>body{margin:0}svg{display:block}</style>${ icon }`;
	const shots = [
		[ banner, 'banner-1544x500.png', 1544, 500, 1 ],
		[ banner, 'banner-772x250.png', 1544, 500, 0.5 ],
		[ iconPage, 'icon-256x256.png', 256, 256, 1 ],
		[ iconPage, 'icon-128x128.png', 256, 256, 0.5 ],
	];

	mkdirSync( OUT, { recursive: true } );
	const browser = await chromium.launch();

	for ( const [ html, name, width, height, deviceScaleFactor ] of shots ) {
		const page = await browser.newPage( { viewport: { width, height }, deviceScaleFactor } );
		await page.setContent( html );
		await page.evaluate( () => document.fonts.ready );
		await page.screenshot( { path: join( OUT, name ), omitBackground: true } );
		await page.close();
		process.stdout.write( `${ name }\n` );
	}

	await browser.close();
	copyFileSync( join( __dirname, 'icon.svg' ), join( OUT, 'icon.svg' ) );
} )();
