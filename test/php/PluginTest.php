<?php
/**
 * Integration tests for the plugin bootstrap class.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Plugin;

/**
 * @covers \GlidePressSlider\Plugin
 */
class PluginTest extends WP_UnitTestCase {

	use TempPluginDir;

	/**
	 * Blocks registered by this test, unregistered again on tear down.
	 *
	 * @var string[]
	 */
	private $registered_blocks = [];

	/**
	 * Undo anything a test left in a global registry.
	 *
	 * @return void
	 */
	public function tear_down(): void {
		foreach ( $this->registered_blocks as $name ) {
			unregister_block_type( $name );
		}

		$this->registered_blocks = [];

		$this->remove_plugin_dirs();

		parent::tear_down();
	}

	/**
	 * The plugin's own instance, as constructed by glidepress-slider.php.
	 *
	 * @return Plugin Instance pointed at the real plugin directory.
	 */
	private function installed_plugin(): Plugin {
		return new Plugin();
	}

	/*
	 * ---------------------------------------------------------------------
	 * init()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * @return void
	 */
	public function test_init_attaches_every_hook_the_plugin_depends_on(): void {
		$plugin = $this->installed_plugin();
		$plugin->init();

		$this->assertNotFalse(
			has_action( 'init', [ $plugin, 'register_blocks' ] ),
			'Blocks are never registered.'
		);
		$this->assertNotFalse(
			has_action( 'enqueue_block_editor_assets', [ $plugin, 'enqueue_legacy_support' ] ),
			'1.x content would show as unrecognised blocks.'
		);
		$this->assertNotFalse(
			has_action( 'admin_notices', [ $plugin, 'render_missing_build_notice' ] ),
			'An unbuilt checkout would fail silently.'
		);
		$this->assertNotFalse(
			has_filter( 'render_block_glidepress/slider', [ $plugin, 'enqueue_optional_styles' ] ),
			'Thumbnails and the fade/flip/creative effects would render unstyled.'
		);
	}

	/**
	 * The Site Editor layer is the one that is easy to forget: a theme can set
	 * Group padding in theme.json, and a user can set it again in the Site
	 * Editor. Filtering only the theme layer would leave slides unpadded for
	 * every site whose padding was set in the editor.
	 *
	 * @return void
	 */
	public function test_init_filters_both_theme_json_layers(): void {
		$plugin = $this->installed_plugin();
		$plugin->init();

		$this->assertNotFalse(
			has_filter( 'wp_theme_json_data_theme', [ $plugin, 'inherit_group_padding' ] ),
			'The theme layer is unfiltered.'
		);
		$this->assertNotFalse(
			has_filter( 'wp_theme_json_data_user', [ $plugin, 'inherit_group_padding' ] ),
			'The Site Editor layer is unfiltered.'
		);
	}

	/*
	 * ---------------------------------------------------------------------
	 * register_blocks()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * @return void
	 */
	public function test_both_blocks_are_registered_by_the_running_plugin(): void {
		$registry = WP_Block_Type_Registry::get_instance();

		$this->assertTrue( $registry->is_registered( 'glidepress/slider' ) );
		$this->assertTrue( $registry->is_registered( 'glidepress/slide' ) );
		$this->assertTrue( $registry->is_registered( 'glidepress/query' ) );
		$this->assertTrue( $registry->is_registered( 'glidepress/overlay' ) );
	}

	/**
	 * Global Styles and theme.json put the frame where Render.php does: on the viewport.
	 *
	 * @return void
	 */
	public function test_global_styles_frame_the_viewport_not_the_root(): void {
		$slider   = WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/slider' );
		$viewport = '.wp-block-glidepress-slider > .swiper';

		$this->assertSame( '.wp-block-glidepress-slider', wp_get_block_css_selector( $slider ) );
		$this->assertSame( $viewport, wp_get_block_css_selector( $slider, 'border' ) );
		$this->assertSame( $viewport, wp_get_block_css_selector( $slider, 'shadow' ) );
		$this->assertSame( $viewport, wp_get_block_css_selector( $slider, [ 'color', 'background' ], true ) );
		$this->assertSame( $viewport, wp_get_block_css_selector( $slider, [ 'spacing', 'padding' ] ) );
		// Margin stays on the root, where the block serialises it.
		$this->assertSame( '.wp-block-glidepress-slider', wp_get_block_css_selector( $slider, [ 'spacing', 'margin' ], true ) );

		$styled = static function ( WP_Theme_JSON_Data $data ): WP_Theme_JSON_Data {
			return $data->update_with(
				[
					'version' => 3,
					'styles'  => [
						'blocks' => [
							'glidepress/slider' => [
								'color'  => [ 'background' => '#fff4d6' ],
								'border' => [ 'radius' => '16px' ],
							],
						],
					],
				]
			);
		};
		add_filter( 'wp_theme_json_data_theme', $styled );
		wp_clean_theme_json_cache();
		$css = wp_get_global_stylesheet( [ 'styles' ] );
		remove_filter( 'wp_theme_json_data_theme', $styled );
		wp_clean_theme_json_cache();

		$this->assertMatchesRegularExpression( '/\.wp-block-glidepress-slider > \.swiper\)?\s*\{[^}]*background-color:\s*#fff4d6/', $css );
		$this->assertMatchesRegularExpression( '/\.wp-block-glidepress-slider > \.swiper\)?\s*\{[^}]*border-radius:\s*16px/', $css );
	}

