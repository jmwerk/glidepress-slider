<?php
/**
 * Server rendering for the Query Slides block.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders `glidepress/query`: its template slide, once per post.
 *
 * Modelled on core's Post Template block. Each post's copy renders through a
 * `core/null` instance with `dynamic` off, so the block contributes no wrapper
 * of its own: the slides land directly in `.swiper-wrapper`, which is where
 * `view.js` counts them. `postId`/`postType` reach the template's blocks
 * through `render_block_context`, exactly as they do under Post Template, so
 * core's post blocks work unchanged inside it.
 */
class QuerySlides {

	/**
	 * Bounds mirrored by src/blocks/query/limits.js (checked by php-mirrors.test.js).
	 *
	 * @var array<string, array{0: int, 1: int}>
	 */
	private const LIMITS = [
		'perPage' => [ 1, 20 ],
		'offset'  => [ 0, 100 ],
	];

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'block_type_metadata_settings', [ $this, 'add_render_callback' ], 10, 2 );
	}

	/**
	 * Make `glidepress/query` dynamic when Plugin registers it from block.json.
	 *
	 * @param array $settings Block type settings.
	 * @param array $metadata block.json contents.
	 * @return array Settings, with the renderer for this block.
	 */
	public function add_render_callback( array $settings, array $metadata ): array {
		if ( 'glidepress/query' !== ( $metadata['name'] ?? null ) ) {
			return $settings;
		}

		$settings['render_callback'] = [ $this, 'render' ];
		// The template is rendered per post below; rendering it once more
		// first, with no post in context, would only be thrown away.
		$settings['skip_inner_blocks'] = true;

		return $settings;
	}

	/**
	 * Render the template slide for each post the query finds.
	 *
	 * @param array     $attributes Block attributes.
	 * @param string    $content    Unused: the inner blocks are skipped.
	 * @param \WP_Block $block      Block instance.
	 * @return string Slides, or '' when no post matches.
	 */
	public function render( array $attributes, string $content, \WP_Block $block ): string {
		$query  = new \WP_Query( $this->query_args( $attributes, $block ) );
		$slides = '';

		while ( $query->have_posts() ) {
			$query->the_post();

			$post_id   = get_the_ID();
			$post_type = get_post_type();
			$context   = static function ( array $context ) use ( $post_id, $post_type ): array {
				$context['postType'] = $post_type;
				$context['postId']   = $post_id;
				return $context;
			};

			$instance              = $block->parsed_block;
			$instance['blockName'] = 'core/null';

			// Early, as core's Post Template does, so other context filters see it.
			add_filter( 'render_block_context', $context, 1 );
			$slides .= ( new \WP_Block( $instance ) )->render( [ 'dynamic' => false ] );
			remove_filter( 'render_block_context', $context, 1 );
		}

		wp_reset_postdata();

		return $slides;
	}

	/**
	 * WP_Query arguments for a block's attributes.
	 *
	 * Attributes live in post content, so they are as trustworthy as the least
	 * privileged user who can edit the post: every one is validated here, and
	 * only post types visitors could view anyway are queried.
	 *
	 * @param array     $attributes Block attributes.
	 * @param \WP_Block $block      Block instance.
	 * @return array Query arguments.
	 */
	public function query_args( array $attributes, \WP_Block $block ): array {
		$post_type = (string) ( $attributes['postType'] ?? 'post' );

		if ( ! post_type_exists( $post_type ) || ! is_post_type_viewable( $post_type ) || 'attachment' === $post_type ) {
			$post_type = 'post';
		}

		$args = [
			'post_type'           => $post_type,
			'post_status'         => 'publish',
			'posts_per_page'      => $this->clamp( $attributes['perPage'] ?? 6, 'perPage' ),
			'offset'              => $this->clamp( $attributes['offset'] ?? 0, 'offset' ),
			'orderby'             => 'title' === ( $attributes['orderBy'] ?? null ) ? 'title' : 'date',
			'order'               => 'asc' === ( $attributes['order'] ?? null ) ? 'ASC' : 'DESC',
			'ignore_sticky_posts' => true,
			'no_found_rows'       => true,
		];

		$terms = $this->tax_terms( $attributes, $post_type );

		// Kept as 2.x built it, so a query_args filter reading category__in still finds it.
		if ( isset( $terms['category'] ) ) {
			$args['category__in'] = $terms['category'];
			unset( $terms['category'] );
		}

		if ( $terms ) {
			$args['tax_query'] = [ 'relation' => 'AND' ]; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query

			foreach ( $terms as $taxonomy => $ids ) {
				// Children off, as category__in and the editor's REST preview both have it.
				$args['tax_query'][] = [
					'taxonomy'         => $taxonomy,
					'terms'            => $ids,
					'include_children' => false,
				];
			}
		}

		if ( $attributes['excludeCurrent'] ?? true ) {
			$current = (int) ( $block->context['postId'] ?? ( is_singular() ? get_queried_object_id() : 0 ) );

			if ( $current > 0 ) {
				// One ID, at most 20 posts: dropping it later would shift offset and the filter's args.
				$args['post__not_in'] = [ $current ]; // phpcs:ignore WordPressVIPMinimum.Performance.WPQueryParams.PostNotIn_post__not_in
			}
		}

		/**
		 * Filter the WP_Query arguments behind a Query Slides block.
		 *
		 * @param array     $args       Query arguments.
		 * @param array     $attributes Block attributes.
		 * @param \WP_Block $block      Block instance.
		 * @return array Query arguments.
		 */
		return (array) apply_filters( 'glidepress_slider_query_args', $args, $attributes, $block );
	}

	/**
	 * Terms to filter by, per taxonomy. Mirrored by `taxTerms()` in src/blocks/query/limits.js.
	 *
	 * `taxQuery`, plus the 2.x `categories` as `category` when `taxQuery` names
	 * no category. Only taxonomies the editor could have offered survive:
	 * registered, in the REST API and attached to the post type.
	 *
	 * @param array  $attributes Block attributes.
	 * @param string $post_type  Validated post type.
	 * @return array<string, int[]> Term IDs by taxonomy; none left empty.
	 */
	private function tax_terms( array $attributes, string $post_type ): array {
		$requested = is_array( $attributes['taxQuery'] ?? null ) ? $attributes['taxQuery'] : [];

		if ( ! array_key_exists( 'category', $requested ) && ! empty( $attributes['categories'] ) ) {
			$requested['category'] = $attributes['categories'];
		}

		$terms = [];

		foreach ( $requested as $taxonomy => $ids ) {
			$taxonomy = (string) $taxonomy;
			$object   = get_taxonomy( $taxonomy );

			if ( ! $object || ! $object->show_in_rest || ! is_object_in_taxonomy( $post_type, $taxonomy ) ) {
				continue;
			}

			// intval, not absint: absint would turn a nonsense -2 into term 2.
			$ids = array_values(
				array_unique(
					array_filter(
						array_map( 'intval', (array) $ids ),
						static function ( int $id ): bool {
							return $id > 0;
						}
					)
				)
			);

			if ( $ids ) {
				$terms[ $taxonomy ] = $ids;
			}
		}

		return $terms;
	}

	/**
	 * Clamp a numeric attribute into its bounds.
	 *
	 * @param mixed  $value Stored value.
	 * @param string $key   Key in LIMITS.
	 * @return int Clamped value.
	 */
	private function clamp( $value, string $key ): int {
		[ $min, $max ] = self::LIMITS[ $key ];

		return max( $min, min( $max, is_numeric( $value ) ? (int) $value : $min ) );
	}
}
