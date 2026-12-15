<?php
/**
 * Early fetch for the first slider's opening background image.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Preloads the background image of the first slide of the first slider.
 *
 * A slide's background image comes from block supports as an inline
 * `background-image`, which the browser's preload scanner cannot see: it is
 * only requested once styles are computed, and never at high priority. For a
 * hero slider at the top of the page that image is usually the LCP element, so
 * a `<link rel="preload">` placed in the markup lets the scanner find it as
 * early as it would an `<img>`.
 *
 * Only the first slider in the document is a candidate, since one further down
 * the page is unlikely to be above the fold and preloading it would compete
 * with whatever is. The `glidepress_slider_preload_image` filter can change or
 * cancel the URL.
 */
class Preload {

	/**
	 * Key carrying the finished link from `render_block_data` to the render.
	 *
	 * @var string
	 */
	private const MARK = 'glidepressPreload';

	/**
	 * Slide visibility attributes, in tier order, with each tier's lower edge.
	 * The edges match the slide stylesheet's hide rules and device.js.
	 *
	 * @var array<string, int>
	 */
	private const TIERS = [
		'hideOnMobile'  => 0,
		'hideOnTablet'  => 768,
		'hideOnDesktop' => 1024,
	];

	/**
	 * Whether this request's first slider has been seen yet.
	 *
	 * @var bool
	 */
	private $claimed = false;

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'render_block_data', [ $this, 'claim_first_slider' ] );
		// Late, so filters that parse the slider's markup still find its root as the first tag.
		add_filter( 'render_block_glidepress/slider', [ $this, 'prepend_link' ], 20, 2 );
	}

	/**
	 * Mark the first slider rendered in this request with its preload link.
	 *
	 * Done here rather than at render time because `render_block_data` runs
	 * outer block first, in document order, whereas the render filter runs for
	 * a nested slider before the slider that contains it.
	 *
	 * @param array $parsed_block The block about to render.
	 * @return array The block, carrying the link if it is the one.
	 */
	public function claim_first_slider( array $parsed_block ): array {
		if ( $this->claimed || 'glidepress/slider' !== ( $parsed_block['blockName'] ?? null ) ) {
			return $parsed_block;
		}

		if ( is_admin() || wp_is_serving_rest_request() || is_feed() ) {
			return $parsed_block;
		}

		// Claimed whether or not it has an image: the first slider is the only
		// candidate, and a later one would be preloaded at the first's expense.
		$this->claimed = true;

		$link = $this->build_link( $parsed_block );

		if ( '' !== $link ) {
			$parsed_block[ self::MARK ] = $link;
		}

		return $parsed_block;
	}

	/**
	 * Put the marked slider's preload link in front of its markup.
	 *
	 * A preload link is valid in the body, so this works in classic themes,
	 * where the content renders after `wp_head` has already run.
	 *
	 * @param string $block_content Rendered slider.
	 * @param array  $parsed_block  The block, as marked by claim_first_slider().
	 * @return string The markup, with the link in front if there is one.
	 */
	public function prepend_link( string $block_content, array $parsed_block ): string {
		// An empty slider Render.php left out has no slide to preload for.
		if ( empty( $parsed_block[ self::MARK ] ) || '' === $block_content ) {
			return $block_content;
		}

		return $parsed_block[ self::MARK ] . $block_content;
	}

	/**
	 * Build the preload link for a slider's first slide.
	 *
	 * @param array $slider Parsed slider block.
	 * @return string The `<link>`, or '' when there is nothing to preload.
	 */
	private function build_link( array $slider ): string {
		// Random order opens on any slide, so the saved first one is only a guess.
		if ( ! empty( $slider['attrs']['randomOrder'] ) ) {
			return '';
		}

		$slide = $slider['innerBlocks'][0] ?? null;

		if ( ! is_array( $slide ) || 'glidepress/slide' !== ( $slide['blockName'] ?? null ) ) {
			return '';
		}

		$attrs = $slide['attrs'] ?? [];

		// Drawn by an <img> with srcset (see Slides), which the preload scanner
		// finds on its own; a preload of the full file would fetch a second one.
		if ( null !== Slides::background( $attrs ) ) {
			return '';
		}

		$url = $attrs['style']['background']['backgroundImage']['url'] ?? '';

		/**
		 * Filter the image preloaded for the first slider on the page.
		 *
		 * @param string $url    Background image URL of the first slide; '' if none.
		 * @param array  $slider The parsed glidepress/slider block.
		 * @return string URL to preload, or '' to preload nothing.
		 */
		$url = apply_filters( 'glidepress_slider_preload_image', is_string( $url ) ? $url : '', $slider );
		$url = is_string( $url ) ? esc_url( $url ) : '';

		if ( '' === $url ) {
			return '';
		}

		$media = $this->visible_media( $attrs );

		if ( null === $media ) {
			return '';
		}

		return sprintf(
			'<link rel="preload" as="image" href="%s" fetchpriority="high"%s />',
			$url,
			'' === $media ? '' : sprintf( ' media="%s"', esc_attr( $media ) )
		);
	}

	/**
	 * The media query covering the tiers a slide is shown on.
	 *
	 * Without it, a slide hidden on mobile would still cost every phone a
	 * high-priority download of an image it never displays.
	 *
	 * @param array $attrs Slide attributes.
	 * @return string|null '' when shown everywhere, null when shown nowhere.
	 */
	private function visible_media( array $attrs ): ?string {
		$edges  = array_values( self::TIERS );
		$ranges = [];
		$start  = null;

		foreach ( array_keys( self::TIERS ) as $index => $attribute ) {
			$visible = empty( $attrs[ $attribute ] );

			if ( $visible && null === $start ) {
				$start = $edges[ $index ];
			}

			if ( ! $visible && null !== $start ) {
				$ranges[] = [ $start, $edges[ $index ] ];
				$start    = null;
			}
		}

		if ( null !== $start ) {
			$ranges[] = [ $start, null ];
		}

		if ( [] === $ranges ) {
			return null;
		}

		if ( [ [ 0, null ] ] === $ranges ) {
			return '';
		}

		$queries = array_map(
			static function ( array $range ): string {
				[ $min, $max ] = $range;
				$parts         = [];

				if ( $min > 0 ) {
					$parts[] = sprintf( '(min-width: %dpx)', $min );
				}

				if ( null !== $max ) {
					$parts[] = sprintf( '(max-width: %dpx)', $max - 1 );
				}

				return implode( ' and ', $parts );
			},
			$ranges
		);

		return implode( ', ', $queries );
	}
}
