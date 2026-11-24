<?php
/**
 * Integration tests for block pattern registration.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Patterns;

/**
 * @covers \GlidePressSlider\Patterns
 */
class PatternsTest extends WP_UnitTestCase {

	use TempPluginDir;

	/**
	 * Every pattern the plugin ships.
	 *
	 * @var string[]
	 */
	private const SLUGS = [
		'glidepress/hero',
		'glidepress/testimonials',
		'glidepress/logos',
		'glidepress/showcase',
		'glidepress/cards',
	];

	/**
	 * Put the registry back the way the running plugin left it.
	 *
	 * Several tests below register from a directory of their own, so the state
	 * is rebuilt after each one rather than depending on execution order.
	 *
	 * @return void
	 */
	public function tear_down(): void {
		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( $registry->get_all_registered() as $pattern ) {
			if ( str_starts_with( $pattern['name'], 'glidepress/' ) ) {
				$registry->unregister( $pattern['name'] );
			}
		}

		( new Patterns() )->register();

		$this->remove_plugin_dirs();

		parent::tear_down();
	}

	/**
	 * Unregister the plugin's patterns so a test can observe what registers.
	 *
	 * @return void
	 */
	private function clear_patterns(): void {
		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			if ( $registry->is_registered( $slug ) ) {
				$registry->unregister( $slug );
			}
		}
	}

	/**
	 * Collect every block name in a tree, at any depth.
	 *
	 * @param array $blocks Parsed blocks.
	 * @return string[] Block names, including nested ones.
	 */
	private function block_names( array $blocks ): array {
		$names = [];

		foreach ( $blocks as $block ) {
			if ( ! empty( $block['blockName'] ) ) {
				$names[] = $block['blockName'];
			}

			if ( ! empty( $block['innerBlocks'] ) ) {
				$names = array_merge( $names, $this->block_names( $block['innerBlocks'] ) );
			}
		}

		return $names;
	}

	/*
	 * ---------------------------------------------------------------------
	 * What the running plugin registered
	 * ---------------------------------------------------------------------
	 */

	/**
	 * @return void
	 */
	public function test_every_shipped_pattern_is_registered(): void {
		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			$this->assertTrue( $registry->is_registered( $slug ), $slug . ' is missing.' );
		}
	}

	/**
	 * A pattern file that nobody added to `definitions()` is generated, shipped
	 * and never seen. Nothing else would notice.
	 *
	 * @return void
	 */
	public function test_no_pattern_file_goes_unregistered(): void {
		$files = glob( GLIDEPRESS_SLIDER_PATH . 'patterns/*.php' );

		$this->assertNotEmpty( $files );
		$this->assertCount( count( self::SLUGS ), $files );

		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( $files as $file ) {
			// The generator names each file after its slug's second segment.
			$slug = 'glidepress/' . basename( $file, '.php' );

			$this->assertTrue( $registry->is_registered( $slug ), $file . ' registers nothing.' );
		}
	}

	/**
	 * @return void
	 */
	public function test_patterns_are_grouped_under_the_plugins_category(): void {
		$categories = WP_Block_Pattern_Categories_Registry::get_instance();

		$this->assertTrue( $categories->is_registered( 'glidepress' ) );
		$this->assertNotEmpty( $categories->get_registered( 'glidepress' )['label'] );

		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			$this->assertContains(
				'glidepress',
				$registry->get_registered( $slug )['categories'],
				$slug . ' is not in the GlidePress category.'
			);
		}
	}

	/**
	 * The inserter shows the title and the description; an untitled pattern is
	 * an unusable one.
	 *
	 * @return void
	 */
	public function test_every_pattern_is_described(): void {
		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			$pattern = $registry->get_registered( $slug );

			$this->assertNotEmpty( $pattern['title'], $slug . ' has no title.' );
			$this->assertNotEmpty( $pattern['description'], $slug . ' has no description.' );
			$this->assertNotEmpty( $pattern['keywords'], $slug . ' has no keywords.' );
		}
	}

	/**
	 * The editor silently drops a pattern's unrecognised blocks on insert, so
	 * the blocks have to be registered by the time the patterns are. Asserting
	 * the relative priority rather than the literal 11 states the requirement
	 * instead of restating the code.
	 *
	 * @return void
	 */
	public function test_patterns_register_after_the_blocks_they_contain(): void {
		$plugin   = new GlidePressSlider\Plugin();
		$patterns = new Patterns();

		$plugin->init();
		$patterns->init();

		$blocks_at   = has_action( 'init', [ $plugin, 'register_blocks' ] );
		$patterns_at = has_action( 'init', [ $patterns, 'register' ] );

		$this->assertIsInt( $blocks_at );
		$this->assertIsInt( $patterns_at );
		$this->assertLessThan(
			$patterns_at,
			$blocks_at,
			'Patterns would register before the blocks they reference.'
		);
	}

	/**
	 * Guards the generated markup against referring to a block that no longer
	 * exists — a rename on either side, or a core block that went away.
	 *
	 * @return void
	 */
	public function test_every_block_a_pattern_uses_is_registered(): void {
		$patterns = WP_Block_Patterns_Registry::get_instance();
		$blocks   = WP_Block_Type_Registry::get_instance();
		$checked  = 0;

		foreach ( self::SLUGS as $slug ) {
			$names = $this->block_names( parse_blocks( $patterns->get_registered( $slug )['content'] ) );

			$this->assertNotEmpty( $names, $slug . ' contains no blocks.' );

			foreach ( $names as $name ) {
				$this->assertTrue(
					$blocks->is_registered( $name ),
					sprintf( '%s uses unregistered block %s.', $slug, $name )
				);
				++$checked;
			}
		}

		$this->assertGreaterThan( 0, $checked );
	}

	/**
	 * Each one is a slider pattern, so each one has to contain a slider.
	 *
	 * @return void
	 */
	public function test_every_pattern_contains_a_slider_with_slides(): void {
		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			$names = $this->block_names( parse_blocks( $registry->get_registered( $slug )['content'] ) );

			$this->assertContains( 'glidepress/slider', $names, $slug . ' has no slider.' );
			$this->assertContains( 'glidepress/slide', $names, $slug . ' has no slides.' );
		}
	}

	/**
	 * `slug` is the key this class uses to name a pattern; WordPress calls that
	 * `name` and would carry a stray `slug` property through to the inserter.
	 *
	 * @return void
	 */
	public function test_the_slug_is_used_as_the_name_and_not_passed_through(): void {
		$pattern = WP_Block_Patterns_Registry::get_instance()->get_registered( 'glidepress/hero' );

		$this->assertSame( 'glidepress/hero', $pattern['name'] );
		$this->assertArrayNotHasKey( 'slug', $pattern );
	}

	/*
	 * ---------------------------------------------------------------------
	 * Registering from a directory of the test's own
	 * ---------------------------------------------------------------------
	 */

	/**
	 * A source checkout has no patterns/ directory at all. Registering a
	 * pattern with empty content is a `_doing_it_wrong()` notice on every admin
	 * page load, so the skip has to happen before that.
	 *
	 * @return void
	 */
	public function test_nothing_is_registered_when_the_markup_is_missing(): void {
		$this->clear_patterns();

		( new Patterns( $this->make_plugin_dir() ) )->register();

		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			$this->assertFalse( $registry->is_registered( $slug ), $slug . ' registered from nothing.' );
		}
	}

	/**
	 * The skip is per file: one pattern failing to generate must not take the
	 * other four with it.
	 *
	 * @return void
	 */
	public function test_an_empty_markup_file_is_skipped_and_the_others_still_register(): void {
		$base = $this->make_plugin_dir();

		// Present, readable, and outputs nothing — a generator run that failed
		// part way rather than a file that was never written.
		$this->write_plugin_file( $base, 'patterns/hero.php', "<?php\n// Nothing here.\n" );
		$this->write_plugin_file(
			$base,
			'patterns/logos.php',
			"<?php\n?>\n<!-- wp:paragraph --><p>Logos</p><!-- /wp:paragraph -->\n"
		);

		$this->clear_patterns();

		( new Patterns( $base ) )->register();

		$registry = WP_Block_Patterns_Registry::get_instance();

		$this->assertFalse( $registry->is_registered( 'glidepress/hero' ) );
		$this->assertTrue( $registry->is_registered( 'glidepress/logos' ) );
		$this->assertStringContainsString(
			'<p>Logos</p>',
			$registry->get_registered( 'glidepress/logos' )['content'],
			'The markup did not come from the directory the instance was given.'
		);
	}

	/**
	 * The markup files are PHP, and they call esc_html__() for their copy, so
	 * what is registered is the output of running them rather than their text.
	 *
	 * @return void
	 */
	public function test_markup_is_the_output_of_the_file_not_its_source(): void {
		$content = WP_Block_Patterns_Registry::get_instance()
			->get_registered( 'glidepress/hero' )['content'];

		$this->assertStringNotContainsString( '<?php', $content );
		$this->assertStringNotContainsString( 'esc_html__', $content );
		$this->assertStringStartsWith( '<!-- wp:glidepress/slider', $content );
	}

	/**
	 * @return void
	 */
	public function test_every_pattern_is_offered_from_a_slider_block(): void {
		$registry = WP_Block_Patterns_Registry::get_instance();

		foreach ( self::SLUGS as $slug ) {
			$this->assertSame(
				[ 'glidepress/slider' ],
				$registry->get_registered( $slug )['blockTypes'] ?? null,
				$slug
			);
		}
	}
}
