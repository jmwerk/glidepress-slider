<?php
/**
 * Main plugin bootstrap class.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers block types and handles plugin initialisation.
 */
class Plugin {

	/**
	 * Blocks registered from build/blocks/<name>/block.json.
	 *
	 * @var string[]
	 */
	private const BLOCKS = [ 'slider', 'slide' ];

	/**
	 * Handle for the script that registers the 1.x block names.
	 *
	 * @var string
	 */
	private const LEGACY_HANDLE = 'glidepress-slider-legacy';

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_action( 'init', [ $this, 'register_blocks' ] );
		add_action( 'init', [ $this, 'load_textdomain' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_legacy_support' ] );
		add_action( 'admin_notices', [ $this, 'render_missing_build_notice' ] );
		add_filter( 'wp_theme_json_data_theme', [ $this, 'inherit_group_padding' ] );
		add_filter( 'wp_theme_json_data_user', [ $this, 'inherit_group_padding' ] );
	}

	/**
	 * Register block types from their compiled block.json metadata.
	 *
	 * `register_block_type()` reads block.json from the build directory and
	 * automatically enqueues the declared scripts and styles.
	 */
	public function register_blocks(): void {
		foreach ( self::BLOCKS as $block ) {
			$path = GLIDEPRESS_SLIDER_PATH . 'build/blocks/' . $block;

			if ( ! is_dir( $path ) ) {
				continue;
			}

			$block_type = register_block_type( $path );

			if ( ! $block_type instanceof \WP_Block_Type ) {
				continue;
			}

			// Without this the __() calls compiled into the editor and view
			// bundles are never handed their translations.
			foreach ( [ $block_type->editor_script_handles, $block_type->view_script_handles ] as $handles ) {
				foreach ( (array) $handles as $handle ) {
					wp_set_script_translations(
						$handle,
						'glidepress-slider',
						GLIDEPRESS_SLIDER_PATH . 'languages'
					);
				}
			}
		}
	}

	/**
	 * Give the Slide block the theme's default Group padding.
	 *
	 * The Slide block offers the Group block's design tools, so slides no
	 * longer need a wrapper Group. Themes, however, key their default padding
	 * to `core/group` in theme.json, which `glidepress/slide` would never
	 * receive. This copies the Group padding into the Slide's theme.json slot
	 * for both the theme layer and the user (Site Editor) layer, unless that
	 * layer styles the Slide's padding explicitly — an explicit value wins.
	 *
	 * @param \WP_Theme_JSON_Data $theme_json Theme JSON data for the layer.
	 * @return \WP_Theme_JSON_Data Filtered theme JSON data.
	 */
	public function inherit_group_padding( \WP_Theme_JSON_Data $theme_json ): \WP_Theme_JSON_Data {
		$data = $theme_json->get_data();

		$group_padding = $data['styles']['blocks']['core/group']['spacing']['padding'] ?? null;
		$slide_padding = $data['styles']['blocks']['glidepress/slide']['spacing']['padding'] ?? null;

		if ( null === $group_padding || null !== $slide_padding ) {
			return $theme_json;
		}

		return $theme_json->update_with(
			[
				'version' => \WP_Theme_JSON::LATEST_SCHEMA,
				'styles'  => [
					'blocks' => [
						'glidepress/slide' => [
							'spacing' => [
								'padding' => $group_padding,
							],
						],
					],
				],
			]
		);
	}

	/**
	 * Register the 1.x block names in the editor.
	 *
	 * Sliders built with GlidePress Slider 1.x were saved as `jw/slider` and
	 * `jw/slide`. Those names stay registered — hidden from the inserter — so
	 * existing content parses instead of showing as an unrecognised block.
	 */
	public function enqueue_legacy_support(): void {
		$asset_file = GLIDEPRESS_SLIDER_PATH . 'build/blocks/legacy/index.asset.php';

		if ( ! is_readable( $asset_file ) ) {
			return;
		}

		$asset = require $asset_file;

		wp_enqueue_script(
			self::LEGACY_HANDLE,
			plugins_url( 'build/blocks/legacy/index.js', GLIDEPRESS_SLIDER_FILE ),
			$asset['dependencies'] ?? [],
			$asset['version'] ?? GLIDEPRESS_SLIDER_VERSION,
			true
		);

		wp_set_script_translations(
			self::LEGACY_HANDLE,
			'glidepress-slider',
			GLIDEPRESS_SLIDER_PATH . 'languages'
		);
	}

	/**
	 * Warn administrators when the compiled assets are missing.
	 *
	 * Installing from a git clone without running `npm run build` leaves the
	 * plugin active but silently inert, which is confusing to diagnose.
	 */
	public function render_missing_build_notice(): void {
		if ( ! current_user_can( 'activate_plugins' ) ) {
			return;
		}

		if ( is_dir( GLIDEPRESS_SLIDER_PATH . 'build/blocks/slider' ) ) {
			return;
		}

		wp_admin_notice(
			sprintf(
				/* translators: %s: the build command to run. */
				esc_html__( 'GlidePress Slider: compiled assets are missing, so the slider blocks are not available. Run %s in the plugin directory, or install the packaged release instead of a source checkout.', 'glidepress-slider' ),
				'<code>npm install &amp;&amp; npm run build</code>'
			),
			[
				'type'           => 'error',
				'dismissible'    => true,
				'paragraph_wrap' => true,
			]
		);
	}

	/**
	 * Load plugin translations.
	 */
	public function load_textdomain(): void {
		load_plugin_textdomain(
			'glidepress-slider',
			false,
			dirname( plugin_basename( GLIDEPRESS_SLIDER_FILE ) ) . '/languages'
		);
	}
}
