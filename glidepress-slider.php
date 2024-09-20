<?php
/*
  Plugin Name: GlidePress Slider
  Description: Slider for Wordpress Block Editor
  Author: Joe Werkhesier
  Version: 1.0.0
*/

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'SLIDER_PLUGIN_DIR' ) ) {
	define( 'SLIDER_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
}

function jw_glidepress_slider_init() {
	require_once SLIDER_PLUGIN_DIR . '/register-block.php';
}

add_action( 'plugins_loaded', 'jw_glidepress_slider_init' );