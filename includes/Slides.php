<?php
/**
 * The server-side pass over each slide, which knows its place in its slider.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders each slide knowing its index and its slider's settings.
 *
 * `render_block_data` tells every slide which slider it is in and where. The
 * first use of that is images: they are told which matter now and how wide
 * they are shown.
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
 * - a multi-up slider's images get a `sizes` matching the slot they fill;
 * - a slide's library background image is drawn by an `<img>` with `srcset`
 *   rather than a CSS background, which offers the browser one file only.
 *
 * WordPress's content filter runs after blocks render and keeps any of these
 * attributes it finds, adding `srcset` and `width`/`height` as usual. Nothing
 * already set on an image is overridden, which also leaves a nested slider's
 * images as its own pass described them.
 */
class Slides {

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
	 * Slide-link prefixes handed out this request, each with the slider it went to.
	 *
	 * @var array<string, string>
	 */
	private $link_owners = [];

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'render_block_data', [ $this, 'track' ] );
		add_filter( 'render_block_glidepress/slide', [ $this, 'render' ], 10, 3 );
		// Early: a slider's inner blocks have all rendered by now, whatever later filters do.
		add_filter( 'render_block_glidepress/slider', [ $this, 'leave' ], 5 );
		add_filter( 'wp_content_img_tag', [ self::class, 'keep_cover_sizes' ] );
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
			$attrs            = $parsed_block['attrs'] ?? [];
			$this->sliders[]  = [
				'perView' => self::per_view( $attrs ),
				// A shuffled slider's opening slides are only known in the browser.
				'first'   => ! $this->seen_first && empty( $attrs['randomOrder'] ),
				'random'  => ! empty( $attrs['randomOrder'] ),
				'count'   => 0,
				'link'    => $this->unique_link( $parsed_block ),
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
	 * Hint one slide's images, and draw its background as one.
	 *
	 * @param string         $block_content Rendered slide.
	 * @param array          $parsed_block  The slide, as marked by track().
	 * @param \WP_Block|null $instance      The slide, with its context.
	 * @return string The markup.
	 */
	public function render( string $block_content, array $parsed_block, $instance = null ): string {
		$place      = $parsed_block[ self::MARK ] ?? null;
		$attrs      = $parsed_block['attrs'] ?? [];
		$background = self::background( $attrs );

		$block_content = self::slide_link( $block_content, $attrs, $instance instanceof \WP_Block ? $instance->context : [] );
		$block_content = self::dividers( $block_content, $attrs );
		$block_content = self::autoplay_delay( $block_content, $attrs );

		if ( ! is_array( $place ) ) {
			return $block_content;
		}

		$block_content = self::link_target( $block_content, $place );

		if ( null === $background && false === stripos( $block_content, '<img' ) ) {
			return $block_content;
		}

		$index      = (int) $place['index'];
		$per_view   = $place['perView'];
		$widest     = max( $per_view );
		$loading    = null;
		$prioritise = $place['first'] && 0 === $index && empty( $attrs['hideOnMobile'] );
		$processor  = new \WP_HTML_Tag_Processor( $block_content );

		if ( $index >= $widest || $place['random'] ) {
			$loading = 'lazy';
		} elseif ( $place['first'] && $index < $per_view['slidesPerViewMobile'] && empty( $attrs['hideOnMobile'] ) ) {
			$loading = 'eager';
		}

		if ( null !== $background && $processor->next_tag() ) {
			$style = self::without_background_image( (string) $processor->get_attribute( 'style' ) );

			if ( '' === $style ) {
				$processor->remove_attribute( 'style' );
			} else {
				$processor->set_attribute( 'style', $style );
			}

			$processor->add_class( 'glidepress-slide--bg-image' );
		}

		// The background is the slide's largest image, so it takes the priority when there is one.
		$first_img = null === $background;

		while ( $processor->next_tag( 'IMG' ) ) {
			if ( null !== $loading && null === $processor->get_attribute( 'loading' ) ) {
				$processor->set_attribute( 'loading', $loading );
			}

			if ( $first_img && $prioritise && null === $processor->get_attribute( 'fetchpriority' ) ) {
				$processor->set_attribute( 'fetchpriority', 'high' );
			}

			if ( $widest > 1 && null === $processor->get_attribute( 'sizes' ) ) {
				$processor->set_attribute( 'sizes', self::sizes( $per_view, self::shown_width( $processor ) ) );
			}

			$first_img = false;
		}

		$html = $processor->get_updated_html();

		if ( null === $background ) {
			return $html;
		}

		$image = self::background_image( $background, $per_view, self::slide_height( $attrs ), $loading, $prioritise );
		$close = strrpos( $html, '</' );

		return '' === $image || false === $close ? $html : substr_replace( $html, $image, $close, 0 );
	}

	/**
	 * Bounds of a slide's own autoplay time, in ms: the same as the slider's.
	 * Mirrors RANGES.autoplayDelay in src/blocks/slider/schema.js; php-mirrors.test.js checks it.
	 *
	 * @var array{0: int, 1: int}
	 */
	private const AUTOPLAY_DELAY = [
		500,
		10000,
	];

	/**
	 * Give a slide with its own autoplay time `data-swiper-autoplay`, which
	 * Swiper reads off the active slide in place of the slider's delay.
	 *
	 * Printed here rather than saved, so slides saved before it existed stay valid.
	 *
	 * @param string $block_content Rendered slide.
	 * @param array  $attrs         Slide attributes.
	 * @return string The markup.
	 */
	private static function autoplay_delay( string $block_content, array $attrs ): string {
		$delay = $attrs['autoplayDelay'] ?? 0;

		// 0 (the default) and anything unreadable leave the slider's delay in charge.
		if ( ! is_numeric( $delay ) || (int) $delay <= 0 ) {
			return $block_content;
		}

		$processor = new \WP_HTML_Tag_Processor( $block_content );

		if ( ! $processor->next_tag() ) {
			return $block_content;
		}

		[ $min, $max ] = self::AUTOPLAY_DELAY;
		$processor->set_attribute( 'data-swiper-autoplay', (string) max( $min, min( $max, (int) $delay ) ) );

		return $processor->get_updated_html();
	}

	/**
	 * Shape divider paths, in a 1200×120 box. Mirrored in src/blocks/slide/dividers.js; php-mirrors.test.js checks it.
	 */
	private const DIVIDERS = [
		'wave'     => 'M0 60C300 120 900 0 1200 60V120H0Z',
		'curve'    => 'M0 120Q600 0 1200 120Z',
		'tilt'     => 'M0 120L1200 0V120Z',
		'triangle' => 'M0 120L600 20L1200 120Z',
	];

	/**
	 * Draw the slide's shape dividers along its top and bottom edges.
	 *
	 * Printed here rather than saved, so a slide without one is untouched and
	 * the shapes can change without a block deprecation. The colour is a hex
	 * value or a theme preset; anything else falls back to the theme's base.
	 *
	 * @param string $block_content Rendered slide.
	 * @param array  $attrs         Slide attributes.
	 * @return string The markup.
	 */
	private static function dividers( string $block_content, array $attrs ): string {
		$svgs  = '';
		$color = (string) ( $attrs['dividerColor'] ?? '' );
		$color = sanitize_hex_color( $color ) ?? ( preg_match( '/^var\(--wp--preset--color--[a-z0-9-]+\)$/', $color ) ? $color : '' );

		$edges = [
			'top'    => 'dividerTop',
			'bottom' => 'dividerBottom',
		];

		foreach ( $edges as $edge => $key ) {
			$path = self::DIVIDERS[ $attrs[ $key ] ?? '' ] ?? null;

			if ( null !== $path ) {
				$svgs .= sprintf(
					'<svg class="glidepress-slide__divider glidepress-slide__divider--%s" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false"%s><path d="%s" fill="currentColor"/></svg>',
					$edge,
					'' === $color ? '' : ' style="color:' . esc_attr( $color ) . '"',
					$path
				);
			}
		}

		$close = '' === $svgs ? false : strrpos( $block_content, '</' );

		return false === $close ? $block_content : substr_replace( $block_content, $svgs, $close, 0 );
	}

	/**
	 * Make the whole slide a link, when it has one.
	 *
	 * An empty link stretched over the slide, behind the links and controls
	 * inside it (the stylesheet lifts those above), so a card-like slide opens
	 * from anywhere without nesting one link in another. A Query Slides
	 * template can link each slide to its own post. The link is named for
	 * screen readers by the author, else the post title or the slide's first
	 * heading; it is not draggable, so a mouse drag still swipes the slider.
	 *
	 * @param string $block_content Rendered slide.
	 * @param array  $attrs         Slide attributes.
	 * @param array  $context       Block context: `postId` inside Query Slides.
	 * @return string The markup.
	 */
	private static function slide_link( string $block_content, array $attrs, array $context ): string {
		$post_id = ! empty( $attrs['linkToPost'] ) ? (int) ( $context['postId'] ?? 0 ) : 0;
		$url     = $post_id > 0 ? (string) get_permalink( $post_id ) : (string) ( $attrs['linkUrl'] ?? '' );
		$url     = esc_url( $url );

		if ( '' === $url ) {
			return $block_content;
		}

		$label = trim( (string) ( $attrs['linkLabel'] ?? '' ) );

		if ( '' === $label && $post_id > 0 ) {
			$label = wp_strip_all_tags( get_the_title( $post_id ) );
		}

		if ( '' === $label && preg_match( '#<h[1-6]\b[^>]*>(.*?)</h[1-6]>#is', $block_content, $heading ) ) {
			$label = trim( wp_strip_all_tags( $heading[1] ) );
		}

		$link = sprintf(
			'<a class="glidepress-slide__link" href="%s" aria-label="%s" draggable="false"%s></a>',
			$url,
			esc_attr( '' === $label ? __( 'Open slide', 'glidepress-slider' ) : $label ),
			empty( $attrs['linkOpensInNewTab'] ) ? '' : ' target="_blank" rel="noopener"'
		);

		$processor = new \WP_HTML_Tag_Processor( $block_content );

		if ( ! $processor->next_tag() ) {
			return $block_content;
		}

		$processor->add_class( 'glidepress-slide--linked' );
		$html  = $processor->get_updated_html();
		$close = strrpos( $html, '</' );

		return false === $close ? $html : substr_replace( $html, $link, $close, 0 );
	}

	/**
	 * Give a slide of a linkable slider an id a link can open it by.
	 *
	 * Numbered from 1 in saved order, after the slider's anchor, or its name
	 * when it has none — so `#hero-2` opens the second slide of the slider
	 * anchored `hero`. A slide's own anchor stands. Done here rather than by
	 * view.js so the browser's own jump to a fragment finds the slide at once,
	 * which is also what brings a slider still waiting to be built into view.
	 *
	 * @param string $block_content Rendered slide.
	 * @param array  $place         The slide's place, from track().
	 * @return string The markup.
	 */
	private static function link_target( string $block_content, array $place ): string {
		if ( '' === $place['link'] ) {
			return $block_content;
		}

		$processor = new \WP_HTML_Tag_Processor( $block_content );

		if ( ! $processor->next_tag() || null !== $processor->get_attribute( 'id' ) ) {
			return $block_content;
		}

		$processor->set_attribute( 'id', $place['link'] . '-' . ( (int) $place['index'] + 1 ) );

		return $processor->get_updated_html();
	}

	/**
	 * A slide-link prefix no other slider in this request has.
	 *
	 * Two sliders named alike would otherwise number their slides into the same
	 * ids, and a link would open both. Keyed to the slider's content, so one
	 * rendered twice in a request (an excerpt, an SEO description) keeps its ids.
	 * An author's own anchor stands as written.
	 *
	 * @param array $slider The parsed slider block.
	 * @return string The prefix; '' for a slider without slide links.
	 */
	private function unique_link( array $slider ): string {
		$html = (string) ( $slider['innerHTML'] ?? '' );
		$base = self::link_prefix( $slider['attrs'] ?? [], $html );

		if ( '' === $base ) {
			return '';
		}

		// innerHTML leaves the slides out, and two sliders' wrappers are often identical.
		$owner  = md5( $html . wp_json_encode( $slider['innerBlocks'] ?? [] ) );
		$prefix = $base;

		if ( '' === self::anchor_of( $html ) ) {
			for ( $n = 2; isset( $this->link_owners[ $prefix ] ) && $this->link_owners[ $prefix ] !== $owner; $n++ ) {
				$prefix = $base . '-' . $n;
			}
		}

		$this->link_owners[ $prefix ] = $owner;

		return $prefix;
	}

	/**
	 * The slider's HTML anchor, read from its saved root.
	 *
	 * @param string $html The slider's saved markup.
	 * @return string The anchor as a slug; '' without one.
	 */
	private static function anchor_of( string $html ): string {
		$processor = new \WP_HTML_Tag_Processor( $html );

		return $processor->next_tag() ? sanitize_title( (string) $processor->get_attribute( 'id' ) ) : '';
	}

	/**
	 * What a linkable slider's slide ids start with.
	 *
	 * The anchor is read from the saved markup: like every static block's, it
	 * lives in the root's `id` rather than the block comment.
	 *
	 * @param array  $attrs Slider attributes.
	 * @param string $html  The slider's saved markup.
	 * @return string The prefix; '' for a slider without slide links.
	 */
	public static function link_prefix( array $attrs, string $html ): string {
		if ( empty( $attrs['hashNavigation'] ) ) {
			return '';
		}

		$anchor = self::anchor_of( $html );

		if ( '' !== $anchor ) {
			return $anchor;
		}

		$name = sanitize_title( (string) ( $attrs['ariaLabel'] ?? 'Image Slider' ) );

		return '' === $name ? 'slider' : $name;
	}

	/**
	 * Take WordPress's `auto` back off a background image's height-aware `sizes`.
	 *
	 * The content filter prefixes every lazy image's `sizes` with `auto`, the
	 * width of its box; a cover image taller than its box is drawn wider than that.
	 *
	 * @param string $image An image tag from the content.
	 * @return string The tag.
	 */
	public static function keep_cover_sizes( string $image ): string {
		if ( false === strpos( $image, 'glidepress-slide__bg' ) ) {
			return $image;
		}

		$processor = new \WP_HTML_Tag_Processor( $image );

		if ( $processor->next_tag( [ 'class_name' => 'glidepress-slide__bg' ] ) ) {
			$sizes = (string) $processor->get_attribute( 'sizes' );

			if ( preg_match( '/^auto\s*,\s*(.*\bmax\(.*)$/i', $sizes, $match ) ) {
				$processor->set_attribute( 'sizes', $match[1] );
				return $processor->get_updated_html();
			}
		}

		return $image;
	}

	/**
	 * The slide's background, when it can be drawn as a responsive image.
	 *
	 * Block supports paint it as a CSS `background-image`, a single URL the
	 * browser has to fetch whole whatever the screen. A library image covering
	 * the slide is drawn the same way by an `<img>` with `object-fit: cover`,
	 * which brings `srcset`. A tiled, contained or fixed one stays CSS, as does
	 * one under a border of the slide's own, which the image would paint over.
	 *
	 * @param array $attrs Slide attributes.
	 * @return array{id: int, position: string}|null Null to leave it as CSS.
	 */
	public static function background( array $attrs ): ?array {
		$background = $attrs['style']['background'] ?? null;

		if ( ! is_array( $background ) || ! is_array( $background['backgroundImage'] ?? null ) ) {
			return null;
		}

		$id = (int) ( $background['backgroundImage']['id'] ?? 0 );

		if (
			$id <= 0 ||
			'cover' !== ( $background['backgroundSize'] ?? 'cover' ) ||
			'fixed' === ( $background['backgroundAttachment'] ?? '' ) ||
			! empty( $attrs['style']['border'] ) ||
			! wp_attachment_is_image( $id )
		) {
			return null;
		}

		$position = (string) ( $background['backgroundPosition'] ?? '' );

		return [
			'id'       => $id,
			'position' => preg_match( '/^[\w.%\s-]+$/', $position ) ? trim( $position ) : '',
		];
	}

	/**
	 * The `<img>` standing in for a slide's CSS background.
	 *
	 * @param array{id: int, position: string} $background From background().
	 * @param array<string, int>               $per_view   From per_view().
	 * @param string                           $height     The slide's CSS height; '' if unknown.
	 * @param string|null                      $loading    Loading to force, or null for WordPress's call.
	 * @param bool                             $prioritise Whether to fetch it at high priority.
	 * @return string Markup; '' when the image cannot be built.
	 */
	private static function background_image( array $background, array $per_view, string $height, ?string $loading, bool $prioritise ): string {
		$meta  = wp_get_attachment_metadata( $background['id'] );
		$ratio = is_array( $meta ) && ! empty( $meta['width'] ) && ! empty( $meta['height'] )
			? $meta['width'] / $meta['height']
			: 0;
		$attr  = [
			'class'    => 'glidepress-slide__bg',
			// As decorative as the CSS background it replaces.
			'alt'      => '',
			'decoding' => 'async',
			'sizes'    => self::cover_sizes( $per_view, $height, $ratio ),
		];

		if ( '' !== $background['position'] ) {
			$attr['style'] = 'object-position:' . $background['position'];
		}

		if ( null !== $loading ) {
			$attr['loading'] = $loading;
		}

		if ( $prioritise ) {
			$attr['fetchpriority'] = 'high';
		}

		// wp_get_attachment_image() prefixes `auto` to a lazy image's sizes, as the content filter does.
		return self::keep_cover_sizes( wp_get_attachment_image( $background['id'], 'full', false, $attr ) );
	}

	/**
	 * A `sizes` value for an image covering one slot of the slider.
	 *
	 * A cover image is drawn at the wider of the slot and the slide's height
	 * times the image's ratio — on a phone, a landscape photo in a tall slide
	 * is far wider than the screen.
	 *
	 * @param array<string, int> $per_view From per_view().
	 * @param string             $height   The slide's CSS height; '' if unknown.
	 * @param float              $ratio    Width over height; 0 if unknown.
	 * @return string The attribute value.
	 */
	public static function cover_sizes( array $per_view, string $height, float $ratio ): string {
		$parts = [];

		foreach ( self::TIERS as $attribute => $condition ) {
			$share   = round( 100 / $per_view[ $attribute ], 2 ) . 'vw';
			$parts[] = $condition . ( '' !== $height && $ratio > 0
				? sprintf( 'max(%s, calc(%s * %s))', $share, $height, round( $ratio, 4 ) )
				: $share );
		}

		return implode( ', ', $parts );
	}

	/**
	 * The slide's height as a plain CSS length, from its height or min-height.
	 *
	 * @param array $attrs Slide attributes.
	 * @return string The length; '' when there is none or it is not plain.
	 */
	private static function slide_height( array $attrs ): string {
		foreach ( [ $attrs['slideHeight'] ?? '', $attrs['style']['dimensions']['minHeight'] ?? '' ] as $height ) {
			if ( is_string( $height ) && preg_match( '/^\d+(\.\d+)?(px|vh|svh|lvh|dvh|vw|rem|em)$/', trim( $height ) ) ) {
				return trim( $height );
			}
		}

		return '';
	}

	/**
	 * An inline style without its `background-image` declaration.
	 *
	 * @param string $style Inline style.
	 * @return string The rest of it.
	 */
	private static function without_background_image( string $style ): string {
		$rest = preg_replace( '/background-image\s*:\s*(?:url\((?:\'[^\']*\'|"[^"]*"|[^)]*)\)|[^;]*)\s*;?/i', '', $style );

		return trim( (string) $rest, " \t\n;" );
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
