<?php
/**
 * Integration tests for the loading hints on slide images.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Slides;

/**
 * @covers \GlidePressSlider\Slides
 */
class SlidesTest extends WP_UnitTestCase {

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

		( new Slides() )->init();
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
	public function test_prints_a_slides_own_autoplay_time_for_swiper(): void {
		$timed  = static function ( $delay ): string {
			return sprintf( '<!-- wp:glidepress/slide %s -->', wp_json_encode( [ 'autoplayDelay' => $delay ] ) )
				. '<div class="wp-block-glidepress-slide swiper-slide"><p>Timed</p></div><!-- /wp:glidepress/slide -->';
		};
		$html   = do_blocks(
			$this->slider(
				[ 'autoplay' => true ],
				$timed( 1500 ) . $this->slide( '<p>Plain</p>' ) . $timed( 0 ) . $timed( 99999 ) . $timed( 100 ) . $timed( 'soon' )
			)
		);
		$delays = [];
		$tags   = new WP_HTML_Tag_Processor( $html );

		while ( $tags->next_tag( [ 'class_name' => 'swiper-slide' ] ) ) {
			$delays[] = $tags->get_attribute( 'data-swiper-autoplay' );
		}

		// 0 and nonsense leave the slider's delay in charge; the rest are held to its range.
		$this->assertSame( [ '1500', null, null, '10000', '500', null ], $delays );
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
	public function test_a_shuffled_slider_leaves_its_opening_to_the_browser(): void {
		$html = do_blocks( $this->slider( [ 'randomOrder' => true ], $this->image_slides( 3 ) ) . $this->slider( [], $this->image_slides( 1 ) ) );

		// Its inline script makes whichever slides come first eager; the next slider is not "first".
		$this->assertSame( [ 'lazy', 'lazy', 'lazy', null ], $this->images( $html, 'loading' ) );
		$this->assertSame( [ null, null, null, null ], $this->images( $html, 'fetchpriority' ) );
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
		$id    = $this->library_image();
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
	 * A library image, 2048 × 1365 with a 1024px "large" size.
	 *
	 * @return int Attachment ID.
	 */
	private function library_image(): int {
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

		return $id;
	}

	/**
	 * Serialized slide markup with a background image.
	 *
	 * @param int   $id    Attachment ID.
	 * @param array $extra Further slide attributes, merged into the background's.
	 * @return string Block markup.
	 */
	private function background_slide( int $id, array $extra = [] ): string {
		$attrs = array_replace_recursive(
			[
				'style' => [
					'background' => [
						'backgroundImage' => [
							'id'  => $id,
							'url' => wp_get_attachment_url( $id ),
						],
					],
				],
			],
			$extra
		);

		return sprintf( '<!-- wp:glidepress/slide %s -->', wp_json_encode( $attrs ) )
			. '<div class="wp-block-glidepress-slide swiper-slide"><p>Text</p></div><!-- /wp:glidepress/slide -->';
	}

	/**
	 * @return void
	 */
	public function test_draws_a_covering_background_as_a_responsive_image(): void {
		$html = do_blocks( $this->slider( [], $this->background_slide( $this->library_image() ) ) );

		$slide = new WP_HTML_Tag_Processor( $html );
		$slide->next_tag( [ 'class_name' => 'wp-block-glidepress-slide' ] );
		$this->assertTrue( $slide->has_class( 'glidepress-slide--bg-image' ) );
		$this->assertStringNotContainsString( 'background-image', (string) $slide->get_attribute( 'style' ) );

		$this->assertStringContainsString( 'photo-1024x683.jpg 1024w', (string) $this->images( $html, 'srcset' )[0] );
		$this->assertSame( [ '(min-width: 1024px) 100vw, (min-width: 768px) 100vw, 100vw' ], $this->images( $html, 'sizes' ) );
		$this->assertSame( [ 'eager' ], $this->images( $html, 'loading' ) );
		$this->assertSame( [ 'high' ], $this->images( $html, 'fetchpriority' ) );
		$this->assertSame( [ '' ], $this->images( $html, 'alt' ) );
		// After the content, so the flow layout's gaps still start at the first block.
		$this->assertLessThan( strpos( $html, 'glidepress-slide__bg' ), strpos( $html, '<p>Text' ) );
	}

	/**
	 * @return void
	 */
	public function test_sizes_a_cover_image_for_a_tall_slide(): void {
		$slides = $this->background_slide(
			$this->library_image(),
			[
				'slideHeight' => '60vh',
				'style'       => [ 'background' => [ 'backgroundPosition' => '30% 70%' ] ],
			]
		);
		$html   = do_blocks( $this->slider( [], $this->image_slides( 1 ) . $slides ) );

		$this->assertSame(
			'(min-width: 1024px) max(100vw, calc(60vh * 1.5004)), (min-width: 768px) max(100vw, calc(60vh * 1.5004)), max(100vw, calc(60vh * 1.5004))',
			$this->images( $html, 'sizes' )[1]
		);
		$this->assertSame( 'object-position:30% 70%', $this->images( $html, 'style' )[1] );
		$this->assertSame( 'lazy', $this->images( $html, 'loading' )[1] );
	}

	/**
	 * @return void
	 */
	public function test_leaves_a_contained_or_external_background_to_css(): void {
		$contained = $this->background_slide( $this->library_image(), [ 'style' => [ 'background' => [ 'backgroundSize' => 'contain' ] ] ] );
		$external  = '<!-- wp:glidepress/slide {"style":{"background":{"backgroundImage":{"url":"https://example.org/x.jpg"}}}} -->'
			. '<div class="wp-block-glidepress-slide swiper-slide"></div><!-- /wp:glidepress/slide -->';
		$bordered  = $this->background_slide( $this->library_image(), [ 'style' => [ 'border' => [ 'width' => '4px' ] ] ] );
		$html      = do_blocks( $this->slider( [], $contained . $external . $bordered ) );

		$this->assertSame( [], $this->images( $html, 'src' ) );
		$this->assertSame( 3, substr_count( $html, 'background-image' ) );
	}

	/**
	 * @return void
	 */
	public function test_keep_cover_sizes_drops_the_auto_the_content_filter_adds(): void {
		$this->assertSame(
			'<img class="glidepress-slide__bg" sizes="max(100vw, calc(60vh * 1.5))">',
			Slides::keep_cover_sizes( '<img class="glidepress-slide__bg" sizes="auto, max(100vw, calc(60vh * 1.5))">' )
		);
		$this->assertSame( '<img sizes="auto, max(1px, 2px)">', Slides::keep_cover_sizes( '<img sizes="auto, max(1px, 2px)">' ) );
	}

	/**
	 * @return void
	 */
	public function test_numbers_a_linkable_sliders_slides_after_its_anchor(): void {
		$slider = '<!-- wp:glidepress/slider {"hashNavigation":true} --><div id="hero" class="wp-block-glidepress-slider glidepress-slider"><div class="swiper"><div class="swiper-wrapper">'
			. $this->slide( 'a' )
			. '<!-- wp:glidepress/slide --><div id="own" class="wp-block-glidepress-slide swiper-slide">b</div><!-- /wp:glidepress/slide -->'
			. $this->slide( 'c' )
			. '</div></div></div><!-- /wp:glidepress/slider -->';
		$ids    = [];
		$tags   = new WP_HTML_Tag_Processor( do_blocks( $slider ) );

		while ( $tags->next_tag( [ 'class_name' => 'swiper-slide' ] ) ) {
			$ids[] = $tags->get_attribute( 'id' );
		}

		// An author's own anchor stands; the numbering still counts that slide.
		$this->assertSame( [ 'hero-1', 'own', 'hero-3' ], $ids );
	}

	/**
	 * @return void
	 */
	public function test_names_slide_links_after_the_label_without_an_anchor(): void {
		$this->assertSame( 'image-slider', Slides::link_prefix( [ 'hashNavigation' => true ], '<div>' ) );
		$this->assertSame(
			'team',
			Slides::link_prefix(
				[
					'hashNavigation' => true,
					'ariaLabel'      => 'Team',
				],
				'<div>'
			)
		);
		$this->assertSame( '', Slides::link_prefix( [], '<div id="hero">' ) );
		$this->assertStringNotContainsString( 'id=', do_blocks( $this->slider( [], $this->image_slides( 1 ) ) ) );
	}

	/**
	 * Slide ids in rendered markup, in document order.
	 *
	 * @param string $html Rendered markup.
	 * @return array<int, string|null> Ids.
	 */
	private function slide_ids( string $html ): array {
		$ids  = [];
		$tags = new WP_HTML_Tag_Processor( $html );

		while ( $tags->next_tag( [ 'class_name' => 'swiper-slide' ] ) ) {
			$ids[] = $tags->get_attribute( 'id' );
		}

		return $ids;
	}

	/**
	 * @return void
	 */
	public function test_gives_sliders_named_alike_their_own_slide_links(): void {
		$first  = $this->slider( [ 'hashNavigation' => true ], $this->slide( 'a' ) . $this->slide( 'b' ) );
		$second = $this->slider( [ 'hashNavigation' => true ], $this->slide( 'c' ) . $this->slide( 'd' ) );

		$this->assertSame(
			[ 'image-slider-1', 'image-slider-2', 'image-slider-2-1', 'image-slider-2-2' ],
			$this->slide_ids( do_blocks( $first . $second ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_keeps_a_sliders_slide_links_when_it_renders_twice(): void {
		$slider = $this->slider( [ 'hashNavigation' => true ], $this->slide( 'a' ) );

		do_blocks( $slider );

		// A second pass over the same content, as an excerpt or SEO plugin makes.
		$this->assertSame( [ 'image-slider-1' ], $this->slide_ids( do_blocks( $slider ) ) );
	}

	/**
	 * Serialized slide markup with attributes.
	 *
	 * @param array  $attrs Slide attributes.
	 * @param string $inner Slide content.
	 * @return string Block markup.
	 */
	private function slide_with( array $attrs, string $inner ): string {
		return sprintf( '<!-- wp:glidepress/slide %s -->', wp_json_encode( $attrs ) )
			. '<div class="wp-block-glidepress-slide swiper-slide">' . $inner . '</div><!-- /wp:glidepress/slide -->';
	}

	/**
	 * Each slide link's attributes, in document order.
	 *
	 * @param string $html Rendered markup.
	 * @return array<int, array<string, string|null>> Attributes by name.
	 */
	private function slide_links( string $html ): array {
		$links = [];
		$tags  = new WP_HTML_Tag_Processor( $html );

		while ( $tags->next_tag( [ 'class_name' => 'glidepress-slide__link' ] ) ) {
			$links[] = [
				'href'   => $tags->get_attribute( 'href' ),
				'label'  => $tags->get_attribute( 'aria-label' ),
				'target' => $tags->get_attribute( 'target' ),
			];
		}

		return $links;
	}

	/**
	 * @return void
	 */
	public function test_draws_shape_dividers_along_the_slide_edges(): void {
		$html     = do_blocks(
			$this->slider(
				[],
				$this->slide_with(
					[
						'dividerTop'    => 'wave',
						'dividerBottom' => 'tilt',
						'dividerColor'  => '#f5f5f5',
					],
					'<p>A</p>'
				)
				. $this->slide_with(
					[
						'dividerBottom' => 'curve',
						'dividerColor'  => 'red;background:url(x)',
					],
					'<p>B</p>'
				)
				. $this->slide_with( [ 'dividerBottom' => 'zigzag' ], '<p>C</p>' )
			)
		);
		$dividers = [];
		$tags     = new WP_HTML_Tag_Processor( $html );

		while ( $tags->next_tag( 'svg' ) ) {
			$dividers[] = [ $tags->get_attribute( 'class' ), $tags->get_attribute( 'style' ) ];
		}

		$this->assertSame(
			[
				[ 'glidepress-slide__divider glidepress-slide__divider--top', 'color:#f5f5f5' ],
				[ 'glidepress-slide__divider glidepress-slide__divider--bottom', 'color:#f5f5f5' ],
				// An unsafe colour is dropped, an unknown shape draws nothing.
				[ 'glidepress-slide__divider glidepress-slide__divider--bottom', null ],
			],
			$dividers
		);
		$this->assertMatchesRegularExpression( '#<p>A</p><svg[^>]*--top.*</svg><svg[^>]*--bottom.*</svg></div>#s', $html );
	}

	/**
	 * @return void
	 */
	public function test_stretches_a_link_over_a_linked_slide(): void {
		$html = do_blocks(
			$this->slider(
				[],
				$this->slide_with( [ 'linkUrl' => 'https://example.org/a' ], '<h3>Our <em>team</em></h3><p><a href="/x">Inner</a></p>' )
				. $this->slide_with(
					[
						'linkUrl'           => 'https://example.org/b',
						'linkLabel'         => 'Read the case study',
						'linkOpensInNewTab' => true,
					],
					'<p>B</p>'
				)
				. $this->slide_with( [ 'linkUrl' => 'https://example.org/c' ], '<p>C</p>' )
				. $this->slide_with( [ 'linkUrl' => 'javascript:alert(1)' ], '<p>D</p>' )
			)
		);

		$this->assertSame(
			[
				[
					'href'   => 'https://example.org/a',
					'label'  => 'Our team',
					'target' => null,
				],
				[
					'href'   => 'https://example.org/b',
					'label'  => 'Read the case study',
					'target' => '_blank',
				],
				[
					'href'   => 'https://example.org/c',
					'label'  => 'Open slide',
					'target' => null,
				],
			],
			$this->slide_links( $html )
		);
		$this->assertSame( 3, substr_count( $html, 'glidepress-slide--linked' ) );
	}

	/**
	 * @return void
	 */
	public function test_is_hooked_by_the_plugin_bootstrap(): void {
		$backup = self::$hooks_saved['wp_filter']['render_block_glidepress/slide'] ?? null;
		$hooked = false;

		foreach ( $backup instanceof WP_Hook ? $backup->callbacks : [] as $callbacks ) {
			foreach ( $callbacks as $callback ) {
				$hooked = $hooked || ( is_array( $callback['function'] ) && $callback['function'][0] instanceof Slides );
			}
		}

		$this->assertTrue( $hooked );
	}
}
