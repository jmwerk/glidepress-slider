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
	private const BLOCKS = [ 'slider', 'slide', 'query', 'overlay' ];

	/**
	 * Style handle for the thumbnail strip, which loads only where a slider uses it.
	 */
	public const THUMBNAILS_STYLE = 'glidepress-slider-thumbnails';

	/**
	 * Style handle for the fade, flip and creative effects, likewise loaded only where used.
	 */
	public const EFFECTS_STYLE = 'glidepress-slider-effects';

	/**
	 * Style handle for the fraction and progress bar indicators, likewise loaded only where used.
	 */
	public const PAGINATION_STYLE = 'glidepress-slider-pagination';

	/**
	 * Style handle for the autoplay pause button, likewise loaded only where shown.
	 */
	public const PAUSE_BUTTON_STYLE = 'glidepress-slider-pause-button';

	/**
	 * Style handle for the autoplay countdown bar, likewise loaded only where shown.
	 */
	public const COUNTDOWN_STYLE = 'glidepress-slider-countdown';

	/**
	 * The frontend's opt-in feature scripts, which view.js loads only for a slider using one.
	 */
	private const FEATURES = [ 'effects', 'thumbnails', 'marquee', 'hash', 'track', 'countdown', 'free', 'wheel', 'zoom' ];

	/**
	 * Each optional stylesheet by handle, relative to the plugin directory.
	 */
	private const OPTIONAL_STYLES = [
		self::THUMBNAILS_STYLE   => 'build/blocks/slider/thumbnails.css',
		self::EFFECTS_STYLE      => 'build/blocks/slider/effects.css',
		self::PAGINATION_STYLE   => 'build/blocks/slider/pagination.css',
		self::PAUSE_BUTTON_STYLE => 'build/blocks/slider/pause-button.css',
		self::COUNTDOWN_STYLE    => 'build/blocks/slider/countdown.css',
	];

	/**
	 * Handle for the script that registers the 1.x block names.
	 *
	 * @var string
	 */
	private const LEGACY_HANDLE = 'glidepress-slider-legacy';

	/**
	 * Absolute path to the plugin directory, with a trailing slash.
	 *
	 * @var string
	 */
	private $path;

	/**
	 * Absolute path to the plugin's main file.
	 *
	 * @var string
	 */
	private $file;

	/**
	 * Both locations default to the constants the main file defines; they are
	 * injectable so the tests can aim the "assets are missing" guards at a
	 * directory of their own, which is not something a single installed copy of
	 * the plugin can otherwise be made to demonstrate.
	 *
	 * @param string|null $path Plugin directory, with a trailing slash.
	 * @param string|null $file Plugin main file.
	 */
	public function __construct( ?string $path = null, ?string $file = null ) {
		$this->path = $path ?? GLIDEPRESS_SLIDER_PATH;
		$this->file = $file ?? GLIDEPRESS_SLIDER_FILE;
	}

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_action( 'init', [ $this, 'register_blocks' ] );
		add_action( 'init', [ $this, 'register_optional_styles' ] );
		// After Render (10), so a glidepress_slider_config filter's choices count.
		add_filter( 'render_block_glidepress/slider', [ $this, 'enqueue_optional_styles' ], 15, 2 );
		add_filter( 'render_block_jw/slider', [ $this, 'enqueue_optional_styles' ], 15, 2 );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_legacy_support' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_preview_data' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_presets' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'localize_view_script' ] );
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
			$path = $this->path . 'build/blocks/' . $block;

			if ( ! is_dir( $path ) ) {
				continue;
			}

			$block_type = register_block_type( $path );

			if ( ! $block_type instanceof \WP_Block_Type ) {
				continue;
			}

			// WordPress already sets the text domain from block.json, but
			// without a path, so it only looks in wp-content/languages. This
			// points each handle at the translations shipped in the plugin.
			// Editor scripts only: setting translations makes a handle depend
			// on wp-i18n, which the view script avoids — see view_strings().
			foreach ( (array) $block_type->editor_script_handles as $handle ) {
				wp_set_script_translations(
					$handle,
					'glidepress-slider',
					$this->path . 'languages'
				);
			}
		}
	}

	/**
	 * Register the optional stylesheets, each with its RTL build.
	 *
	 * Kept out of the block's main stylesheet so a page whose sliders don't use them never
	 * downloads them, and so that sheet stays small enough for WordPress to inline.
	 */
	public function register_optional_styles(): void {
		foreach ( self::OPTIONAL_STYLES as $handle => $css ) {
			if ( ! is_readable( $this->path . $css ) ) {
				continue;
			}

			wp_register_style(
				$handle,
				plugins_url( $css, $this->file ),
				[],
				(string) filemtime( $this->path . $css )
			);
			wp_style_add_data( $handle, 'rtl', 'replace' );
			wp_style_add_data( $handle, 'path', $this->path . $css );
		}
	}

	/**
	 * Enqueue the optional stylesheets a slider uses, as it renders.
	 *
	 * What they style is only built or applied after view.js's deferred run, and a deferred
	 * script waits for the stylesheets ahead of it, so a sheet printed late still lands first.
	 *
	 * Read from the rendered config, which is what view.js builds from: the
	 * `glidepress_slider_config` filter can turn a feature on that no attribute names.
	 *
	 * @param string $block_content Rendered slider markup, returned untouched.
	 * @param array  $block         Parsed block: `glidepress/slider`, or 1.x `jw/slider`.
	 * @return string The markup.
	 */
	public function enqueue_optional_styles( string $block_content, array $block ): string {
		// Render.php left an empty slider out of the page: there is nothing to style.
		if ( '' === $block_content ) {
			return $block_content;
		}

		$attrs  = $block['attrs'] ?? [];
		$config = self::rendered_config( $block_content );
		$effect = [] === $config
			? ( $attrs['effect'] ?? $attrs['transitionEffect'] ?? 'slide' )
			: ( $config['effect'] ?? 'slide' );
		$thumbs = [] === $config ? ! empty( $attrs['thumbnails'] ) : ! empty( $config['thumbnails'] );

		if ( $thumbs ) {
			wp_enqueue_style( self::THUMBNAILS_STYLE );
		}

		if ( in_array( $effect, [ 'fade', 'flip', 'creative' ], true ) ) {
			wp_enqueue_style( self::EFFECTS_STYLE );
		}

		if ( in_array( $config['paginationType'] ?? '', [ 'fraction', 'progressbar' ], true ) ) {
			wp_enqueue_style( self::PAGINATION_STYLE );
		}

		// As config.js reads it: a ticker always has the button's setting, and only `false` hides it.
		$autoplay = $config['autoplay'] ?? ( empty( $config['marquee'] ) ? null : [] );
		if ( is_array( $autoplay ) && false !== ( $autoplay['showPauseButton'] ?? true ) ) {
			wp_enqueue_style( self::PAUSE_BUTTON_STYLE );
		}

		// A ticker has no countdown: it never waits on a slide.
		if ( empty( $config['marquee'] ) && ! empty( $config['autoplay']['countdown'] ) ) {
			wp_enqueue_style( self::COUNTDOWN_STYLE );
		}

		return $block_content;
	}

	/**
	 * The config a rendered slider hands view.js, decoded.
	 *
	 * @param string $html Rendered slider markup.
	 * @return array The config; empty when there is none to read.
	 */
	private static function rendered_config( string $html ): array {
		$processor = new \WP_HTML_Tag_Processor( $html );

		if ( ! $processor->next_tag() ) {
			return [];
		}

		$raw    = $processor->get_attribute( 'data-swiper-config' ) ?? $processor->get_attribute( 'data-config' );
		$config = is_string( $raw ) ? json_decode( $raw, true ) : null;

		return is_array( $config ) ? $config : [];
	}

	/**
	 * The frontend runtime's strings, translated.
	 *
	 * `view.js` loads for every visitor on a page with a slider. Translating
	 * through `@wordpress/i18n` there makes it depend on `wp-i18n` and
	 * `wp-hooks`, and WordPress prints a deferred script's dependencies
	 * render-blocking in the head — two requests holding up first paint for
	 * eight strings. They are translated here instead and handed over inline.
	 * Keys match `src/blocks/slider/strings.js`.
	 *
	 * @return array<string, string> Strings by key.
	 */
	public function view_strings(): array {
		return [
			'previous'   => __( 'Previous slide', 'glidepress-slider' ),
			'next'       => __( 'Next slide', 'glidepress-slider' ),
			'slider'     => __( 'Slider', 'glidepress-slider' ),
			'first'      => __( 'This is the first slide', 'glidepress-slider' ),
			'last'       => __( 'This is the last slide', 'glidepress-slider' ),
			/* translators: %s: slide number. */
			'goTo'       => __( 'Go to slide %s', 'glidepress-slider' ),
			'play'       => __( 'Play slideshow', 'glidepress-slider' ),
			'pause'      => __( 'Pause slideshow', 'glidepress-slider' ),
			'thumbnails' => __( 'Slide thumbnails', 'glidepress-slider' ),
		];
	}

	/**
	 * Print the runtime's strings ahead of the view script.
	 *
	 * Attached to the registered handle, so it costs nothing on a page without
	 * a slider: WordPress prints inline data only alongside an enqueued script.
	 * Done at `wp_enqueue_scripts` rather than at registration so the text
	 * domain has loaded by the time the strings are translated.
	 */
	public function localize_view_script(): void {
		$handle = generate_block_asset_handle( 'glidepress/slider', 'viewScript' );

		wp_add_inline_script(
			$handle,
			'window.glidepressSliderStrings = ' . wp_json_encode( $this->view_strings() ) . ';',
			'before'
		);
		wp_add_inline_script(
			$handle,
			'window.glidepressSliderFeatureUrls = ' . wp_json_encode( $this->feature_urls() ) . ';',
			'before'
		);
	}

	/**
	 * The URL of each opt-in feature script view.js may load, versioned by its content.
	 *
	 * Printed rather than derived in JS, so each one's cache key follows its own content and
	 * any `plugins_url` filtering (a CDN, say) applies to it as to every other asset.
	 *
	 * Other plugins add features of their own through `glidepress_slider_feature_urls`,
	 * under `vendor/name` keys; view.js loads one for a slider whose config carries options
	 * for it in `extensions` (see docs/developers/javascript.md). The built-in features cannot be replaced.
	 *
	 * @return array<string, string> URL by feature name; a feature not built is left out.
	 */
	public function feature_urls(): array {
		$urls = [];

		foreach ( self::FEATURES as $name ) {
			$script = 'build/blocks/slider/features/' . $name . '.js';
			$asset  = $this->path . 'build/blocks/slider/features/' . $name . '.asset.php';

			if ( ! is_readable( $this->path . $script ) || ! is_readable( $asset ) ) {
				continue;
			}

			$version       = ( require $asset )['version'] ?? GLIDEPRESS_SLIDER_VERSION;
			$urls[ $name ] = add_query_arg( 'ver', $version, plugins_url( $script, $this->file ) );
		}

		/**
		 * Filters the feature scripts view.js may load.
		 *
		 * @param array<string, string> $urls URL by feature name.
		 */
		$filtered = apply_filters( 'glidepress_slider_feature_urls', $urls );

		foreach ( is_array( $filtered ) ? $filtered : [] as $name => $url ) {
			$url = is_string( $url ) ? esc_url_raw( $url ) : '';

			if ( is_string( $name ) && preg_match( '#^[a-z0-9-]+/[a-z0-9-]+$#', $name ) && '' !== $url ) {
				$urls[ $name ] = $url;
			}
		}

		return $urls;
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
		$asset_file = $this->path . 'build/blocks/legacy/index.asset.php';

		if ( ! is_readable( $asset_file ) ) {
			return;
		}

		$asset = require $asset_file;

		wp_enqueue_script(
			self::LEGACY_HANDLE,
			plugins_url( 'build/blocks/legacy/index.js', $this->file ),
			$asset['dependencies'] ?? [],
			$asset['version'] ?? GLIDEPRESS_SLIDER_VERSION,
			true
		);

		wp_set_script_translations(
			self::LEGACY_HANDLE,
			'glidepress-slider',
			$this->path . 'languages'
		);
	}

	/**
	 * The URL of a built file, versioned by when it was built.
	 *
	 * Unversioned, a browser goes on serving the copy it cached before a rebuild or an
	 * update, and the preview shows the old runtime and styles.
	 *
	 * @param string $relative Path from the plugin directory; the file must exist.
	 * @return string URL with a `ver` query argument.
	 */
	private function built_url( string $relative ): string {
		return add_query_arg(
			'ver',
			(string) filemtime( $this->path . $relative ),
			plugins_url( $relative, $this->file )
		);
	}

	/**
	 * Tell the editor where the frontend assets live.
	 *
	 * The Slider block's live preview renders the block's saved markup in an
	 * iframe and lets the real frontend stylesheets and the real `view.js`
	 * loose on it, so that what an author is shown is produced the same way the
	 * published page produces it. None of those URLs are derivable in the
	 * browser — they depend on where the plugin is installed and on which theme
	 * is active — so they are handed over from here.
	 *
	 * The list is ordered to match the cascade a visitor gets: core's block
	 * styles (slides hold any core block), the theme's own
	 * stylesheet, then the global styles theme.json resolves to, then the block
	 * styles, which load last on the frontend and win accordingly.
	 */
	public function enqueue_preview_data(): void {
		// Asked for rather than remembered from registration. The block may
		// have been registered on an earlier request or by an earlier call,
		// and a handle cached at that moment would tie this method to having
		// run after a successful one. The mapping is WordPress's to make, so
		// WordPress is the one asked to make it.
		$handle = generate_block_asset_handle( 'glidepress/slider', 'editorScript' );

		$styles = [];

		// The whole library, not the `wp-block-library` handle: with per-block loading that
		// handle is only common.css, and which blocks a slide holds changes with every edit.
		$library  = 'css/dist/block-library/style' . ( is_rtl() ? '-rtl' : '' ) . wp_scripts_get_suffix() . '.css';
		$styles[] = [ 'href' => add_query_arg( 'ver', get_bloginfo( 'version' ), includes_url( $library ) ) ];

		$theme_stylesheet = get_stylesheet_uri();

		if ( $theme_stylesheet ) {
			$styles[] = [ 'href' => $theme_stylesheet ];
		}

		$global_styles = wp_get_global_stylesheet();

		if ( $global_styles ) {
			$styles[] = [ 'css' => $global_styles ];
		}

		// The RTL builds are what a right-to-left site actually loads, so the
		// preview has to make the same choice rather than always taking the
		// left-to-right sheet and rendering a layout the site never shows.
		$suffix = is_rtl() ? '-rtl' : '';

		foreach ( self::BLOCKS as $block ) {
			$relative = 'build/blocks/' . $block . '/style-index' . $suffix . '.css';

			if ( is_readable( $this->path . $relative ) ) {
				$styles[] = [ 'href' => $this->built_url( $relative ) ];
			}
		}

		foreach ( self::OPTIONAL_STYLES as $css ) {
			$relative = is_rtl() ? str_replace( '.css', '-rtl.css', $css ) : $css;

			if ( is_readable( $this->path . $relative ) ) {
				$styles[] = [ 'href' => $this->built_url( $relative ) ];
			}
		}

		$view = 'build/blocks/slider/view.js';

		$data = [
			'styles'   => $styles,
			// Empty when the plugin is running from a source checkout with no
			// build; the editor shows the same "run npm run build" story the
			// admin notice does rather than an empty frame.
			'view'     => is_readable( $this->path . $view )
				? $this->built_url( $view )
				: '',
			// Slides can hold media referenced relatively; without a base the
			// frame would resolve those against the admin screen it is on.
			'baseUrl'  => home_url( '/' ),
			'isRtl'    => is_rtl(),
			'lang'     => get_bloginfo( 'language' ),
			// The frame runs view.js without the frontend's inline strings.
			'strings'  => $this->view_strings(),
			'features' => $this->feature_urls(),
		];

		wp_add_inline_script(
			$handle,
			'window.glidepressSliderPreview = ' . wp_json_encode( $data ) . ';',
			'before'
		);
	}

	/**
	 * Hand the editor the theme's slider presets.
	 *
	 * Each is a name and a set of slider attributes, offered under "Apply
	 * preset" in the block's options menu. Only their shape is checked here;
	 * presets.js keeps the attributes this version knows, of the right type.
	 */
	public function enqueue_presets(): void {
		/**
		 * Filters the named slider presets the editor offers.
		 *
		 * @param array $presets Each `[ 'title' => string, 'attributes' => array ]`.
		 */
		$presets = apply_filters( 'glidepress_slider_presets', [] );

		wp_add_inline_script(
			generate_block_asset_handle( 'glidepress/slider', 'editorScript' ),
			'window.glidepressSliderPresets = ' . wp_json_encode( self::presets( $presets ) ) . ';',
			'before'
		);
	}

	/**
	 * Presets with a title and scalar attributes; anything else is dropped.
	 *
	 * @param mixed $presets What the filter returned.
	 * @return array<int, array{title: string, attributes: array<string, scalar>}> Presets.
	 */
	public static function presets( $presets ): array {
		$valid = [];

		foreach ( is_array( $presets ) ? $presets : [] as $preset ) {
			if ( ! is_array( $preset ) ) {
				continue;
			}

			$title      = is_string( $preset['title'] ?? null ) ? sanitize_text_field( $preset['title'] ) : '';
			$attributes = is_array( $preset['attributes'] ?? null ) ? array_filter( $preset['attributes'], 'is_scalar' ) : [];
			$attributes = array_filter( $attributes, 'is_string', ARRAY_FILTER_USE_KEY );

			if ( '' !== $title && [] !== $attributes ) {
				$valid[] = [
					'title'      => $title,
					'attributes' => $attributes,
				];
			}
		}

		return $valid;
	}

	/**
	 * Warn administrators when the compiled assets are missing.
	 *
	 * Installing from a git clone without running `npm run build` leaves the
	 * plugin active but silently inert, which is confusing to diagnose. Shown
	 * on the Plugins screen only, where the plugin is managed, rather than on
	 * every admin page; it goes away by itself once the build exists.
	 */
	public function render_missing_build_notice(): void {
		if ( ! current_user_can( 'activate_plugins' ) ) {
			return;
		}

		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;

		if ( ! $screen || ! in_array( $screen->id, [ 'plugins', 'plugins-network' ], true ) ) {
			return;
		}

		if ( is_dir( $this->path . 'build/blocks/slider' ) ) {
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
}
