#!/usr/bin/env node
/**
 * Seeds (or refreshes) the "Slider Kitchen Sink" page in the wp-env dev site.
 * Run by the afterStart lifecycle script in .wp-env.json, or by hand:
 *
 *   npm run seed:kitchen-sink
 *
 * Node rather than bash so it runs the same from any Windows shell: from cmd or
 * PowerShell, `bash` resolves to WSL's stub, and Git Bash rewrites POSIX paths
 * passed to native programs.
 */

import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const SLUG = 'slider-kitchen-sink';
const TITLE = 'Slider Kitchen Sink';

// wp-env keys each environment on a hash of the cwd, drive-letter case included, so only move
// when not already at the root: `C:\` and `c:\` would address two different environments.
if ( relative( process.cwd(), ROOT ) !== '' ) {
	process.chdir( ROOT );
}

// By path: the package's `exports` map does not expose its bin script to require.resolve().
const WP_ENV = join( ROOT, 'node_modules', '@wordpress', 'env', 'bin', 'wp-env' );

// The wp-env script itself under this Node, not `npx`: no shell, so no quoting of arguments.
function wp( ...args ) {
	return execFileSync( process.execPath, [ WP_ENV, 'run', 'cli', 'wp', ...args ], {
		encoding: 'utf8',
		stdio: [ 'ignore', 'pipe', 'inherit' ],
	} );
}

// wp-env prints its own progress lines around the wp-cli output, so keep only the last
// bare-number line. None means no page yet, which is the normal first run.
function postIdFrom( output ) {
	return (
		output
			.split( /\r?\n/ )
			.map( ( line ) => line.trim() )
			.filter( ( line ) => /^[0-9]+$/.test( line ) )
			.pop() ?? ''
	);
}

// The e2e specs and screenshot baselines assume this theme, still bundled with core. A fresh
// install would activate whatever default the release ships instead (7.2: "ipsum").
wp( 'theme', 'activate', 'twentytwentyfive' );

const content = execFileSync(
	process.execPath,
	[ join( ROOT, 'bin', 'kitchen-sink.cjs' ) ],
	{ encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: [ 'ignore', 'pipe', 'inherit' ] }
);

// wp-env mounts the plugin directory at /var/www/html/wp-content/plugins/<name>,
// so the generated file is readable from inside the container by that path.
const localFile = join( ROOT, '.kitchen-sink.html' );
const containerFile = `/var/www/html/wp-content/plugins/${ basename( ROOT ) }/.kitchen-sink.html`;
writeFileSync( localFile, content );

try {
	let postId = postIdFrom(
		wp( 'post', 'list', '--post_type=page', `--name=${ SLUG }`, '--field=ID', '--format=ids' )
	);

	if ( postId ) {
		wp( 'post', 'update', postId, containerFile, `--post_title=${ TITLE }`, '--post_status=publish' );
		console.log( `Updated kitchen sink page (ID ${ postId }).` );
	} else {
		postId = postIdFrom(
			wp(
				'post',
				'create',
				containerFile,
				'--post_type=page',
				`--post_title=${ TITLE }`,
				`--post_name=${ SLUG }`,
				'--post_status=publish',
				'--porcelain'
			)
		);
		console.log( `Created kitchen sink page (ID ${ postId }).` );
	}

	console.log( `  http://localhost:8888/?page_id=${ postId }` );
} finally {
	rmSync( localFile, { force: true } );
}