	/**
	 * The frontend script is what makes a slider a slider. A block.json that
	 * stopped declaring viewScript would leave the markup rendering as a static
	 * stack of slides, which is not an obvious failure to look at.
	 *
	 * @return void
	 */
	public function test_the_slider_block_declares_an_editor_and_a_view_script(): void {
		$slider = WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/slider' );

		$this->assertNotEmpty( $slider->editor_script_handles );
		$this->assertNotEmpty( $slider->view_script_handles );
	}

	/**
	 * WordPress sets the text domain itself, from the `textdomain` field in
	 * block.json — but with no path, so it only ever looks in wp-content/
	 * languages/plugins. The translations this plugin ships travel with it, and
	 * the loop in register_blocks() is what points each handle at them. So the
	 * path, not the domain, is the assertion that says the loop still runs.
	 *
	 * @return void
	 */
	public function test_registration_points_every_editor_script_at_the_bundled_translations(): void {
		$registry = WP_Block_Type_Registry::get_instance();
		$scripts  = wp_scripts();
		$checked  = 0;

		foreach ( [ 'glidepress/slider', 'glidepress/slide', 'glidepress/overlay' ] as $name ) {
			$block = $registry->get_registered( $name );

			foreach ( (array) $block->editor_script_handles as $handle ) {
				$dependency = $scripts->registered[ $handle ] ?? null;

				$this->assertSame(
					'glidepress-slider',
					$dependency->textdomain ?? null,
					sprintf( 'Handle "%s" would load untranslated.', $handle )
				);
				$this->assertSame(
					GLIDEPRESS_SLIDER_PATH . 'languages',
					$dependency->translations_path ?? null,
					sprintf( 'Handle "%s" would not find the bundled translations.', $handle )
				);
				++$checked;
			}
		}

		$this->assertGreaterThan( 0, $checked );
	}

	/**
	 * The view script loads for every visitor, and a dependency on wp-i18n puts
	 * it and wp-hooks render-blocking in the head. Setting translations on the
	 * handle is enough to add that dependency back, so both are asserted.
	 *
	 * @return void
	 */
	public function test_the_view_script_does_not_pull_in_wp_i18n(): void {
		$block = WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/slider' );

		foreach ( (array) $block->view_script_handles as $handle ) {
			$dependency = wp_scripts()->registered[ $handle ] ?? null;

			$this->assertNotNull( $dependency );
			$this->assertNotContains( 'wp-i18n', $dependency->deps );
			$this->assertEmpty( $dependency->textdomain ?? null );
		}
	}

	/**
	 * The strings view.js reads from `window.glidepressSliderStrings`.
	 *
	 * @param  Plugin $plugin Plugin to run.
	 * @return array Decoded strings, or [] if none were printed.
	 */
	private function view_strings_printed( Plugin $plugin ): array {
		$handle = generate_block_asset_handle( 'glidepress/slider', 'viewScript' );

		// Inline data accumulates across tests; see preview_data().
		wp_scripts()->add_data( $handle, 'before', [] );

		$plugin->localize_view_script();

		$before = wp_scripts()->get_data( $handle, 'before' );
		$script = implode( "\n", is_array( $before ) ? $before : [] );

		if ( ! preg_match( '/^window\.glidepressSliderStrings = (\{.*\});$/m', $script, $match ) ) {
			return [];
		}

		return json_decode( $match[1], true ) ?? [];
	}

