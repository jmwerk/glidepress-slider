<?php
/**
 * Block pattern registration.
 *
 * @package GlidePressSlider
 */

declare( strict_types=1 );

namespace GlidePressSlider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers the plugin's block patterns and their category.
 *
 * The markup lives in patterns/*.php and is generated from the blocks' own save
 * components by bin/generate-patterns.cjs, so a pattern cannot drift from what
 * the blocks actually save. Titles and descriptions stay here because they are
 * translatable and the markup files are generated.
 */
class Patterns {

	/**
	 * Slug of the category the patterns are grouped under.
	 *
	 * @var string
	 */
	private const CATEGORY = 'glidepress';

	/**
	 * Absolute path to the plugin directory, with a trailing slash.
	 *
	 * @var string
	 */
	private $path;

	/**
	 * Defaults to the constant the main file defines; injectable so the tests
	 * can point the markup lookup at a directory of their own, which is how the
	 * missing- and empty-file branches below are reachable at all.
	 *
	 * @param string|null $path Plugin directory, with a trailing slash.
	 */
	public function __construct( ?string $path = null ) {
		$this->path = $path ?? GLIDEPRESS_SLIDER_PATH;
	}

	/**
	 * Attach WordPress hooks.
	 */
	public function init(): void {
		// Priority 11: the blocks register on the default priority, and a
		// pattern referencing an unregistered block is dropped on insert.
		add_action( 'init', [ $this, 'register' ], 11 );
	}

	/**
	 * Pattern definitions, keyed by the file in patterns/ holding the markup.
	 *
	 * Slugs must match src/blocks/test/support/patterns.js, which the
	 * generator reads; patterns.test.js asserts the two lists agree.
	 *
	 * @return array<string, array<string, mixed>> Pattern arguments by file name.
	 */
	private function definitions(): array {
		return [
			'hero'         => [
				'slug'          => 'glidepress/hero',
				'title'         => __( 'Full-screen hero slider', 'glidepress-slider' ),
				'description'   => __( 'A full-bleed slider of screen-height slides, cross-fading between them.', 'glidepress-slider' ),
				'categories'    => [ self::CATEGORY, 'banner' ],
				'keywords'      => [
					__( 'hero', 'glidepress-slider' ),
					__( 'banner', 'glidepress-slider' ),
					__( 'header', 'glidepress-slider' ),
				],
				'viewportWidth' => 1400,
			],
			'testimonials' => [
				'slug'        => 'glidepress/testimonials',
				'title'       => __( 'Testimonial rotator', 'glidepress-slider' ),
				'description' => __( 'Quotes shown one at a time on mobile and three at a time on desktop, all matched to the tallest.', 'glidepress-slider' ),
				'categories'  => [ self::CATEGORY, 'text' ],
				'keywords'    => [
					__( 'testimonial', 'glidepress-slider' ),
					__( 'quote', 'glidepress-slider' ),
					__( 'review', 'glidepress-slider' ),
				],
			],
			'logos'        => [
				'slug'        => 'glidepress/logos',
				'title'       => __( 'Logo strip', 'glidepress-slider' ),
				'description' => __( 'A continuously looping row of logos or client names, with the arrows out in the gutters.', 'glidepress-slider' ),
				'categories'  => [ self::CATEGORY ],
				'keywords'    => [
					__( 'logo', 'glidepress-slider' ),
					__( 'clients', 'glidepress-slider' ),
					__( 'partners', 'glidepress-slider' ),
				],
			],
			'showcase'     => [
				'slug'        => 'glidepress/showcase',
				'title'       => __( 'Image showcase with peek', 'glidepress-slider' ),
				'description' => __( 'A looping carousel that reveals a sliver of the neighbouring slides, with a progress bar beneath.', 'glidepress-slider' ),
				'categories'  => [ self::CATEGORY, 'gallery' ],
				'keywords'    => [
					__( 'gallery', 'glidepress-slider' ),
					__( 'carousel', 'glidepress-slider' ),
					__( 'images', 'glidepress-slider' ),
				],
			],
			'cards'        => [
				'slug'        => 'glidepress/cards',
				'title'       => __( 'Card carousel', 'glidepress-slider' ),
				'description' => __( 'Cards advancing a full row at a time, one up on mobile and three on desktop.', 'glidepress-slider' ),
				'categories'  => [ self::CATEGORY ],
				'keywords'    => [
					__( 'cards', 'glidepress-slider' ),
					__( 'features', 'glidepress-slider' ),
				],
			],
		];
	}

	/**
	 * Register the pattern category and every pattern whose markup is present.
	 */
	public function register(): void {
		if ( ! function_exists( 'register_block_pattern' ) ) {
			return;
		}

		register_block_pattern_category(
			self::CATEGORY,
			[ 'label' => __( 'GlidePress', 'glidepress-slider' ) ]
		);

		foreach ( $this->definitions() as $file => $args ) {
			$path = $this->path . 'patterns/' . $file . '.php';

			// A source checkout that has not been built has no patterns/
			// directory; skip rather than fatal, matching how the blocks
			// themselves are skipped.
			if ( ! is_readable( $path ) ) {
				continue;
			}

			ob_start();
			require $path;
			$content = trim( (string) ob_get_clean() );

			if ( '' === $content ) {
				continue;
			}

			$slug = $args['slug'];
			unset( $args['slug'] );

			register_block_pattern(
				$slug,
				array_merge(
					$args,
					[
						'content'    => $content,
						// Offers the patterns from a slider already on the page:
						// core lists them under the block's Transform menu.
						'blockTypes' => [ 'glidepress/slider' ],
					]
				)
			);
		}
	}
}
