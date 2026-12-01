<?php
/**
 * Integration tests for the first slider's background preload.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Preload;
use GlidePressSlider\Render;

/**
 * @covers \GlidePressSlider\Preload
 */
class PreloadTest extends WP_UnitTestCase {

	/**
	 * Swap the installed instance for a fresh one.
	 *
	 * The installed one claims the first slider of the whole PHPUnit process and
	 * then never again; WP_UnitTestCase restores the hooks after each test.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();

		remove_all_filters( 'render_block_data' );
		remove_all_filters( 'render_block_glidepress/slider' );
		remove_all_filters( 'glidepress_slider_preload_image' );

		( new Preload() )->init();
	}

	/**
	 * Serialized slide markup.
	 *
	 * @param array  $attrs Slide attributes.
	 * @param string $inner Inner block markup.
	 * @return string Block markup.
	 */
	private function slide( array $attrs = [], string $inner = '' ): string {
		return sprintf(
			'<!-- wp:glidepress/slide %s --><div class="wp-block-glidepress-slide swiper-slide">%s</div><!-- /wp:glidepress/slide -->',
			wp_json_encode( (object) $attrs ),
			$inner
		);
	}

	/**
	 * Slide attributes for a background image.
	 *
	 * @param string $url   Image URL.
	 * @param array  $extra Further attributes.
	 * @return array Attributes.
	 */
	private function with_background( string $url, array $extra = [] ): array {
		return array_merge(
			[ 'style' => [ 'background' => [ 'backgroundImage' => [ 'url' => $url ] ] ] ],
			$extra
		);
	}

	/**
	 * Serialized slider markup around some slides.
	 *
	 * @param string ...$slides Slide markup.
	 * @return string Block markup.
	 */
	private function slider( string ...$slides ): string {
		return '<!-- wp:glidepress/slider --><div class="wp-block-glidepress-slider glidepress-slider">'
			. '<div class="swiper"><div class="swiper-wrapper">' . implode( '', $slides ) . '</div></div>'
			. '</div><!-- /wp:glidepress/slider -->';
	}

	/**
	 * Every preload link in some markup.
	 *
	 * @param string $html Rendered markup.
	 * @return array<int, array<string, string>> Attributes of each link.
	 */
	private function preloads( string $html ): array {
		$links     = [];
		$processor = new WP_HTML_Tag_Processor( $html );

		while ( $processor->next_tag( 'link' ) ) {
			if ( 'preload' !== $processor->get_attribute( 'rel' ) ) {
				continue;
			}

			$link = [];
			foreach ( [ 'as', 'href', 'fetchpriority', 'media' ] as $name ) {
				$value = $processor->get_attribute( $name );
				if ( is_string( $value ) ) {
					$link[ $name ] = $value;
				}
			}
			$links[] = $link;
		}

		return $links;
	}

	/**
	 * @return void
	 */
	public function test_preloads_the_first_slide_background_ahead_of_the_slider(): void {
		$html = do_blocks(
			$this->slider(
				$this->slide( $this->with_background( 'https://example.org/hero.jpg' ) ),
				$this->slide( $this->with_background( 'https://example.org/second.jpg' ) )
			)
		);

		$this->assertSame(
			[
				[
					'as'            => 'image',
					'href'          => 'https://example.org/hero.jpg',
					'fetchpriority' => 'high',
				],
			],
			$this->preloads( $html )
		);
		$this->assertLessThan( strpos( $html, 'glidepress-slider' ), strpos( $html, '<link' ) );
	}

	/**
	 * @return void
	 */
	public function test_leaves_a_background_drawn_as_an_image_to_the_scanner(): void {
		$id = self::factory()->attachment->create_object(
			[
				'file'           => 'hero.jpg',
				'post_mime_type' => 'image/jpeg',
			]
		);
		$bg = [
			'style' => [
				'background' => [
					'backgroundImage' => [
						'id'  => $id,
						'url' => 'https://example.org/hero.jpg',
					],
				],
			],
		];

		$this->assertSame( [], $this->preloads( do_blocks( $this->slider( $this->slide( $bg ) ) ) ) );
	}

	/**
	 * @return void
	 */
	public function test_only_the_first_slider_on_the_page_is_a_candidate(): void {
		$html = do_blocks(
			$this->slider( $this->slide( $this->with_background( 'https://example.org/one.jpg' ) ) )
			. $this->slider( $this->slide( $this->with_background( 'https://example.org/two.jpg' ) ) )
		);

		$this->assertSame( [ 'https://example.org/one.jpg' ], array_column( $this->preloads( $html ), 'href' ) );
	}

