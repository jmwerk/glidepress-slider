<?php
/**
 * PHPUnit bootstrap for the WordPress integration tests.
 *
 * These tests run against a real WordPress install inside the wp-env
 * environment declared by .wp-env.test.json, rather than against mocked
 * WordPress functions, because the code
 * under test is almost entirely a conversation with WordPress: theme.json
 * merging through WP_Theme_JSON_Data, pattern registration through
 * WP_Block_Patterns_Registry, block registration from block.json. Substituting
 * doubles for those would test the doubles.
 *
 * Run with `npm run test:php`, which invokes it inside the container.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

$glidepress_root = dirname( __DIR__, 2 );

/*
 * The WP test suite hunts for the PHPUnit Polyfills next to a core checkout,
 * which is not where a plugin's copy lives. Loading our own autoloader first
 * means its `class_exists()` probe resolves from the plugin's vendor/.
 */
require_once $glidepress_root . '/vendor/autoload.php';

$glidepress_tests_dir = (string) getenv( 'WP_TESTS_DIR' );

if ( ! is_readable( $glidepress_tests_dir . '/includes/functions.php' ) ) {
	echo 'Error: the WordPress test suite was not found.' . PHP_EOL;
	echo 'WP_TESTS_DIR is ' . ( '' === $glidepress_tests_dir ? 'unset' : '"' . $glidepress_tests_dir . '"' ) . '.' . PHP_EOL;
	echo 'These are integration tests: run them with `npm run test:php`, which' . PHP_EOL;
	echo 'executes PHPUnit inside the .wp-env.test.json environment where the' . PHP_EOL;
	echo 'suite lives. Start it first with `npm run env:test -- start`.' . PHP_EOL;
	exit( 1 );
}

/*
 * Most of what these tests assert is the state a *built* plugin leaves
 * WordPress in — registered block types, registered patterns. Without build/
 * the plugin deliberately registers nothing, so the failures would all be
 * downstream of one missing step; say so here instead.
 */
if ( ! is_dir( $glidepress_root . '/build/blocks/slider' ) ) {
	echo 'Error: build/ is missing, so the blocks never register.' . PHP_EOL;
	echo 'Run `npm run build` before `npm run test:php`.' . PHP_EOL;
	exit( 1 );
}

require_once $glidepress_tests_dir . '/includes/functions.php';

/*
 * `muplugins_loaded` fires before `plugins_loaded`, so the plugin's own
 * bootstrap — including the `plugins_loaded` callback that constructs and
 * initialises both classes — runs exactly as it does in a real install. The
 * tests therefore assert against genuinely registered blocks and patterns.
 */
tests_add_filter(
	'muplugins_loaded',
	static function () use ( $glidepress_root ): void {
		require $glidepress_root . '/glidepress-slider.php';
	}
);

require $glidepress_tests_dir . '/includes/bootstrap.php';

// After the core bootstrap, so the trait can call WordPress functions.
require_once __DIR__ . '/support/TempPluginDir.php';
