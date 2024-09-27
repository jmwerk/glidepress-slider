<?php
/**
 * Plugin Name: GlidePress Slider
 * Description: Slider for WordPress Block Editor
 * Author: Joe Werkhesier
 * Version: 1.0.2
 * Text Domain: glidepress-slider
 * Domain Path: /languages
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'GLIDEPRESS_SLIDER_VERSION', '1.0.2' );
define( 'GLIDEPRESS_SLIDER_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'GLIDEPRESS_SLIDER_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

/**
 * Initialize the GlidePress Slider plugin.
 */
function glidepress_slider_init() {
	load_plugin_textdomain( 'glidepress-slider', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );

	// Include block registration file
	$register_block_file = GLIDEPRESS_SLIDER_PLUGIN_DIR . 'register-block.php';
	if ( file_exists( $register_block_file ) ) {
		require_once $register_block_file;
	} else {
		add_action( 'admin_notices', 'glidepress_slider_missing_files_notice' );
	}
}

add_action( 'plugins_loaded', 'glidepress_slider_init' );

/**
 * Display admin notice for missing files.
 */
function glidepress_slider_missing_files_notice() {
	?>
    <div class="notice notice-error">
        <p><?php _e( 'GlidePress Slider: Some required files are missing. Please reinstall the plugin or contact support.', 'glidepress-slider' ); ?></p>
    </div>
	<?php
}

/**
 * Register activation hook.
 */
function glidepress_slider_activate() {
	// Activation tasks if any
}

register_activation_hook( __FILE__, 'glidepress_slider_activate' );

/**
 * Register deactivation hook.
 */
function glidepress_slider_deactivate() {
	// Deactivation tasks if any
}

register_deactivation_hook( __FILE__, 'glidepress_slider_deactivate' );