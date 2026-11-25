/**
 * Renders the WordPress.org directory artwork from the SVGs beside this file:
 *   node tools/brand/render.cjs
 * Writes banner-1544x500, banner-772x250, icon-256x256 and icon-128x128 PNGs,
 * plus icon.svg, into .wordpress-org/, which release.yml's deploy step uploads.
 */

const { chromium } = require( '@playwright/test' );
const { copyFileSync, mkdirSync, readFileSync } = require( 'fs' );
const { join } = require( 'path' );

const OUT = join( __dirname, '..', '..', '.wordpress-org' );
const SHOTS = [
	[ 'banner.svg', 'banner-1544x500.png', 1544, 500 ],
	[ 'banner.svg', 'banner-772x250.png', 772, 250 ],
	[ 'icon.svg', 'icon-256x256.png', 256, 256 ],
	[ 'icon.svg', 'icon-128x128.png', 128, 128 ],
];

( async () => {
	mkdirSync( OUT, { recursive: true } );
	const browser = await chromium.launch();

	for ( const [ source, name, width, height ] of SHOTS ) {
		const page = await browser.newPage( { viewport: { width, height } } );
		const svg = readFileSync( join( __dirname, source ), 'utf8' ).replace(
			/width="\d+" height="\d+"/,
			`width="${ width }" height="${ height }"`,
		);
		await page.setContent(
			`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${ svg }`,
		);
		await page.screenshot( { path: join( OUT, name ), omitBackground: true } );
		await page.close();
		process.stdout.write( `${ name }\n` );
	}

	await browser.close();
	copyFileSync( join( __dirname, 'icon.svg' ), join( OUT, 'icon.svg' ) );
} )();
