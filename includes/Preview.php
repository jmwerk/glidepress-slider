<?php
/**
 * Server render for the editor's live preview.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders a slider's saved markup the way the published page would.
 *
 * Saved markup is only half of a published slider: Render.php, Slides.php and
 * QuerySlides.php finish it per request (translations, the config filter,
 * shape dividers, slide links, Query Slides' posts). The live preview posts
 * the block's markup here and shows what comes back, so none of that has to
 * be mirrored in JavaScript.
 *
 * Only for someone who can edit the post the slider is in, as core's block
 * renderer requires: they can already save and preview the same markup.
 * Without `unfiltered_html`, the markup gets the kses pass saving would give
 * it: the frame shares the admin's origin, so it must not run a script that
 * the post could never keep.
 */
class Preview {

	public const NAMESPACE = 'glidepress/v1';

	public const ROUTE = '/preview';

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_action( 'rest_api_init', [ $this, 'register_route' ] );
	}

	/**
	 * Register the preview route.
	 */
	public function register_route(): void {
		register_rest_route(
			self::NAMESPACE,
			self::ROUTE,
			[
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => [ $this, 'render' ],
				'permission_callback' => [ $this, 'can_preview' ],
				'args'                => [
					'markup' => [
						'type'              => 'string',
						'required'          => true,
						'sanitize_callback' => [ $this, 'sanitize_markup' ],
					],
					'postId' => [
						'type'    => 'integer',
						'minimum' => 0,
						'default' => 0,
					],
				],
			]
		);
	}

	/**
	 * Whoever can edit the post; outside a post (widgets, templates), whoever can edit posts.
	 *
	 * @param \WP_REST_Request $request The request.
	 * @return bool Whether the preview may be rendered.
	 */
	public function can_preview( \WP_REST_Request $request ): bool {
		$post_id = (int) $request['postId'];

		return $post_id > 0
			? current_user_can( 'edit_post', $post_id )
			: current_user_can( 'edit_posts' );
	}

	/**
	 * Give the markup the kses pass saving would, unless the user may save unfiltered HTML.
	 *
	 * The preview must not run anything the post itself could never keep.
	 *
	 * @param mixed $markup The submitted block markup.
	 * @return string The markup, filtered as saving would filter it.
	 */
	public function sanitize_markup( $markup ): string {
		$markup = is_string( $markup ) ? $markup : '';

		return current_user_can( 'unfiltered_html' ) ? $markup : wp_kses_post( $markup );
	}

	/**
	 * Render the markup with the post as context, so Query Slides can leave it out as it would.
	 *
	 * @param \WP_REST_Request $request The request.
	 * @return \WP_REST_Response The rendered HTML.
	 */
	public function render( \WP_REST_Request $request ): \WP_REST_Response {
		global $post;

		$post_id  = (int) $request['postId'];
		$previous = $post;

		if ( $post_id > 0 ) {
			// phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- restored below; render_block() reads its context from it.
			$post = get_post( $post_id );
			setup_postdata( $post );
		}

		$html = do_blocks( (string) $request['markup'] );

		// phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- restoring the value saved above.
		$post = $previous;
		if ( $previous instanceof \WP_Post ) {
			setup_postdata( $previous );
		}

		return new \WP_REST_Response( [ 'html' => $html ] );
	}
}
