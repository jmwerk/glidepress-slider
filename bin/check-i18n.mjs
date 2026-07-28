#!/usr/bin/env node
/**
 * Keeps languages/glidepress-slider.pot honest.
 *
 * Nothing in the build regenerates the POT, so the only thing standing between
 * a new `__()` call and a string translators never see is someone remembering
 * to run `npm run makepot`. This is that reminder, as a build step.
 *
 * It deliberately does *not* diff the file. Every POT carries a
 * `POT-Creation-Date` that changes on each run, and a `#:` reference on every
 * string that moves whenever a line above it moves — the two refactors that
 * landed before this script was written shifted a hundred references between
 * them without changing a single translatable string. A byte comparison would
 * have failed both times, and a check that cries wolf on unrelated commits gets
 * switched off. So this compares the translatable units themselves: the
 * context, the singular, the plural and the translator comments. Those change
 * only when there is genuinely something new to translate.
 *
 * It also checks bin/i18n-map.json covers every JavaScript file the POT draws
 * from. That map is what makes the shipped translations loadable at all:
 * `wp i18n make-json` names each JSON file after an md5 of the script path, and
 * WordPress looks them up by the path of the *registered* script — build/… —
 * while the strings are extracted from src/…. Without the map every JSON file
 * is named after a path WordPress never asks for, and `wp_set_script_
 * translations` silently finds nothing. A new translated source file that is
 * missing from the map is the same silent failure for that one bundle.
 *
 * Usage:
 *   node bin/check-i18n.mjs           Check the committed POT; exit 1 on drift
 *   node bin/check-i18n.mjs --write   Regenerate the POT in place
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' );
const POT = 'languages/glidepress-slider.pot';
const MAP = 'bin/i18n-map.json';
const EXCLUDE = 'node_modules,vendor,build,dist';

const write = process.argv.includes( '--write' );

/**
 * Runs `wp i18n make-pot`, writing the POT to `output`.
 *
 * @param {string} output Destination path for the generated POT.
 */
function makePot( output ) {
	try {
		execFileSync(
			'wp',
			[ 'i18n', 'make-pot', '.', output, `--exclude=${ EXCLUDE }` ],
			{ cwd: ROOT, stdio: 'pipe' }
		);
	} catch ( error ) {
		if ( error.code === 'ENOENT' ) {
			console.error(
				'WP-CLI is not on PATH, so the POT cannot be generated.\n' +
					'Install it from https://wp-cli.org/ and try again.'
			);
			process.exit( 1 );
		}

		console.error( 'wp i18n make-pot failed:\n' );
		console.error( error.stderr?.toString() || error.message );
		process.exit( 1 );
	}
}

/**
 * Turns a PO-quoted string into its value.
 *
 * PO's escaping is close enough to JSON's that the parser handles the cases
 * that actually occur; the fallback keeps a stray escape from crashing a check.
 *
 * @param {string} raw A quoted PO string, possibly with surrounding space.
 * @return {string} The unescaped value.
 */
function unquote( raw ) {
	const text = raw.trim();

	try {
		return JSON.parse( text );
	} catch {
		return text.replace( /^"/, '' ).replace( /"$/, '' );
	}
}

/**
 * Parses a POT into its translatable units.
 *
 * References and flags are read but kept apart from the unit's identity — they
 * are the volatile half of the file, and comparing them is the whole mistake
 * this script exists to avoid.
 *
 * @param {string} text The POT file contents.
 * @return {{units: Map<string, object>, refs: Set<string>}} Units by identity
 *   key, and every source file referenced anywhere in the file.
 */
function parsePot( text ) {
	const units = new Map();
	const refs = new Set();
	const FIELDS = {
		msgctxt: 'ctxt',
		msgid: 'id',
		msgid_plural: 'plural',
	};

	for ( const block of text.split( /\n[ \t]*\n/ ) ) {
		const unit = { ctxt: null, id: null, plural: null, comments: [] };
		let field = null;

		for ( const line of block.split( '\n' ) ) {
			const trimmed = line.trim();

			if ( trimmed === '' ) {
				continue;
			}

			// `#.` is the extracted comment — the "translators:" note and the
			// plugin-header descriptions. Translator-visible, so it counts.
			if ( trimmed.startsWith( '#.' ) ) {
				unit.comments.push( trimmed.slice( 2 ).trim() );
				field = null;
				continue;
			}

			if ( trimmed.startsWith( '#:' ) ) {
				for ( const ref of trimmed.slice( 2 ).trim().split( /\s+/ ) ) {
					if ( ref ) {
						refs.add( ref.replace( /:\d+$/, '' ) );
					}
				}
				field = null;
				continue;
			}

			// Flags, obsolete entries, previous-msgid hints.
			if ( trimmed.startsWith( '#' ) ) {
				field = null;
				continue;
			}

			if ( trimmed.startsWith( 'msg' ) ) {
				const match = trimmed.match( /^(\w+)(?:\[\d+\])?\s*(.*)$/ );
				// msgstr and msgstr[n] land here as undefined, which parks the
				// continuation lines that follow them.
				field = FIELDS[ match?.[ 1 ] ] ?? null;

				if ( field ) {
					unit[ field ] = unquote( match[ 2 ] );
				}
				continue;
			}

			if ( field && trimmed.startsWith( '"' ) ) {
				unit[ field ] += unquote( trimmed );
			}
		}

		// An empty msgid is the header block, which is all volatile metadata.
		if ( unit.id ) {
			units.set( `${ unit.ctxt ?? '' }${ unit.id }`, unit );
		}
	}

	return { units, refs };
}

