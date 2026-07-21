<?php
/**
 * Plugin Name:       GlidePress Slider
 * Plugin URI:        https://glidepress.jmwerk.com
 * Description:       A responsive, accessible Swiper-powered slider block for the WordPress Block Editor.
 * Version:           2.0.0
 * Requires at least: 6.5
 * Tested up to:      6.8
 * Requires PHP:      7.4
 * Author:            Joe Werkheiser
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       glidepress-slider
 * Domain Path:       /languages
 * Update URI:        https://glidepress.jmwerk.com
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'GLIDEPRESS_SLIDER_VERSION', '2.0.0' );
define( 'GLIDEPRESS_SLIDER_FILE', __FILE__ );
define( 'GLIDEPRESS_SLIDER_PATH', plugin_dir_path( __FILE__ ) );

require_once GLIDEPRESS_SLIDER_PATH . 'includes/Plugin.php';

add_action(
	'plugins_loaded',
	static function (): void {
		( new GlidePressSlider\Plugin() )->init();
	}
);
