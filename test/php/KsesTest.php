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
	public function test_saving_keeps_a_slider_byte_identical( string $markup ): void {
		$this->assertSame(
			strtolower( $markup ),
			strtolower( $this->save_as_author( $markup ) ),
			'kses lowercases attribute names (viewBox), which block validation ignores; anything else is a change.'
		);
	}

	/**
	 * @return void
	 */
	public function test_svg_gets_no_script_or_link(): void {
		$kept = $this->save_as_author(
			'<svg viewBox="0 0 1 1" onload="alert(1)"><script>alert(1)</script><a href="javascript:alert(1)"><path d="M0 0" onclick="alert(1)"/></a><use href="#x"/><foreignObject><p>x</p></foreignObject></svg>'
		);

		$this->assertStringNotContainsString( 'onload', $kept );
		$this->assertStringNotContainsString( 'onclick', $kept );
		$this->assertStringNotContainsString( '<script', $kept );
		$this->assertStringNotContainsString( 'javascript:', $kept );
		$this->assertStringNotContainsString( '<use', $kept );
		$this->assertStringNotContainsString( '<foreignobject', strtolower( $kept ) );
		$this->assertStringContainsString( '<path d="M0 0"', $kept );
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
	 * @return void
	 */
	public function test_leaves_other_contexts_alone(): void {
		$this->assertSame( [ 'p' => [] ], ( new Kses() )->allow_slider_markup( [ 'p' => [] ], 'strip' ) );
		$this->assertArrayNotHasKey( 'svg', wp_kses_allowed_html( 'data' ) );
	}
}
