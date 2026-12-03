# GlidePress Slider

A responsive, accessible slider block for the WordPress block editor. Each slide holds
any blocks you like; the published slider runs on [Swiper](https://swiperjs.com/).

- Single, Carousel and Ticker sliders, set up from one question in the sidebar
- Slides from your posts, fixed content over the slides, thumbnails, links to each slide
- Keyboard, screen-reader and reduced-motion support built in, plus a Slider check
  that flags problems as you work
- Loads only on pages with a slider, and only the features each slider uses

**Requires** WordPress 6.6+ and PHP 7.4+. Free software under the
[GPL, version 2 or later](LICENSE).

## Install

Search for "GlidePress Slider" under **Plugins → Add New** in WordPress. Composer
sites can use [WP Packages](https://wp-packages.org) (`wp-plugin/glidepress-slider`).

## Documentation

- [User guide](docs/README.md#using-the-plugin): building sliders, step by step
- [Developer reference](docs/README.md#extending-the-plugin): PHP filters, JavaScript
  events, editor extensions
- [Contributing](docs/README.md#working-on-the-plugin): setup, architecture, tests,
  releases
- [Changelog](CHANGELOG.md)

## Develop

```bash
npm install && composer install
npm run build
npm run env -- start   # http://localhost:8888, admin / password
npm test
```

See [Setup](docs/contributing/setup.md) for the rest.

## Acknowledgements

Built on [Swiper](https://swiperjs.com/) (MIT) for [WordPress](https://wordpress.org/).
