<?php
/**
 * Integration tests for the Query Slides block's server rendering.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

use GlidePressSlider\QuerySlides;

/**
 * @covers \GlidePressSlider\QuerySlides
 */
class QuerySlidesTest extends WP_UnitTestCase {

	/**
	 * Serialized Query Slides block whose template slide shows the post title.
	 *
	 * @param array  $attrs       Query block attributes.
	 * @param string $slide_attrs The template slide's attributes, as JSON.
	 * @return string Block markup.
	 */
	private function query_block( array $attrs = [], string $slide_attrs = '' ): string {
		return sprintf( '<!-- wp:glidepress/query %s -->', [] === $attrs ? '' : wp_json_encode( $attrs ) )
			. '<!-- wp:glidepress/slide ' . $slide_attrs . ' --><div class="wp-block-glidepress-slide swiper-slide" aria-roledescription="slide">'
			. '<!-- wp:post-title /-->'
			. '</div><!-- /wp:glidepress/slide -->'
			. '<!-- /wp:glidepress/query -->';
	}

	/**
	 * A slider holding one static slide and a Query Slides block.
	 *
	 * @param array $attrs Query block attributes.
	 * @return string Block markup.
	 */
	private function slider( array $attrs = [] ): string {
		return '<!-- wp:glidepress/slider --><div class="wp-block-glidepress-slider glidepress-slider"><div class="swiper"><div class="swiper-wrapper">'
			. '<!-- wp:glidepress/slide --><div class="wp-block-glidepress-slide swiper-slide" aria-roledescription="slide">Static</div><!-- /wp:glidepress/slide -->'
			. $this->query_block( $attrs )
			. '</div></div></div><!-- /wp:glidepress/slider -->';
	}

