<?php
/**
 * Integration tests for the server-side pass over rendered sliders.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Render;

/**
 * @covers \GlidePressSlider\Render
 */
class RenderTest extends WP_UnitTestCase {

	/**
	 * Translations used by the tests, keyed by context then English.
	 *
	 * @var array<string, array<string, string>>
	 */
	private const FRENCH = [
		''                     => [
			'Previous slide' => 'Diapositive précédente',
			'Next slide'     => 'Diapositive suivante',
			'Slider'         => 'Diaporama',
			'Image Slider'   => 'Diaporama d’images',
		],
		'aria-roledescription' => [
			'carousel' => 'carrousel',
			'slide'    => 'diapositive',
		],
	];

	/**
	 * Swap the installed instance for a fresh one, as PreloadTest does.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();

		remove_all_filters( 'render_block_glidepress/slider' );
		remove_all_filters( 'glidepress_slider_config' );

		( new Render() )->init();
	}

	/**
	 * Translate this plugin's strings into French for the rest of the test.
	 *
	 * @return void
	 */
	private function speak_french(): void {
		add_filter(
			'gettext',
			static function ( $translation, $text, $domain ) {
				return 'glidepress-slider' === $domain ? ( self::FRENCH[''][ $text ] ?? $translation ) : $translation;
			},
			10,
			3
		);
		add_filter(
			'gettext_with_context',
			static function ( $translation, $text, $context, $domain ) {
				return 'glidepress-slider' === $domain ? ( self::FRENCH[ $context ][ $text ] ?? $translation ) : $translation;
			},
			10,
			4
		);
	}

	/**
	 * Serialized slider markup in the shape save.js writes.
	 *
	 * @param array  $attrs  Block attributes for the comment.
	 * @param string $label  The saved root aria-label.
	 * @param string $slides Inner slide markup.
	 * @param string $config Saved config JSON; a one-per-view slider when blank.
	 * @param string $style  Saved root style attribute; none when blank.
	 * @return string Block markup.
	 */
	private function slider( array $attrs = [], string $label = 'Image Slider', string $slides = '', string $config = '', string $style = '' ): string {
		$config = esc_attr( '' !== $config ? $config : '{"effect":"slide","speed":300,"loop":false,"slidesPerView":1,"keyboard":{"enabled":true,"onlyInViewport":true},"breakpoints":{"768":{"slidesPerView":1,"spaceBetween":30}}}' );
		$style  = '' === $style ? '' : ' style="' . esc_attr( $style ) . '"';
		$slides = '' === $slides ? $this->slide( 'A' ) . $this->slide( 'B' ) : $slides;

		return sprintf( '<!-- wp:glidepress/slider %s -->', [] === $attrs ? '' : wp_json_encode( $attrs ) )
			. '<div class="wp-block-glidepress-slider glidepress-slider glidepress-slider--slide"' . $style . ' data-swiper-config="' . $config . '" role="region"'
			. ' aria-label="' . esc_attr( $label ) . '" aria-roledescription="carousel">'
			. '<div class="swiper"><div class="swiper-wrapper">' . $slides . '</div></div>'
			. '<button class="glidepress-slider__prev" type="button" aria-label="Previous slide"></button>'
			. '<button class="glidepress-slider__next" type="button" aria-label="Next slide"></button>'
			. '<div class="glidepress-slider__pagination"></div>'
			. '</div><!-- /wp:glidepress/slider -->';
	}

	/**
	 * Serialized slide markup.
	 *
	 * @param string $inner Slide content.
	 * @return string Block markup.
	 */
	private function slide( string $inner ): string {
		return '<!-- wp:glidepress/slide --><div class="wp-block-glidepress-slide swiper-slide" aria-roledescription="slide">'
			. $inner . '</div><!-- /wp:glidepress/slide -->';
	}

	/**
	 * One attribute of every tag matching a class, in document order.
	 *
	 * @param string $html      Rendered markup.
	 * @param string $class_name Class to match.
	 * @param string $attribute Attribute to read.
	 * @return array<int, string|null> Values.
	 */
	private function attributes( string $html, string $class_name, string $attribute ): array {
		$values    = [];
		$processor = new WP_HTML_Tag_Processor( $html );

		while ( $processor->next_tag( [ 'class_name' => $class_name ] ) ) {
			$values[] = $processor->get_attribute( $attribute );
		}

		return $values;
	}

