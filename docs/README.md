# GlidePress Slider documentation

GlidePress Slider adds a slider block to the WordPress block editor. Each slide holds
any blocks you like, and the published slider is built on [Swiper](https://swiperjs.com/).

## Using the plugin

Start here if you build pages with WordPress.

1. [Getting started](guide/getting-started.md): install, add your first slider, pick a type
2. [Slides](guide/slides.md): content, backgrounds, height, links, shape dividers
3. [Layout and devices](guide/layout.md): slides on screen, spacing, peeking edges, per-device settings
4. [Motion](guide/motion.md): autoplay, transitions, the ticker, reduced motion
5. [Arrows, indicator and thumbnails](guide/controls-and-style.md): what visitors click, and how it looks
6. [Slides from posts](guide/posts-as-slides.md): one designed slide repeated for each post
7. [Fixed content](guide/fixed-content.md): a headline or button that stays put while slides change
8. [Patterns, copying and links](guide/reuse.md): starting points, copied settings, presets, links to one slide
9. [Accessibility](guide/accessibility.md): what the slider does for you, and the Slider check
10. [Questions and troubleshooting](guide/faq.md)
11. [Upgrading from 1.x](guide/upgrading-from-1x.md)

## Extending the plugin

For developers adding behaviour from a theme or another plugin.

- [PHP filters](developers/php-filters.md): change a slider's options, its query or its preload per request, and add presets
- [JavaScript](developers/javascript.md): the Swiper instance, slide changes, content loaded later, add-on features
- [Editor extensions](developers/editor-extensions.md): add settings to the slider's sidebar

## Working on the plugin

For contributors to this repository.

- [Setup](contributing/setup.md): tools, the local WordPress site, everyday commands
- [How it works](contributing/architecture.md): the data flow, the PHP render passes, the runtime
- [Tests](contributing/testing.md): unit, block validity, PHP and end-to-end tests
- [Releasing](contributing/releasing.md): branches, CI, development builds and releases
- [ADR 0001: Scroll-snap engine](contributing/decisions/0001-scroll-snap-engine.md): why sliders stay on Swiper

The [changelog](../CHANGELOG.md) lists every release.
