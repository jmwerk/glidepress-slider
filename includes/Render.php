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
		$this->filter_config( $processor, $block );

		$labels = [
			'glidepress-slider__prev' => [ 'Previous slide', __( 'Previous slide', 'glidepress-slider' ) ],
			'glidepress-slider__next' => [ 'Next slide', __( 'Next slide', 'glidepress-slider' ) ],
		];
		$slide  = _x( 'slide', 'aria-roledescription', 'glidepress-slider' );

		// A nested slider is already done (inner blocks render first), so
		// meeting its controls again here only finds them translated.
		while ( $processor->next_tag() ) {
			if ( 'IFRAME' === $processor->get_tag() ) {
				$this->enable_youtube_api( $processor );
				continue;
			}

			$this->replace_if_english( $processor, 'aria-roledescription', 'slide', $slide );

			foreach ( $labels as $class => [ $english, $translated ] ) {
				if ( $processor->has_class( $class ) ) {
					$this->replace_if_english( $processor, 'aria-label', $english, $translated );
				}
			}
		}

		return $processor->get_updated_html();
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
	 */
	private function filter_config( \WP_HTML_Tag_Processor $processor, array $block ): void {
		$raw = $processor->get_attribute( 'data-swiper-config' );

		if ( ! is_string( $raw ) ) {
			return;
		}

		$config = json_decode( $raw, true );

		if ( ! is_array( $config ) ) {
			return;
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
			return;
		}

		$json = wp_json_encode( $filtered, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );

		if ( is_string( $json ) ) {
			$processor->set_attribute( 'data-swiper-config', $json );
		}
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
