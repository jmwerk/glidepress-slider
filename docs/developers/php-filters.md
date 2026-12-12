# PHP filters

All of these run when a page is rendered, so they change what visitors get without
re-saving any post.

| Filter | Changes |
| --- | --- |
| [`glidepress_slider_config`](#slider-options) | A slider's Swiper options |
| [`glidepress_slider_query_args`](#query-slides) | The posts a Query Slides block shows |
| [`glidepress_slider_preload_image`](#the-preloaded-image) | The image preloaded for the first slider |
| [`glidepress_slider_feature_urls`](javascript.md#add-on-features) | Scripts for add-on features |

## Slider options

`glidepress_slider_config` receives the options saved with a slider and the block. Use
it for a slower autoplay on one template, no loop on another:

```php
add_filter( 'glidepress_slider_config', function ( array $config, array $block ) {
	if ( is_front_page() && isset( $config['autoplay'] ) ) {
		$config['autoplay']['delay'] = 8000;
	}
	return $config;
}, 10, 2 );
```

The browser rebuilds the options from an allowlist of what the block offers, so keys
the block doesn't know are dropped rather than passed to Swiper. The exception is
`extensions`, which carries options for [add-on features](javascript.md#add-on-features).

`$block['attrs']` holds the slider's block attributes, including any you add from the
editor ([Editor extensions](editor-extensions.md)).

## Query Slides

`glidepress_slider_query_args` receives the `WP_Query` arguments behind a Query Slides
block, its attributes and the block instance:

```php
add_filter( 'glidepress_slider_query_args', function ( array $args, array $attributes ) {
	$args['meta_key']   = 'featured';
	$args['meta_value'] = '1';
	return $args;
}, 10, 3 );
```

The arguments arrive already validated: a public post type, `publish` status, at most
20 posts. Category filters arrive as `category__in`, filters on any other taxonomy as
`tax_query` clauses joined by `AND`, each with `include_children` off; only taxonomies
registered with `show_in_rest` and attached to the post type get through. With
**Sticky posts first** on, `ignore_sticky_posts` stays `true` and the sticky post IDs
arrive as `glidepress_sticky_first` (`QuerySlides::STICKY_FIRST`), which puts them
first in `ORDER BY`; unset it to turn that off. When the author picked posts by hand,
the arguments are `post__in` with `orderby => post__in` and no taxonomy, offset or
sticky arguments. Whatever you return is used as is.

A block set to **Use the page's posts** on an archive, search or blog page runs no query
of its own: it reuses a copy of the main query, so this filter does not run for it.
Change those posts with `pre_get_posts`, as for the page itself.

## The preloaded image

The first slider rendered on a page usually sits at the top, and its first slide's
background image is then the largest thing on screen. The plugin prints
`<link rel="preload" as="image" fetchpriority="high">` for it just before the slider,
with a `media` query when that slide is hidden on some devices.

`glidepress_slider_preload_image` receives the image URL and the slider block. Return a
different URL to preload a smaller image, or `''` to preload nothing:

```php
add_filter( 'glidepress_slider_preload_image', function ( string $url, array $slider ) {
	return is_front_page() ? $url : '';
}, 10, 2 );
```

A slide whose background comes from the Media Library is printed as a responsive
`<img>` instead, which the browser finds by itself; it isn't preloaded.
