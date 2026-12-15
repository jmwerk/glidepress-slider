#!/usr/bin/env node
/**
 * Swiper against the scroll-snap prototype on the same page, for ADR 0001.
 *
 * The page is the kitchen sink cut to the sliders the prototype takes (page.cjs),
 * seeded as /snap-bench/ on the wp-env site. "snap" serves snap.js in place of
 * view.js; nothing else on the page changes. Each run is a fresh context on a 4x
 * slowed CPU, alternating runtimes:
 *
 * - LCP: the page's largest contentful paint, counted from the first response byte.
 * - Blocking: long-task time past 50ms each, from navigation through a scroll down
 *   the page that brings every slider into view (Swiper builds them as they near).
 * - INP: a real click on every slider's next arrow; the slowest and the median.
 *
 * Usage: [NETWORK=slow] node tools/scroll-snap/measure.cjs [runs=5] [url=http://localhost:8888/snap-bench/]
 * NETWORK=slow adds Lighthouse's mobile network to the slowed CPU.
 */

const fs = require( 'fs' );
const path = require( 'path' );
const zlib = require( 'zlib' );
const { chromium } = require( '@playwright/test' );

const RUNS = Number( process.argv[ 2 ] ) || 5;
const URL = process.argv[ 3 ] || 'http://localhost:8888/snap-bench/';
const SLOW = process.env.NETWORK === 'slow';
const ROOT = path.join( __dirname, '..', '..' );
const SNAP = fs.readFileSync( path.join( __dirname, 'snap.js' ), 'utf8' );

const gzip = ( file ) => zlib.gzipSync( fs.readFileSync( file ), { level: 9 } ).length;

const OBSERVE = () => {
	window.__bench = { lcp: 0, blocking: 0, events: [] };
	new PerformanceObserver( ( list ) => {
		for ( const entry of list.getEntries() ) {
			window.__bench.lcp = entry.startTime;
		}
	} ).observe( { type: 'largest-contentful-paint', buffered: true } );
	new PerformanceObserver( ( list ) => {
		for ( const entry of list.getEntries() ) {
			window.__bench.blocking += Math.max( 0, entry.duration - 50 );
		}
	} ).observe( { type: 'longtask', buffered: true } );
	new PerformanceObserver( ( list ) => {
		for ( const entry of list.getEntries() ) {
			if ( entry.interactionId ) {
				window.__bench.events.push( [ entry.interactionId, entry.duration ] );
			}
		}
	} ).observe( { type: 'event', durationThreshold: 16, buffered: true } );
};

const median = ( values ) => {
	const sorted = [ ...values ].sort( ( a, b ) => a - b );
	const mid = Math.floor( sorted.length / 2 );
	return sorted.length % 2 ? sorted[ mid ] : ( sorted[ mid - 1 ] + sorted[ mid ] ) / 2;
};

async function run( browser, variant ) {
	const context = await browser.newContext( { viewport: { width: 1280, height: 900 } } );
	const page = await context.newPage();
	const cdp = await context.newCDPSession( page );
	await cdp.send( 'Emulation.setCPUThrottlingRate', { rate: 4 } );
	if ( SLOW ) {
		// Lighthouse's mobile profile: 150ms round trips, 1.6 Mbit/s down, 750 kbit/s up.
		await cdp.send( 'Network.enable' );
		await cdp.send( 'Network.emulateNetworkConditions', {
			offline: false,
			latency: 150,
			downloadThroughput: ( 1.6 * 1024 * 1024 ) / 8,
			uploadThroughput: ( 750 * 1024 ) / 8,
		} );
	}
	await page.addInitScript( OBSERVE );

	if ( variant === 'snap' ) {
		await page.route( /\/blocks\/slider\/view\.js/, ( route ) =>
			route.fulfill( { contentType: 'text/javascript', body: SNAP } ),
		);
	}

	await page.goto( URL, { waitUntil: 'load' } );
	await page.waitForTimeout( 1500 );
	// The dev server's response time swings by seconds; what the runtime decides starts after it.
	const lcp = await page.evaluate(
		() =>
			window.__bench.lcp &&
			window.__bench.lcp - performance.getEntriesByType( 'navigation' )[ 0 ].responseStart,
	);

	const roots = page.locator( 'body .glidepress-slider:not(.glidepress-slider .glidepress-slider)' );
	const count = await roots.count();
	for ( let i = 0; i < count; i++ ) {
		const root = roots.nth( i );
		await root.evaluate( ( el ) => el.scrollIntoView( { block: 'center' } ) );
		await page.waitForTimeout( 350 );
		const next = root.locator( ':scope > .glidepress-slider__next' );
		if ( ( await next.count() ) && ( await next.isVisible() ) && ( await next.isEnabled() ) ) {
			await next.click();
			await page.waitForTimeout( 450 );
		}
	}

	const result = await page.evaluate( () => {
		const worst = new Map();
		for ( const [ id, duration ] of window.__bench.events ) {
			worst.set( id, Math.max( worst.get( id ) ?? 0, duration ) );
		}
		return {
			blocking: window.__bench.blocking,
			interactions: [ ...worst.values() ],
			declined: window.glidepressSnapDeclined,
			sliders: document.querySelectorAll( '.glidepress-slider' ).length,
		};
	} );
	await context.close();

	const interactions = result.interactions.length ? result.interactions : [ 0 ];
	return {
		lcp,
		blocking: result.blocking,
		inp: Math.max( ...interactions ),
		medianInteraction: median( interactions ),
		interactions: result.interactions.length,
		declined: result.declined,
		sliders: result.sliders,
	};
}

( async () => {
	const browser = await chromium.launch();
	const results = { swiper: [], snap: [] };

	for ( let i = 0; i < RUNS; i++ ) {
		for ( const variant of [ 'swiper', 'snap' ] ) {
			const result = await run( browser, variant );
			results[ variant ].push( result );
			process.stderr.write( `${ variant } #${ i + 1 }: ${ JSON.stringify( result ) }\n` );
		}
	}
	await browser.close();

	const bytes = {
		swiper: gzip( path.join( ROOT, 'build/blocks/slider/view.js' ) ),
		snap: gzip( path.join( __dirname, 'snap.js' ) ),
	};
	const rows = [ 'lcp', 'blocking', 'inp', 'medianInteraction' ];
	const missing = results.snap.filter( ( r ) => ! r.lcp ).length + results.swiper.filter( ( r ) => ! r.lcp ).length;
	const round = ( n ) => Math.round( n );

	process.stdout.write( `\nRuns: ${ RUNS } per runtime, CPU 4x slower${ SLOW ? ', slow 4G' : '' }, ${ URL }; runs with no LCP: ${ missing }\n\n` );
	process.stdout.write( '| | Swiper (view.js) | Scroll snap |\n| --- | --- | --- |\n' );
	process.stdout.write( `| Script, gzipped | ${ bytes.swiper } B | ${ bytes.snap } B |\n` );
	for ( const key of rows ) {
		process.stdout.write(
			`| ${ key } (median ms) | ${ round( median( results.swiper.map( ( r ) => r[ key ] ) ) ) } | ${ round(
				median( results.snap.map( ( r ) => r[ key ] ) ),
			) } |\n`,
		);
	}
} )();