if ( write ) {
	makePot( POT );
	console.log( `Regenerated ${ POT }` );
	process.exit( 0 );
}

if ( ! existsSync( join( ROOT, POT ) ) ) {
	console.error( `${ POT } is missing. Run \`npm run makepot\`.` );
	process.exit( 1 );
}

const scratch = mkdtempSync( join( tmpdir(), 'glidepress-i18n-' ) );
let fresh;

try {
	const output = join( scratch, 'fresh.pot' );
	makePot( output );
	fresh = parsePot( readFileSync( output, 'utf8' ) );
} finally {
	rmSync( scratch, { recursive: true, force: true } );
}

const committed = parsePot( readFileSync( join( ROOT, POT ), 'utf8' ) );

const added = [];
const removed = [];
const changed = [];

for ( const [ key, unit ] of fresh.units ) {
	const previous = committed.units.get( key );

	if ( ! previous ) {
		added.push( unit );
		continue;
	}

	if (
		previous.plural !== unit.plural ||
		previous.comments.join( '\n' ) !== unit.comments.join( '\n' )
	) {
		changed.push( unit );
	}
}

for ( const [ key, unit ] of committed.units ) {
	if ( ! fresh.units.has( key ) ) {
		removed.push( unit );
	}
}

/**
 * @param {object} unit A translatable unit.
 * @return {string} A one-line label for a report.
 */
function label( unit ) {
	const context = unit.ctxt ? ` (context: ${ unit.ctxt })` : '';
	return `  ${ JSON.stringify( unit.id ) }${ context }`;
}

let failed = false;

if ( added.length || removed.length || changed.length ) {
	failed = true;

	console.error( `${ POT } is out of date.\n` );

	for ( const [ heading, list ] of [
		[ 'Missing from the POT', added ],
		[ 'No longer in the source', removed ],
		[ 'Plural or translator comment changed', changed ],
	] ) {
		if ( list.length ) {
			console.error( `${ heading }:` );
			console.error( list.map( label ).join( '\n' ) );
			console.error( '' );
		}
	}

	console.error( 'Run `npm run makepot` and commit the result.\n' );
}

// Every JavaScript file the POT draws from needs an entry, or make-json names
// that bundle's translations after a path WordPress never looks up.
const map = JSON.parse( readFileSync( join( ROOT, MAP ), 'utf8' ) );
const unmapped = [ ...fresh.refs ]
	.filter( ( ref ) => ref.endsWith( '.js' ) && ! map[ ref ] )
	.sort();

if ( unmapped.length ) {
	failed = true;

	console.error(
		`${ MAP } does not cover every translated source file.\n\n` +
			'Unmapped:\n' +
			unmapped.map( ( ref ) => `  ${ ref }` ).join( '\n' ) +
			'\n\nAdd each one, pointing at the built bundle it compiles into\n' +
			'(see the entry points in webpack.config.js). Translations for an\n' +
			'unmapped file are generated under a filename WordPress never\n' +
			'requests, so they load as nothing at all.\n'
	);
}

const stale = Object.keys( map )
	.filter( ( source ) => ! existsSync( join( ROOT, source ) ) )
	.sort();

if ( stale.length ) {
	failed = true;

	console.error(
		`${ MAP } refers to files that no longer exist.\n\n` +
			stale.map( ( source ) => `  ${ source }` ).join( '\n' ) +
			'\n\nRemove or repoint them.\n'
	);
}

// Only meaningful once the bundles exist; the check runs without a build too.
if ( existsSync( join( ROOT, 'build' ) ) ) {
	const missing = [ ...new Set( Object.values( map ) ) ]
		.filter( ( target ) => ! existsSync( join( ROOT, target ) ) )
		.sort();

	if ( missing.length ) {
		failed = true;

		console.error(
			`${ MAP } points at bundles that build/ does not contain.\n\n` +
				missing.map( ( target ) => `  ${ target }` ).join( '\n' ) +
				'\n\nThese must match the compiled filenames exactly — WordPress\n' +
				'hashes the registered script path to find its translations.\n'
		);
	}
}

if ( failed ) {
	process.exit( 1 );
}

console.log(
	`${ POT } is up to date (${ fresh.units.size } strings), and ` +
		`${ MAP } covers every translated source file.`
);
