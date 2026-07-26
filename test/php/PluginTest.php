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
			has_action( 'init', [ $plugin, 'load_textdomain' ] ),
			'Translations are never loaded.'
		);
		$this->assertNotFalse(
			has_action( 'enqueue_block_editor_assets', [ $plugin, 'enqueue_legacy_support' ] ),
			'1.x content would show as unrecognised blocks.'
		);
		$this->assertNotFalse(
			has_action( 'admin_notices', [ $plugin, 'render_missing_build_notice' ] ),
			'An unbuilt checkout would fail silently.'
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
	public function test_registration_points_every_block_script_at_the_bundled_translations(): void {
		$registry = WP_Block_Type_Registry::get_instance();
		$scripts  = wp_scripts();
		$checked  = 0;

		foreach ( [ 'glidepress/slider', 'glidepress/slide' ] as $name ) {
			$block = $registry->get_registered( $name );

			$handles = array_merge(
				(array) $block->editor_script_handles,
				(array) $block->view_script_handles
			);

			foreach ( $handles as $handle ) {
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
	 * render_missing_build_notice()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * Render the notice and return what it printed.
	 *
	 * @param Plugin $plugin Instance to render from.
	 * @return string Captured output.
	 */
	private function capture_notice( Plugin $plugin ): string {
		ob_start();
		$plugin->render_missing_build_notice();

		return (string) ob_get_clean();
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

	/*
	 * ---------------------------------------------------------------------
	 * load_textdomain()
	 * ---------------------------------------------------------------------
	 */

	/**
	 * `load_plugin_textdomain()` resolves its third argument against
	 * WP_PLUGIN_DIR, so the path has to be relative to that: an absolute one
	 * produces a nonsense path and finds no translations, without complaining.
	 *
	 * The registry keeps that resolved path to itself, and it is the only place
	 * the result is observable — WordPress 7.0 no longer fires `plugin_locale`
	 * here, and this plugin ships no compiled .mo to detect by loading.
	 *
	 * @return void
	 */
	public function test_textdomain_resolves_to_the_plugins_own_languages_directory(): void {
		$this->installed_plugin()->load_textdomain();

		$custom_paths = new ReflectionProperty( WP_Textdomain_Registry::class, 'custom_paths' );
		$custom_paths->setAccessible( true );

		$paths = $custom_paths->getValue( $GLOBALS['wp_textdomain_registry'] );

		$this->assertSame(
			untrailingslashit( GLIDEPRESS_SLIDER_PATH . 'languages' ),
			$paths['glidepress-slider'] ?? null
		);
	}
}
