<?php
/**
 * Loading hints for the images inside slides.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Tells the browser which slide images matter now and how wide they are shown.
 *
 * WordPress decides `loading`, `fetchpriority` and `sizes` from an image's
 * place in the content and its own width, knowing nothing of the slider around
 * it: slides past the first screenful are laid out off to the side, yet count
 * as early content, and a 1024px image in a three-up carousel is described as
 * shown at 1024px. Each slide is told here which it is, so that:
 *
 * - slides no tier shows at first are lazy, wherever they fall in the page;
 * - the opening slides of the request's first slider are eager, and its first
 *   image is fetched at high priority, the way Preload treats its background;
 * - a multi-up slider's images get a `sizes` matching the slot they fill.
 *
 * WordPress's content filter runs after blocks render and keeps any of these
 * attributes it finds, adding `srcset` and `width`/`height` as usual. Nothing
 * already set on an image is overridden, which also leaves a nested slider's
 * images as its own pass described them.
 */
class Images {

	/**
	 * Key carrying a slide's place from `render_block_data` to its render.
	 *
	 * @var string
	 */
	private const MARK = 'glidepressSlideHints';

	/**
	 * Slides-per-view attributes by tier, as `sizes` media conditions.
	 *
	 * Widest first, since the browser takes the first condition that matches.
	 * The edges are device.js's.
	 *
	 * @var array<string, string>
	 */
	private const TIERS = [
		'slidesPerViewDesktop' => '(min-width: 1024px) ',
		'slidesPerViewTablet'  => '(min-width: 768px) ',
		'slidesPerViewMobile'  => '',
	];

	/**
	 * Sliders being rendered, innermost last.
	 *
	 * @var array<int, array{perView: array<string, int>, first: bool, count: int}>
	 */
	private $sliders = [];

	/**
	 * Whether this request's first slider has been seen yet.
	 *
	 * @var bool
	 */
	private $seen_first = false;

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'render_block_data', [ $this, 'track' ] );
		add_filter( 'render_block_glidepress/slide', [ $this, 'hint' ], 10, 2 );
		// Early: a slider's inner blocks have all rendered by now, whatever later filters do.
		add_filter( 'render_block_glidepress/slider', [ $this, 'leave' ], 5 );
	}

	/**
	 * Note each slider as it starts and give each of its slides its index.
	 *
	 * `render_block_data` runs outer block first, in document order, so the
	 * slider a slide belongs to is always the innermost one still open. A
	 * Query Slides template renders once per post, each a slide of its own.
	 *
	 * @param array $parsed_block The block about to render.
	 * @return array The block; a slide carries its place.
	 */
	public function track( array $parsed_block ): array {
		$name = $parsed_block['blockName'] ?? null;

		if ( 'glidepress/slider' === $name ) {
			$this->sliders[]  = [
				'perView' => self::per_view( $parsed_block['attrs'] ?? [] ),
				'first'   => ! $this->seen_first,
				'count'   => 0,
			];
			$this->seen_first = true;

			return $parsed_block;
		}

		if ( 'glidepress/slide' !== $name || [] === $this->sliders ) {
			return $parsed_block;
		}

		$top   = count( $this->sliders ) - 1;
		$place = $this->sliders[ $top ];

		$place['index']             = $this->sliders[ $top ]['count']++;
		$parsed_block[ self::MARK ] = $place;

		return $parsed_block;
	}

	/**
	 * Close the innermost slider.
	 *
	 * @param string $block_content Rendered slider, returned untouched.
	 * @return string The markup.
	 */
	public function leave( string $block_content ): string {
		array_pop( $this->sliders );

		return $block_content;
	}

	/**
	 * Add the hints to one slide's images.
	 *
	 * @param string $block_content Rendered slide.
	 * @param array  $parsed_block  The slide, as marked by track().
	 * @return string The markup.
	 */
	public function hint( string $block_content, array $parsed_block ): string {
		$place = $parsed_block[ self::MARK ] ?? null;

		if ( ! is_array( $place ) || false === stripos( $block_content, '<img' ) ) {
			return $block_content;
		}

		$index     = (int) $place['index'];
		$per_view  = $place['perView'];
		$widest    = max( $per_view );
		$loading   = null;
		$processor = new \WP_HTML_Tag_Processor( $block_content );
		$first_img = true;

		if ( $index >= $widest ) {
			$loading = 'lazy';
		} elseif ( $place['first'] && $index < $per_view['slidesPerViewMobile'] ) {
			$loading = 'eager';
		}

		while ( $processor->next_tag( 'IMG' ) ) {
			if ( null !== $loading && null === $processor->get_attribute( 'loading' ) ) {
				$processor->set_attribute( 'loading', $loading );
			}

			if ( $first_img && $place['first'] && 0 === $index && null === $processor->get_attribute( 'fetchpriority' ) ) {
				$processor->set_attribute( 'fetchpriority', 'high' );
			}

			if ( $widest > 1 && null === $processor->get_attribute( 'sizes' ) ) {
				$processor->set_attribute( 'sizes', self::sizes( $per_view, self::shown_width( $processor ) ) );
			}

			$first_img = false;
		}

		return $processor->get_updated_html();
	}

	/**
	 * Slides per view by tier, bounded as schema.js bounds it.
	 *
	 * @param array $attrs Slider attributes.
	 * @return array<string, int> By attribute name.
	 */
	public static function per_view( array $attrs ): array {
		$sliding = 'slide' === ( $attrs['effect'] ?? 'slide' );
		$result  = [];

		foreach ( array_keys( self::TIERS ) as $attribute ) {
			$value                = is_numeric( $attrs[ $attribute ] ?? null ) ? (int) $attrs[ $attribute ] : 1;
			$result[ $attribute ] = $sliding ? max( 1, min( 6, $value ) ) : 1;
		}

		return $result;
	}

	/**
	 * A `sizes` value for an image filling one slot of a multi-up slider.
	 *
	 * The viewport share is an upper bound — the slider may sit in a narrower
	 * column — and is capped at the image's own width where known, which is all
	 * WordPress's default would have said.
	 *
	 * @param array<string, int> $per_view From per_view().
	 * @param int                $width    Width of the file in `src`; 0 if unknown.
	 * @return string The attribute value.
	 */
	public static function sizes( array $per_view, int $width ): string {
		$parts = [];

		foreach ( self::TIERS as $attribute => $condition ) {
			$share   = round( 100 / $per_view[ $attribute ], 2 ) . 'vw';
			$parts[] = $condition . ( $width > 0 ? sprintf( 'min(%s, %dpx)', $share, $width ) : $share );
		}

		return implode( ', ', $parts );
	}

	/**
	 * The width of a library image's `src` file, as WordPress would read it.
	 *
	 * @param \WP_HTML_Tag_Processor $processor Positioned on an image.
	 * @return int Pixels; 0 for an image not from the library.
	 */
	private static function shown_width( \WP_HTML_Tag_Processor $processor ): int {
		$class = (string) $processor->get_attribute( 'class' );
		$src   = $processor->get_attribute( 'src' );

		if ( ! is_string( $src ) || ! preg_match( '/\bwp-image-(\d+)\b/', $class, $match ) ) {
			return 0;
		}

		$meta = wp_get_attachment_metadata( (int) $match[1] );

		if ( ! is_array( $meta ) ) {
			return 0;
		}

		$dimensions = wp_image_src_get_dimensions( $src, $meta, (int) $match[1] );

		return is_array( $dimensions ) ? (int) $dimensions[0] : 0;
	}
}
