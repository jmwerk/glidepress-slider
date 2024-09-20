<?php

function jw_slider_block() {
	if ( ! function_exists( 'register_block_type' ) ) {
		return;
	}

    $plugin_dir = plugin_dir_url(__FILE__);
    $asset_file = trailingslashit(dirname(__FILE__)) . 'build/index.asset.php';

    // Default dependencies and version
    $dependencies = ['wp-blocks', 'wp-element', 'wp-editor'];
    $version = GLIDEPRESS_SLIDER_VERSION;

    if (file_exists($asset_file)) {
        $asset = include $asset_file;
        $dependencies = isset($asset['dependencies']) ? $asset['dependencies'] : $dependencies;
        $version = isset($asset['version']) ? $asset['version'] : $version;
    }

	wp_register_script(
		'jw-slider-block-script-editor',
        $plugin_dir . 'dist/editor-script.min.js',
        $dependencies,
        $version
	);

	wp_register_style(
		'jw-slider-block-style-editor',
        $plugin_dir . 'dist/editor-style.min.css',
		[],
        $version
	);

	if ( ! is_admin() ) {
		wp_register_script(
			'jw-slider-block-script-front',
            $plugin_dir . 'dist/front-script.min.js',
			[],
            $version,
            true
		);
		wp_register_style(
			'jw-slider-block-style-front',
            $plugin_dir . 'dist/front-style.min.css',
			[],
            $version
		);
	}

    register_block_type('jw/slider', [
		'editor_script' => 'jw-slider-block-script-editor',
		'editor_style'  => 'jw-slider-block-style-editor',
		'style'         => 'jw-slider-block-style-front',
		'script'        => 'jw-slider-block-script-front',
    ]);

    add_filter('block_categories_all', 'jw_add_block_category');
}

function jw_add_block_category($categories) {
    return array_merge(
        $categories,
        [
            [
			'slug'  => 'jw-custom-blocks',
                'title' => __('JW Custom Blocks', 'jw'),
            ],
        ]
		);
}

add_action( 'init', 'jw_slider_block' );
