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
		'perPage' => [ 1, 50 ],
		'offset'  => [ 0, 100 ],
	];

	/**
	 * `orderBy` values, as block.json's enum lists them (php-mirrors.test.js); others mean `date`.
	 *
	 * @var string[]
	 */
	private const ORDER_BY = [
		'date',
		'modified',
		'title',
		'menu_order',
		'rand',
	];

	/**
	 * WP_Query variable carrying the sticky post IDs to put first.
	 */
	public const STICKY_FIRST = 'glidepress_sticky_first';

	/**
	 * Ceiling on what `glidepress_slider_query_max` may raise the post count to:
	 * the editor previews through the REST API, which serves at most 100 a page.
	 */
	private const MAX_CEILING = 100;

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		add_filter( 'block_type_metadata_settings', [ $this, 'add_render_callback' ], 10, 2 );
		add_filter( 'posts_orderby', [ $this, 'sticky_first' ], 10, 2 );
		add_action( 'enqueue_block_editor_assets', [ $this, 'editor_settings' ] );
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
	 * @return string Slides, or what `glidepress_slider_query_empty` gives when no post matches.
	 */
	public function render( array $attributes, string $content, \WP_Block $block ): string {
		$query  = $this->inherited_query( $attributes ) ?? new \WP_Query( $this->query_args( $attributes, $block ) );
		$slides = $this->slides( $query, $block );

		if ( '' !== $slides ) {
			return $slides;
		}

		/**
		 * Filter what a Query Slides block shows when no post matches.
		 *
		 * Nothing by default: a slider left with no slide at all is then left out
		 * of the page (see `glidepress_slider_hide_empty`). Return slide markup,
		 * such as a `<div class="swiper-slide">`, to show a message instead.
		 *
		 * @param string    $html       Markup for the empty query.
		 * @param array     $attributes Block attributes.
		 * @param \WP_Block $block      Block instance.
		 * @return string Markup.
		 */
		return (string) apply_filters( 'glidepress_slider_query_empty', '', $attributes, $block );
	}

	/**
	 * Pass the editor the post count ceiling, as `glidepress_slider_query_max` leaves it.
	 */
	public function editor_settings(): void {
		$type = \WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/query' );

		foreach ( (array) ( $type->editor_script_handles ?? [] ) as $handle ) {
			wp_add_inline_script(
				$handle,
				'window.glidepressSliderQuery = ' . wp_json_encode( [ 'max' => $this->max_posts() ] ) . ';',
				'before'
			);
		}
	}

	/**
	 * Most posts one block may show.
	 *
	 * @return int Post count ceiling.
	 */
	public function max_posts(): int {
		/**
		 * Filter the most posts a Query Slides block may show.
		 *
		 * Kept between 1 and 100, the most the editor's preview can fetch.
		 *
		 * @param int $max Post count ceiling. Default 50.
		 * @return int Post count ceiling.
		 */
		$max = (int) apply_filters( 'glidepress_slider_query_max', self::LIMITS['perPage'][1] );

		return max( 1, min( self::MAX_CEILING, $max ) );
	}

	/**
	 * Render the template slide once per post of a query.
	 *
	 * @param \WP_Query $query Query to loop over.
	 * @param \WP_Block $block Block instance.
	 * @return string Slides.
	 */
	private function slides( \WP_Query $query, \WP_Block $block ): string {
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
	 * The page's own query, for a block set to inherit it on a page that lists posts.
	 *
	 * Like core's Query Loop, it reuses the main query rather than running it
	 * again: no extra database query, and its pagination and `pre_get_posts`
	 * changes come along. Anywhere else (a single post, the editor's preview,
	 * which runs in a REST request) the block's own settings apply.
	 *
	 * @param array $attributes Block attributes.
	 * @return \WP_Query|null A copy of the main query, or null to use the block's settings.
	 */
	public function inherited_query( array $attributes ): ?\WP_Query {
		global $wp_query;

		if ( empty( $attributes['inherit'] ) || ! $wp_query instanceof \WP_Query ) {
			return null;
		}

		if ( ! $wp_query->is_archive() && ! $wp_query->is_home() && ! $wp_query->is_search() ) {
			return null;
		}

		$query = clone $wp_query;
		// The main loop may already be part way through, or done, by the time this renders.
		$query->rewind_posts();

		return $query;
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
			'orderby'             => $this->order_by( $attributes ),
			'order'               => 'asc' === ( $attributes['order'] ?? null ) ? 'ASC' : 'DESC',
			'ignore_sticky_posts' => true,
			'no_found_rows'       => true,
		];

		$current = 0;

		if ( $attributes['excludeCurrent'] ?? true ) {
			$current = (int) ( $block->context['postId'] ?? ( is_singular() ? get_queried_object_id() : 0 ) );
		}

		$include = $this->include_ids( $attributes );

		if ( $include ) {
			// WP_Query ignores post__not_in beside post__in, so leave the current post out here.
			$include = array_values( array_diff( $include, [ $current ] ) );
			// An empty post__in would match every post; 0 matches none.
			$include = $include ? $include : [ 0 ];

			// Hand-picked posts are the whole query, in the order they were picked.
			$args['post__in']       = $include;
			$args['orderby']        = 'post__in';
			$args['posts_per_page'] = count( $include );
			$args['offset']         = 0;
			unset( $args['order'] );
		} else {
			$args = $this->filter_args( $args, $attributes, $post_type );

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
	 * Add the sticky and taxonomy filters to a query that does not pick its posts by hand.
	 *
	 * @param array  $args       Query arguments.
	 * @param array  $attributes Block attributes.
	 * @param string $post_type  Validated post type.
	 * @return array Query arguments.
	 */
	private function filter_args( array $args, array $attributes, string $post_type ): array {
		$sticky = 'post' === $post_type && ! empty( $attributes['stickyFirst'] ) ? $this->sticky_ids() : [];

		// WP_Query's own sticky handling is skipped deliberately: it only runs for an
		// unfiltered query and fetches stickies past the filters and the post count.
		if ( $sticky ) {
			$args[ self::STICKY_FIRST ] = $sticky;
		}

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

		return $args;
	}

	/**
	 * Hand-picked post IDs: positive, distinct, at most the post count's maximum.
	 * Mirrored by `includeIds()` in src/blocks/query/limits.js.
	 *
	 * Only IDs are checked here; the query itself drops any that are not a
	 * published post of the validated post type.
	 *
	 * @param array $attributes Block attributes.
	 * @return int[] Post IDs, in the order picked.
	 */
	private function include_ids( array $attributes ): array {
		$ids = array_filter(
			array_map( 'intval', (array) ( $attributes['include'] ?? [] ) ),
			static function ( int $id ): bool {
				return $id > 0;
			}
		);

		return array_slice( array_values( array_unique( $ids ) ), 0, $this->max_posts() );
	}

	/**
	 * Put sticky posts ahead of the rest in a query built by query_args().
	 *
	 * Done in ORDER BY rather than with a second query, so the filters, the offset
	 * and the post count apply to stickies and the rest alike.
	 *
	 * @param string    $orderby ORDER BY clause.
	 * @param \WP_Query $query   The query.
	 * @return string ORDER BY clause.
	 */
	public function sticky_first( $orderby, $query ) {
		$ids = $query instanceof \WP_Query ? $query->get( self::STICKY_FIRST ) : null;

		if ( ! is_array( $ids ) ) {
			return $orderby;
		}

		$ids = array_filter( array_map( 'intval', $ids ) );

		if ( ! $ids ) {
			return $orderby;
		}

		global $wpdb;

		$sticky = "{$wpdb->posts}.ID IN (" . implode( ',', $ids ) . ') DESC';

		return '' === (string) $orderby ? $sticky : $sticky . ', ' . $orderby;
	}

	/**
	 * WP_Query `orderby` for the block's `orderBy`.
	 *
	 * @param array $attributes Block attributes.
	 * @return string|array Order.
	 */
	private function order_by( array $attributes ) {
		$order_by = in_array( $attributes['orderBy'] ?? null, self::ORDER_BY, true ) ? $attributes['orderBy'] : 'date';

		// Most posts share menu order 0; title keeps their order stable from one load to the next.
		if ( 'menu_order' === $order_by ) {
			return [
				'menu_order' => 'asc' === ( $attributes['order'] ?? null ) ? 'ASC' : 'DESC',
				'title'      => 'ASC',
			];
		}

		return $order_by;
	}

	/**
	 * IDs of the site's sticky posts.
	 *
	 * @return int[] Post IDs.
	 */
	private function sticky_ids(): array {
		return array_values(
			array_filter(
				array_map( 'intval', (array) get_option( 'sticky_posts', [] ) ),
				static function ( int $id ): bool {
					return $id > 0;
				}
			)
		);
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

		if ( 'perPage' === $key ) {
			$max = $this->max_posts();
		}

		return max( $min, min( $max, is_numeric( $value ) ? (int) $value : $min ) );
	}
}