	/**
	 * @return void
	 */
	public function test_view_strings_are_printed_ahead_of_the_view_script(): void {
		$this->assertSame(
			[ 'previous', 'next', 'slider', 'first', 'last', 'goTo', 'play', 'pause', 'thumbnails' ],
			array_keys( $this->view_strings_printed( $this->installed_plugin() ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_feature_urls_are_printed_ahead_of_the_view_script(): void {
		$handle = generate_block_asset_handle( 'glidepress/slider', 'viewScript' );
		wp_scripts()->add_data( $handle, 'before', [] );

		$this->installed_plugin()->localize_view_script();

		$script = implode( "\n", (array) wp_scripts()->get_data( $handle, 'before' ) );
		$this->assertMatchesRegularExpression( '/^window\.glidepressSliderFeatureUrls = (\{.*\});$/m', $script );
		preg_match( '/^window\.glidepressSliderFeatureUrls = (\{.*\});$/m', $script, $match );
		$urls = json_decode( $match[1], true );

		$this->assertSame( [ 'effects', 'thumbnails', 'marquee', 'hash', 'track', 'countdown', 'free', 'wheel', 'zoom' ], array_keys( $urls ) );
		$this->assertStringContainsString( 'build/blocks/slider/features/effects.js?ver=', $urls['effects'] );
	}

	/**
	 * @return void
	 */
	public function test_other_plugins_can_add_namespaced_features(): void {
		$filter = static function ( array $urls ): array {
			$urls['acme/zoom']   = 'https://example.org/zoom.js?ver=1';
			$urls['effects']     = 'https://example.org/hijack.js';
			$urls['no-vendor']   = 'https://example.org/x.js';
			$urls['acme/script'] = 'javascript:alert(1)';
			return $urls;
		};
		add_filter( 'glidepress_slider_feature_urls', $filter );

		try {
			$urls = $this->installed_plugin()->feature_urls();
		} finally {
			remove_filter( 'glidepress_slider_feature_urls', $filter );
		}

		$this->assertSame( [ 'effects', 'thumbnails', 'marquee', 'hash', 'track', 'countdown', 'free', 'wheel', 'zoom', 'acme/zoom' ], array_keys( $urls ) );
		$this->assertSame( 'https://example.org/zoom.js?ver=1', $urls['acme/zoom'] );
		$this->assertStringContainsString( 'build/blocks/slider/features/effects.js?ver=', $urls['effects'] );
	}

	/**
	 * @return void
	 */
	public function test_preview_data_carries_the_feature_urls(): void {
		$data = $this->preview_data( $this->installed_plugin() );

		$this->assertSame( [ 'effects', 'thumbnails', 'marquee', 'hash', 'track', 'countdown', 'free', 'wheel', 'zoom' ], array_keys( $data['features'] ?? [] ) );
	}

	/**
	 * @return void
	 */
	public function test_presets_keep_a_title_and_scalar_attributes(): void {
		$this->assertSame(
			[
				[
					'title'      => 'Brand cards',
					'attributes' => [
						'loop'  => true,
						'speed' => 600,
					],
				],
			],
			Plugin::presets(
				[
					[
						'title'      => '<b>Brand</b> cards',
						'attributes' => [
							'loop'  => true,
							'speed' => 600,
							'style' => [ 'nested' => true ],
							0       => 'positional',
						],
					],
					[ 'title' => 'No settings' ],
					[ 'attributes' => [ 'loop' => true ] ],
					'Not a preset',
				]
			)
		);
		$this->assertSame( [], Plugin::presets( 'nonsense' ) );
	}

	/**
	 * @return void
	 */
	public function test_presets_reach_the_editor_script(): void {
		$filter = static function ( array $presets ): array {
			$presets[] = [
				'title'      => 'Hero',
				'attributes' => [ 'loop' => true ],
			];
			return $presets;
		};
		$handle = generate_block_asset_handle( 'glidepress/slider', 'editorScript' );
		// Inline data accumulates across tests; start this one clean (see preview_data()).
		wp_scripts()->add_data( $handle, 'before', [] );

		add_filter( 'glidepress_slider_presets', $filter );
		$this->installed_plugin()->enqueue_presets();
		remove_filter( 'glidepress_slider_presets', $filter );

		$before = wp_scripts()->get_data( $handle, 'before' );
		$this->assertStringContainsString(
			'window.glidepressSliderPresets = [{"title":"Hero","attributes":{"loop":true}}];',
			implode( "\n", (array) $before )
		);
	}

	/**
	 * @return void
	 */
	public function test_view_strings_are_translated(): void {
		$filter = static function ( $translation, $text, $domain ) {
			return 'glidepress-slider' === $domain && 'Pause slideshow' === $text
				? 'Diaporama en pause'
				: $translation;
		};
		add_filter( 'gettext', $filter, 10, 3 );

		$strings = $this->view_strings_printed( $this->installed_plugin() );

		remove_filter( 'gettext', $filter, 10 );

		$this->assertSame( 'Diaporama en pause', $strings['pause'] ?? null );
		// The placeholder survives for view.js to fill.
		$this->assertStringContainsString( '%s', $strings['goTo'] ?? '' );
	}

	/**
	 * @return void
	 */
	public function test_the_view_strings_cannot_close_the_script_element(): void {
		$filter = static function ( $translation, $text, $domain ) {
			return 'glidepress-slider' === $domain && 'Slider' === $text
				? '</script><script>alert(1)</script>'
				: $translation;
		};
		add_filter( 'gettext', $filter, 10, 3 );

		$handle = generate_block_asset_handle( 'glidepress/slider', 'viewScript' );
		wp_scripts()->add_data( $handle, 'before', [] );
		$this->installed_plugin()->localize_view_script();

		remove_filter( 'gettext', $filter, 10 );

		$this->assertStringNotContainsString(
			'</script>',
			implode( '', (array) wp_scripts()->get_data( $handle, 'before' ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_init_prints_the_view_strings_on_the_frontend(): void {
		$plugin = $this->installed_plugin();
		$plugin->init();

		$this->assertSame(
			10,
			has_action( 'wp_enqueue_scripts', [ $plugin, 'localize_view_script' ] )
		);
	}

	/**
	 * Proves the directory is genuinely consulted rather than the block names
	 * being hard-coded — the same mechanism the guard below relies on.
	 *
	 * @return void
	 */
	public function test_blocks_are_registered_from_the_directory_it_is_given(): void {
		$base = $this->make_plugin_dir();

		$this->write_plugin_file(
			$base,
			'build/blocks/slider/block.json',
			(string) wp_json_encode(
				[
					'apiVersion' => 3,
					'name'       => 'glidepress-fixture/slider',
					'title'      => 'Fixture slider',
					'category'   => 'media',
				]
			)
		);

		$this->registered_blocks[] = 'glidepress-fixture/slider';

		( new Plugin( $base ) )->register_blocks();

		$this->assertTrue(
			WP_Block_Type_Registry::get_instance()->is_registered( 'glidepress-fixture/slider' )
		);
	}

	/**
	 * A git clone without a build is the common case for a contributor, and it
	 * must not fatal — the admin notice is what tells them what to do.
	 *
	 * @return void
	 */
	public function test_registration_skips_a_directory_with_no_build(): void {
		$before = count( WP_Block_Type_Registry::get_instance()->get_all_registered() );

		( new Plugin( $this->make_plugin_dir() ) )->register_blocks();

		$this->assertCount(
			$before,
			WP_Block_Type_Registry::get_instance()->get_all_registered()
		);
	}

	/*
	 * ---------------------------------------------------------------------
	 * inherit_group_padding()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * Build a theme.json data object for one layer.
	 *
	 * @param array $styles The `styles` section.
	 * @return WP_Theme_JSON_Data Data object carrying those styles.
	 */
	private function theme_json( array $styles ): WP_Theme_JSON_Data {
		return new WP_Theme_JSON_Data(
			[
				'version' => WP_Theme_JSON::LATEST_SCHEMA,
				'styles'  => $styles,
			],
			'theme'
		);
	}

	/**
	 * Padding shaped the way theme.json declares it.
	 *
	 * @return array<string, string> Longhand padding values.
	 */
	private function padding(): array {
		return [
			'top'    => '2rem',
			'right'  => '1rem',
			'bottom' => '2rem',
			'left'   => '1rem',
		];
	}

	/**
	 * @return void
	 */
	public function test_slide_inherits_the_group_padding(): void {
		$result = $this->installed_plugin()->inherit_group_padding(
			$this->theme_json(
				[ 'blocks' => [ 'core/group' => [ 'spacing' => [ 'padding' => $this->padding() ] ] ] ]
			)
		);

		$data = $result->get_data();

		$this->assertSame(
			$this->padding(),
			$data['styles']['blocks']['glidepress/slide']['spacing']['padding'] ?? null
		);
	}

	/**
	 * The padding is copied, not moved.
	 *
	 * @return void
	 */
	public function test_the_group_keeps_its_own_padding(): void {
		$result = $this->installed_plugin()->inherit_group_padding(
			$this->theme_json(
				[ 'blocks' => [ 'core/group' => [ 'spacing' => [ 'padding' => $this->padding() ] ] ] ]
			)
		);

		$data = $result->get_data();

		$this->assertSame(
			$this->padding(),
			$data['styles']['blocks']['core/group']['spacing']['padding'] ?? null
		);
	}

	/**
	 * An explicit value is a decision, and a default must not overrule one.
	 *
	 * @return void
	 */
	public function test_an_explicit_slide_padding_wins(): void {
		$explicit = [
			'top'    => '0',
			'right'  => '0',
			'bottom' => '0',
			'left'   => '0',
		];

		$result = $this->installed_plugin()->inherit_group_padding(
			$this->theme_json(
				[
					'blocks' => [
						'core/group'       => [ 'spacing' => [ 'padding' => $this->padding() ] ],
						'glidepress/slide' => [ 'spacing' => [ 'padding' => $explicit ] ],
					],
				]
			)
		);

		$data = $result->get_data();

		$this->assertSame(
			$explicit,
			$data['styles']['blocks']['glidepress/slide']['spacing']['padding'] ?? null
		);
	}

	/**
	 * A theme that sets no Group padding wants no padding, not the Slide's own
	 * idea of some.
	 *
	 * @return void
	 */
	public function test_nothing_is_invented_when_the_group_has_no_padding(): void {
		$result = $this->installed_plugin()->inherit_group_padding(
			$this->theme_json( [ 'blocks' => [ 'core/group' => [ 'color' => [ 'background' => '#fff' ] ] ] ] )
		);

		$data = $result->get_data();

		$this->assertArrayNotHasKey( 'glidepress/slide', $data['styles']['blocks'] ?? [] );
	}

	/**
	 * Both no-op paths return the object rather than falling off the end. A
	 * filter on `wp_theme_json_data_theme` that returned null would take the
	 * whole site's styles down with it.
	 *
	 * @return void
	 */
	public function test_the_filter_always_returns_a_theme_json_data_object(): void {
		$plugin = $this->installed_plugin();

		$empty = $this->theme_json( [] );
		$this->assertInstanceOf( WP_Theme_JSON_Data::class, $plugin->inherit_group_padding( $empty ) );

		$already_padded = $this->theme_json(
			[
				'blocks' => [
					'core/group'       => [ 'spacing' => [ 'padding' => $this->padding() ] ],
					'glidepress/slide' => [ 'spacing' => [ 'padding' => $this->padding() ] ],
				],
			]
		);
		$this->assertInstanceOf(
			WP_Theme_JSON_Data::class,
			$plugin->inherit_group_padding( $already_padded )
		);
	}

	/**
	 * The update merges into the layer; it does not replace it.
	 *
	 * @return void
	 */
	public function test_unrelated_styles_survive_the_update(): void {
		$result = $this->installed_plugin()->inherit_group_padding(
			$this->theme_json(
				[
					'blocks' => [
						'core/group'     => [ 'spacing' => [ 'padding' => $this->padding() ] ],
						'core/paragraph' => [ 'typography' => [ 'fontSize' => '18px' ] ],
					],
				]
			)
		);

		$data = $result->get_data();

		$this->assertSame(
			'18px',
			$data['styles']['blocks']['core/paragraph']['typography']['fontSize'] ?? null
		);
	}

	/*
	 * ---------------------------------------------------------------------
	 * enqueue_legacy_support()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * @return void
	 */
	public function test_legacy_script_is_enqueued_from_the_built_plugin(): void {
		$this->installed_plugin()->enqueue_legacy_support();

		$this->assertTrue( wp_script_is( 'glidepress-slider-legacy', 'enqueued' ) );
		$this->assertSame(
			'glidepress-slider',
			wp_scripts()->registered['glidepress-slider-legacy']->textdomain ?? null
		);
	}

	/**
	 * @return void
	 */
	public function test_legacy_script_is_skipped_when_its_asset_file_is_missing(): void {
		// wp_scripts() is global and survives between tests, so the assertion
		// below is only about this call if the handle starts out absent.
		wp_deregister_script( 'glidepress-slider-legacy' );

		( new Plugin( $this->make_plugin_dir() ) )->enqueue_legacy_support();

		$this->assertFalse( wp_script_is( 'glidepress-slider-legacy', 'registered' ) );
	}

	/*
	 * ---------------------------------------------------------------------
	 * enqueue_preview_data()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * Whatever the editor would read out of `window.glidepressSliderPreview`.
	 *
	 * Decoded rather than matched as a string: `wp_json_encode()` escapes the
	 * slashes in every URL, so asserting on the raw script would mean writing
	 * every expected path in a form no other part of the codebase uses.
	 *
	 * @param  Plugin $plugin Plugin to run.
	 * @return array Decoded preview descriptor, or [] if none was published.
	 */
	private function preview_data( Plugin $plugin ): array {
		$handle = generate_block_asset_handle( 'glidepress/slider', 'editorScript' );

		// wp_scripts() is global and survives between tests, and inline script
		// data accumulates rather than replacing. Clearing it first is what
		// makes the assertions below about this call rather than every call
		// the file has made so far.
		wp_scripts()->add_data( $handle, 'before', [] );

		$plugin->enqueue_preview_data();

		$before = wp_scripts()->get_data( $handle, 'before' );
		$script = implode( "\n", is_array( $before ) ? $before : [] );

		// Sliced brace to brace rather than split on the trailing semicolon:
		// the payload carries the global stylesheet inline, and that CSS is
		// full of semicolons long before the statement's own.
		$start = strpos( $script, '{' );
		$end   = strrpos( $script, '}' );

		if ( false === $start || false === $end ) {
			return [];
		}

		return json_decode( substr( $script, $start, $end - $start + 1 ), true ) ?? [];
	}

	/**
	 * The `href` entries of a preview descriptor, in order.
	 *
	 * @param  array $data From {@see preview_data()}.
	 * @return string[] Stylesheet URLs.
	 */
	private function preview_style_hrefs( array $data ): array {
		return array_values(
			array_filter(
				array_map(
					static function ( $style ) {
						return $style['href'] ?? null;
					},
					$data['styles'] ?? []
				)
			)
		);
	}

	/**
	 * Index of the first stylesheet URL containing a fragment.
	 *
	 * @param  array  $data     From {@see preview_data()}.
	 * @param  string $fragment Substring to find.
	 * @return int Position, or -1 when absent.
	 */
	private function preview_style_position( array $data, string $fragment ): int {
		foreach ( $this->preview_style_hrefs( $data ) as $index => $href ) {
			if ( false !== strpos( $href, $fragment ) ) {
				return $index;
			}
		}

		return -1;
	}

	/**
	 * @return void
	 */
	public function test_preview_data_versions_the_built_files(): void {
		// Unversioned, the browser serves the runtime and styles it cached before a rebuild.
		$data = $this->preview_data( $this->installed_plugin() );

		$this->assertMatchesRegularExpression( '/view\.js\?ver=\d+$/', $data['view'] ?? '' );

		$block = $this->preview_style_hrefs( $data )[ $this->preview_style_position( $data, 'build/blocks/slider/style-index.css' ) ] ?? '';
		$this->assertMatchesRegularExpression( '/style-index\.css\?ver=\d+$/', $block );
	}

	/**
	 * @return void
	 */
	public function test_preview_data_carries_the_view_strings(): void {
		// The frame runs view.js without the frontend's inline strings.
		$plugin = $this->installed_plugin();

		$this->assertSame( $plugin->view_strings(), $this->preview_data( $plugin )['strings'] ?? null );
	}

	/**
	 * @return void
	 */
	public function test_preview_data_publishes_the_frontend_runtime_and_styles(): void {
		$data = $this->preview_data( $this->installed_plugin() );

		// The preview renders the block through the real frontend runtime, so
		// what it needs is the built view script -- not the editor bundle.
		$this->assertStringContainsString(
			'build/blocks/slider/view.js',
			$data['view'] ?? ''
		);

		$this->assertGreaterThan(
			-1,
			$this->preview_style_position( $data, 'build/blocks/slider/style-index.css' )
		);

		// The slide stylesheet too: slides carry the theme's Group padding and
		// their own box sizing, and a preview without it reports slide widths
		// the published page never uses.
		$this->assertGreaterThan(
			-1,
			$this->preview_style_position( $data, 'build/blocks/slide/style-index.css' )
		);
	}

	/*
	 * ---------------------------------------------------------------------
	 * Thumbnail strip stylesheet
	 * ---------------------------------------------------------------------
	 */

	/**
	 * Serialized slider markup, rendered through the plugin's own filters.
	 *
	 * @param array $attrs Slider attributes.
	 * @return void
	 */
	private function render_slider( array $attrs ): void {
		do_blocks(
			sprintf(
				'<!-- wp:glidepress/slider %s --><div class="wp-block-glidepress-slider glidepress-slider"><div class="swiper-slide"></div></div><!-- /wp:glidepress/slider -->',
				wp_json_encode( (object) $attrs )
			)
		);
	}

	/**
	 * @return void
	 */
	public function test_the_thumbnails_style_is_registered_with_its_rtl_build(): void {
		$this->installed_plugin()->register_optional_styles();

		$this->assertTrue( wp_style_is( Plugin::THUMBNAILS_STYLE, 'registered' ) );
		$this->assertSame( 'replace', wp_styles()->get_data( Plugin::THUMBNAILS_STYLE, 'rtl' ) );
		$this->assertStringContainsString(
			'build/blocks/slider/thumbnails.css',
			wp_styles()->registered[ Plugin::THUMBNAILS_STYLE ]->src
		);
	}

	/**
	 * @return void
	 */
	public function test_the_thumbnails_style_loads_only_for_a_slider_that_uses_it(): void {
		$plugin = $this->installed_plugin();
		$plugin->register_optional_styles();
		add_filter( 'render_block_glidepress/slider', [ $plugin, 'enqueue_optional_styles' ], 10, 2 );

		$this->render_slider( [] );
		$this->assertFalse( wp_style_is( Plugin::THUMBNAILS_STYLE, 'enqueued' ) );

		$this->render_slider( [ 'thumbnails' => true ] );
		$this->assertTrue( wp_style_is( Plugin::THUMBNAILS_STYLE, 'enqueued' ) );

		wp_dequeue_style( Plugin::THUMBNAILS_STYLE );
	}

	/**
	 * @return void
	 */
	public function test_a_slider_left_out_of_the_page_loads_no_optional_style(): void {
		$plugin = $this->installed_plugin();
		$plugin->register_optional_styles();

		$this->assertSame( '', $plugin->enqueue_optional_styles( '', [ 'attrs' => [ 'thumbnails' => true ] ] ) );
		$this->assertFalse( wp_style_is( Plugin::THUMBNAILS_STYLE, 'enqueued' ) );
	}

	/**
	 * @return void
	 */
	public function test_the_optional_styles_follow_the_filtered_config(): void {
		remove_all_filters( 'render_block_glidepress/slider' );
		( new \GlidePressSlider\Render() )->init();
		$plugin = $this->installed_plugin();
		$plugin->register_optional_styles();
		add_filter( 'render_block_glidepress/slider', [ $plugin, 'enqueue_optional_styles' ], 15, 2 );

		$slider  = static function ( array $attrs, string $config ): string {
			return sprintf( '<!-- wp:glidepress/slider %s -->', wp_json_encode( (object) $attrs ) )
				. '<div class="wp-block-glidepress-slider glidepress-slider" data-swiper-config="' . esc_attr( $config ) . '"><div class="swiper-slide"></div></div>'
				. '<!-- /wp:glidepress/slider -->';
		};
		$turn_on = static function ( array $config ): array {
			return array_merge(
				$config,
				[
					'thumbnails' => true,
					'effect'     => 'fade',
				]
			);
		};

		add_filter( 'glidepress_slider_config', $turn_on );
		do_blocks( $slider( [], '{"effect":"slide"}' ) );
		remove_filter( 'glidepress_slider_config', $turn_on );

		$this->assertTrue( wp_style_is( Plugin::THUMBNAILS_STYLE, 'enqueued' ) );
		$this->assertTrue( wp_style_is( Plugin::EFFECTS_STYLE, 'enqueued' ) );
		wp_dequeue_style( Plugin::THUMBNAILS_STYLE );
		wp_dequeue_style( Plugin::EFFECTS_STYLE );

		// And one the filter turns off loads nothing for it.
		$turn_off = static function ( array $config ): array {
			unset( $config['thumbnails'] );
			return $config;
		};
		add_filter( 'glidepress_slider_config', $turn_off );
		do_blocks( $slider( [ 'thumbnails' => true ], '{"effect":"slide","thumbnails":true}' ) );
		remove_filter( 'glidepress_slider_config', $turn_off );

		$this->assertFalse( wp_style_is( Plugin::THUMBNAILS_STYLE, 'enqueued' ) );
	}

	/**
	 * @return void
	 */
	public function test_the_effects_style_loads_only_for_a_non_slide_effect(): void {
		$plugin = $this->installed_plugin();
		$plugin->register_optional_styles();
		add_filter( 'render_block_glidepress/slider', [ $plugin, 'enqueue_optional_styles' ], 10, 2 );
		add_filter( 'render_block_jw/slider', [ $plugin, 'enqueue_optional_styles' ], 10, 2 );

		$this->assertTrue( wp_style_is( Plugin::EFFECTS_STYLE, 'registered' ) );

		$this->render_slider( [] );
		$this->render_slider( [ 'effect' => 'slide' ] );
		$this->assertFalse( wp_style_is( Plugin::EFFECTS_STYLE, 'enqueued' ) );

		$this->render_slider( [ 'effect' => 'fade' ] );
		$this->assertTrue( wp_style_is( Plugin::EFFECTS_STYLE, 'enqueued' ) );
		wp_dequeue_style( Plugin::EFFECTS_STYLE );

		// A 1.x slider still saved as jw/slider names its effect differently.
		do_blocks( '<!-- wp:jw/slider {"transitionEffect":"flip"} --><div></div><!-- /wp:jw/slider -->' );
		$this->assertTrue( wp_style_is( Plugin::EFFECTS_STYLE, 'enqueued' ) );
		wp_dequeue_style( Plugin::EFFECTS_STYLE );
	}

	/**
	 * Which of the script-drawn controls' sheets a slider's config asks for.
	 *
	 * @return array<string, array{0: string, 1: bool, 2: bool, 3: bool}> Config, then whether the
	 *                                                                    pagination, pause button
	 *                                                                    and countdown sheets load.
	 */
	public function provide_control_configs(): array {
		return [
			'bullets, no autoplay'      => [ '{"paginationType":"bullets"}', false, false, false ],
			'fraction'                  => [ '{"paginationType":"fraction"}', true, false, false ],
			'progress bar'              => [ '{"paginationType":"progressbar"}', true, false, false ],
			'autoplay, button default'  => [ '{"autoplay":{"delay":3000}}', false, true, false ],
			'autoplay, button off'      => [ '{"autoplay":{"delay":3000,"showPauseButton":false}}', false, false, false ],
			'autoplay, countdown'       => [ '{"autoplay":{"delay":3000,"countdown":true}}', false, true, true ],
			'ticker, no autoplay saved' => [ '{"marquee":{"speed":4000}}', false, true, false ],
			'ticker, button off'        => [ '{"marquee":{"speed":4000},"autoplay":{"showPauseButton":false}}', false, false, false ],
			'ticker, countdown'         => [ '{"marquee":{"speed":4000},"autoplay":{"countdown":true}}', false, true, false ],
		];
	}

	/**
	 * @dataProvider provide_control_configs
	 *
	 * @param string $config     The saved data-swiper-config.
	 * @param bool   $pagination Whether the pagination sheet should load.
	 * @param bool   $pause      Whether the pause button sheet should load.
	 * @param bool   $countdown  Whether the countdown sheet should load.
	 * @return void
	 */
	public function test_the_control_styles_load_only_where_the_script_draws_them( string $config, bool $pagination, bool $pause, bool $countdown ): void {
		$plugin = $this->installed_plugin();
		$plugin->register_optional_styles();
		add_filter( 'render_block_glidepress/slider', [ $plugin, 'enqueue_optional_styles' ], 10, 2 );

		do_blocks(
			'<!-- wp:glidepress/slider --><div class="wp-block-glidepress-slider glidepress-slider" data-swiper-config="'
			. esc_attr( $config ) . '"><div class="swiper-slide"></div></div><!-- /wp:glidepress/slider -->'
		);

		$this->assertSame( $pagination, wp_style_is( Plugin::PAGINATION_STYLE, 'enqueued' ) );
		$this->assertSame( $pause, wp_style_is( Plugin::PAUSE_BUTTON_STYLE, 'enqueued' ) );
		$this->assertSame( $countdown, wp_style_is( Plugin::COUNTDOWN_STYLE, 'enqueued' ) );
		wp_dequeue_style( Plugin::PAGINATION_STYLE );
		wp_dequeue_style( Plugin::PAUSE_BUTTON_STYLE );
		wp_dequeue_style( Plugin::COUNTDOWN_STYLE );
	}

	/**
	 * @return void
	 */
	public function test_preview_data_starts_with_core_block_styles(): void {
		// Slides hold any core block; without these, a button or columns preview unstyled.
		$data = $this->preview_data( $this->installed_plugin() );

		$this->assertSame( 0, $this->preview_style_position( $data, 'css/dist/block-library/style' ) );
	}

	/**
	 * @return void
	 */
	public function test_preview_data_carries_the_optional_styles(): void {
		$data = $this->preview_data( $this->installed_plugin() );

		$this->assertGreaterThan(
			$this->preview_style_position( $data, 'build/blocks/slider/style-index.css' ),
			$this->preview_style_position( $data, 'build/blocks/slider/thumbnails.css' )
		);
		$this->assertGreaterThan(
			$this->preview_style_position( $data, 'build/blocks/slider/style-index.css' ),
			$this->preview_style_position( $data, 'build/blocks/slider/effects.css' )
		);
	}

	/**
	 * @return void
	 */
	public function test_preview_styles_are_ordered_as_the_frontend_loads_them(): void {
		$data = $this->preview_data( $this->installed_plugin() );

		$theme = $this->preview_style_position( $data, basename( get_stylesheet_uri() ) );
		$block = $this->preview_style_position( $data, 'build/blocks/slider/style-index.css' );

		// Block styles win on the frontend because they load last. Emitting
		// them before the theme's stylesheet would let a theme rule override
		// the slider in the preview and nowhere else -- a difference that
		// would show up as "the preview lies" rather than as a CSS ordering
		// bug.
		$this->assertGreaterThan( -1, $theme );
		$this->assertLessThan(
			$block,
			$theme,
			'The theme stylesheet should be listed before the block styles.'
		);
	}

	/**
	 * @return void
	 */
	public function test_preview_data_reports_no_runtime_without_a_build(): void {
		// A source checkout with no build/: the editor has to be able to tell
		// this apart from a working install, or the preview is a blank frame
		// with no explanation. The key is still published, with an empty
		// value, which is what edit.js keys its "run npm run build" message
		// off — an absent key would be indistinguishable from an old plugin
		// version that never published one.
		$data = $this->preview_data( new Plugin( $this->make_plugin_dir() ) );

		$this->assertArrayHasKey( 'view', $data );
		$this->assertSame( '', $data['view'] );

		// And no block stylesheets are claimed either, since none exist to
		// load; a preview pointed at 404s would render unstyled and look like
		// a CSS bug rather than a missing build.
		$this->assertSame(
			-1,
			$this->preview_style_position( $data, 'style-index.css' )
		);
	}

	/*
	 * ---------------------------------------------------------------------
	 * render_missing_build_notice()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * Render the notice and return what it printed.
	 *
	 * @param Plugin $plugin Instance to render from.
	 * @param string $screen Admin screen to render on.
	 * @return string Captured output.
	 */
	private function capture_notice( Plugin $plugin, string $screen = 'plugins' ): string {
		if ( ! function_exists( 'set_current_screen' ) ) {
			require_once ABSPATH . 'wp-admin/includes/class-wp-screen.php';
			require_once ABSPATH . 'wp-admin/includes/screen.php';
		}

		set_current_screen( $screen );
		ob_start();
		$plugin->render_missing_build_notice();
		$output = (string) ob_get_clean();
		set_current_screen( 'front' );

		return $output;
	}

	/**
	 * @return void
	 */
	public function test_the_missing_build_notice_names_the_command_to_run(): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );

		$output = $this->capture_notice( new Plugin( $this->make_plugin_dir() ) );

		$this->assertStringContainsString( 'notice-error', $output );
		$this->assertStringContainsString( 'npm run build', $output );
	}

	/**
	 * @return void
	 */
	public function test_the_missing_build_notice_stays_off_other_admin_screens(): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );

		$this->assertSame( '', $this->capture_notice( new Plugin( $this->make_plugin_dir() ), 'dashboard' ) );
		$this->assertSame( '', $this->capture_notice( new Plugin( $this->make_plugin_dir() ), 'post' ) );
	}

	/**
	 * @return void
	 */
	public function test_no_notice_when_the_build_is_present(): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'administrator' ] ) );

		$this->assertSame( '', $this->capture_notice( $this->installed_plugin() ) );
	}

	/**
	 * A subscriber can do nothing about a missing build, so telling them is
	 * noise at best and a hint about the install at worst.
	 *
	 * @return void
	 */
	public function test_no_notice_for_a_user_who_cannot_manage_plugins(): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'subscriber' ] ) );

		$this->assertSame( '', $this->capture_notice( new Plugin( $this->make_plugin_dir() ) ) );
	}
}