	/**
	 * Text of each slide that is a direct child of the slider's track.
	 *
	 * The direct-child requirement is the point: view.js counts
	 * `:scope > .swiper-wrapper > .swiper-slide`, so a wrapper element around
	 * the generated slides would hide them from Swiper.
	 *
	 * @param string $html Rendered markup.
	 * @return string[] Slide texts.
	 */
	private function track_slides( string $html ): array {
		$document = new DOMDocument();
		libxml_use_internal_errors( true );
		$document->loadHTML( '<?xml encoding="utf-8"?><body>' . $html . '</body>' );
		libxml_clear_errors();

		$xpath = new DOMXPath( $document );
		$texts = [];

		foreach ( $xpath->query( '//div[contains(@class,"swiper-wrapper")]/div[contains(@class,"swiper-slide")]' ) as $slide ) {
			$texts[] = trim( $slide->textContent ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- DOM API.
		}

		return $texts;
	}

	/**
	 * Create published posts with ascending dates.
	 *
	 * @param string[] $titles Titles, oldest first.
	 * @param array    $extra  Further post fields.
	 * @return int[] Post IDs, in the same order.
	 */
	private function posts( array $titles, array $extra = [] ): array {
		$ids = [];

		foreach ( $titles as $index => $title ) {
			$ids[] = self::factory()->post->create(
				array_merge(
					[
						'post_title' => $title,
						'post_date'  => sprintf( '2026-01-%02d 10:00:00', $index + 1 ),
					],
					$extra
				)
			);
		}

		return $ids;
	}

	/**
	 * @return void
	 */
	public function test_is_registered_as_a_dynamic_block_that_skips_its_template(): void {
		$block = WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/query' );

		$this->assertNotNull( $block );
		$this->assertTrue( $block->is_dynamic() );
		$this->assertTrue( $block->skip_inner_blocks );
		$this->assertContains( 'glidepress/query', WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/slide' )->parent );
	}

	/**
	 * @return void
	 */
	public function test_repeats_the_template_slide_per_post_directly_in_the_track(): void {
		$this->posts( [ 'Oldest', 'Middle', 'Newest' ] );

		$html = do_blocks( $this->slider() );

		$this->assertSame( [ 'Static', 'Newest', 'Middle', 'Oldest' ], $this->track_slides( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_honours_count_offset_and_order(): void {
		$this->posts( [ 'A', 'B', 'C', 'D' ] );

		$html = do_blocks(
			$this->slider(
				[
					'perPage' => 2,
					'offset'  => 1,
					'orderBy' => 'title',
					'order'   => 'asc',
				]
			)
		);

		$this->assertSame( [ 'Static', 'B', 'C' ], $this->track_slides( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_filters_by_category(): void {
		$news = self::factory()->category->create( [ 'name' => 'News' ] );
		$this->posts( [ 'Unfiled' ] );
		$this->posts( [ 'Filed' ], [ 'post_category' => [ $news ] ] );

		$html = do_blocks( $this->slider( [ 'categories' => [ $news ] ] ) );

		$this->assertSame( [ 'Static', 'Filed' ], $this->track_slides( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_excludes_the_post_it_is_shown_on(): void {
		[ $first, $second ] = $this->posts( [ 'First', 'Second' ] );

		$block = new WP_Block( parse_blocks( $this->query_block() )[0], [ 'postId' => $second ] );

		$this->assertSame( [ $second ], ( new QuerySlides() )->query_args( [], $block )['post__not_in'] );

		$kept = new WP_Block( parse_blocks( $this->query_block( [ 'excludeCurrent' => false ] ) )[0], [ 'postId' => $first ] );
		$this->assertArrayNotHasKey( 'post__not_in', ( new QuerySlides() )->query_args( [ 'excludeCurrent' => false ], $kept ) );
	}

	/**
	 * @return void
	 */
	public function test_validates_what_post_content_supplies(): void {
		register_post_type( 'gp_private', [ 'public' => false ] );
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );
		$query = new QuerySlides();

		$args = $query->query_args(
			[
				'postType'   => 'gp_private',
				'perPage'    => 500,
				'offset'     => -3,
				'orderBy'    => 'comment_count',
				'order'      => 'sideways',
				'categories' => [ '7', 'x', -2 ],
			],
			$block
		);

		// A private type would expose content visitors cannot otherwise reach.
		$this->assertSame( 'post', $args['post_type'] );
		$this->assertSame( 'publish', $args['post_status'] );
		$this->assertSame( 50, $args['posts_per_page'] );
		$this->assertSame( 0, $args['offset'] );
		$this->assertSame( 'date', $args['orderby'] );
		$this->assertSame( 'DESC', $args['order'] );
		$this->assertSame( [ 7 ], $args['category__in'] );

		$this->assertSame( 'post', $query->query_args( [ 'postType' => 'attachment' ], $block )['post_type'] );

		unregister_post_type( 'gp_private' );
	}

	/**
	 * @return void
	 */
	public function test_ignores_categories_for_a_post_type_without_them(): void {
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );

		$args = ( new QuerySlides() )->query_args(
			[
				'postType'   => 'page',
				'categories' => [ 3 ],
			],
			$block
		);

		$this->assertSame( 'page', $args['post_type'] );
		$this->assertArrayNotHasKey( 'category__in', $args );
	}

	/**
	 * @return void
	 */
	public function test_filters_by_any_taxonomy(): void {
		register_taxonomy(
			'gp_genre',
			'post',
			[
				'show_in_rest' => true,
				'hierarchical' => true,
			]
		);
		$jazz  = self::factory()->term->create( [ 'taxonomy' => 'gp_genre' ] );
		$bebop = self::factory()->term->create(
			[
				'taxonomy' => 'gp_genre',
				'parent'   => $jazz,
			]
		);
		$live  = self::factory()->tag->create();

		[ $both, $genre, $child ] = $this->posts( [ 'Both', 'Genre only', 'Child genre' ] );
		wp_set_object_terms( $both, [ $jazz ], 'gp_genre' );
		wp_set_object_terms( $both, [ $live ], 'post_tag' );
		wp_set_object_terms( $genre, [ $jazz ], 'gp_genre' );
		wp_set_object_terms( $child, [ $bebop ], 'gp_genre' );

		$html = do_blocks( $this->slider( [ 'taxQuery' => [ 'gp_genre' => [ $jazz ] ] ] ) );
		// Children are left out, as the editor's REST preview leaves them out.
		$this->assertSame( [ 'Static', 'Genre only', 'Both' ], $this->track_slides( $html ) );

		$html = do_blocks(
			$this->slider(
				[
					'taxQuery' => [
						'gp_genre' => [ $jazz ],
						'post_tag' => [ $live ],
					],
				]
			)
		);
		$this->assertSame( [ 'Static', 'Both' ], $this->track_slides( $html ) );

		unregister_taxonomy( 'gp_genre' );
	}

	/**
	 * @return void
	 */
	public function test_drops_taxonomies_the_editor_could_not_offer(): void {
		register_post_type( 'gp_product', [ 'public' => true ] );
		register_taxonomy( 'gp_product_cat', 'gp_product', [ 'show_in_rest' => true ] );
		register_taxonomy( 'gp_hidden', 'gp_product', [ 'show_in_rest' => false ] );
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );

		$args = ( new QuerySlides() )->query_args(
			[
				'postType' => 'gp_product',
				'taxQuery' => [
					'gp_product_cat' => [ '5', 'x', -1, 5, 6 ],
					'gp_hidden'      => [ 7 ],
					'post_tag'       => [ 8 ],
					'gp_unknown'     => [ 9 ],
					'0'              => [ 10 ],
				],
			],
			$block
		);

		// A custom post type's own taxonomy needs no special casing; foreign ones go.
		$this->assertSame(
			[
				'relation' => 'AND',
				[
					'taxonomy'         => 'gp_product_cat',
					'terms'            => [ 5, 6 ],
					'include_children' => false,
				],
			],
			$args['tax_query']
		);

		$this->assertArrayNotHasKey(
			'tax_query',
			( new QuerySlides() )->query_args( [ 'taxQuery' => 'nonsense' ], $block )
		);

		unregister_taxonomy( 'gp_hidden' );
		unregister_taxonomy( 'gp_product_cat' );
		unregister_post_type( 'gp_product' );
	}

	/**
	 * @return void
	 */
	public function test_maps_the_2x_categories_to_category(): void {
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );
		$query = new QuerySlides();

		$this->assertSame( [ 3 ], $query->query_args( [ 'categories' => [ 3 ] ], $block )['category__in'] );

		$this->assertSame(
			[ 4 ],
			$query->query_args(
				[
					'categories' => [ 3 ],
					'taxQuery'   => [ 'category' => [ 4 ] ],
				],
				$block
			)['category__in']
		);

		$this->assertArrayNotHasKey(
			'category__in',
			$query->query_args(
				[
					'categories' => [ 3 ],
					'taxQuery'   => [ 'category' => [] ],
				],
				$block
			)
		);
	}

	/**
	 * @return void
	 */
	public function test_orders_by_modified_date(): void {
		[ $old, $new ] = $this->posts( [ 'Edited long ago', 'Edited lately' ] );

		// Reversed against the publish dates, so only the modified order passes.
		$modified = [
			$old => '2026-03-02 10:00:00',
			$new => '2026-03-01 10:00:00',
		];

		foreach ( $modified as $id => $date ) {
			$GLOBALS['wpdb']->update(
				$GLOBALS['wpdb']->posts,
				[
					'post_modified'     => $date,
					'post_modified_gmt' => $date,
				],
				[ 'ID' => $id ]
			);
			clean_post_cache( $id );
		}

		$this->assertSame(
			[ 'Static', 'Edited long ago', 'Edited lately' ],
			$this->track_slides( do_blocks( $this->slider( [ 'orderBy' => 'modified' ] ) ) )
		);
		$this->assertSame(
			[ 'Static', 'Edited lately', 'Edited long ago' ],
			$this->track_slides(
				do_blocks(
					$this->slider(
						[
							'orderBy' => 'modified',
							'order'   => 'asc',
						]
					)
				)
			)
		);
	}

	/**
	 * @return void
	 */
	public function test_orders_by_menu_order_then_title(): void {
		$menu_orders = [
			'Bravo'   => 1,
			'Charlie' => 0,
			'Alpha'   => 1,
			'Delta'   => 2,
		];

		foreach ( $menu_orders as $title => $menu_order ) {
			self::factory()->post->create(
				[
					'post_type'  => 'page',
					'post_title' => $title,
					'menu_order' => $menu_order,
				]
			);
		}

		$attrs = [
			'postType' => 'page',
			'orderBy'  => 'menu_order',
			'order'    => 'asc',
		];

		$this->assertSame(
			[ 'Static', 'Charlie', 'Alpha', 'Bravo', 'Delta' ],
			$this->track_slides( do_blocks( $this->slider( $attrs ) ) )
		);

		$attrs['order'] = 'desc';
		$this->assertSame(
			[ 'Static', 'Delta', 'Alpha', 'Bravo', 'Charlie' ],
			$this->track_slides( do_blocks( $this->slider( $attrs ) ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_orders_at_random(): void {
		$this->posts( [ 'One', 'Two', 'Three' ] );
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );

		$this->assertSame( 'rand', ( new QuerySlides() )->query_args( [ 'orderBy' => 'rand' ], $block )['orderby'] );

		$slides = $this->track_slides( do_blocks( $this->slider( [ 'orderBy' => 'rand' ] ) ) );
		sort( $slides );
		$this->assertSame( [ 'One', 'Static', 'Three', 'Two' ], $slides );
	}

	/**
	 * @return void
	 */
	public function test_puts_sticky_posts_first(): void {
		[ $oldest, , $middle ] = $this->posts( [ 'Oldest', 'Older', 'Middle', 'Newest' ] );
		stick_post( $oldest );
		stick_post( $middle );

		$this->assertSame(
			[ 'Static', 'Middle', 'Oldest', 'Newest', 'Older' ],
			$this->track_slides( do_blocks( $this->slider( [ 'stickyFirst' => true ] ) ) )
		);

		// Offset and count run over the whole list, stickies included.
		$this->assertSame(
			[ 'Static', 'Oldest', 'Newest' ],
			$this->track_slides(
				do_blocks(
					$this->slider(
						[
							'stickyFirst' => true,
							'offset'      => 1,
							'perPage'     => 2,
						]
					)
				)
			)
		);

		$this->assertSame(
			[ 'Static', 'Newest', 'Middle', 'Older', 'Oldest' ],
			$this->track_slides( do_blocks( $this->slider() ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_keeps_sticky_posts_to_the_query(): void {
		$news        = self::factory()->category->create();
		[ $outside ] = $this->posts( [ 'Sticky elsewhere' ] );
		$this->posts( [ 'Filed' ], [ 'post_category' => [ $news ] ] );
		stick_post( $outside );

		// WP_Query's own sticky handling would pull this one in past the filter.
		$this->assertSame(
			[ 'Static', 'Filed' ],
			$this->track_slides(
				do_blocks(
					$this->slider(
						[
							'stickyFirst' => true,
							'categories'  => [ $news ],
						]
					)
				)
			)
		);
	}

	/**
	 * @return void
	 */
	public function test_sticky_first_applies_to_posts_only(): void {
		[ $id ] = $this->posts( [ 'Sticky' ] );
		stick_post( $id );
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );
		$query = new QuerySlides();

		$this->assertSame( [ $id ], $query->query_args( [ 'stickyFirst' => true ], $block )[ QuerySlides::STICKY_FIRST ] );
		$this->assertTrue( $query->query_args( [ 'stickyFirst' => true ], $block )['ignore_sticky_posts'] );
		$this->assertArrayNotHasKey( QuerySlides::STICKY_FIRST, $query->query_args( [], $block ) );
		$this->assertArrayNotHasKey(
			QuerySlides::STICKY_FIRST,
			$query->query_args(
				[
					'postType'    => 'page',
					'stickyFirst' => true,
				],
				$block
			)
		);

		unstick_post( $id );
		$this->assertArrayNotHasKey( QuerySlides::STICKY_FIRST, $query->query_args( [ 'stickyFirst' => true ], $block ) );
	}

	/**
	 * @return void
	 */
	public function test_shows_hand_picked_posts_in_the_order_picked(): void {
		$news                       = self::factory()->category->create();
		[ $first, $second, $third ] = $this->posts( [ 'First', 'Second', 'Third' ] );
		$this->posts( [ 'Filed, not picked' ], [ 'post_category' => [ $news ] ] );

		// Every other filter is ignored once posts are picked.
		$html = do_blocks(
			$this->slider(
				[
					'include'     => [ $second, $third, $first ],
					'perPage'     => 1,
					'offset'      => 2,
					'orderBy'     => 'title',
					'order'       => 'asc',
					'categories'  => [ $news ],
					'stickyFirst' => true,
				]
			)
		);

		$this->assertSame( [ 'Static', 'Second', 'Third', 'First' ], $this->track_slides( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_drops_hand_picked_posts_visitors_cannot_see(): void {
		register_post_type( 'gp_private', [ 'public' => false ] );
		[ $live ]  = $this->posts( [ 'Live' ] );
		[ $draft ] = $this->posts( [ 'Draft' ], [ 'post_status' => 'draft' ] );
		$page      = self::factory()->post->create(
			[
				'post_type'  => 'page',
				'post_title' => 'A page',
			]
		);
		$hidden    = self::factory()->post->create(
			[
				'post_type'  => 'gp_private',
				'post_title' => 'Hidden',
			]
		);

		$html = do_blocks( $this->slider( [ 'include' => [ $hidden, $draft, $live, $page ] ] ) );
		$this->assertSame( [ 'Static', 'Live' ], $this->track_slides( $html ) );

		// A private post type is not queried at all, so its posts stay out too.
		$html = do_blocks(
			$this->slider(
				[
					'postType' => 'gp_private',
					'include'  => [ $hidden ],
				]
			)
		);
		$this->assertSame( [ 'Static' ], $this->track_slides( $html ) );

		unregister_post_type( 'gp_private' );
	}

	/**
	 * Rendered, not just the arguments: WP_Query ignores post__not_in beside post__in.
	 *
	 * @return void
	 */
	public function test_leaves_the_current_post_out_of_hand_picked_ones(): void {
		[ $first, $second ] = $this->posts( [ 'First', 'Second' ] );

		$this->go_to( get_permalink( $first ) );
		$GLOBALS['post'] = get_post( $first ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited

		$this->assertSame(
			[ 'Static', 'Second' ],
			$this->track_slides( do_blocks( $this->slider( [ 'include' => [ $first, $second ] ] ) ) )
		);
		$this->assertSame(
			[ 'Static' ],
			$this->track_slides( do_blocks( $this->slider( [ 'include' => [ $first ] ] ) ) )
		);
		$this->assertSame(
			[ 'Static', 'First', 'Second' ],
			$this->track_slides(
				do_blocks(
					$this->slider(
						[
							'include'        => [ $first, $second ],
							'excludeCurrent' => false,
						]
					)
				)
			)
		);
	}

	/**
	 * @return void
	 */
	public function test_validates_hand_picked_ids(): void {
		$block = new WP_Block( parse_blocks( $this->query_block() )[0], [ 'postId' => 100 ] );
		$args  = ( new QuerySlides() )->query_args(
			[ 'include' => array_merge( [ '7', 'x', -2, 7 ], range( 100, 160 ) ) ],
			$block
		);

		$this->assertSame( array_merge( [ 7 ], range( 101, 148 ) ), $args['post__in'] );
		$this->assertSame( 'post__in', $args['orderby'] );
		$this->assertSame( 49, $args['posts_per_page'] );
		$this->assertSame( 0, $args['offset'] );

		$this->assertArrayNotHasKey( 'post__in', ( new QuerySlides() )->query_args( [ 'include' => 'nonsense' ], $block ) );
	}

	/**
	 * @return void
	 */
	public function test_inherits_the_query_of_an_archive(): void {
		$news                = self::factory()->category->create();
		[ $older, , $newer ] = $this->posts( [ 'Older news', 'Elsewhere', 'Newer news' ] );
		wp_set_post_categories( $older, [ $news ] );
		wp_set_post_categories( $newer, [ $news ] );

		$this->go_to( get_category_link( $news ) );
		$this->assertTrue( is_category() );

		// The block's own settings would show one post of a different type.
		$html = do_blocks(
			$this->slider(
				[
					'inherit'  => true,
					'postType' => 'page',
					'perPage'  => 1,
				]
			)
		);
		$this->assertSame( [ 'Static', 'Newer news', 'Older news' ], $this->track_slides( $html ) );

		// The main loop having already run does not leave it empty.
		while ( have_posts() ) {
			the_post();
		}
		$this->assertSame(
			[ 'Static', 'Newer news', 'Older news' ],
			$this->track_slides( do_blocks( $this->slider( [ 'inherit' => true ] ) ) )
		);
		$this->assertSame(
			[ 'Static', 'Newer news', 'Elsewhere', 'Older news' ],
			$this->track_slides( do_blocks( $this->slider( [ 'excludeCurrent' => false ] ) ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_uses_its_own_settings_where_the_page_lists_no_posts(): void {
		[ $first ] = $this->posts( [ 'First', 'Second' ] );
		$query     = new QuerySlides();

		$this->go_to( get_permalink( $first ) );
		$this->assertTrue( is_singular() );
		$this->assertNull( $query->inherited_query( [ 'inherit' => true ] ) );
		$this->assertSame( [ 'Static', 'Second' ], $this->track_slides( do_blocks( $this->slider( [ 'inherit' => true ] ) ) ) );

		// A REST request, such as the editor's preview, has no main query at all.
		$GLOBALS['wp_query'] = new WP_Query();
		$this->assertNull( $query->inherited_query( [ 'inherit' => true ] ) );

		$this->go_to( home_url( '/' ) );
		$this->assertInstanceOf( WP_Query::class, $query->inherited_query( [ 'inherit' => true ] ) );
		$this->assertNull( $query->inherited_query( [] ) );
	}

	/**
	 * @return void
	 */
	public function test_the_post_count_ceiling_is_filterable(): void {
		$block = new WP_Block( parse_blocks( $this->query_block() )[0] );
		$query = new QuerySlides();
		$max   = static function () {
			return 30;
		};

		add_filter( 'glidepress_slider_query_max', $max );
		$this->assertSame( 30, $query->max_posts() );
		$this->assertSame( 30, $query->query_args( [ 'perPage' => 40 ], $block )['posts_per_page'] );
		$this->assertCount( 30, $query->query_args( [ 'include' => range( 1, 40 ) ], $block )['post__in'] );
		remove_filter( 'glidepress_slider_query_max', $max );

		// Raised past the default and the block's own bound follows it, up to
		// the 100 the editor's preview can fetch; never below one post.
		$cases = [
			80  => 80,
			500 => 100,
			0   => 1,
			-4  => 1,
		];

		foreach ( $cases as $filtered => $expected ) {
			$cap = static function () use ( $filtered ) {
				return $filtered;
			};
			add_filter( 'glidepress_slider_query_max', $cap );
			$this->assertSame( $expected, $query->max_posts(), "Filtered to $filtered" );
			$this->assertSame( $expected, $query->query_args( [ 'perPage' => 200 ], $block )['posts_per_page'] );
			remove_filter( 'glidepress_slider_query_max', $cap );
		}
	}

	/**
	 * @return void
	 */
	public function test_tells_the_editor_the_post_count_ceiling(): void {
		$handle = WP_Block_Type_Registry::get_instance()->get_registered( 'glidepress/query' )->editor_script_handles[0];
		$max    = static function () {
			return 35;
		};

		add_filter( 'glidepress_slider_query_max', $max );
		( new QuerySlides() )->editor_settings();
		remove_filter( 'glidepress_slider_query_max', $max );

		$this->assertStringContainsString(
			'window.glidepressSliderQuery = {"max":35};',
			implode( '', (array) wp_scripts()->get_data( $handle, 'before' ) )
		);
	}

	/**
	 * @return void
	 */
	public function test_an_empty_query_adds_nothing_and_its_slider_stays_out(): void {
		$alone = '<!-- wp:glidepress/slider --><div class="wp-block-glidepress-slider glidepress-slider"><div class="swiper"><div class="swiper-wrapper">'
			. $this->query_block()
			. '</div></div></div><!-- /wp:glidepress/slider -->';

		$this->assertSame( '', trim( do_blocks( $this->query_block() ) ) );
		$this->assertSame( '', trim( do_blocks( $alone ) ) );

		// Static slides alongside keep the slider on the page.
		$this->assertSame( [ 'Static' ], $this->track_slides( do_blocks( $this->slider() ) ) );

		$keep = static function () {
			return false;
		};
		add_filter( 'glidepress_slider_hide_empty', $keep );
		$this->assertStringContainsString( 'swiper-wrapper', do_blocks( $alone ) );
		remove_filter( 'glidepress_slider_hide_empty', $keep );
	}

	/**
	 * @return void
	 */
	public function test_the_empty_output_is_filterable(): void {
		$alone   = '<!-- wp:glidepress/slider --><div class="wp-block-glidepress-slider glidepress-slider"><div class="swiper"><div class="swiper-wrapper">'
			. $this->query_block( [ 'postType' => 'page' ] )
			. '</div></div></div><!-- /wp:glidepress/slider -->';
		$message = static function ( string $html, array $attributes ): string {
			return '<div class="swiper-slide">Nothing in ' . esc_html( $attributes['postType'] ) . '</div>';
		};

		add_filter( 'glidepress_slider_query_empty', $message, 10, 2 );
		$html = do_blocks( $alone );
		remove_filter( 'glidepress_slider_query_empty', $message );

		$this->assertSame( [ 'Nothing in page' ], $this->track_slides( $html ) );
	}

	/**
	 * @return void
	 */
	public function test_links_each_slide_to_its_own_post(): void {
		[ $first, $second ] = $this->posts( [ 'First', 'Second' ] );
		$html               = do_blocks( $this->query_block( [], '{"linkToPost":true}' ) );
		$links              = [];
		$tags               = new WP_HTML_Tag_Processor( $html );

		while ( $tags->next_tag( [ 'class_name' => 'glidepress-slide__link' ] ) ) {
			$links[ $tags->get_attribute( 'aria-label' ) ] = $tags->get_attribute( 'href' );
		}

		$this->assertSame(
			[
				'Second' => get_permalink( $second ),
				'First'  => get_permalink( $first ),
			],
			$links
		);
	}

	/**
	 * @return void
	 */
	public function test_the_template_slides_autoplay_time_applies_to_every_post(): void {
		$this->posts( [ 'First', 'Second' ] );
		$tags   = new WP_HTML_Tag_Processor( do_blocks( $this->query_block( [], '{"autoplayDelay":1500}' ) ) );
		$delays = [];

		while ( $tags->next_tag( [ 'class_name' => 'swiper-slide' ] ) ) {
			$delays[] = $tags->get_attribute( 'data-swiper-autoplay' );
		}

		$this->assertSame( [ '1500', '1500' ], $delays );
	}

	/**
	 * @return void
	 */
	public function test_adds_nothing_when_no_post_matches(): void {
		$this->assertSame( [ 'Static' ], $this->track_slides( do_blocks( $this->slider() ) ) );
	}

	/**
	 * @return void
	 */
	public function test_leaves_only_published_posts_in(): void {
		$this->posts( [ 'Live' ] );
		$this->posts( [ 'Draft' ], [ 'post_status' => 'draft' ] );

		$this->assertSame( [ 'Static', 'Live' ], $this->track_slides( do_blocks( $this->slider() ) ) );
	}

	/**
	 * @return void
	 */
	public function test_restores_the_global_post(): void {
		$this->posts( [ 'Queried' ] );
		$outer = self::factory()->post->create( [ 'post_title' => 'Outer' ] );

		$GLOBALS['post'] = get_post( $outer );
		setup_postdata( $GLOBALS['post'] );

		do_blocks( $this->slider( [ 'excludeCurrent' => false ] ) );

		$this->assertSame( $outer, get_the_ID() );
	}

	/**
	 * @return void
	 */
	public function test_the_query_args_filter_can_change_the_query(): void {
		$this->posts( [ 'Kept', 'Dropped' ] );

		add_filter(
			'glidepress_slider_query_args',
			static function ( array $args ): array {
				$args['posts_per_page'] = 1;
				$args['order']          = 'ASC';
				return $args;
			}
		);

		$this->assertSame( [ 'Static', 'Kept' ], $this->track_slides( do_blocks( $this->slider() ) ) );
	}

	/**
	 * A paragraph bound to post meta (core's `core/post-meta` source) shows each
	 * post's own value: the source reads `postId` from the context the loop injects.
	 *
	 * @return void
	 */
	public function test_block_bindings_resolve_per_post(): void {
		if ( ! function_exists( 'register_block_bindings_source' ) ) {
			$this->markTestSkipped( 'Block Bindings arrived in WordPress 6.5.' );
		}

		register_post_meta(
			'post',
			'gp_subtitle',
			[
				'show_in_rest' => true,
				'single'       => true,
				'type'         => 'string',
			]
		);

		foreach ( $this->posts( [ 'First', 'Second' ] ) as $index => $id ) {
			update_post_meta( $id, 'gp_subtitle', 'Subtitle ' . ( $index + 1 ) );
		}

		$bound = '<!-- wp:paragraph {"metadata":{"bindings":{"content":{"source":"core/post-meta","args":{"key":"gp_subtitle"}}}}} -->'
			. '<p>Placeholder</p><!-- /wp:paragraph -->';
		$query = str_replace( '<!-- wp:post-title /-->', $bound, $this->query_block() );
		$html  = do_blocks(
			'<!-- wp:glidepress/slider --><div class="wp-block-glidepress-slider glidepress-slider"><div class="swiper"><div class="swiper-wrapper">'
			. $query
			. '</div></div></div><!-- /wp:glidepress/slider -->'
		);

		$this->assertSame( [ 'Subtitle 2', 'Subtitle 1' ], $this->track_slides( $html ) );

		unregister_post_meta( 'post', 'gp_subtitle' );
	}
}