	/**
	 * @return void
	 */
	public function test_skips_a_shuffled_slider_whose_opening_slide_is_unknown(): void {
		$slider = str_replace(
			'<!-- wp:glidepress/slider -->',
			'<!-- wp:glidepress/slider {"randomOrder":true} -->',
			$this->slider( $this->slide( $this->with_background( 'https://example.org/one.jpg' ) ) )
		);

		// It still claims the slot: a slider further down is unlikely to be above the fold.
		$html = do_blocks( $slider . $this->slider( $this->slide( $this->with_background( 'https://example.org/two.jpg' ) ) ) );

		$this->assertSame( [], $this->preloads( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_a_first_slider_without_a_background_claims_the_slot_anyway(): void {
		// The slider below it is unlikely to be above the fold.
		$html = do_blocks(
			$this->slider( $this->slide() )
			. $this->slider( $this->slide( $this->with_background( 'https://example.org/two.jpg' ) ) )
		);

		$this->assertSame( [], $this->preloads( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_an_outer_slider_wins_over_the_one_nested_in_it(): void {
		// The render filter runs inner block first; the claim must not.
		$inner = $this->slider( $this->slide( $this->with_background( 'https://example.org/inner.jpg' ) ) );
		$html  = do_blocks(
			$this->slider( $this->slide( $this->with_background( 'https://example.org/outer.jpg' ), $inner ) )
		);

		$this->assertSame( [ 'https://example.org/outer.jpg' ], array_column( $this->preloads( $html ), 'href' ) );
	}

	/**
	 * @return array<string, array{0: array, 1: string|null}>
	 */
	public function data_visibility(): array {
		return [
			'hidden on mobile'     => [ [ 'hideOnMobile' => true ], '(min-width: 768px)' ],
			'hidden on desktop'    => [ [ 'hideOnDesktop' => true ], '(max-width: 1023px)' ],
			'hidden on tablet'     => [ [ 'hideOnTablet' => true ], '(max-width: 767px), (min-width: 1024px)' ],
			'shown on tablet only' => [
				[
					'hideOnMobile'  => true,
					'hideOnDesktop' => true,
				],
				'(min-width: 768px) and (max-width: 1023px)',
			],
			'hidden everywhere'    => [
				[
					'hideOnMobile'  => true,
					'hideOnTablet'  => true,
					'hideOnDesktop' => true,
				],
				null,
			],
		];
	}

	/**
	 * @dataProvider data_visibility
	 *
	 * @param array       $visibility Slide visibility attributes.
	 * @param string|null $media      Expected media query; null for no link.
	 * @return void
	 */
	public function test_limits_the_preload_to_the_tiers_the_slide_shows_on( array $visibility, ?string $media ): void {
		$html  = do_blocks( $this->slider( $this->slide( $this->with_background( 'https://example.org/hero.jpg', $visibility ) ) ) );
		$links = $this->preloads( $html );

		if ( null === $media ) {
			$this->assertSame( [], $links );
			return;
		}

		$this->assertSame( $media, $links[0]['media'] ?? null );
	}

	/**
	 * @return void
	 */
	public function test_the_filter_can_replace_or_cancel_the_image(): void {
		$markup = $this->slider( $this->slide( $this->with_background( 'https://example.org/hero.jpg' ) ) );

		add_filter(
			'glidepress_slider_preload_image',
			static function (): string {
				return 'https://example.org/hero-small.jpg';
			}
		);
		$this->assertSame( [ 'https://example.org/hero-small.jpg' ], array_column( $this->preloads( do_blocks( $markup ) ), 'href' ) );

		// A fresh instance, since the first render claimed the slot.
		remove_all_filters( 'render_block_data' );
		remove_all_filters( 'render_block_glidepress/slider' );
		( new Preload() )->init();
		add_filter( 'glidepress_slider_preload_image', '__return_empty_string', 20 );

		$this->assertSame( [], $this->preloads( do_blocks( $markup ) ) );
	}

	/**
	 * @return void
	 */
	public function test_drops_a_url_esc_url_rejects(): void {
		$html = do_blocks( $this->slider( $this->slide( $this->with_background( 'javascript:alert(1)' ) ) ) );

		$this->assertSame( [], $this->preloads( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_stays_out_of_admin_renders(): void {
		set_current_screen( 'dashboard' );

		$html = do_blocks( $this->slider( $this->slide( $this->with_background( 'https://example.org/hero.jpg' ) ) ) );

		$this->assertSame( [], $this->preloads( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_is_hooked_by_the_plugin_bootstrap(): void {
		// set_up() removed them; WP_UnitTestCase's backup still holds the originals.
		$hooked = false;
		foreach ( $this->get_hook_backup( 'render_block_data' ) as $callbacks ) {
			foreach ( $callbacks as $callback ) {
				if ( is_array( $callback['function'] ) && $callback['function'][0] instanceof Preload ) {
					$hooked = true;
				}
			}
		}

		$this->assertTrue( $hooked );
	}

	/**
	 * @return void
	 */
	public function test_runs_after_render_so_the_config_filter_still_applies(): void {
		( new Render() )->init();
		add_filter(
			'glidepress_slider_config',
			static function ( array $config ): array {
				$config['speed'] = 900;
				return $config;
			}
		);

		$markup = str_replace(
			'glidepress-slider"',
			'glidepress-slider" data-swiper-config="{&quot;speed&quot;:300}"',
			$this->slider( $this->slide( $this->with_background( 'https://example.org/hero.jpg' ) ) )
		);
		$html   = do_blocks( $markup );

		$this->assertCount( 1, $this->preloads( $html ) );
		$this->assertStringContainsString( '&quot;speed&quot;:900', $html );
	}

	/**
	 * Callbacks registered on a hook before set_up() removed them.
	 *
	 * @param string $hook Hook name.
	 * @return array Callbacks by priority.
	 */
	private function get_hook_backup( string $hook ): array {
		$backup = self::$hooks_saved['wp_filter'][ $hook ] ?? null;

		return $backup instanceof WP_Hook ? $backup->callbacks : [];
	}
}
