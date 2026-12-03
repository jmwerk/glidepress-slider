<?php
/**
 * Lets the markup a slider saves through kses unchanged.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Keeps what kses would strip from a slider saved by a user without `unfiltered_html`.
 *
 * Saving runs such a user's post through kses, and anything it removes leaves
 * stored markup that no longer matches what the block saves: the editor then
 * reports the slider as invalid the next time the post opens. Three things in
 * a slider's markup are not on kses's list:
 *
 * - the arrows' inline `<svg>` icons;
 * - `aria-roledescription` on the slider and its slides;
 * - `rgb()`/`rgba()`/`hsl()`/`hsla()` control colours, since
 *   `safecss_filter_attr()` refuses any parenthesis outside its own short list
 *   of functions.
 *
 * None can carry a script or a URL: the SVG elements get no `href`, no event
 * handlers and no `<script>`/`<foreignObject>`, and a colour function may hold
 * only numbers, units and separators.
 */
class Kses {

	/**
	 * A colour function holding nothing but numbers, units and separators.
	 */
	private const COLOR_FUNCTION = '/\b(?:rgba?|hsla?)\(\s*[-+0-9.%a-z\s,\/]*\)/i';

	/**
	 * What core rejects once its own allowed functions are removed (kses.php).
	 */
	private const UNSAFE = '%[\\\(&=}]|/\*%';

	/**
	 * The SVG a slider saves, and the attributes it may carry.
	 */
	private const SVG = [
		'svg'  => [
			'xmlns'       => true,
			'viewbox'     => true,
			'width'       => true,
			'height'      => true,
			'fill'        => true,
			'class'       => true,
			'aria-hidden' => true,
			'focusable'   => true,
		],
		'path' => [
			'd'    => true,
			'fill' => true,
		],
	];

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'wp_kses_allowed_html', [ $this, 'allow_slider_markup' ], 10, 2 );
		add_filter( 'safecss_filter_attr_allow_css', [ $this, 'allow_color_functions' ], 10, 2 );
	}

	/**
	 * Add the arrows' SVG and `aria-roledescription` to post content's allowed HTML.
	 *
	 * @param array<string, array<string, bool>>|mixed $tags    Allowed tags and their attributes.
	 * @param string|mixed                             $context The kses context.
	 * @return array<string, array<string, bool>>|mixed The allowed tags.
	 */
	public function allow_slider_markup( $tags, $context ) {
		if ( 'post' !== $context || ! is_array( $tags ) ) {
			return $tags;
		}

		foreach ( self::SVG as $tag => $attributes ) {
			$tags[ $tag ] = array_merge( $tags[ $tag ] ?? [], $attributes );
		}
		$tags['div']['aria-roledescription'] = true;

		return $tags;
	}

	/**
	 * Allow a declaration whose only remaining parentheses are colour functions.
	 *
	 * @param bool   $allow_css       Whether core considers the declaration safe.
	 * @param string $css_test_string The declaration, with core's allowed functions removed.
	 * @return bool Whether to keep the declaration.
	 */
	public function allow_color_functions( $allow_css, $css_test_string ): bool {
		if ( $allow_css || ! is_string( $css_test_string ) ) {
			return (bool) $allow_css;
		}

		$rest = preg_replace( self::COLOR_FUNCTION, '', $css_test_string );

		return null !== $rest && $rest !== $css_test_string && 0 === preg_match( self::UNSAFE, $rest );
	}
}