	/**
	 * The decoded config of the first slider in some markup.
	 *
	 * @param string $html Rendered markup.
	 * @return array|null Config.
	 */
	private function config( string $html ): ?array {
		$raw = $this->attributes( $html, 'glidepress-slider', 'data-swiper-config' )[0] ?? null;

		return is_string( $raw ) ? json_decode( $raw, true ) : null;
	}

	/**
	 * @return void
	 */
	public function test_leaves_an_english_site_byte_identical(): void {
		$markup = $this->slider();

		remove_all_filters( 'render_block_glidepress/slider' );
		$untouched = do_blocks( $markup );

		( new Render() )->init();

		$this->assertSame( $untouched, do_blocks( $markup ) );
	}

	/**
	 * @return void
	 */
	public function test_prints_each_tiers_layout_for_a_multi_slide_slider(): void {
		$config = '{"effect":"slide","slidesPerView":1,"spaceBetween":20,"breakpoints":{"768":{"slidesPerView":2,"spaceBetween":30},"1024":{"slidesPerView":3,"spaceBetween":40}}}';
		$html   = do_blocks( $this->slider( [], 'Image Slider', '', $config, '--arrow-size:44px' ) );

		$this->assertSame(
			[ '--arrow-size:44px;--gp-per-view-m:1;--gp-space-m:20px;--gp-per-view-t:2;--gp-space-t:30px;--gp-per-view-d:3;--gp-space-d:40px' ],
			$this->attributes( $html, 'glidepress-slider', 'style' )
		);
	}

	/**
	 * @return void
	 */
	public function test_takes_the_peek_off_an_effect_that_stacks_its_slides(): void {
		$peeking = function ( string $effect ): string {
			return str_replace(
				'glidepress-slider--slide"',
				'glidepress-slider--' . $effect . ' glidepress-slider--overflow"',
				$this->slider( [], 'Image Slider', '', '{"effect":"' . $effect . '","slidesPerView":1}' )
			);
		};

		foreach ( [ 'fade', 'flip', 'creative' ] as $effect ) {
			$this->assertStringNotContainsString( 'glidepress-slider--overflow', do_blocks( $peeking( $effect ) ), $effect );
		}

		$this->assertStringContainsString( 'glidepress-slider--overflow', do_blocks( $peeking( 'slide' ) ) );
	}

	/**
	 * @return void
	 */
	public function test_bounds_the_layout_and_inherits_missing_tiers(): void {
		$this->assertSame(
			[
				'm' => [
					'perView' => 6,
					'space'   => 0,
				],
				't' => [
					'perView' => 6,
					'space'   => 0,
				],
				'd' => [
					'perView' => 1,
					'space'   => 100,
				],
			],
			Render::layout(
				[
					'slidesPerView' => 40,
					'spaceBetween'  => -5,
					'breakpoints'   => [ '1024' => [ 'spaceBetween' => 999 ] ],
				]
			)
		);
	}

	/**
	 * The same table is in config.test.js: the layout painted first must be the one Swiper builds.
	 *
	 * @return array<string, array{0: array, 1: array}>
	 */
	public function provide_configs_read_as_the_browser_reads_them(): array {
		return [
			'a fraction and no breakpoints' => [
				[
					'slidesPerView' => 2.5,
					'spaceBetween'  => 20,
				],
				[ [ 2, 20 ], [ 2, 20 ], [ 2, 20 ] ],
			],
			'lengths and booleans'          => [
				[
					'slidesPerView' => '3px',
					'spaceBetween'  => '12.7',
					'breakpoints'   => [
						'1024' => [
							'slidesPerView' => true,
							'spaceBetween'  => true,
						],
					],
				],
				[ [ 3, 12 ], [ 3, 12 ], [ 1, 0 ] ],
			],
			'a missing desktop tier'        => [
				[
					'slidesPerView' => 1,
					'breakpoints'   => [
						'768' => [
							'slidesPerView' => 2,
							'spaceBetween'  => 30,
						],
					],
				],
				[ [ 1, 0 ], [ 2, 30 ], [ 2, 30 ] ],
			],
		];
	}

	/**
	 * @dataProvider provide_configs_read_as_the_browser_reads_them
	 *
	 * @param array $config   Decoded config.
	 * @param array $expected Per view and space for each tier.
	 * @return void
	 */
	public function test_reads_the_layout_as_the_browser_does( array $config, array $expected ): void {
		$tiers = array_map(
			static function ( array $tier ): array {
				return [ $tier['perView'], $tier['space'] ];
			},
			array_values( Render::layout( $config ) )
		);

		$this->assertSame( $expected, $tiers );
	}

