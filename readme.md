# GlidePress Slider

A responsive, accessible Swiper-powered slider block for the WordPress Block Editor.

- **Requires WordPress:** 6.6+
- **Requires PHP:** 7.4+
- **Requires browsers:** Chrome/Edge 110+, Safari 16.4+ (iOS 16.4+), Firefox 110+
  — the Swiper 14 baseline, as of 2.11.0
- **License:** GPL-2.0-or-later

## Overview

GlidePress Slider adds four blocks — **GlidePress Slider**, **GlidePress Slide**,
**GlidePress Query Slides** and **GlidePress Fixed Content** — built on
[Swiper](https://swiperjs.com/). The slider, slide and fixed content are static blocks: the markup and the Swiper configuration are stored in post
content, and a small view script initialises them on the frontend. Query Slides is
dynamic, rendering its template slide once per post on each request. There are no
database options and no admin screens.

## Features

- A sidebar that starts from one question, what kind of slider this is (Single,
  Carousel or Ticker), and then shows only the settings that kind uses. A
  per-device setting is one field until you set it per device, a Slides panel
  lists every slide to pick, drag into order, duplicate or remove, Quick style
  colours the arrows and indicator for light or dark slides in one click, and a Slider check
  flags problems such as a missing pause button, autoplay too fast to read or an
  image without alternative text, with a one-click fix where there is one
- New slides from starting layouts (image and text, call to action, quote, text),
  and Copy/Paste slider settings in the block menu to reuse a setup anywhere
- An editor canvas that shows the arrows, position indicator, pause button,
  thumbnails and peek exactly as the published slider will
- Inserter variations for a hero slider, carousel, ticker and post slider
- Multiple transition effects: slide, fade, flip and push back
- Per-breakpoint slides-per-view and spacing (mobile / tablet / desktop)
- Configurable arrows and pagination, with colour, size and placement controls
- Marquee mode: a continuous, linear glide for logo strips, with a pause button that
  stops it on the spot, and no motion at all for visitors who prefer reduced motion
- Video-aware slides: video, audio and YouTube/Vimeo embeds pause when their slide
  leaves, autoplay holds while one plays, and scrubbing a video never swipes the
  slide; muted background video pauses off screen and resumes on return
- Optional thumbnail strip under the slider, built from each slide's image or
  background, keyboard-accessible and marking the current slide
- Autoplay with loop support and pause-on-hover; it also pauses while the slider
  is scrolled off screen, and `prefers-reduced-motion` both stops autoplay and
  collapses manual slide transitions to a near-instant jump
- Keyboard navigation and screen-reader announcements via Swiper's A11y module
- Right-to-left locale support, with mirrored arrows and controls
- Equal-height slides and an overflow/peek mode
- Per-slide height, content position and vertical spacing controls
- Nested sliders that initialise and navigate independently of their parent
- Slides built from posts: a Query Slides block repeats one designed slide for each
  post of a type, filtered by category, ordered by date or title
- Five starter block patterns: hero, testimonials, logo strip, showcase, cards,
  also offered with live previews from a freshly inserted slider ("Start from a
  pattern")
- Arrow and position indicator styling in the block's Styles tab, with Circle,
  Square and Minimal arrow presets and each setting resettable to its default
- Assets load only on pages that actually contain a slider
- A slider far enough down the page defers building Swiper until it scrolls to
  within 200px of the viewport, so Core Web Vitals metrics like LCP and TBT are
  never charged to a slider a visitor has not scrolled to yet

## Installation

### From WordPress.org

Search for "GlidePress Slider" under **Plugins → Add New**, install and activate it.
WordPress then offers each new version like any other plugin. Composer users can
require it through WordPress Packagist as `wpackagist-plugin/glidepress-slider`.

Sites that already install it from the private Composer repository at
`https://glidepress.jmwerk.com` keep working; that repository is retired once the
directory listing carries the same versions.

### From a release zip

Upload the zip from GitHub Releases through **Plugins → Add New → Upload Plugin**
and activate it. Release packages contain the compiled `build/` directory. The
`dev-build` prerelease is the same for the next version in progress (see
[Branches and releases](#branches-and-releases)).

### From source

`build/` is not committed, so a source checkout must be compiled before the blocks
become available. The plugin shows an admin notice if you skip this step.

```bash
git clone <repository-url> wp-content/plugins/glidepress-slider
cd wp-content/plugins/glidepress-slider
npm install
npm run build
```

## Usage

1. In the block editor, insert the **GlidePress Slider** block.
2. Add **GlidePress Slide** blocks inside it; each slide accepts arbitrary inner blocks.
3. Configure behaviour and styling in the block sidebar.

### Slides from posts

Add a **GlidePress Query Slides** block inside a slider, alongside or instead of
ordinary slides. It holds one slide — by default a featured image, title and excerpt
— which repeats for every post the query finds, with the core post blocks inside it
reading that post. The block's sidebar sets the post type, the number of posts (up to
20), the order, an offset, a category filter, and whether to leave out the post the
slider is on. Only published posts of publicly viewable types are queried.

To go further than the sidebar, filter the WP_Query arguments:

```php
add_filter( 'glidepress_slider_query_args', function ( array $args, array $attributes ) {
	$args['meta_key'] = 'featured';
	$args['meta_value'] = '1';
	return $args;
}, 10, 2 );
```

The editor's live preview serializes the block as stored, so it shows the template
slide once rather than one per post; the published page shows them all.

### Content rendered after load

The view script scans the document once it is ready. Themes and plugins that render
blocks later — AJAX pagination, infinite scroll, client-side routing — drive it with
two events:

| Event | Effect |
| --- | --- |
| `glidepress-slider:refresh` | Initialise any slider not already running, and release any that has left the page since the last scan |
| `glidepress-slider:destroy` | Take down the sliders in the event's target: one slider, everything inside a container, or all of them when it is fired on the document |

```js
// After injecting content.
document.dispatchEvent( new CustomEvent( 'glidepress-slider:refresh' ) );

// Before replacing a region, when nothing will re-scan afterwards.
region.dispatchEvent(
	new CustomEvent( 'glidepress-slider:destroy', { bubbles: true } )
);
```

Both are safe to fire repeatedly, and a slider only needs an explicit destroy when
nothing is going to refresh after it goes — the refresh sweep releases anything that
has already left the page. A slider taken down is left as the page was served:
Swiper's classes and inline styles gone, the author's own styles back, and any slide
the current breakpoint hides returned to the DOM — so a later refresh builds it again
from the same markup.

### Preloading the opening image

The first slider on a page usually sits at the top of it, and its first slide's
background image is then the page's largest paint. Block supports render that
image as an inline `background-image`, which the browser only discovers once
styles are computed, so the plugin puts a `<link rel="preload" fetchpriority="high">`
for it directly before the slider's markup. Only the first slider rendered in the
request is considered, and a slide hidden on some devices gets a `media` query so
those devices skip the download.

To swap in a smaller image, or to opt out:

```php
add_filter( 'glidepress_slider_preload_image', function ( $url, $slider ) {
	return is_front_page() ? $url : ''; // '' preloads nothing.
}, 10, 2 );
```

### Reaching the Swiper instance

A slider builds Swiper only once it comes within 200px of the viewport, so there is
no fixed moment at which its instance exists. Each slider dispatches
`glidepress-slider:ready` from its block root when it does, with the instance in
`detail.swiper`. The event bubbles, so one listener on the document hears every
slider; nested sliders fire their own, so tell them apart by `event.target`.

```js
document.addEventListener( 'glidepress-slider:ready', ( event ) => {
	const { swiper, rebuilt } = event.detail;
	swiper.on( 'slideChange', () => {
		// e.g. analytics
	} );
} );
```

A slider with slides hidden on some devices rebuilds its instance when the viewport
crosses a breakpoint, and then fires again with the replacement and `rebuilt: true`,
so anything attached to the old instance needs attaching again. A script that loads
after a slider has already built can find the instance as `.swiper.swiper` inside any
block root carrying `data-glidepress-slider-ready`.

### Server-side config filter

Each slider's Swiper options travel in its saved markup. `glidepress_slider_config`
lets PHP change them per request — a slower autoplay on one template, no loop on
another — without re-saving the post:

```php
add_filter( 'glidepress_slider_config', function ( array $config, array $block ) {
	if ( is_front_page() && isset( $config['autoplay'] ) ) {
		$config['autoplay']['delay'] = 8000;
	}
	return $config;
}, 10, 2 );
```

The frontend still rebuilds the config from its allowlist of the options the block
offers, so anything else a filter adds is dropped rather than handed to Swiper — with
one exception, `extensions`, below.

The same pass translates the English the saved markup carries — the arrow labels,
the default slider name and the `aria-roledescription` values — so assistive
technology hears them in the site's language before the script runs, and when it
never does.

### Adding a feature

Another plugin can ship a feature the way the built-in effects and thumbnails load:
a script fetched only for the sliders that use it. Register its URL under a
`vendor/name` key, and give a slider options for it under the same key in
`extensions`:

```php
add_filter( 'glidepress_slider_feature_urls', function ( array $urls ) {
	$urls['acme/ken-burns'] = plugins_url( 'ken-burns.js', __FILE__ ) . '?ver=1.0.0';
	return $urls;
} );

add_filter( 'glidepress_slider_config', function ( array $config, array $block ) {
	if ( 'Hero' === ( $block['attrs']['ariaLabel'] ?? '' ) ) {
		$config['extensions']['acme/ken-burns'] = [ 'zoom' => 1.15 ];
	}
	return $config;
}, 10, 2 );
```

The script leaves a `setup` function under its key; it runs on every build with the
instance, the block root, its options and the slider's undo list:

```js
( window.glidepressSliderFeatures ??= {} )[ 'acme/ken-burns' ] = {
	setup( swiper, { sliderEl, options, cleanups } ) {
		const onChange = () => { /* … options.zoom … */ };
		swiper.on( 'slideChange', onChange );
		// Anything outside the instance (window, document) goes on `cleanups`.
	},
};
```

The options arrive as plain JSON — strings, numbers, booleans, arrays and objects,
copied fresh, keys like `__proto__` dropped — since they travel in post content like
the rest of the config. A built-in feature's name cannot be taken over, a script that
fails to load costs only its own feature, and an error thrown in `setup` is logged
rather than taking the slider down.

### Adding editor settings

A feature's settings can live in the slider's sidebar. Each settings panel ends with
whatever the `glidepress-slider.inspector.<panel>` filter returns. The filter gets
the block's edit props plus `device`, the tier the editor is previewing.

| Panel | Filter names |
| --- | --- |
| Layout | `layout`, and `responsive` from 2.x |
| Motion | `motion`, and `transition` and `autoplay` from 2.x |
| Controls | `controls`, and `navigation` from 2.x |
| More settings | `advanced`, and `general` from 2.x |

The 2.x names keep working: each renders at the end of the panel that took its
settings over. A panel hidden because the slider type has nothing to show in it
still appears when a filter adds something to it.

```js
// The setting needs an attribute to live in; it is saved in the block comment only,
// so the markup — and block validity — are untouched.
wp.hooks.addFilter( 'blocks.registerBlockType', 'acme/ken-burns', ( settings, name ) =>
	name === 'glidepress/slider'
		? {
				...settings,
				attributes: {
					...settings.attributes,
					acmeKenBurns: { type: 'boolean', default: false },
				},
		  }
		: settings
);

wp.hooks.addFilter(
	'glidepress-slider.inspector.transition',
	'acme/ken-burns',
	( items, { attributes, setAttributes } ) => [
		...items,
		wp.element.createElement( wp.components.ToggleControl, {
			key: 'ken-burns',
			label: 'Ken Burns zoom',
			checked: attributes.acmeKenBurns,
			onChange: ( acmeKenBurns ) => setAttributes( { acmeKenBurns } ),
		} ),
	],
);
```

The `glidepress_slider_config` filter above then reads it from
`$block['attrs']['acmeKenBurns']`.

The choices of a built-in select (or button group) are extended through
`glidepress-slider.options.<attribute>`, such as `glidepress-slider.options.effect`.
If a block holds a value that no choice offers, the control lists it as "(saved value)"
instead of quietly showing the first choice. The frontend only acts on what
`config.js` allows, so a new choice also needs a feature that reads it.

## Upgrading from 1.x

1.x registered its blocks as `jw/slider` and `jw/slide`. 2.0 renames them to
`glidepress/slider` and `glidepress/slide`.

**Existing sliders keep working without any action.** The old block names remain
registered (hidden from the inserter) and the frontend script recognises 1.x markup,
so published pages render correctly straight after the update.

To move a slider onto the 2.0 block and unlock the new settings, open the post and
click **Convert to GlidePress Slider** on the block, or use the block toolbar's
transform menu. A few 1.x settings have no 2.0 equivalent and are dropped on
conversion:

| 1.x setting | 2.0 behaviour |
| --- | --- |
| `breakpointMobile` / `breakpointDesktop` | Replaced by fixed 768px / 1024px tiers |
| `fadeEffect` / `flipEffect` / `creativeEffect` objects | Fixed per-effect defaults |
| `reducedMotion` | Handled automatically via `prefers-reduced-motion` |
| Arrow radius in px | Expressed as a percentage (0–50%) |

The single 1.x "desktop" tier seeds both the tablet and desktop tiers in 2.0.

## Development

### Branches and releases

| Branch | What it is | What a push does |
| --- | --- | --- |
| feature branches | One change each | CI, on its pull request into `dev` |
| `dev` | Everything queued for the next release | CI, then a **development build** |
| `main` | What has been released | CI; `npm run release` is cut from here |

Work lands in `dev` by pull request. Each push there that passes every CI job is
packaged as the `dev-build` prerelease on GitHub Releases, replacing the previous
one: a zip stamped with the last release's version plus `-dev.<run>` (for example
`2.12.1-dev.42`), with notes listing the commits since that release. Install it on a
test site by uploading the zip, then choosing "Replace current with uploaded". It is
never published to the Composer repo, and its tag cannot trigger `release.yml`.

To release, merge `dev` into `main` and run `npm run release -- minor` (or `patch`,
`major`) on `main`; the version tag it pushes builds the real release.

### Prerequisites

- Node.js 20–24. Newer majors have no prebuilt binary for one of `wp-env`'s
  dependencies, which then falls back to a `node-gyp` build (MSVC on Windows);
  everything else in the toolchain is happy on any recent version.
- npm
- Docker, running (only for the local WordPress environment)
- Composer (for PHP linting and the PHPUnit tests)

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build production assets |
| `npm run start` | Rebuild on change |
| `npm test` | Run the Jest unit tests |
| `npm test -- -u` | Update the block markup snapshots — read the diff first, see *Block validity* |
| `npm run test:e2e` | Run the Playwright end-to-end tests (needs `npm run env -- start`) |
| `npm run test:php` | Run the PHPUnit integration tests (needs `npm run env -- start` and `composer install`) |
| `npm run size` | Check the compiled assets against their gzipped budget |
| `npm run audit` | Audit dependencies against the runtime/dev severity thresholds |
| `npm run patterns` | Regenerate `patterns/*.php` from the block save components |
| `npm run lint:js` | Lint JavaScript |
| `npm run lint:css` | Lint SCSS |
| `npm run format` | Format source files |
| `npm run env -- start` | Start a local WordPress at http://localhost:8888 with the plugin installed |
| `npm run env -- stop` | Stop it (the database is kept) |
| `npm run env -- reset` | Reset the database to a fresh install |
| `npm run env -- run cli -- wp <command>` | Run any WP-CLI command against it |
| `npm run env -- status` | Show the environment's URLs and state |
| `npm run env -- destroy` | Delete the containers and volumes entirely |
| `npm run makepot` | Regenerate `languages/glidepress-slider.pot` (requires WP-CLI) |
| `npm run makejson` | Convert translated `.po` files to the JSON files WordPress loads for JS strings (requires WP-CLI) |
| `composer lint` | Lint PHP against WordPress Coding Standards |

### PHP tests

`test/php/` covers `includes/Plugin.php` and `includes/Patterns.php` against a
real WordPress in `wp-env`'s tests container, not against mocked WordPress
functions. Almost everything those two classes do is a conversation with
WordPress — merging theme.json through `WP_Theme_JSON_Data`, registering
patterns through `WP_Block_Patterns_Registry`, registering blocks from
`block.json` — and standing doubles in for those would only test the doubles.

```bash
composer install
npm run env -- start
npm run build            # the blocks only register once build/ exists
npm run test:php
```

PHPUnit is pinned to 9.x in `composer.json` and run from `vendor/` rather than
from the container's own copy: WordPress 7.0's test case still calls
`PHPUnit\Util\Test::parseTestMethodAnnotations()`, which PHPUnit 10 removed, and
the container ships PHPUnit 10.

`composer.json` also pins `config.platform.php` to 8.3, the container's version.
Composer otherwise resolves against whatever PHP the *host* runs, which is not
the PHP these tests execute on — one of PHPUnit's own dependencies needs 8.1, so
without the pin the installed set varies by machine. The plugin itself still
supports PHP 7.4; this only constrains dev dependencies.

Both classes take their plugin directory as an optional constructor argument,
defaulting to `GLIDEPRESS_SLIDER_PATH`. That is what makes the "assets are
missing" branches reachable — a single installed copy of the plugin can only
ever demonstrate one side of them.

### End-to-end tests

`test/e2e/` drives a real browser against the seeded kitchen sink page. It
exists because the failures this plugin has actually shipped were layout and
runtime ones — peek gutters escaping their container, a full-width block
stopping short of a screen edge, pagination misaligning under gutter arrows —
and none of them are reachable from a unit test.

```bash
npm run env -- start     # boots WordPress and seeds the kitchen sink page
npm run build            # the blocks only register once build/ exists
npm run test:e2e
```

Sliders are addressed by their ARIA label, which comes from the same fixture
corpus as the block validity tests, so a configuration added there becomes
reachable from a spec.

The suite runs on one worker on purpose: every spec drives the same WordPress
install, and `rtl.spec.js` switches the site language for the duration of its
file.

**Screenshots** (`visual.spec.js`) cover only the layout modes that have
regressed before. Baselines are platform-specific — a macOS PNG will never match
a Linux one — and only the Linux set (`…-chromium-linux.png`) is committed, taken
from a CI run's uploaded artifact so it matches the environment that compares
against it. CI is also the only place they are re-recorded, which is the reason
to keep one set rather than several: a second platform's PNGs go stale the first
time a style changes and then fail for that platform's developer alone.

Off Linux the screenshot tests skip rather than fail, so the rest of the suite
runs normally. Regenerating locally with
`npm run test:e2e -- --update-snapshots` is still useful for eyeballing a diff;
.gitignore keeps the result from being committed.

To refresh the committed set, run the CI workflow's `update_snapshots` dispatch
and commit the PNGs it uploads — nothing is pushed from CI, so a baseline can
never quietly re-record itself around a real regression.

### Asset size

`view.js` loads on every page that contains a slider, so its weight is paid by
visitors rather than editors. `npm run size` gzips each compiled asset and
checks it against a ceiling in package.json's `sizeBudget`; CI runs the same
check and prints the table to the job summary.

The budgets are meant to be edited. When an asset legitimately grows, raise its
entry in the same change — that keeps the increase in front of a reviewer
instead of letting the bundle drift upward unnoticed.

### Dependencies

Dependabot proposes weekly updates for npm, Composer and the GitHub Actions
themselves, grouping routine bumps into one pull request while security updates
arrive on their own.

CI treats the two dependency trees differently, via `npm run audit`. Runtime
dependencies ship to visitors, so a high-severity advisory there fails the
build. Dev dependencies cannot reach a visitor, so only a critical advisory
does — anything lower is Dependabot's to handle rather than a reason to block a
pull request.

The check also tells a missing advisory endpoint apart from a real finding.
`npm audit` exits non-zero for both, and npmjs.org's advisory endpoint does go
down; failing a build on that is how a security check earns a reputation for
crying wolf and stops being read.

A couple of entries in `overrides` exist to keep that honest: they pin patched
releases of two leaf packages that reach the tree through `webpack-dev-server`,
so `npm audit` reports a real state rather than a permanent failure everyone
learns to scroll past.

### Local WordPress

`npm run env -- start` boots WordPress in Docker with this repo mounted as the
plugin, so `npm run build` lands straight in the running site — reload the page,
no reinstall. Sign in at `/wp-admin` with `admin` / `password`. The settings live
in `.wp-env.json` (port, `WP_DEBUG`, `SCRIPT_DEBUG`); it is excluded from the
packaged plugin via `.distignore`.

### Architecture

```
glidepress-slider.php      Plugin header, constants, bootstrap
includes/Plugin.php        Block registration, translations, frontend strings, admin notices
src/blocks/slider/         Slider block: edit, save, view script, styles
  config.js                Shared validation used by both save and view
src/blocks/slide/          Slide block
src/blocks/query/          Query Slides block (dynamic; rendered by QuerySlides.php)
src/blocks/legacy/         1.x compatibility: block aliases, deprecations, transforms
includes/Patterns.php      Block pattern registration (titles, descriptions)
includes/Preload.php       Preload link for the first slider's opening background
includes/Render.php        Per-request pass over rendered sliders: strings, config filter
includes/QuerySlides.php   Query Slides rendering: one template slide per post
patterns/                  Generated pattern markup — see `npm run patterns`
src/blocks/test/           Block validity tests
  support/fixtures.js      Every slider configuration, as data
```

### Block validity

`save.js` output is the contract every published post was parsed against. If it
changes, existing sliders show as invalid and their author has to choose between
losing their settings and editing HTML by hand.

`src/blocks/test/` guards that. It registers the real blocks — from their
block.json metadata, with their deprecations and transforms — and runs every
configuration in `support/fixtures.js` through the real `serialize()` and
`parse()`. Each one has to round-trip as valid, re-serialize byte-identically,
and match a committed snapshot of its markup.

The round trip and the snapshot catch different things. A round trip only proves
save and parse agree with *each other*, and both change together when `save.js`
does; the snapshot pins the actual bytes, so a markup change fails until someone
looks at the diff and accepts it. **A snapshot failure is not a test to update on
autopilot — it means content already in the wild will stop validating.**

`bin/kitchen-sink.cjs` serializes the same fixtures into the page `wp-env` seeds,
so the page you eyeball is built by the same code the tests cover. Add a
configuration to `support/fixtures.js` and it appears in both; give it a
`heading` and it gets a titled section on the page.

`src/blocks/slider/config.js` is the single place where slider options are validated.
The frontend reads its configuration from a `data-swiper-config` attribute stored in
post content, which is only as trustworthy as the least-privileged user who can edit
that post — so the view script rebuilds the options object from an allowlist instead
of passing parsed JSON to Swiper directly.

## Changelog

### 2.12.0

**Added**

- A "Live preview" toggle in the Slider block's toolbar shows the block
  exactly as it renders on the published page. It serialises the block
  through the same `save.js` a real save uses, drops that markup into a
  same-origin iframe alongside the real frontend stylesheets, and boots it
  with the real `view.js` — so what appears is Swiper actually running:
  slides animate, autoplay starts, arrows and pagination work, all inside the
  editor. A "Resume editing" control on the block returns to the normal
  canvas.
- The frame exists because the canvas can't show this itself: its blocks
  have to stay selectable, while Swiper's job is to hide all but the active
  slide — and Swiper rewrites the DOM it is given (loop clones, inline
  transforms), which would tear apart nodes React owns if it ran directly
  over the canvas.

### 2.11.0

**Changed**

- The bundled Swiper library moves from 12 to 14. The blocks, their settings and
  their saved markup are all unchanged, and existing sliders keep rendering
  exactly as they did — but Swiper 14 supports a narrower range of browsers than
  12 did: Chrome and Edge 110+, Safari 16.4+ (iOS 16.4+) and Firefox 110+. A
  visitor on something older may not get a built slider, and where the script
  does not run at all the existing no-script fallback still applies, so every
  slide stays reachable as an ordinary horizontal scroller. A site that needs to
  serve browsers below that baseline should stay on 2.10.1.
- The upgrade waited for Swiper 14.1.0 rather than following 14.0. Earlier 14
  releases had changed `elementOffset()` to return document-absolute
  coordinates while the Keyboard module still compared them against
  `window.innerHeight`, so `onlyInViewport` read false for any slider more than
  one viewport down the page and arrow keys did nothing there. Reported as
  [swiper#8209](https://github.com/nolimits4web/swiper/issues/8209) and fixed by
  [swiper#8210](https://github.com/nolimits4web/swiper/pull/8210), which shipped
  in 14.1.0.

### 2.10.1

**Fixed**

- An autoplaying slider no longer keeps advancing once a visitor has scrolled
  past it, so scrolling back finds it where they left it rather than somewhere
  further on, having silently skipped whatever went by in between. Swiper
  already stops autoplay for a backgrounded tab; this is the same argument for
  the far more common case of the slider simply being out of view. Coming back
  into view does not restart autoplay for someone who explicitly paused it or
  who prefers reduced motion, and the pause button ignores the viewport for the
  same reason it ignores hover — that is not the visitor's intent. A browser
  without `IntersectionObserver` gets no viewport pausing rather than a
  slideshow that never runs.

### 2.10.0

**Changed**

- Off-screen sliders defer initialising Swiper until they scroll to within
  200px of the viewport, instead of every slider on the page building at once.
  A slider already in the opening viewport still builds essentially
  immediately — the observer's first callback lands before a visitor could
  have interacted with anything — so nothing above the fold shows a flash of
  un-built markup. Keeps Core Web Vitals metrics like LCP and Total Blocking
  Time off a slider a visitor has not scrolled to yet. A browser without
  `IntersectionObserver` builds every slider immediately, as before.

### 2.9.1

**Fixed**

- PageUp and PageDown scroll the page again. Swiper listens for keys on the
  document and cancels whatever it acts on, and its paging-key binding is on by
  default — so any slider with a corner in the viewport was taking those two
  keys and moving itself instead of letting the page scroll. Nothing had to be
  focused in the slider for it to happen, and the visitors least able to do
  without those keys are the ones navigating by keyboard or screen reader. The
  arrow keys still drive the slider, which is a carousel's to expect.
- A looping slider no longer pads itself with empty slides. When the slides per
  group does not divide the number of slides, Swiper evens up the groups by
  appending blank ones — real slides, which the visitor could land on and which
  each took a pagination bullet and a screen-reader label. The loop now leaves
  its last group short instead. The padding also outlived the tier that asked
  for it: it was only cleared again on a breakpoint whose own group size was
  above one, so a desktop tier at two per group left blanks behind for a mobile
  tier at one per group to inherit as ordinary slides.
- The "this is the first slide" and "this is the last slide" announcements are
  translatable. Both are read out when a keyboard visitor presses an arrow at
  either end of a slider that does not loop, and both were announced in English
  however the site reads. The arrow and pagination labels around them were
  already translated.

### 2.9.0

**Added**

- A `glidepress-slider:destroy` event takes sliders down, so a theme that swaps
  content out can release what it is removing. Its target scopes the sweep: one
  slider, everything inside a container, or all of them when it is fired on the
  document. `glidepress-slider:refresh` — which already built sliders that had
  arrived — now also releases any that have since left the page, so a theme
  already firing it after AJAX pagination needs no second call. Both are
  documented under **Content rendered after load**.

**Fixed**

- Every slide stays reachable when the view script never runs. The saved markup
  is a flex row of full-width slides inside a clipped viewport, so until the
  script arrives the slides after the first sit past the clip with nothing able
  to scroll to them. That is the right holding state while the script is on its
  way and a silent loss of content if it never comes — scripting switched off, a
  blocked request, a rejected CSP. With scripting off the viewport now becomes a
  scroll-snap container instead, handing every slide back one swipe at a time
  through the browser's own scrolling. Peeked sliders keep their gutters, and the
  arrows and pagination are dropped rather than left driving a slider that was
  never built. 1.x markup gets the same treatment, where the failure was louder:
  nothing clipped the track at all, so the slides ran off the side of the page.
- A slider taken off the page is now released with it. The reduced-motion
  listener, the breakpoint rebuild listeners and the observer watching the page
  for the peek breakout all outlived their slider, each holding the removed
  markup and a dead Swiper instance. Harmless once, but a paginated archive that
  re-scans after every page left one set behind each time. Teardown also gives
  back what the slider borrowed: the inline styles Swiper strips from every
  slide — where padding and background are saved — and any slide the current
  breakpoint had taken out of the page, so the same markup builds again cleanly.
- Pagination bullets are announced. A bullet is an empty button, so its name has
  to come from an attribute and nothing was setting one: every bullet reached a
  screen reader as an unnamed button, on every slider using bullets rather than
  only those explicitly set to them. Existing posts pick the names up without
  being re-saved.
- Translated strings now load on the frontend and in the editor. The plugin
  pointed WordPress at its bundled translations correctly, but the files were
  generated under the paths of the source files rather than the built ones
  WordPress actually asks for — so every translation was looked for under a name
  nothing had written, and a translated string was indistinguishable from an
  untranslated one. No user-visible change until a translation ships; this is
  what makes one possible.

### 2.8.2

**Fixed**

- A looping slider with overflow / peek and three slides no longer skips one.
  **Next** from the first slide landed on the third and the second could not be
  reached at all. The extra looped slide this mode keeps to fill the peek
  gutters was only ever weighed against whether Swiper could loop at all; three
  slides at one per view passes that by exactly one, but the wrap moves the run
  by up to twice that slide and re-seats the reading position by the same
  amount, which at that count runs off the end of the run. The gutter slide is
  now given up whenever the slides cannot carry the wrap as well.
- The peek gutter behind the slide being moved onto no longer comes up blank.
  Swiper wraps the run on its way into a move and measures that against the
  viewport, which in this mode stops short of the gutters — so the slide that
  belongs in the far gutter was never wrapped into place. Sliders with enough
  slides to keep a gutter slide in reserve were unaffected; it showed on the
  tight counts, where the gutter stayed empty from the first move onwards.
- The slide arriving in a peek gutter now moves in with the rest of the slider
  instead of appearing once everything has stopped. The wrap that brings it in
  happens before the transition rather than after it, so it travels in from the
  edge like every other slide.
- A two-slide peeking loop keeps its peeked slide on one side. Two slides leave
  a single slide over and only one gutter can hold it, and which one was left to
  wherever the previous move happened to put it — so it hopped from one side of
  the slider to the other as the visitor moved. It now stays on the side the
  slider is heading, previewing what comes next. Two slides can still only fill
  one gutter, and one slide neither: that is the slide count, not a setting.

### 2.8.1

**Changed**

- Overflow / peek mode fills the screen. The peeked neighbours used to stop at
  the edge of the content column — a strip of slide in the block's own gutters,
  then page background out to the window — and they now run all the way to both
  screen edges. The slides themselves stay on the column, so nothing about the
  reading position moves; only the gutters grow. A full-width slider has no room
  outside its column to grow into and is unchanged, as is a slider nested inside
  a slide, where breaking out would only reach a parent that clips it.
- That room is measured per side at runtime rather than written in CSS. `100vw`
  counts the scrollbar gutter and `calc(50vw - 50%)` takes the block for centred
  on the page, and either one hangs the gutters past the screen edge — which is
  the sideways-scrolling document 2.5.1 fixed. It is re-measured when the page
  resizes and when a scrollbar appears, so a late image cannot leave it stale.
- With arrows in **Gutter** placement each arrow keeps its own column, but the
  peek now runs behind it rather than stopping beside an empty gutter.

### 2.8.0

**Added**

- Five starter block patterns, grouped under a **GlidePress** category in the
  inserter: a full-screen hero, a testimonial rotator, a logo strip, an image
  showcase with peek, and a card carousel. Each one is a worked example of a
  configuration the settings panels support but do not suggest.
- The pattern markup is generated from the blocks' own save components rather
  than written by hand, so a pattern cannot drift from what the blocks actually
  save and start showing "this block contains unexpected content".

**Fixed**

- Arrow keys now move the slider the visitor is actually in. With focus inside a
  nested slider, an arrow key moved the **outer** slider and the inner one did
  not move at all. Both sliders' keyboards were live at once and Swiper listens
  on the document, so the outer one — registered first — won the keypress; that
  moved the slide holding the inner slider out of the active position, at which
  point Swiper's own nested guard made the inner handler bail. The keys now
  belong to exactly one slider at a time: entering an inner slider takes them
  from the outer, and leaving hands them back — but only if that outer slider
  has keyboard navigation switched on in the first place.

**Changed**

- Both readmes now say that Composer is the supported way to install the plugin
  and the supported way to move between versions. readme.txt previously told
  people to install it from the WordPress.org plugin directory, where it has
  never been listed.
- The plugin now ships `Update URI: false`. WordPress therefore finds no update
  source of its own for it, and the header tells WordPress.org not to serve
  updates for this slug. That second half is the point: `glidepress-slider` is
  an unregistered slug there, so without the header anyone who published a
  plugin under that name would have it offered as an update to every site
  running this one — and sites with auto-updates on would take it.

### 2.7.0

**Added**

- A **Change content position** control on the Slide block's toolbar — the same
  nine-point matrix core's Cover block uses. It places the slide's content in
  any corner, edge or the centre, and works with the height controls: on an
  Auto-height slide there is no spare room for the vertical half to use.
- Content position composes with **Vertical spacing**. When both are set,
  Between/Evenly keep the vertical axis and the position supplies only the
  horizontal, so the two controls never fight over the same axis.

**Note**

- The centre column behaves slightly differently from Cover's. In Cover, a
  centred position leaves its container full width, so the content still sits
  flush left until a text alignment is set as well. Here all three columns
  shrink to their content, so **Center** visibly centres.

**Fixed**

- Equal-height mode no longer stretches every block in a slide to the full
  slide height, which made a slide holding several blocks overflow by a
  multiple of its own height. Only a lone wrapper block — the pre-2.0 Group, or
  any single block meant to fill the slide — is stretched.

### 2.6.1

**Fixed**

- With the arrows placed in the **Gutter**, the pagination is now exactly as
  wide as the slides. Gutter mode narrows the slider to open a column for each
  arrow, but the pagination kept reaching for the slider's own edges instead:
  the progress bar ran on underneath both arrows, and the dot and fraction rows
  centred on the wrong axis. Every pagination type now lines up with the slides
  it tracks.
- The autoplay pause/play button no longer lands on top of the next arrow in
  Gutter mode. It sat out in the gutter, in exactly the space the arrow
  occupies, so the two overlapped on a short slider. It now sits just inside the
  slides, at the same inset it keeps in every other mode.

### 2.6.0

**Changed**

- Arrows sit **Inset** by default instead of overlaying the slides. The slides
  still run full width — a background colour or image reaches both edges — and
  only their content is padded inward so the arrows clear it, rather than the
  arrows sitting on top of whatever is at the slide's edge. Existing sliders are
  untouched: one saved before this release keeps its overlay arrows, and the
  editor records that placement explicitly the next time the post is saved.

**Fixed**

- A full-width slider reaches both edges of the screen again. It sat flush
  against the leading edge but stopped one page gutter short of the other,
  because the block pinned its own width to the content column — and a theme
  breaks a full-width block out with margins, which have nothing to widen
  against a width that is already fixed. Wide and default alignments are
  unaffected.

### 2.5.1

**Fixed**

- Overflow / peek mode is a peek again. The neighbouring slides used to be
  revealed by dropping the clip on the slider entirely, which does not peek:
  with nothing holding the track in, every following slide rendered right
  across the page and the document itself grew wider than the window,
  scrolling sideways. The peek room is now the slider's own gutters, so the
  neighbours show there and stop — nothing escapes the slider at any width.
- A peek slider set to loop no longer opens with a blank gutter on one side.
  Swiper only wraps slides round in the direction of travel, so on load there
  was nothing sitting before the first slide; both gutters are now filled from
  the start, and stay filled through the wrap in either direction.
- The peeked neighbours shrink away from the slider edge rather than about
  their own centre, so the peek still shows on a phone, where the gutter is
  barely wider than that inset.
- A slider nested inside a slide no longer hangs past that slide's edge in the
  editor, and its "GlidePress Slider" badge no longer lands on top of the
  block above it.

### 2.5.0

**Added**

- Arrow placement control — in the renamed **Arrows** panel (was "Arrow
  Style"), choose where the previous/next arrows sit: **Overlay** (over the
  slides, the default), **Inset** (the slides stay full width — a background
  colour or image still reaches both edges — and only their content is padded
  inward so the arrows clear it) or **Gutter** (the slides are narrowed so the
  arrows sit in the gutters to either side). A preview in the panel shows where
  the arrows land for the chosen mode. Inset and Gutter keep the arrows on
  screen at any width, full-bleed included, and a nested slider positions its
  own arrows correctly under each mode. Defaults to Overlay, so existing
  sliders render unchanged and need no re-save.

**Accessibility**

- Right-to-left (RTL) support — in an RTL locale the arrows swap sides, the
  chevron glyphs mirror, and Swiper flows the slides right-to-left with the
  arrow keys following suit. Driven by the page direction, so there is nothing
  to configure, and WordPress serves the pre-generated RTL stylesheet
  automatically.

**Changed**

- The "Arrow Style" settings panel is renamed **Arrows** and now holds the new
  placement control alongside the existing size, radius and colour settings.
- The "Pagination Style" settings panel is renamed **Pagination**

### 2.4.0

**Added**

- Block transforms between core/Gallery and GlidePress Slider. Convert a
  Gallery into a slider — each image becomes its own slide, preserving the
  image, alt text, caption and link settings — and convert a slider back to a
  Gallery (the first image in each slide is kept; slides with no image are
  dropped). Selecting several Image blocks and converting them also builds a
  slider with one slide per image. Galleries of three or more images default to
  1 / 2 / 3 slides per view on mobile / tablet / desktop.
- Pagination type control — choose bullets (the default), a "1 / N" fraction or
  a progress bar. The Pagination Style preview mirrors the chosen type, and the
  active/inactive colours apply to all three. The progress bar always hugs the
  bottom edge of the slider.
- Pagination placement control — keep the bullets or fraction overlaid on the
  slides (the default) or render them in normal flow below.
- "Slides to advance" control in the Responsive panel — when a breakpoint shows
  more than one slide at a time, the arrows, swipe and keyboard can move a full
  group of slides per step rather than one. Set per breakpoint and capped at
  that breakpoint's slides per view, so a step can never jump over a slide the
  visitor has not seen. It defaults to one at a time, so existing sliders
  behave exactly as before.
- "Drag and swipe" toggle (on by default) in the Navigation panel to turn off
  mouse-drag and touch-swipe navigation, leaving the arrows, pagination and
  keyboard as the only controls.
- Nested slider support — a slider placed inside another slider's slide now
  initialises independently. Dragging, swiping or arrow-keying the inner slider
  no longer advances the outer one, and each slider only controls its own
  arrows, pagination and slides. Nesting is limited to one level: a slide that
  already sits inside a nested slider will not accept a further slider, since
  the keyboard handling only stays unambiguous one level deep.

  **Correction (2.8.0):** the arrow-key half of that was not true as shipped.
  With focus inside a nested slider, an arrow key moved the outer slider and the
  inner one did not move at all. Dragging and swiping did behave as described.
  Fixed in 2.8.0.

Both pagination options default to the previous behaviour, so existing sliders
render unchanged and need no re-save.

**Changed**

- Every slider setting now carries a hover/focus info tooltip in place of the
  help text that used to sit beneath a handful of controls, keeping the panels
  compact while explaining each option.
- The Responsive panel is now a single Mobile / Tablet / Desktop switcher above
  one "Slides per view" and one "Space between" control, replacing the three
  stacked sections; the selected device's breakpoint range is shown beneath the
  switcher. The switcher only chooses which breakpoint the two controls edit —
  it does not change the editor's device preview, which still drives the canvas
  per-view mirror. No stored settings changed, so sliders need no re-save.

### 2.3.0

**Added**

- Visible pause/play button on autoplaying sliders, satisfying WCAG 2.2.2
  (Pause, Stop, Hide). A new "Show pause button" toggle (on by default) in the
  Autoplay panel controls it. The button renders at runtime, so sliders saved
  before this release gain it without a re-save and its label is localised to
  the visitor; it reflects the reduced-motion and explicit-pause state rather
  than the transient hover pause.

**Accessibility**

- `prefers-reduced-motion` now also collapses manual slide transitions (arrows,
  pagination, keyboard) to a near-instant jump, not just autoplay. Applied at
  runtime and updated live when the preference changes, so existing sliders are
  covered without a re-save.

### 2.2.0

**Added**

- "Slide height" control on the Slide block accepting any CSS unit (px, %, em,
  rem, vh, vw) — 100vh makes a full-screen slide. An explicit height wins over
  the background-image match, since browsers ignore aspect-ratio once both
  dimensions are determined.
- "Match background image height" toggle on the Slide block: the slide adopts the
  background image's intrinsic aspect ratio (measured in the editor and saved with
  the block, so the frontend never waits on the image loading) and shows the whole
  image edge to edge.
- "Vertical spacing" control on the Slide block: "Between" pins the first block
  to the very top and the last to the very bottom with equal gaps between;
  "Evenly" adds equal gaps above and below as well — combined with "Equal height
  slides" the content spreads across the full equalised height.

### 2.1.0

**Added**

- Per-slide responsive visibility: each slide can be hidden on mobile, tablet
  and/or desktop, matching the slider's existing 768/1024 breakpoints. Hidden
  slides stay editable in the canvas, dimmed for the previewed device.

### 2.0.1

**Fixed**

- The editor canvas now respects the "Equal height slides" toggle, so the preview
  matches the published page instead of always stretching slides.

### 2.0.0

**Breaking**

- Blocks renamed from `jw/slider` / `jw/slide` to `glidepress/slider` / `glidepress/slide`.
  Existing content continues to render; see *Upgrading from 1.x* for conversion.
- Minimum WordPress version raised to 6.5.

**Security**

- Updated Swiper to 12.x, resolving a critical prototype-pollution advisory
  ([GHSA-hmx5-qpq5-p643](https://github.com/advisories/GHSA-hmx5-qpq5-p643)).
- The view script now rebuilds Swiper options from an allowlist rather than spreading
  parsed JSON from post content, so untrusted keys can never reach Swiper's option merge.
- Colour and numeric attributes are validated before being written into inline styles.

**Accessibility**

- Pagination is no longer hidden from assistive technology while containing focusable
  buttons (WCAG 4.1.2). Existing 1.x markup is corrected at runtime.
- Inactive slides in overflow mode now use `inert` instead of `aria-hidden`, so their
  links and buttons are removed from the tab order rather than just hidden.
- Sliders saved without an ARIA label fall back to a localised default.

**Internationalization**

- Added `wp_set_script_translations()` for the editor, view and compatibility scripts —
  previously no JavaScript string was translatable.
- Frontend ARIA labels are localised at runtime instead of being baked into saved
  markup in the editor's locale.

**Fixed**

- Bundled the per-effect Swiper stylesheets; fade, flip and creative transitions
  previously fell back to an abrupt cut.
- The view script waits for `DOMContentLoaded` and can be re-run via a
  `glidepress-slider:refresh` event for content injected after load.
- Sliders are no longer initialised twice.

**Internal**

- Removed the unused 1.x source tree and the deprecated `register-block.php` stub.
- Added an admin notice when compiled assets are missing.
- Added `LICENSE`, `phpcs.xml`, `composer.json` and `.distignore`.
- Corrected the plugin license metadata (was inconsistently documented as ISC).

### 1.0.2

- Implemented dynamic scaling for slider container and slides
- Added bidirectional scaling for slides shorter or taller than the active slide
- Improved visual appeal and responsiveness of the slider
- Enhanced transitions between slides of varying heights

### 1.0.1

- Improved error handling and file inclusion checks
- Enhanced compatibility with different WordPress setups
- Fixed issues with missing build files
- Updated webpack configuration for better performance

### 1.0.0

- Initial release

## License

GlidePress Slider is free software, licensed under the GNU General Public License
version 2 or later. See [LICENSE](LICENSE) for the full text.

## Acknowledgements

- [Swiper](https://swiperjs.com/) — the slider engine used by this plugin.
- [WordPress](https://wordpress.org/) — the platform this plugin is built for.
