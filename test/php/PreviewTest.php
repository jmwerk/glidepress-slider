<?php
/**
 * Integration tests for the live preview's server render.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\Preview;

/**
 * @covers \GlidePressSlider\Preview
 */
class PreviewTest extends WP_UnitTestCase {

	/**
	 * A slide with a wave along its top, which only the render pass draws.
	 */
	private const MARKUP = '<!-- wp:glidepress/slide {"dividerTop":"wave"} --><div class="wp-block-glidepress-slide swiper-slide"><p>One</p></div><!-- /wp:glidepress/slide -->';

	/**
	 * A fresh REST server with the route registered.
	 *
	 * @return void
	 */
	public function set_up(): void {
		parent::set_up();

		global $wp_rest_server;
		$wp_rest_server = new WP_REST_Server();

		( new Preview() )->init();
		do_action( 'rest_api_init', $wp_rest_server );
	}

	/**
	 * @return void
	 */
	public function tear_down(): void {
		global $wp_rest_server;
		$wp_rest_server = null;

		parent::tear_down();
	}

	/**
	 * POST to the preview route.
	 *
	 * @param array $params Body.
	 * @return WP_REST_Response The response.
	 */
	private function preview( array $params ): WP_REST_Response {
		$request = new WP_REST_Request( 'POST', '/' . Preview::NAMESPACE . Preview::ROUTE );
		$request->set_body_params( $params );

		return rest_do_request( $request );
	}

	/**
	 * @return void
	 */
	public function test_renders_what_the_published_page_adds(): void {
		$author = self::factory()->user->create( [ 'role' => 'author' ] );
		$post   = self::factory()->post->create( [ 'post_author' => $author ] );
		wp_set_current_user( $author );

		$response = $this->preview(
			[
				'markup' => self::MARKUP,
				'postId' => $post,
			]
		);

		$this->assertSame( 200, $response->get_status() );
		$this->assertStringContainsString( 'glidepress-slide__divider--top', $response->get_data()['html'] );
	}

	/**
	 * @return void
	 */
	public function test_puts_the_global_post_back(): void {
		$author = self::factory()->user->create( [ 'role' => 'author' ] );
		wp_set_current_user( $author );

		$GLOBALS['post'] = null;
		$this->preview(
			[
				'markup' => self::MARKUP,
				'postId' => self::factory()->post->create( [ 'post_author' => $author ] ),
			]
		);

		$this->assertNull( $GLOBALS['post'] );
	}

	/**
	 * @return void
	 */
	public function test_refuses_a_post_the_user_cannot_edit(): void {
		$other = self::factory()->post->create( [ 'post_author' => self::factory()->user->create( [ 'role' => 'editor' ] ) ] );
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'contributor' ] ) );

		$response = $this->preview(
			[
				'markup' => self::MARKUP,
				'postId' => $other,
			]
		);

		$this->assertSame( 403, $response->get_status() );
	}

	/**
	 * @return void
	 */
	public function test_outside_a_post_needs_edit_posts(): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'subscriber' ] ) );
		$this->assertSame( 403, $this->preview( [ 'markup' => self::MARKUP ] )->get_status() );

		wp_set_current_user( self::factory()->user->create( [ 'role' => 'contributor' ] ) );
		$this->assertSame( 200, $this->preview( [ 'markup' => self::MARKUP ] )->get_status() );
	}

	/**
	 * A slide carrying a script, as only a user with unfiltered_html could save it.
	 */
	private const SCRIPTED = '<!-- wp:glidepress/slide --><div class="wp-block-glidepress-slide swiper-slide"><p>One</p><script>alert(1)</script></div><!-- /wp:glidepress/slide -->';

	/**
	 * @return void
	 */
	public function test_strips_what_saving_would_for_users_without_unfiltered_html(): void {
		$author = self::factory()->user->create( [ 'role' => 'author' ] );
		wp_set_current_user( $author );

		$html = $this->preview(
			[
				'markup' => self::SCRIPTED,
				'postId' => self::factory()->post->create( [ 'post_author' => $author ] ),
			]
		)->get_data()['html'];

		$this->assertStringNotContainsString( '<script', $html );
		$this->assertStringContainsString( '<p>One</p>', $html );
	}

	/**
	 * @return void
	 */
	public function test_keeps_scripts_for_users_with_unfiltered_html(): void {
		$admin = self::factory()->user->create( [ 'role' => 'administrator' ] );
		wp_set_current_user( $admin );
		if ( is_multisite() ) {
			grant_super_admin( $admin );
		}

		$html = $this->preview( [ 'markup' => self::SCRIPTED ] )->get_data()['html'];

		$this->assertStringContainsString( '<script>alert(1)</script>', $html );
	}

	/**
	 * @return void
	 */
	public function test_refuses_visitors(): void {
		wp_set_current_user( 0 );

		$this->assertSame( 401, $this->preview( [ 'markup' => self::MARKUP ] )->get_status() );
	}
}
