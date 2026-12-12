<?php
/**
 * Server-side pass over each slider's saved markup.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Adjusts a rendered slider without changing what `save.js` stores.
 *
 * The Slider block is static: its markup is fixed at save time and checked
 * against `save.js` by block validation, so changing it for content already
 * published costs a deprecation. Some things the saved markup carries are
 * better decided per request instead, and this is where that happens:
 *
 * - The English strings saved into the markup (the root's fallback name, the
 *   arrows' labels, both role descriptions) are translated. `view.js` relabels
 *   the arrows and root once it runs, but until then, and with scripting off,
 *   assistive technology reads them in English; nothing else translates the
 *   role descriptions at all.
 * - The Swiper config can be filtered (`glidepress_slider_config`). The
 *   frontend still rebuilds it from its allowlist, so a filter can change only
 *   options the block itself offers.
 * - The frame an author gives the block (background, border, shadow, padding) is
 *   drawn on the viewport around the slides; its supports skip the saved root.
 *
 * A slider this leaves unchanged is returned byte-for-byte as rendered.
 */
class Render {

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'render_block_glidepress/slider', [ $this, 'render' ], 10, 2 );
	}

	/**
	 * Translate a slider's saved strings and filter its config.
	 *
	 * @param string $block_content Rendered slider.
	 * @param array  $block         Parsed block.
	 * @return string The adjusted markup.
	 */
	public function render( string $block_content, array $block ): string {
		$processor = new \WP_HTML_Tag_Processor( $block_content );

		if ( ! $processor->next_tag() || ! $processor->has_class( 'glidepress-slider' ) ) {
			return $block_content;
		}

		$this->translate_root_label( $processor, $block['attrs'] ?? [] );
		$this->replace_if_english( $processor, 'aria-roledescription', 'carousel', _x( 'carousel', 'aria-roledescription', 'glidepress-slider' ) );
		$config = $this->filter_config( $processor, $block );
		$this->drop_stacked_peek( $processor, $config );
		$this->add_layout_vars( $processor, $config );
		$shuffle = ! empty( $config['shuffle'] );

		if ( $shuffle ) {
			$processor->set_attribute( 'data-gp-shuffle', implode( ',', array_column( self::layout( $config ), 'perView' ) ) );
		}

		$labels = [
			'glidepress-slider__prev' => [ 'Previous slide', __( 'Previous slide', 'glidepress-slider' ) ],
			'glidepress-slider__next' => [ 'Next slide', __( 'Next slide', 'glidepress-slider' ) ],
		];
		$slide  = _x( 'slide', 'aria-roledescription', 'glidepress-slider' );
		$frame  = self::frame_css( $block['attrs'] ?? [] );

		$has_slide = false;

		// A nested slider is already done (inner blocks render first), so
		// meeting its controls again here only finds them translated.
		while ( $processor->next_tag() ) {
			$has_slide = $has_slide || $processor->has_class( 'swiper-slide' );

			if ( 'IFRAME' === $processor->get_tag() ) {
				$this->enable_youtube_api( $processor );
				continue;
			}

			// The first viewport is this slider's own: a nested one sits inside it.
			if ( '' !== $frame && $processor->has_class( 'swiper' ) ) {
				$style = trim( (string) $processor->get_attribute( 'style' ) );
				$processor->set_attribute( 'style', ( '' === $style ? '' : rtrim( $style, ';' ) . ';' ) . $frame );
				$frame = '';
			}

			$this->replace_if_english( $processor, 'aria-roledescription', 'slide', $slide );

			foreach ( $labels as $class => [ $english, $translated ] ) {
				if ( $processor->has_class( $class ) ) {
					$this->replace_if_english( $processor, 'aria-label', $english, $translated );
				}
			}
		}

		/**
		 * Filter whether a slider with no slide at all is left out of the page.
		 *
		 * A slider is only ever empty when its Query Slides found no post and
		 * `glidepress_slider_query_empty` added nothing: arrows and dots over
		 * an empty track would help no one.
		 *
		 * @param bool  $hide  Whether to leave the slider out. Default true.
		 * @param array $block Parsed block.
		 * @return bool Whether to leave it out.
		 */
		if ( ! $has_slide && apply_filters( 'glidepress_slider_hide_empty', true, $block ) ) {
			return '';
		}

		return $this->poster_embeds( $processor->get_updated_html() ) . ( $shuffle ? self::shuffle_script() : '' );
	}

	/**
	 * The script that puts a "Random order" slider's slides in a new order.
	 *
	 * Printed straight after the slider, so it runs while the page is parsed:
	 * before the first paint and before view.js, and on every visit, cached
	 * pages too — a shuffle done here in PHP would be frozen into the cache.
	 * The slides that open the slider now are made eager (Slides.php left every
	 * slide of it lazy, not knowing which would come first); `data-gp-shuffle`
	 * says how many show on a phone, tablet and desktop, and the script picks by
	 * the same media queries as device.js. An optimiser that defers inline scripts
	 * moves it away from its slider, so it then takes every slider still
	 * waiting. view.js shuffles a slider this never reached. No ampersand
	 * anywhere: the content filters would turn one into an entity.
	 *
	 * @return string The script tag.
	 */
	private static function shuffle_script(): string {
		$js = '(function(d){var c=d.currentScript,p=c?c.previousElementSibling:null,'
			. 'l=p?(p.hasAttribute("data-gp-shuffle")?[p]:[]):[];'
			. 'if(!l.length)l=d.querySelectorAll("[data-gp-shuffle]:not([data-gp-shuffled])");'
			. '[].forEach.call(l,function(s){if(s.hasAttribute("data-gp-shuffled"))return;'
			. 'var w=s.querySelector(":scope>.swiper>.swiper-wrapper"),a=w?[].slice.call(w.querySelectorAll(":scope>.swiper-slide")):[],'
			. 'q=s.getAttribute("data-gp-shuffle").split(","),v=d.defaultView,'
			. 'n=+q[v.matchMedia("(min-width: 1024px)").matches?2:v.matchMedia("(min-width: 768px)").matches?1:0]||+q[0]||1,i,j,t;'
			. 'for(i=a.length-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=a[i];a[i]=a[j];a[j]=t}'
			. 'a.forEach(function(e,k){if(k<n)[].forEach.call(e.querySelectorAll("img[loading=lazy]"),function(m){'
			. 'm.sizes=m.sizes.replace(/^auto,\\s*/,"");m.loading="eager"});w.appendChild(e)});'
			. 's.setAttribute("data-gp-shuffled","")})})(document);';

		return wp_get_inline_script_tag( $js );
	}

	/**
	 * Stand a poster in for each YouTube or Vimeo player until it is played.
	 *
	 * A player frame costs every visitor its scripts — the better part of a
	 * megabyte each — whether or not they ever press play, and a slider can
	 * hold several. Each is swapped for a button showing the video's poster
	 * (YouTube publishes one at a predictable address; Vimeo does not, so its
	 * button is plain), with the frame itself kept in a `<noscript>`: view.js
	 * builds it from there on click, and a visitor without scripting gets it
	 * as before. A nested slider's frames are already inside one.
	 *
	 * @param string $html Rendered slider.
	 * @return string The markup.
	 */
	private function poster_embeds( string $html ): string {
		if ( false === stripos( $html, '<iframe' ) ) {
			return $html;
		}

		return (string) preg_replace_callback(
			'#<noscript\b.*?</noscript>|<iframe\b[^>]*>\s*</iframe>#is',
			function ( array $found ): string {
				return 0 === stripos( $found[0], '<noscript' ) ? $found[0] : $this->poster( $found[0] );
			},
			$html
		);
	}

	/**
	 * The poster button for one player frame.
	 *
	 * @param string $iframe The frame's markup.
	 * @return string The button and the frame kept for view.js; the frame alone if it is no player.
	 */
	private function poster( string $iframe ): string {
		$processor = new \WP_HTML_Tag_Processor( $iframe );
		$processor->next_tag();

		$src  = (string) $processor->get_attribute( 'src' );
		$host = (string) wp_parse_url( $src, PHP_URL_HOST );
		$path = (string) wp_parse_url( $src, PHP_URL_PATH );

		$poster = '';
		if ( preg_match( '/(^|\.)youtube(-nocookie)?\.com$/i', $host ) ) {
			if ( preg_match( '#/embed/([\w-]{11})#', $path, $id ) ) {
				$poster = sprintf( '<img src="%s" alt="" loading="lazy" decoding="async" />', esc_url( 'https://i.ytimg.com/vi/' . $id[1] . '/hqdefault.jpg' ) );
			}
		} elseif ( ! preg_match( '/(^|\.)vimeo\.com$/i', $host ) ) {
			return $iframe;
		}

		$title = trim( (string) $processor->get_attribute( 'title' ) );
		/* translators: %s: the video's title. */
		$label  = '' === $title ? __( 'Play video', 'glidepress-slider' ) : sprintf( __( 'Play video: %s', 'glidepress-slider' ), $title );
		$width  = (int) $processor->get_attribute( 'width' );
		$height = (int) $processor->get_attribute( 'height' );
		$ratio  = $width > 0 && $height > 0 ? sprintf( ' style="aspect-ratio:%d/%d"', $width, $height ) : '';

		return sprintf(
			'<button type="button" class="glidepress-embed"%s aria-label="%s">%s<svg viewBox="0 0 68 48" aria-hidden="true" focusable="false"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.3.3 34 .3 34 .3s-21.3 0-26.5 1.4a8.5 8.5 0 0 0-6 6C.1 12.9.1 24 .1 24s0 11.1 1.4 16.3a8.5 8.5 0 0 0 6 6C12.7 47.7 34 47.7 34 47.7s21.3 0 26.5-1.4a8.5 8.5 0 0 0 6-6c1.4-5.2 1.4-16.3 1.4-16.3s0-11.1-1.4-16.3z"/><path d="M27 34V14l18 10z" fill="#fff"/></svg></button><noscript>%s</noscript>',
			$ratio,
			esc_attr( $label ),
			$poster,
			$iframe
		);
	}

	/**
	 * Let view.js pause a YouTube embed when its slide leaves.
	 *
	 * The player ignores postMessage commands unless its URL asks for the API.
	 *
	 * @param \WP_HTML_Tag_Processor $processor Positioned on an iframe.
	 */
	private function enable_youtube_api( \WP_HTML_Tag_Processor $processor ): void {
		$src  = $processor->get_attribute( 'src' );
		$host = is_string( $src ) ? wp_parse_url( $src, PHP_URL_HOST ) : null;

		if (
			! is_string( $host ) ||
			! preg_match( '/(^|\.)youtube(-nocookie)?\.com$/i', $host ) ||
			false !== strpos( $src, 'enablejsapi=' )
		) {
			return;
		}

		$processor->set_attribute( 'src', add_query_arg( 'enablejsapi', '1', $src ) );
	}

	/**
	 * Translate the root's name when it is one save.js supplied, not the author.
	 *
	 * `ariaLabel` absent from the block comment means the block.json default,
	 * saved as its English text; present but blank, save.js wrote 'Slider'.
	 *
	 * @param \WP_HTML_Tag_Processor $processor Positioned on the root.
	 * @param array                  $attrs     Block attributes.
	 */
	private function translate_root_label( \WP_HTML_Tag_Processor $processor, array $attrs ): void {
		if ( ! array_key_exists( 'ariaLabel', $attrs ) ) {
			$this->replace_if_english( $processor, 'aria-label', 'Image Slider', __( 'Image Slider', 'glidepress-slider' ) );
		} elseif ( '' === trim( (string) $attrs['ariaLabel'] ) ) {
			$this->replace_if_english( $processor, 'aria-label', 'Slider', __( 'Slider', 'glidepress-slider' ) );
		}
	}

	/**
	 * Run the slider's Swiper config through `glidepress_slider_config`.
	 *
	 * @param \WP_HTML_Tag_Processor $processor Positioned on the root.
	 * @param array                  $block     Parsed block.
	 * @return array The config the slider renders with; empty when unreadable.
	 */
	private function filter_config( \WP_HTML_Tag_Processor $processor, array $block ): array {
		$raw = $processor->get_attribute( 'data-swiper-config' );

		if ( ! is_string( $raw ) ) {
			return [];
		}

		$config = json_decode( $raw, true );

		if ( ! is_array( $config ) ) {
			return [];
		}

		/**
		 * Filter a slider's Swiper config before it reaches the page.
		 *
		 * The frontend rebuilds the config key by key from an allowlist, so
		 * only options the block offers take effect; anything else is dropped.
		 *
		 * @param array $config Decoded `data-swiper-config`.
		 * @param array $block  The parsed glidepress/slider block.
		 * @return array The config to render.
		 */
		$filtered = apply_filters( 'glidepress_slider_config', $config, $block );

		// Re-encoding an unchanged config could still reshape it ({} → []).
		if ( ! is_array( $filtered ) || $filtered === $config ) {
			return $config;
		}

		$json = wp_json_encode( $filtered, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );

		if ( ! is_string( $json ) ) {
			return $config;
		}

		$processor->set_attribute( 'data-swiper-config', $json );

		return $filtered;
	}

	/**
	 * Take the peeking edges off a slider whose effect stacks its slides.
	 *
	 * Fade, flip and creative lay every slide in one place, so the peek only
	 * narrows the slide, and its breakout pushes the active one off to the side.
	 * The editor stopped saving the pair; this mends sliders saved before it did.
	 *
	 * @param \WP_HTML_Tag_Processor $processor Positioned on the root.
	 * @param array                  $config    The config the slider renders with.
	 */
	private function drop_stacked_peek( \WP_HTML_Tag_Processor $processor, array $config ): void {
		if ( in_array( $config['effect'] ?? 'slide', [ 'fade', 'flip', 'creative' ], true ) ) {
			$processor->remove_class( 'glidepress-slider--overflow' );
		}
	}

	/**
	 * The frame's declarations: background, border, shadow and block-axis padding.
	 *
	 * Their supports skip serialization, so the root never carries them; printed on
	 * the viewport instead, they leave alone the root's bottom padding (the thumbnail
	 * strip's room) and the box peek measures its breakout from. Inline padding is
	 * left out: the viewport clips at its padding edge, so it would show the
	 * neighbouring slides. Mirrors frameStyle() in frame.js.
	 *
	 * @param array $attrs Block attributes.
	 * @return string Declarations, or '' for no frame.
	 */
	public static function frame_css( array $attrs ): string {
		$style = is_array( $attrs['style'] ?? null ) ? $attrs['style'] : [];
		$frame = [];

		$color = is_array( $style['color'] ?? null ) ? array_intersect_key( $style['color'], array_flip( [ 'background', 'gradient' ] ) ) : [];
		if ( is_string( $attrs['backgroundColor'] ?? null ) ) {
			$color['background'] = 'var:preset|color|' . $attrs['backgroundColor'];
		}
		if ( is_string( $attrs['gradient'] ?? null ) ) {
			$color['gradient'] = 'var:preset|gradient|' . $attrs['gradient'];
		}
		if ( $color ) {
			$frame['color'] = $color;
		}

		$border = is_array( $style['border'] ?? null ) ? $style['border'] : [];
		if ( is_string( $attrs['borderColor'] ?? null ) ) {
			$border['color'] = 'var:preset|color|' . $attrs['borderColor'];
		}
		// The style engine turns a preset border colour into a class, not a value.
		array_walk_recursive(
			$border,
			static function ( &$value, $key ): void {
				if ( 'color' === $key && is_string( $value ) && 0 === strpos( $value, 'var:preset|color|' ) ) {
					$value = 'var(--wp--preset--color--' . _wp_to_kebab_case( substr( $value, 17 ) ) . ')';
				}
			}
		);
		// A width with no style draws nothing; core's editor and frontend both assume solid.
		if ( ! empty( $border['width'] ) && empty( $border['style'] ) ) {
			$border['style'] = 'solid';
		}
		foreach ( [ 'top', 'right', 'bottom', 'left' ] as $side ) {
			if ( is_array( $border[ $side ] ?? null ) && ! empty( $border[ $side ]['width'] ) && empty( $border[ $side ]['style'] ) ) {
				$border[ $side ]['style'] = 'solid';
			}
		}
		if ( $border ) {
			$frame['border'] = $border;
		}

		if ( ! empty( $style['shadow'] ) ) {
			$frame['shadow'] = $style['shadow'];
		}

		$padding = $style['spacing']['padding'] ?? null;
		$padding = is_array( $padding ) ? array_filter( array_intersect_key( $padding, array_flip( [ 'top', 'bottom' ] ) ) ) : [];
		if ( $padding ) {
			$frame['spacing'] = [ 'padding' => $padding ];
		}

		if ( ! $frame ) {
			return '';
		}

		// The style engine runs every declaration through safecss_filter_attr().
		$styles = wp_style_engine_get_styles( $frame );

		return is_string( $styles['css'] ?? null ) ? $styles['css'] : '';
	}

	/**
	 * Print each tier's slides per view and spacing as custom properties.
	 *
	 * Until view.js builds Swiper the stylesheet can only lay the track out
	 * from what CSS can read, and the config is JSON. Without these a
	 * three-up carousel paints one full-width slide first, then reflows —
	 * a layout shift, and a first image fetched three times too wide.
	 *
	 * Only for a slider showing more than one slide on some tier: the
	 * stylesheet's fallbacks already describe one per view, and leaving those
	 * sliders alone keeps their markup exactly as saved.
	 *
	 * @param \WP_HTML_Tag_Processor $processor Positioned on the root.
	 * @param array                  $config    The config the slider renders with.
	 */
	private function add_layout_vars( \WP_HTML_Tag_Processor $processor, array $config ): void {
		$tiers = self::layout( $config );

		if ( max( array_column( $tiers, 'perView' ) ) <= 1 ) {
			return;
		}

		$vars = '';

		foreach ( $tiers as $tier => [ 'perView' => $per_view, 'space' => $space ] ) {
			$vars .= sprintf( '--gp-per-view-%1$s:%2$d;--gp-space-%1$s:%3$dpx;', $tier, $per_view, $space );
		}

		$style = trim( (string) $processor->get_attribute( 'style' ) );
		$processor->set_attribute( 'style', ( '' === $style ? '' : rtrim( $style, ';' ) . ';' ) . rtrim( $vars, ';' ) );
	}

	/**
	 * Slides per view and spacing per tier, bounded as config.js bounds them.
	 *
	 * The tier keys match the stylesheet's (`m`, `t`, `d`); the bounds match
	 * `RANGES` in schema.js, and a non-slide effect always shows one slide.
	 *
	 * @param array $config Decoded Swiper config.
	 * @return array<string, array{perView: int, space: int}> By tier.
	 */
	public static function layout( array $config ): array {
		$sliding = 'slide' === ( $config['effect'] ?? 'slide' );
		// Whole numbers read as config.js reads them (a leading number, as parseFloat finds one).
		$number = static function ( $value, int $fallback ): int {
			if ( is_int( $value ) || is_float( $value ) ) {
				return is_finite( (float) $value ) ? (int) floor( $value ) : $fallback;
			}

			if ( is_string( $value ) && preg_match( '/^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i', $value, $match ) ) {
				return (int) floor( (float) $match[0] );
			}

			return $fallback;
		};
		$read   = static function ( $source ) use ( $sliding, $number ): array {
			$source   = is_array( $source ) ? $source : [];
			$per_view = $number( $source['slidesPerView'] ?? null, 1 );
			$space    = $number( $source['spaceBetween'] ?? null, 0 );

			return [
				'perView' => $sliding ? max( 1, min( 6, $per_view ) ) : 1,
				'space'   => max( 0, min( 100, $space ) ),
			];
		};

		$breakpoints = is_array( $config['breakpoints'] ?? null ) ? $config['breakpoints'] : [];
		$mobile      = $read( $config );
		// A tier without a breakpoint of its own inherits the narrower one, as in Swiper.
		$tablet = isset( $breakpoints['768'] ) ? $read( $breakpoints['768'] ) : $mobile;

		return [
			'm' => $mobile,
			't' => $tablet,
			'd' => isset( $breakpoints['1024'] ) ? $read( $breakpoints['1024'] ) : $tablet,
		];
	}

	/**
	 * Swap an attribute's value only while it still holds the saved English.
	 *
	 * Untouched otherwise, so authored text survives and an English site's
	 * markup comes out exactly as saved.
	 *
	 * @param \WP_HTML_Tag_Processor $processor  Positioned on the tag.
	 * @param string                 $attribute  Attribute name.
	 * @param string                 $english    Value save.js writes.
	 * @param string                 $translated Value for this locale.
	 */
	private function replace_if_english( \WP_HTML_Tag_Processor $processor, string $attribute, string $english, string $translated ): void {
		if ( $translated !== $english && $english === $processor->get_attribute( $attribute ) ) {
			$processor->set_attribute( $attribute, $translated );
		}
	}
}
