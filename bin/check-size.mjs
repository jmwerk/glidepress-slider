#!/usr/bin/env node
/**
 * Enforces a gzipped size budget on the compiled assets.
 *
 * `view.js` is the one that matters most: it loads on every page containing a
 * slider, so its weight is paid by visitors rather than editors. The budgets
 * live in package.json under `sizeBudget`, keyed by path relative to build/,
 * and are deliberately hand-editable — raising one should be a visible line in
 * the same pull request that makes an asset bigger, not something a script
 * quietly rewrites.
 *
 * Usage:
 *   node bin/check-size.mjs            Check against the budget; exit 1 if over
 *   node bin/check-size.mjs --print    Print the table only, always exit 0
 */

import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const printOnly = process.argv.includes( '--print' );

const { sizeBudget } = JSON.parse(
	readFileSync( join( ROOT, 'package.json' ), 'utf8' )
);

if ( ! sizeBudget ) {
	console.error( 'No "sizeBudget" key in package.json.' );
	process.exit( 1 );
}

/**
 * @param {number} bytes
 * @return {string} Right-aligned kB, two decimals.
 */
function kb( bytes ) {
	return `${ ( bytes / 1024 ).toFixed( 2 ) } kB`.padStart( 10 );
}

const rows = [];
let failed = false;
let missing = false;

for ( const [ file, budget ] of Object.entries( sizeBudget ) ) {
	const path = join( ROOT, 'build', file );

	let contents;
	try {
		contents = readFileSync( path );
	} catch {
		rows.push( {
			file,
			raw: '—',
			gzip: '  not built',
			budget: kb( budget ),
			status: 'MISSING',
		} );
		missing = true;
		continue;
	}

	// Level 9 to match what a well-configured web server serves, so the number
	// here is the number a visitor actually downloads.
	const gzip = gzipSync( contents, { level: 9 } ).length;
	const over = gzip > budget;

	if ( over ) {
		failed = true;
	}

	rows.push( {
		file,
		raw: kb( contents.length ),
		gzip: kb( gzip ),
		budget: kb( budget ),
		status: over
			? `OVER by ${ ( ( gzip - budget ) / 1024 ).toFixed( 2 ) } kB`
			: `${ Math.round( ( gzip / budget ) * 100 ) }% of budget`,
	} );
}

const width = Math.max( ...rows.map( ( row ) => row.file.length ), 4 );

console.log( '' );
console.log(
	`${ 'File'.padEnd( width ) }  ${ 'Raw'.padStart(
		10
	) }  ${ 'Gzip'.padStart( 10 ) }  ${ 'Budget'.padStart( 10 ) }  Status`
);
console.log( '-'.repeat( width + 48 ) );

for ( const row of rows ) {
	console.log(
		`${ row.file.padEnd( width ) }  ${ row.raw }  ${ row.gzip }  ${
			row.budget
		}  ${ row.status }`
	);
}

console.log( '' );

if ( printOnly ) {
	process.exit( 0 );
}

if ( missing ) {
	console.error(
		'Some budgeted assets are missing. Run `npm run build` first.'
	);
	process.exit( 1 );
}

if ( failed ) {
	// `npm run start` leaves unminified development bundles in build/, which
	// come out several times over budget across the board. That reads as a
	// catastrophic regression rather than the wrong build, so say so.
	const everythingOver = rows.every( ( row ) =>
		row.status.startsWith( 'OVER' )
	);

	console.error(
		'Gzipped size budget exceeded.\n' +
			( everythingOver
				? '\nEvery asset is over, which usually means build/ holds a development\n' +
				  'build left by `npm run start`. Run `npm run build` and try again.\n'
				: '' ) +
			'\nIf the growth is intended, raise the matching entry in package.json\n' +
			'"sizeBudget" in this same change, so the increase is reviewed with it.'
	);
	process.exit( 1 );
}

console.log( 'All assets within budget.' );
