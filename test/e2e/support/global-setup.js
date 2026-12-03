/**
 * Log in once, before any spec runs, and save the session for the specs that
 * work inside wp-admin.
 *
 * They used to log in for themselves, and under parallel workers that raced:
 * WordPress keeps a user's sessions in one user-meta value that every login
 * reads, extends and writes back, so two logins landing together could drop
 * one token and bounce that spec's next admin page to the login screen.
 */

const path = require( 'path' );
const { chromium } = require( '@playwright/test' );

const ADMIN_STATE = path.join( __dirname, '../../../.playwright/admin.json' );

/**
 * @param {import('@playwright/test').FullConfig} config
 */
async function globalSetup( config ) {
	const { baseURL } = config.projects[ 0 ].use;
	const browser = await chromium.launch();
	const page = await browser.newPage( { baseURL } );

	// A site that has only just booted (CI) can take longer than one 30s wait to
	// answer its first login, so allow more time and one retry before failing.
	for ( let attempt = 1; ; attempt++ ) {
		try {
			await page.goto( '/wp-login.php', { timeout: 90_000 } );
			await page.locator( '#user_login' ).fill( 'admin' );
			await page.locator( '#user_pass' ).fill( 'password' );
			await page.locator( '#wp-submit' ).click();
			// The admin bar means the round trip finished and the cookie is set.
			await page.locator( '#wpadminbar' ).waitFor( { timeout: 90_000 } );
			break;
		} catch ( error ) {
			if ( attempt === 2 ) {
				throw error;
			}
		}
	}

	await page.context().storageState( { path: ADMIN_STATE } );
	await browser.close();
}

module.exports = globalSetup;
module.exports.ADMIN_STATE = ADMIN_STATE;