	/**
	 * @return void
	 */
	public function test_leaves_the_layout_alone_for_one_slide_at_a_time(): void {
		$fade = '{"effect":"fade","slidesPerView":3,"breakpoints":{"768":{"slidesPerView":3},"1024":{"slidesPerView":3}}}';
		$html = do_blocks( $this->slider( [], 'Image Slider', '', $fade ) );

		$this->assertSame( [ null ], $this->attributes( $html, 'glidepress-slider', 'style' ) );
	}

	/**
	 * @return void
	 */
	public function test_draws_the_frame_on_the_viewport_not_the_root(): void {
		$attrs = [
			'backgroundColor' => 'contrast',
			'borderColor'     => 'accent',
			'style'           => [
				'border'  => [
					'width'  => '2px',
					'radius' => '16px',
				],
				'shadow'  => 'var:preset|shadow|natural',
				'spacing' => [
					'padding' => [
						'top'    => '24px',
						'bottom' => 'var:preset|spacing|40',
						'left'   => '99px',
					],
					'margin'  => [ 'top' => '8px' ],
				],
			],
		];
		$html  = do_blocks( $this->slider( $attrs, 'Image Slider', '', '', 'margin-top:8px' ) );

		$this->assertSame( [ 'margin-top:8px' ], $this->attributes( $html, 'glidepress-slider', 'style' ) );
		$this->assertSame(
			[
				'background-color:var(--wp--preset--color--contrast);border-color:var(--wp--preset--color--accent);'
				. 'border-radius:16px;border-style:solid;border-width:2px;box-shadow:var(--wp--preset--shadow--natural);'
				. 'padding-top:24px;padding-bottom:var(--wp--preset--spacing--40);',
			],
			$this->attributes( $html, 'swiper', 'style' )
		);
	}

	/**
	 * @return void
	 */
	public function test_frames_a_nested_slider_and_its_parent_each_on_its_own_viewport(): void {
		$parent = [ 'style' => [ 'color' => [ 'background' => '#111111' ] ] ];
		$child  = [ 'style' => [ 'color' => [ 'gradient' => 'linear-gradient(#000,#fff)' ] ] ];

		$html = do_blocks( $this->slider( $parent, 'Image Slider', $this->slide( $this->slider( $child ) ) ) );

		$this->assertSame(
			[ 'background-color:#111111;', 'background:linear-gradient(#000,#fff);' ],
			$this->attributes( $html, 'swiper', 'style' )
		);
	}

	/**
	 * @return void
	 */
	public function test_keeps_a_frame_value_from_breaking_out_of_its_declaration(): void {
		$attrs = [ 'style' => [ 'color' => [ 'background' => 'red;}</style><script>x()</script>' ] ] ];

		$html = do_blocks( $this->slider( $attrs ) );

		$this->assertStringNotContainsString( '<script>', $html );
		$this->assertStringNotContainsString( '}', (string) ( $this->attributes( $html, 'swiper', 'style' )[0] ?? '' ) );
	}

	/**
	 * @return void
	 */
	public function test_translates_the_saved_english_strings(): void {
		$this->speak_french();

		$html = do_blocks( $this->slider() );

		$this->assertSame( [ 'Diapositive précédente' ], $this->attributes( $html, 'glidepress-slider__prev', 'aria-label' ) );
		$this->assertSame( [ 'Diapositive suivante' ], $this->attributes( $html, 'glidepress-slider__next', 'aria-label' ) );
		$this->assertSame( [ 'carrousel' ], $this->attributes( $html, 'glidepress-slider', 'aria-roledescription' ) );
		$this->assertSame( [ 'diapositive', 'diapositive' ], $this->attributes( $html, 'swiper-slide', 'aria-roledescription' ) );
	}

	/**
	 * @return void
	 */
	public function test_translates_the_default_name_but_not_an_authored_one(): void {
		$this->speak_french();

		$default  = do_blocks( $this->slider() );
		$blank    = do_blocks( $this->slider( [ 'ariaLabel' => '' ], 'Slider' ) );
		$authored = do_blocks( $this->slider( [ 'ariaLabel' => 'Slider' ], 'Slider' ) );

		$this->assertSame( 'Diaporama d’images', $this->attributes( $default, 'glidepress-slider', 'aria-label' )[0] );
		$this->assertSame( 'Diaporama', $this->attributes( $blank, 'glidepress-slider', 'aria-label' )[0] );
		// The author typed it; that it happens to match the fallback is not ours to undo.
		$this->assertSame( 'Slider', $this->attributes( $authored, 'glidepress-slider', 'aria-label' )[0] );
	}

