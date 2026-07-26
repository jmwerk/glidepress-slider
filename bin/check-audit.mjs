#!/usr/bin/env node
/**
 * Dependency audit with the two failure modes told apart.
 *
 * `npm audit` exits non-zero both when it finds vulnerabilities and when it
 * cannot reach the advisory endpoint — and the registry does go down:
 *
 *   npm warn audit invalid json response body at
 *     https://registry.npmjs.org/-/npm/v1/security/advisories/bulk
 *   npm error audit endpoint returned an error
 *
 * Failing a build on that is how a security check earns a reputation for crying
 * wolf, which is the last thing this one should have. It runs the audit as JSON
 * and only fails when it actually got an answer.
 *
 * The two trees are held to different bars. Runtime dependencies ship to
 * visitors' browsers, so anything high or above there fails — 2.0.0 of this
 * plugin existed largely to carry a fix for a critical Swiper advisory. Dev
 * dependencies cannot reach a visitor, so only a critical one stops a pull
 * request; anything lower is Dependabot's to raise.
 */

import { spawnSync } from 'node:child_process';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

const CHECKS = [
	{
		label: 'runtime dependencies',
		args: [ 'audit', '--json', '--omit=dev' ],
		fail: [ 'critical', 'high' ],
	},
	{
		label: 'all dependencies',
		args: [ 'audit', '--json' ],
		fail: [ 'critical' ],
	},
];

/**
 * @param {string[]} args Arguments for npm.
 * @return {Object|null} Parsed report, or null when the output was not JSON.
 */
function audit( args ) {
	const result = spawnSync( 'npm', args, {
		encoding: 'utf8',
		shell: process.platform === 'win32',
	} );

	try {
		return JSON.parse( result.stdout );
	} catch {
		return null;
	}
}

/**
 * Decide one check's outcome from its report.
 *
 * Separated from the reporting so the thresholds can be exercised against
 * fixtures — the endpoint being unavailable is exactly the case that cannot be
 * tested by asking the endpoint.
 *
 * @param {Object|null} report Parsed audit report, or null.
 * @param {string[]}    fail   Severities that constitute a failure.
 * @return {{status: string, summary: string, breaches: string[]}} Outcome, where
 *                                                                status is one
 *                                                                of ok, failed
 *                                                                or unavailable.
 */
export function evaluate( report, fail ) {
	// A registry error still parses as JSON, just not as a report.
	if ( ! report?.metadata?.vulnerabilities ) {
		return { status: 'unavailable', summary: '', breaches: [] };
	}

	const counts = report.metadata.vulnerabilities;
	const breaches = fail.filter( ( level ) => counts[ level ] > 0 );
	const summary =
		Object.entries( counts )
			.filter( ( [ level, count ] ) => count > 0 && level !== 'total' )
			.map( ( [ level, count ] ) => `${ count } ${ level }` )
			.join( ', ' ) || 'no vulnerabilities';

	return { status: breaches.length ? 'failed' : 'ok', summary, breaches };
}

/**
 * @return {number} Process exit code.
 */
function main() {
	let failed = false;
	let unavailable = false;

	for ( const { label, args, fail } of CHECKS ) {
		const outcome = evaluate( audit( args ), fail );

		if ( outcome.status === 'unavailable' ) {
			console.warn(
				`⚠ ${ label }: advisory endpoint unavailable — skipped, not failed.`
			);
			unavailable = true;
			continue;
		}

		if ( outcome.status === 'failed' ) {
			failed = true;
			console.error(
				`✖ ${ label }: ${ outcome.summary }. Fails on ${ fail.join(
					' or '
				) }.`
			);
			continue;
		}

		console.log( `✓ ${ label }: ${ outcome.summary }.` );
	}

	if ( failed ) {
		return 1;
	}

	if ( unavailable ) {
		console.warn(
			'\nAudit incomplete. Re-run once the registry recovers if this persists.'
		);
	}

	return 0;
}

// Guarded so importing this for `evaluate` does not shell out to npm.
if ( argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	process.exit( main() );
}
