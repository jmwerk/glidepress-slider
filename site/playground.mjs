/**
 * "Try it in your browser": a WordPress Playground blueprint that opens the editor on a
 * page of sliders, so nobody starts from a blank one. The drawings travel inside it.
 *
 * Playground installs the released plugin, not this checkout, so the page (`playground`
 * in demos.cjs) must keep to settings the version on WordPress.org has.
 *
 * WordPress.org's own Preview button uses the same one, from a committed copy that each
 * release uploads. `npm run blueprint` writes it; blueprint.test.js fails when it is stale.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { art } from './art.mjs';

const COLORS = { ink: '#211a66', white: '#ffffff', marigold: '#ffb92e', pool: '#6fd0ea', coral: '#f4583c', pink: '#ffa6cc' };
const PAGE_ID = 100;
/** Stands in for the uploads folder, whose address Playground only settles as it starts. */
const UPLOADS = 'https://uploads.invalid/';

/** A drawing as a file of its own: no page around it to say what `--ink` is. */
const standalone = ( name, attributes = '' ) =>
	art( name )
		.replace( /^<svg class="[^"]*"/, `<svg xmlns="http://www.w3.org/2000/svg" ${ attributes }` )
		.replace( / aria-hidden="true" focusable="false"/, '' )
		.replace( /var\(--(\w+)\)/g, ( whole, color ) => COLORS[ color ] )
		.replace( /\s*\n\s*/g, '' );

/** A drawing at the right of a wide picture, on its ground, to go behind a slide's text. */
const scene = ( name, sky, ground ) =>
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 800" width="1800" height="800">' +
	'<style>.rider{offset-path:path("M300 178C486 178 506 548 760 570H930");offset-distance:46%}</style>' +
	`<path d="M0 0H1800V800H0Z" fill="${ sky }"/><path d="M0 664H1800V800H0Z" fill="${ ground }"/>` +
	`${ standalone( name, 'x="780" y="56" width="1020" height="714" overflow="visible"' ) }</svg>`;

const PICTURES = {
	...Object.fromEntries(
		[ 'banana', 'butter', 'abacus', 'sled', 'snail', 'puzzle' ].map( ( name ) => [ name, standalone( name, 'width="600" height="480"' ) ] ),
	),
	'scene-penguin': scene( 'penguin', COLORS.pool, COLORS.white ),
	'scene-playground': scene( 'playground', '#ff7f61', COLORS.marigold ),
	'scene-curling': scene( 'curling', COLORS.pink, COLORS.white ),
};

/**
 * @param {string} markup The page's blocks, from demos.cjs.
 * @return {Object} The blueprint.
 */
export function blueprint( markup ) {
	const folder = '/wordpress/wp-content/uploads/glidepress';
	for ( const [ , name ] of markup.matchAll( /uploads\.invalid\/([\w-]+)\.svg/g ) ) {
		if ( ! PICTURES[ name ] ) {
			throw new Error( `No picture called "${ name }" in site/playground.mjs` );
		}
	}

	return {
		$schema: 'https://playground.wordpress.net/blueprint-schema.json',
		landingPage: `/wp-admin/post.php?post=${ PAGE_ID }&action=edit`,
		preferredVersions: { php: '8.3', wp: 'latest' },
		login: true,
		steps: [
			{ step: 'installPlugin', pluginData: { resource: 'wordpress.org/plugins', slug: 'glidepress-slider' }, options: { activate: true } },
			{ step: 'mkdir', path: folder },
			...Object.entries( PICTURES ).map( ( [ name, data ] ) => ( { step: 'writeFile', path: `${ folder }/${ name }.svg`, data } ) ),
			{ step: 'writeFile', path: '/tmp/page.html', data: markup },
			{
				step: 'runPHP',
				code: `<?php
require '/wordpress/wp-load.php';
wp_insert_post( wp_slash( array(
	'import_id'    => ${ PAGE_ID },
	'post_type'    => 'page',
	'post_status'  => 'publish',
	'post_author'  => 1,
	'post_title'   => 'Things that slide',
	'post_content' => str_replace( '${ UPLOADS }', content_url( 'uploads/glidepress/' ), file_get_contents( '/tmp/page.html' ) ),
) ) );
// No welcome tour or pattern picker over the sliders.
update_user_meta( 1, $GLOBALS['wpdb']->get_blog_prefix() . 'persisted_preferences', array(
	'core/edit-post' => array( 'welcomeGuide' => false ),
	'core'           => array( 'enableChoosePatternModal' => false ),
	'_modified'      => gmdate( 'c' ),
) );`,
			},
		],
	};
}

// Run directly: write WordPress.org's copy, or print it with --print.
if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	const demos = JSON.parse(
		execFileSync( process.execPath, [ fileURLToPath( new URL( 'demos.cjs', import.meta.url ) ) ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ),
	);
	const json = JSON.stringify( blueprint( demos.playground ), null, '\t' ) + '\n';
	if ( process.argv.includes( '--print' ) ) {
		process.stdout.write( json );
	} else {
		const folder = new URL( '../.wordpress-org/blueprints/', import.meta.url );
		mkdirSync( folder, { recursive: true } );
		writeFileSync( new URL( 'blueprint.json', folder ), json );
	}
}