	/**
	 * @return void
	 */
	public function test_leaves_slide_content_alone(): void {
		$this->speak_french();

		$html = do_blocks(
			$this->slider(
				[],
				'Image Slider',
				$this->slide( '<button aria-label="Next slide">Mine</button>' )
			)
		);

		$this->assertStringContainsString( '<button aria-label="Next slide">Mine</button>', $html );
	}

	/**
	 * @return void
	 */
	public function test_translates_a_nested_slider_too(): void {
		$this->speak_french();

		$html = do_blocks( $this->slider( [], 'Image Slider', $this->slide( $this->slider() ) ) );

		$this->assertSame(
			[ 'Diapositive précédente', 'Diapositive précédente' ],
			$this->attributes( $html, 'glidepress-slider__prev', 'aria-label' )
		);
	}

	/**
	 * @return void
	 */
	public function test_the_config_filter_can_change_an_option(): void {
		add_filter(
			'glidepress_slider_config',
			static function ( array $config ): array {
				$config['speed'] = 900;
				return $config;
			}
		);

		$config = $this->config( do_blocks( $this->slider() ) );

		$this->assertSame( 900, $config['speed'] ?? null );
		// Everything else survives the round trip, nested objects included.
		$this->assertSame(
			[
				'enabled'        => true,
				'onlyInViewport' => true,
			],
			$config['keyboard'] ?? null
		);
		$this->assertSame( 30, $config['breakpoints']['768']['spaceBetween'] ?? null );
	}

	/**
	 * @return void
	 */
	public function test_the_config_filter_sees_each_slider_with_its_own_block(): void {
		$seen = [];
		add_filter(
			'glidepress_slider_config',
			static function ( array $config, array $block ) use ( &$seen ): array {
				$seen[] = $block['attrs']['ariaLabel'] ?? null;
				return $config;
			},
			10,
			2
		);

		do_blocks( $this->slider( [ 'ariaLabel' => 'One' ], 'One' ) . $this->slider( [ 'ariaLabel' => 'Two' ], 'Two' ) );

		$this->assertSame( [ 'One', 'Two' ], $seen );
	}

	/**
	 * @return void
	 */
	public function test_ignores_a_config_filter_that_returns_garbage(): void {
		$markup = $this->slider();
		$before = $this->config( do_blocks( $markup ) );

		add_filter( 'glidepress_slider_config', '__return_false' );

		$this->assertSame( $before, $this->config( do_blocks( $markup ) ) );
	}

	/**
	 * @return void
	 */
	public function test_a_filtered_config_stays_inside_its_attribute(): void {
		add_filter(
			'glidepress_slider_config',
			static function ( array $config ): array {
				$config['injected'] = '"><script>alert(1)</script>';
				return $config;
			}
		);

		$html = do_blocks( $this->slider() );

		$this->assertStringNotContainsString( '<script>', $html );
		$this->assertSame( '"><script>alert(1)</script>', $this->config( $html )['injected'] ?? null );
	}

	/**
	 * The src of every iframe in some markup, in document order.
	 *
	 * @param string $html Rendered markup.
	 * @return array<int, string|null> Values.
	 */
	private function iframe_srcs( string $html ): array {
		$values    = [];
		$processor = new WP_HTML_Tag_Processor( $html );

		while ( $processor->next_tag( 'iframe' ) ) {
			$values[] = $processor->get_attribute( 'src' );
		}

		return $values;
	}

	/**
	 * @return void
	 */
	public function test_opens_youtube_embeds_to_the_pause_command(): void {
		( new Render() )->init();

		$iframe = static function ( string $src ): string {
			return '<iframe src="' . esc_url( $src ) . '"></iframe>';
		};
		$html   = do_blocks(
			$this->slider(
				[],
				'Image Slider',
				$this->slide( $iframe( 'https://www.youtube.com/embed/abc?feature=oembed' ) )
				. $this->slide( $iframe( 'https://www.youtube-nocookie.com/embed/def' ) )
				. $this->slide( $iframe( 'https://www.youtube.com/embed/ghi?enablejsapi=0' ) )
				. $this->slide( $iframe( 'https://player.vimeo.com/video/1' ) )
			)
		);

		$this->assertSame(
			[
				'https://www.youtube.com/embed/abc?feature=oembed&enablejsapi=1',
				'https://www.youtube-nocookie.com/embed/def?enablejsapi=1',
				// The author's own choice stands.
				'https://www.youtube.com/embed/ghi?enablejsapi=0',
				'https://player.vimeo.com/video/1',
			],
			$this->iframe_srcs( $html )
		);
	}

