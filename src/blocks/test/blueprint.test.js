/**
 * WordPress.org's Preview button opens Playground on the committed blueprint, which is
 * generated (`npm run blueprint`) and must match the website's demo.
 */

const { execFileSync } = require( 'child_process' );
const { readFileSync } = require( 'fs' );
const { join } = require( 'path' );

const ROOT = join( __dirname, '../../..' );
const committed = readFileSync( join( ROOT, '.wordpress-org/blueprints/blueprint.json' ), 'utf8' ).replace( /\r\n/g, '\n' );

describe( 'WordPress.org preview blueprint', () => {
	it( 'is up to date; otherwise run `npm run blueprint`', () => {
		const current = execFileSync( process.execPath, [ join( ROOT, 'site/playground.mjs' ), '--print' ], { encoding: 'utf8' } );

		expect( committed ).toBe( current );
	}, 60_000 );

	it( 'stays under the 100 kB WordPress.org ignores files above', () => {
		expect( Buffer.byteLength( committed ) ).toBeLessThan( 100 * 1024 );
	} );
} );
