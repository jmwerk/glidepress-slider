<?php
/**
 * Integration tests for what kses leaves of a slider.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Kses;

/**
 * @covers \GlidePressSlider\Kses
 */
class KsesTest extends WP_UnitTestCase {

	/**
	 * What WordPress does to the post content of a user without unfiltered_html.
	 *
	 * @param string $html Markup.
	 * @return string What saving keeps.
	 */
	private function save_as_author( string $html ): string {
		return wp_unslash( wp_filter_post_kses( wp_slash( $html ) ) );
	}

	/**
	 * Markup with each tag's attributes lowercased and sorted, the differences validation ignores.
	 *
	 * Kses lowercases attribute names (viewBox), and from WordPress 7.2 also sorts them.
	 *
	 * @param string $html Markup.
	 * @return string The same markup in canonical form.
	 */
	private function canonical( string $html ): string {
		return (string) preg_replace_callback(
			'/<([a-z][\w:-]*)((?:\s+[^\s=\/>]+(?:="[^"]*")?)*)\s*(\/?)>/i',
			static function ( array $tag ): string {
				preg_match_all( '/([^\s=\/>]+)(?:="([^"]*)")?/', $tag[2], $pairs, PREG_SET_ORDER );
				$attributes = [];
				foreach ( $pairs as $pair ) {
					$attributes[] = strtolower( $pair[1] ) . ( isset( $pair[2] ) ? '="' . $pair[2] . '"' : '' );
				}
				sort( $attributes );

				return '<' . strtolower( $tag[1] ) . ( $attributes ? ' ' . implode( ' ', $attributes ) : '' ) . $tag[3] . '>';
			},
			$html
		);
	}

	/**
	 * @return string[][] Each shipped pattern's markup, which covers what a slider saves.
	 */
	public function patterns(): array {
		$cases = [];
		foreach ( glob( dirname( __DIR__, 2 ) . '/patterns/*.php' ) as $file ) {
			ob_start();
			include $file;
			$cases[ basename( $file ) ] = [ (string) ob_get_clean() ];
		}

		return $cases;
	}

	/**
	 * @dataProvider patterns
	 *
	 * @param string $markup A pattern's markup.
	 * @return void
	 */
	public function test_saving_keeps_a_slider_intact( string $markup ): void {
		$this->assertSame(
			$this->canonical( $markup ),
			$this->canonical( $this->save_as_author( $markup ) ),
			'Only attribute case and order may change, which block validation ignores; anything else is a change.'
		);
	}

	/**
	 * @return void
	 */
	public function test_svg_gets_no_script_or_link(): void {
		$kept = $this->save_as_author(
			'<svg viewBox="0 0 1 1" onload="alert(1)"><script>alert(1)</script><a href="javascript:alert(1)"><path d="M0 0" onclick="alert(1)"/></a><use href="#x"/></svg>'
		);

		$this->assertStringNotContainsString( 'onload', $kept );
		$this->assertStringNotContainsString( 'onclick', $kept );
		$this->assertStringNotContainsString( '<script', $kept );
		$this->assertStringNotContainsString( 'javascript:', $kept );
		$this->assertStringNotContainsString( '<use', $kept );
		$this->assertStringContainsString( '<path d="M0 0"', $kept );
	}

	/**
	 * Before 7.2 kses drops the element; from 7.2 it drops the whole SVG. Either is safe.
	 *
	 * @return void
	 */
	public function test_svg_gets_no_foreign_object(): void {
		$kept = strtolower(
			$this->save_as_author( '<svg viewBox="0 0 1 1"><foreignObject><p>x</p></foreignObject><path d="M0 0"/></svg>' )
		);

		$this->assertStringNotContainsString( '<foreignobject', $kept );
		$this->assertStringNotContainsString( '<p>', $kept );
	}

	/**
	 * @return void
	 */
	public function test_allows_only_plain_color_functions(): void {
		$this->assertSame( '--a:rgba(0,0,0,0.5)', safecss_filter_attr( '--a:rgba(0,0,0,0.5)' ) );
		$this->assertSame( 'color:hsl(10 20% 30% / .5)', safecss_filter_attr( 'color:hsl(10 20% 30% / .5)' ) );
		$this->assertSame( '', safecss_filter_attr( '--a:rgba(0,0,0,url(x))' ) );
		$this->assertSame( '', safecss_filter_attr( '--a:rgb(1,2,3)\\' ) );
		$this->assertSame( '', safecss_filter_attr( 'background:image(x)' ) );
	}

	/**
	 * A palette swatch is stored as its preset's custom property.
	 *
	 * @return void
	 */
	public function test_saving_keeps_preset_colors(): void {
		$markup = '<div class="wp-block-glidepress-slider" style="--arrow-color:var(--wp--preset--color--base);--pagination-color:var(--wp--preset--color--accent-1)"></div>';

		$this->assertSame( $markup, $this->save_as_author( $markup ) );
	}

	/**
	 * Core alone keeps rgba() in a gradient but not as a plain colour, as ksesStrip() in
	 * compatibility.test.js has it, so fixed content with a gradient needs no deprecation.
	 *
	 * @return void
	 */
	public function test_core_keeps_colors_inside_gradients(): void {
		$gradient = 'background:linear-gradient(90deg,rgba(0,0,0,0.7) 0%,rgba(0,0,0,0) 100%)';

		$this->assertSame( $gradient, safecss_filter_attr( $gradient ) );

		remove_all_filters( 'safecss_filter_attr_allow_css' );
		$this->assertSame( $gradient, safecss_filter_attr( $gradient ) );
		$this->assertSame( '', safecss_filter_attr( 'background-color:rgba(0,0,0,0.5)' ) );
	}

	/**
	 * @return void
	 */
	public function test_leaves_other_contexts_alone(): void {
		$this->assertSame( [ 'p' => [] ], ( new Kses() )->allow_slider_markup( [ 'p' => [] ], 'strip' ) );
		$this->assertArrayNotHasKey( 'svg', wp_kses_allowed_html( 'data' ) );
	}
}
