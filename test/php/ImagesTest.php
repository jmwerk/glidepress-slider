<?php
/**
 * Integration tests for the loading hints on slide images.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Images;

/**
 * @covers \GlidePressSlider\Images
 */
class ImagesTest extends WP_UnitTestCase {

	/**
	 * Swap the installed instance for a fresh one, which has seen no slider yet.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();

		remove_all_filters( 'render_block_data' );
		remove_all_filters( 'render_block_glidepress/slider' );
		remove_all_filters( 'render_block_glidepress/slide' );

		( new Images() )->init();
	}

	/**
	 * Serialized slider markup.
	 *
	 * @param array  $attrs  Slider attributes.
	 * @param string $slides Inner slide markup.
	 * @return string Block markup.
	 */
	private function slider( array $attrs, string $slides ): string {
		return sprintf( '<!-- wp:glidepress/slider %s -->', wp_json_encode( (object) $attrs ) )
			. '<div class="wp-block-glidepress-slider glidepress-slider"><div class="swiper"><div class="swiper-wrapper">'
			. $slides . '</div></div></div><!-- /wp:glidepress/slider -->';
	}

	/**
	 * Serialized slide markup.
	 *
	 * @param string $inner Slide content.
	 * @return string Block markup.
	 */
	private function slide( string $inner ): string {
		return '<!-- wp:glidepress/slide --><div class="wp-block-glidepress-slide swiper-slide">'
			. $inner . '</div><!-- /wp:glidepress/slide -->';
	}

	/**
	 * Slides each holding one plain image.
	 *
	 * @param int $count How many.
	 * @return string Block markup.
	 */
	private function image_slides( int $count ): string {
		$slides = '';

		for ( $i = 0; $i < $count; $i++ ) {
			$slides .= $this->slide( '<img src="https://example.org/' . $i . '.jpg" alt="" class="photo-' . $i . '" />' );
		}

		return $slides;
	}

	/**
	 * One attribute of every image, in document order.
	 *
	 * @param string $html      Rendered markup.
	 * @param string $attribute Attribute to read.
	 * @return array<int, string|null> Values.
	 */
	private function images( string $html, string $attribute ): array {
		$values    = [];
		$processor = new WP_HTML_Tag_Processor( $html );

		while ( $processor->next_tag( 'IMG' ) ) {
			$values[] = $processor->get_attribute( $attribute );
		}

		return $values;
	}

	/**
	 * @return void
	 */
	public function test_the_first_slider_opens_eager_and_defers_the_rest(): void {
		$html = do_blocks( $this->slider( [ 'slidesPerViewDesktop' => 2 ], $this->image_slides( 4 ) ) );

		// Slide 2 shows on desktop only: left to WordPress, which knows where it sits.
		$this->assertSame( [ 'eager', null, 'lazy', 'lazy' ], $this->images( $html, 'loading' ) );
		$this->assertSame( [ 'high', null, null, null ], $this->images( $html, 'fetchpriority' ) );
	}

	/**
	 * @return void
	 */
	public function test_a_later_slider_only_defers_what_no_tier_shows(): void {
		$html = do_blocks(
			$this->slider( [], $this->image_slides( 1 ) )
			. $this->slider( [], $this->image_slides( 3 ) )
		);

		$this->assertSame( [ 'eager', null, 'lazy', 'lazy' ], $this->images( $html, 'loading' ) );
		$this->assertSame( [ 'high', null, null, null ], $this->images( $html, 'fetchpriority' ) );
	}

	/**
	 * @return void
	 */
	public function test_only_a_slides_first_image_is_prioritised(): void {
		$html = do_blocks( $this->slider( [], $this->slide( '<img src="a.jpg" alt="" /><img src="b.jpg" alt="" />' ) ) );

		$this->assertSame( [ 'high', null ], $this->images( $html, 'fetchpriority' ) );
	}

	/**
	 * @return void
	 */
	public function test_describes_a_multi_up_slot_capped_at_the_file_width(): void {
		$id = self::factory()->attachment->create_object(
			[
				'file'           => '2026/11/photo.jpg',
				'post_mime_type' => 'image/jpeg',
			]
		);
		wp_update_attachment_metadata(
			$id,
			[
				'width'  => 2048,
				'height' => 1365,
				'file'   => '2026/11/photo.jpg',
				'sizes'  => [
					'large' => [
						'file'      => 'photo-1024x683.jpg',
						'width'     => 1024,
						'height'    => 683,
						'mime-type' => 'image/jpeg',
					],
				],
			]
		);
		$src   = wp_get_upload_dir()['baseurl'] . '/2026/11/photo-1024x683.jpg';
		$attrs = [
			'slidesPerViewTablet'  => 2,
			'slidesPerViewDesktop' => 3,
		];
		$html  = do_blocks( $this->slider( $attrs, $this->slide( '<img src="' . $src . '" alt="" class="wp-image-' . $id . '" />' ) ) );

		$this->assertSame(
			[ '(min-width: 1024px) min(33.33vw, 1024px), (min-width: 768px) min(50vw, 1024px), min(100vw, 1024px)' ],
			$this->images( $html, 'sizes' )
		);
	}

	/**
	 * @return void
	 */
	public function test_leaves_sizes_to_wordpress_for_one_slide_at_a_time(): void {
		$attrs = [
			'effect'               => 'fade',
			'slidesPerViewDesktop' => 3,
		];
		$html  = do_blocks( $this->slider( $attrs, $this->image_slides( 2 ) ) );

		$this->assertSame( [ null, null ], $this->images( $html, 'sizes' ) );
		// A fade shows one slide, so the second is off screen on every tier.
		$this->assertSame( [ 'eager', 'lazy' ], $this->images( $html, 'loading' ) );
	}

	/**
	 * @return void
	 */
	public function test_keeps_what_a_nested_slider_already_decided(): void {
		$inner = $this->slider( [], $this->image_slides( 2 ) );
		$html  = do_blocks( $this->slider( [ 'slidesPerViewDesktop' => 2 ], $this->slide( 'x' ) . $this->slide( $inner ) . $this->image_slides( 1 ) ) );

		// The nested slider is the second seen, so its opening image is left
		// to WordPress, and the outer slide holding it (shown on desktop) adds nothing.
		$this->assertSame( [ null, 'lazy', 'lazy' ], $this->images( $html, 'loading' ) );
	}

	/**
	 * @return void
	 */
	public function test_is_hooked_by_the_plugin_bootstrap(): void {
		$backup = self::$hooks_saved['wp_filter']['render_block_glidepress/slide'] ?? null;
		$hooked = false;

		foreach ( $backup instanceof WP_Hook ? $backup->callbacks : [] as $callbacks ) {
			foreach ( $callbacks as $callback ) {
				$hooked = $hooked || ( is_array( $callback['function'] ) && $callback['function'][0] instanceof Images );
			}
		}

		$this->assertTrue( $hooked );
	}
}
