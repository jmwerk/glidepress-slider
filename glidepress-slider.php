<?php
/**
 * Plugin Name:       GlidePress Slider
 * Plugin URI:        https://jmwerk.github.io/glidepress-slider/
 * Description:       A responsive, accessible Swiper-powered slider block for the WordPress Block Editor.
 * Version:           2.14.0
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Author:            Joe Werkheiser
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       glidepress-slider
 * Domain Path:       /languages
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'GLIDEPRESS_SLIDER_VERSION', '2.14.0' );
define( 'GLIDEPRESS_SLIDER_FILE', __FILE__ );
define( 'GLIDEPRESS_SLIDER_PATH', plugin_dir_path( __FILE__ ) );

require_once GLIDEPRESS_SLIDER_PATH . 'includes/Plugin.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/Patterns.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/Preload.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/Slides.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/Render.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/QuerySlides.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/Preview.php';
require_once GLIDEPRESS_SLIDER_PATH . 'includes/Kses.php';

add_action(
	'plugins_loaded',
	static function (): void {
		( new GlidePressSlider\Plugin() )->init();
		( new GlidePressSlider\Patterns() )->init();
		( new GlidePressSlider\Preload() )->init();
		( new GlidePressSlider\Slides() )->init();
		( new GlidePressSlider\Render() )->init();
		( new GlidePressSlider\QuerySlides() )->init();
		( new GlidePressSlider\Preview() )->init();
		( new GlidePressSlider\Kses() )->init();
	}
);