	/**
	 * @return void
	 */
	public function test_stands_a_poster_in_for_each_player_until_played(): void {
		$youtube = '<iframe title="Launch" width="500" height="281" src="https://www.youtube.com/embed/abcdefghijk?feature=oembed"></iframe>';
		$vimeo   = '<iframe src="https://player.vimeo.com/video/1"></iframe>';
		$other   = '<iframe src="https://example.org/map"></iframe>';
		$html    = do_blocks( $this->slider( [], 'Image Slider', $this->slide( $youtube ) . $this->slide( $vimeo ) . $this->slide( $other ) ) );

		$this->assertSame( [ 'Play video: Launch', 'Play video' ], $this->attributes( $html, 'glidepress-embed', 'aria-label' ) );
		$this->assertSame( [ 'aspect-ratio:500/281', null ], $this->attributes( $html, 'glidepress-embed', 'style' ) );
		$this->assertStringContainsString( '<img src="https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg" alt="" loading="lazy"', $html );
		// Each player is kept, for view.js and for a visitor without scripting.
		$this->assertSame( 2, substr_count( $html, '</iframe></noscript>' ) );
		// Any other frame is left as it was.
		$this->assertStringContainsString( 'aria-roledescription="slide">' . $other, $html );
	}

	/**
	 * @return void
	 */
	public function test_a_nested_sliders_posters_are_not_wrapped_twice(): void {
		$inner = $this->slider( [], 'Image Slider', $this->slide( '<iframe src="https://player.vimeo.com/video/1"></iframe>' ) );
		$html  = do_blocks( $this->slider( [], 'Image Slider', $this->slide( $inner ) ) );

		$this->assertSame( 1, substr_count( $html, 'class="glidepress-embed"' ) );
		$this->assertSame( 1, substr_count( $html, '<noscript>' ) );
	}

	/**
	 * @return void
	 */
	public function test_shuffles_a_random_order_slider_as_the_page_parses(): void {
		$config = '{"effect":"slide","slidesPerView":1,"shuffle":true,"breakpoints":{"768":{"slidesPerView":2},"1024":{"slidesPerView":3}}}';
		$html   = do_blocks( $this->slider( [ 'randomOrder' => true ], 'Image Slider', '', $config ) );

		// How many open the slider on each tier, so the script makes the right ones eager.
		$this->assertSame( [ '1,2,3' ], $this->attributes( $html, 'glidepress-slider', 'data-gp-shuffle' ) );
		$this->assertMatchesRegularExpression( '#</div><script[^>]*>\s*\(function\(d\)\{.*</script>\\s*$#s', $html );
		// The content filters would turn an ampersand into an entity, breaking the script.
		$this->assertStringNotContainsString( '&', (string) strstr( $html, '<script' ) );
	}

	/**
	 * @return void
	 */
	public function test_prints_no_shuffle_for_a_slider_in_saved_order(): void {
		$html = do_blocks( $this->slider() );

		$this->assertStringNotContainsString( '<script', $html );
		$this->assertSame( [ null ], $this->attributes( $html, 'glidepress-slider', 'data-gp-shuffle' ) );
	}

	/**
	 * @return void
	 */
	public function test_ignores_markup_that_is_not_a_slider(): void {
		$this->speak_french();

		$markup = '<p aria-roledescription="carousel">x</p>';

		$this->assertSame( $markup, ( new Render() )->render( $markup, [ 'blockName' => 'glidepress/slider' ] ) );
	}

	/**
	 * @return void
	 */
	public function test_is_hooked_by_the_plugin_bootstrap(): void {
		$backup = self::$hooks_saved['wp_filter']['render_block_glidepress/slider'] ?? null;
		$hooked = false;

		foreach ( $backup instanceof WP_Hook ? $backup->callbacks : [] as $callbacks ) {
			foreach ( $callbacks as $callback ) {
				$hooked = $hooked || ( is_array( $callback['function'] ) && $callback['function'][0] instanceof Render );
			}
		}

		$this->assertTrue( $hooked );
	}
}
