# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

GlidePress Slider is a WordPress plugin shipping four Gutenberg blocks — `glidepress/slider`,
`glidepress/slide`, the dynamic `glidepress/query` and `glidepress/overlay` (fixed content over
the slides) — on top of Swiper.js v14. It has no admin screens, no stored options and makes
no external requests: a slider's entire configuration travels inside post content. It is
free on the WordPress.org directory (https://wordpress.org/plugins/glidepress-slider/): each
release tag goes to GitHub Releases and, through `release.yml`'s SVN deploy (the
`SVN_USERNAME`/`SVN_PASSWORD` secrets), to WordPress.org's trunk, `tags/<version>` and
`assets/` (from `.wordpress-org/`). The private Composer repo (`bin/publish-composer.mjs`) gets no new
releases: it keeps serving existing versions until the last client site has moved to WP Packages
(`wp-plugin/glidepress-slider`), then it is retired. Keep the zip passing the
Plugin Check plugin (`wp plugin check`, run on the package by CI's Plugin Check job): no
`Update URI`, `Tested up to` only in `readme.txt`, no `load_plugin_textdomain()`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile to `build/` — **blocks do not register until this exists** |
| `npm run start` | Rebuild on change |
| `npm test` | Jest unit + block-validity suite |
| `npm test -- src/blocks/slider/test/loop.test.js` | One test file (`-t "name"` for one case) |
| `npm run test:e2e` | Playwright, against the seeded kitchen-sink page |
| `npm run test:e2e -- test/e2e/layout.spec.js -g "peek"` | One spec / one title |
| `npm run test:php` | PHPUnit inside the `.wp-env.test.json` environment |
| `npm run lint:js` / `npm run lint:css` / `composer lint` | ESLint / Stylelint / PHPCS |
| `npm run env -- start` | Boot WordPress at localhost:8888 (`admin` / `password`) and seed the kitchen-sink page |
| `npm run env -- run cli -- wp <cmd>` | WP-CLI against that install |
| `npm run env:test -- start` | Boot the PHPUnit-only WordPress at localhost:8889 |
| `npm run patterns` | Regenerate `patterns/*.php` from the block save components |
| `npm run size` | Gzip each compiled asset against its `sizeBudget` ceiling in `package.json` |
| `npm run audit` | Dependency audit at the runtime/dev severity thresholds CI uses |
| `npm run i18n` | Check the `.pot` still covers every translatable string (needs WP-CLI) |
| `npm run blueprint` | Regenerate the Playground demo behind WordPress.org's Preview button |
| `npm run makepot` | Regenerate `languages/glidepress-slider.pot` |
| `npm run makejson` | Build the per-script translation JSON from any `.po` in `languages/` |
| `npm run site` | Build the website into `site/dist/` and serve it at localhost:4321 (needs `npm run build`) |
| `npm run release -- patch\|minor\|major\|<x.y.z>` | Bump, changelog, commit, tag, push (tag triggers `release.yml`), merge back into `dev`; `main` only |

**Branches:** feature branches merge into `dev` by pull request; every green push to `dev`
replaces the `dev-build` GitHub prerelease (`ci.yml`'s `dev-build` job, version stamped
`<last>-dev.<run>` in the runner only). `dev` merges into `main` to release.

**Do not run `npm run format`.** It reflows dozens of files unrelated to the change at hand; use
the linters instead.

Both the e2e and PHP suites need `npm run build` first, plus a running environment — `npm run env
-- start` for e2e, `npm run env:test -- start` for PHP. The PHP suite additionally needs `composer
install`.

The two environments are deliberately separate files rather than wp-env's built-in `tests`
environment, which is deprecated in `@wordpress/env` 11.12 along with `env` and `testsPort`. Only
the development one runs the kitchen-sink seeding, because only the e2e suite needs that page;
PHPUnit installs its own fixtures and would just pay for the seed. Each config gets its own
containers and database, so a PHPUnit run cannot wipe the site the e2e suite is driving.

## Docs and website

User, developer and contributor docs live in `docs/` (index: `docs/README.md`), the full
history in `CHANGELOG.md`; `readme.md` is only a landing page and `readme.txt` the
WordPress.org listing. `site/build.mjs` renders `docs/` and `CHANGELOG.md` into a static
site, and its live sliders are serialized by the real save components (`site/demos.cjs`,
through `bin/lib/block-env.cjs`, which the kitchen sink shares) and run on `build/`'s
front end, so the site can't drift from the plugin. The home page's drawings are in
`site/art.mjs`; the hero's follow its slider through `--p`, set by `site/src/assets/site.js`. "Try it in your browser" opens
`site/playground.mjs`'s Playground blueprint, which runs the *released* plugin: keep its page to settings
WordPress.org already has. A new docs page must be linked from
`docs/README.md` to appear in the site's navigation. `.github/workflows/site.yml` publishes
it to GitHub Pages (https://jmwerk.github.io/glidepress-slider/) on every push to `dev` that
touches it; every root-relative link is rewritten under the base path, set by `SITE_URL`.
`glidepress.jmwerk.com` moves to Pages once the old `glidepress-site` Worker (private
Composer repo) is retired.

## Architecture

### The one data flow that matters

`edit.js` writes block attributes → `save.js` serialises them into a `data-swiper-config` JSON
attribute plus CSS custom properties → `view.js` (loaded via `viewScript`, only on pages with a
slider) reads that attribute, passes it through `sanitizeSwiperConfig()`, then constructs `Swiper`.

`data-swiper-config` lives in post content, so it is only as trustworthy as the least-privileged
user who can edit the post. `src/blocks/slider/config.js` therefore **rebuilds** the options object
key by key from an allowlist rather than handing parsed JSON to Swiper — that is what keeps
`__proto__` and friends out of Swiper's option merge, and why new options must be added there
rather than passed through.

`src/blocks/slider/schema.js` is the single source of truth for every numeric range and colour
fallback. `edit.js` (`RangeControl` props), `save.js` (clamping) and `config.js` (sanitising) all
read it; adding an option means adding it here first.

### Runtime helpers (`src/blocks/slider/`)

`view.js` is the frontend runtime, and deliberately only that: it decides whether to initialise,
repairs 1.x markup, hands its config and controls to `swiperOptions()` (`swiper-options.js`)
and owns the teardown list. Everything tricky is
factored out and unit-tested. Prefer extending these over growing `view.js`.

Constructing Swiper — laying out every slide and, for autoplay, starting a timer — is deferred
behind an `IntersectionObserver` (`deferUntilNearViewport`, 200px rootMargin) rather than run at
scan time: a slider stacked far down the page has no reason to pay that cost before a visitor has
scrolled anywhere near it. One already in the opening viewport still builds essentially
immediately — the observer's first callback lands before the visitor could have interacted with
anything — so this introduces no flash of un-built markup above the fold. A slider without
`IntersectionObserver` at all (very old browsers) builds straight away instead of being silently
skipped. Because the observer, not the Swiper instance, is the first thing registered, a slider
can leave the page while still pending: its entry in the teardown map exists from the moment it
starts observing, so the destroy sweep can disconnect that observer even though Swiper was never
built.

The decisions, as pure functions over numbers — `loop.js` (loop-buffer clamping so peek gutters
stay fed), `peek.js` (gutter/breakout measurement), `autoplay-state.js` (pause/resume state machine
over reduced-motion, hover, explicit pause and being scrolled off screen), `device.js` (mobile/tablet/desktop tiers and their
media queries), `dom.js` (scoping, so a nested slider never grabs its parent's elements).
`marquee.js` drives marquee mode in place of Swiper's autoplay, which can only stop between
slides: it chains linear one-slide transitions and freezes the track mid-slide on stop, so the
pause button stops it on the spot (WCAG 2.2.2). It has `swiper.autoplay`'s `start`/`stop` shape
and is handed to `setupAutoplayControl`, so every autoplay hold applies to it unchanged.
`media.js` pauses video, audio and YouTube/Vimeo embeds in slides that leave the screen and
reports playback to `autoplay-state.js` as one more hold, like keyboard focus. A cross-origin
embed reports nothing, so clicking into one counts as playing it until its slide leaves; YouTube
only obeys the pause command with `enablejsapi=1`, which `Render.php` adds to its iframes.
`thumbnails.js` builds the optional thumbnail strip from the rendered slides at build time, so it
covers Query Slides and responsive rebuilds; the root reserves its room as bottom padding
(`--gp-thumbs-room`), which every overlay control offsets by. The strip's own styles are a separate
handle (`Plugin::THUMBNAILS_STYLE`, from `thumbnails.scss`) enqueued only when such a slider renders:
`style-index.css` sits close to WordPress's 20,000-byte inline-style budget (`styles_inline_size_limit`),
and past it every page with a slider pays a render-blocking request. The overlay block's CSS is its
own block stylesheet for the same reason.

Smaller runtime helpers: `nearby.js` makes the images of the slides either side of the visible
ones eager on every change; `reduced-motion.js` turns slide changes into a fade for reduced-motion
visitors; `shuffle.js` is the fallback for Random order, whose real shuffle is the inline
pre-paint script `Render.php` prints after the slider (a PHP shuffle would be frozen into the page
cache); `overlay.js` lifts `glidepress/overlay` out of the moving track before Swiper builds;
`keyboard-owner.js` gives the arrow keys to one top-level slider at a time (the focused one,
else the one most on screen), since Swiper's document-wide listener would move them all.

**Opt-in features load on demand.** The fade/flip/creative effects (`effects.js`), the
thumbnail strip, marquee mode, the countdown, free scrolling (`free.js`), wheel paging
(`wheel.js`), slow zoom (`zoom.js`, which scales the current slide's `.glidepress-slide__bg`
from `autoplayTimeLeft`) and `track.js` are not in `view.js`; a Swiper module a feature brings is pushed
onto the options in `start()`, and its option dropped if the script fails to load. `track.js` keeps a peeking
loop's gutters fed on wide screens: it raises the loop buffer and repeats the slides, giving each
copy its original's `data-swiper-slide-index` so pagination and labels count only real slides.
Each is its own webpack entry under
`build/blocks/slider/features/`, built as a plain script that leaves its exports on
`window.glidepressSliderFeatures[name]`. `features.js` decides from the sanitised config which
ones a slider needs and adds their `<script>`s just before it builds; a slider needing none builds
synchronously. URLs come from `Plugin::feature_urls()` (printed inline as
`window.glidepressSliderFeatureUrls`, and passed to the editor preview), each versioned by its own
`.asset.php`. Third-party features join through the `glidepress_slider_feature_urls` filter under
`vendor/name` keys, keyed to options in the config's `extensions` (plain JSON, rebuilt by
`plainData()` in `config.js`); their exports stay under `features.extensions` so none can replace a
built-in, and view.js calls each one's `setup()` per build. Not webpack's `import()`: its chunk runtime costs `view.js` about what the split
saves. Media handling stays in `view.js`, because media can arrive after the build. Their CSS
follows the same rule: `effects.scss`, `thumbnails.scss`, `pagination.scss` (fraction, progress
bar) and `pause-button.scss` are separate handles (`Plugin::OPTIONAL_STYLES`) enqueued per slider
from its rendered config, and they load *after* the main sheet, so a rule that ties one there on
specificity now wins. Restate the main rule in the optional sheet, as `effects.scss` does for
flip's clip. Only what view.js draws can move out: a sheet enqueued mid-render prints in the
footer on a classic theme, too late for anything visible before the script runs.
`postcss.config.js` restates wp-scripts' PostCSS setup to drop Swiper CSS for options
`config.js` never passes (`cssMode`, the lazy preloader).

The wiring that feeds those Swiper's numbers and writes the answers back — `overflow-runtime.js`
(the whole overflow/peek presentation: the breakout properties and the observer keeping them in
step with the page, the dimming of peeked slides, the early loop wrap) and `autoplay-control.js`
(the pause button, and the hover/click/reduced-motion listeners feeding `autoplay-state.js`,
plus its own `IntersectionObserver` for the off-screen pause — deliberately not the one that
defers the build, which is one-shot and fires 200px early, while this one reports for the life
of the instance and only while the slider is genuinely visible).
Neither is pure, but both take a Swiper instance rather than reaching for one, so a plain object
carrying the handful of layout numbers they read tests them in jsdom — which lays nothing out and
could not otherwise produce a peek at all.

Each build, and each responsive rebuild, dispatches a bubbling `glidepress-slider:ready` from the
block root with `{ swiper, rebuilt }` in `detail`. It is the public hook for third-party code,
since deferral leaves no fixed moment at which the instance exists.

Sliders are torn down as well as built: themes swap content in and out via the
`glidepress-slider:refresh` / `:destroy` events. Anything registered outside the block —
a media query, `window`, the document element — must push its removal onto the slider's
`cleanups` array, or it survives the block being taken off the page and holds the detached
DOM with it. Per-instance listeners can hang off Swiper's own `destroy` event instead.

### Editor canvas (`src/blocks/slider/edit.js`, `stage.js`, `canvas.js`)

The canvas pages like the slider without running Swiper (it would rewrite nodes React
owns): the inner block list is a CSS grid of `--gp-editor-count` columns sized by slides
per view, shifted by `--gp-editor-offset` (`editor.scss`, `--carousel`), so paging needs
no measuring. Fixed content sits in row 1 over the slides on screen. `canvas.js` holds
the pure position maths plus the editor's arrows, dots and bar; `stage.js` wires them
into the block (wrapper classes and properties, the stage, the click shield); selecting a block in
an off-screen slide pages to it, and paging with a slide selected moves the selection.
"Show all slides" (`--all`) is the old wrapping grid, for reordering. Until the slider
or a child is selected, a shield takes the first click so it selects the slider, not a
block inside a slide. An untouched slider shows a `MediaPlaceholder` while its template
slides stay mounted, hidden: the template is what creates the slides it replaces.
The canvas draws only the controls the published slider has on the previewed device
(arrows, indicator style and placement, pause button, thumbnails, peek, minimum height),
so paging lives in the editor bar too. A per-device row is one field while every device
agrees ("Set per device" splits it, worked out from the values plus a local flag); its
device names dispatch `core/editor`'s `setDeviceType`, so the canvas shows the tier being
changed. All of this is local state, never an attribute.

The sidebar is built around a slider *type* — Single, Carousel or Ticker — that is never
stored: `slider-type.js` reads it off the existing attributes and `attributesForType()`
writes the attributes a choice implies. Settings live in five panels (Layout, Slides,
Motion, Controls, More settings), one module each in `panels/` holding its control
descriptors and builder, with the Styles tab in `panels/styles.js`; `inspector.js` keeps
the descriptor renderer, defaults and filter slots they share. Slides (`slides-panel.js`) lists the track and acts
only through block-editor actions, drag-to-reorder included. Styles has a Quick
style panel whose colour schemes (`color-schemes.js`) write the four control colours
together. A first-run tip in Layout is dismissed per user in `core/preferences`, which also holds
"Copy slider settings" (block options menu) for pasting onto any slider. "Add slide"
offers starting layouts (`slide-layouts.js`), plain core-block templates. A selected slide opens on `slide/navigator.js`
("Slide 2 of 5", neighbours, back to the slider). In the panels, a control the current type has no use for is hidden via
its descriptor's `showIf`, never greyed out. Every write goes through `correct()`
(`corrections.js`), which adds the settings a change implies (a fade pins one slide per
view, autoplay brings the pause button back). It must only ever run on a change an
author makes: running it when a post opens would rewrite content nobody touched, which
`test/e2e/editor-integrity.spec.js` guards. `checks.js` reports problems for the Slider
check notices and never writes. `controls.js` holds the composite controls (device row,
timing presets over millisecond attributes via `units.js`, type picker, arrow presets
from `arrow-styles.js`), and `wp.js` is the only place experimental WordPress components
are imported.

Other plugins add sidebar controls through the `glidepress-slider.inspector.<panel>`
filters and extend a select's choices through `glidepress-slider.options.<attribute>`
(`slot()` / `slotOptions()` in `inspector.js`; documented in
`docs/developers/editor-extensions.md`). The 2.x panel
names (`general`, `transition`, `autoplay`, `navigation`, `responsive`) are public API
and still render, each in the panel that took its settings over. `show-on.js` is
shared with the slide bundle, so it holds no strings: a source file can map to only one
bundle in `bin/i18n-map.json`.

### PHP side (`includes/`)

`Plugin.php` registers the blocks from `build/blocks/*/block.json`, points script translations at
the bundled `languages/`, shows an admin notice when `build/` is missing, and filters
`wp_theme_json_data_theme`/`_user` so the Slide block inherits the theme's `core/group` padding.
`Patterns.php` registers the `glidepress` category and five patterns. Both classes take their
plugin directory as an optional constructor argument purely so tests can reach the
"assets are missing" branches.
`Preload.php` prepends a high-priority `<link rel="preload">` for the first slide's background
image of the first slider in the request (filterable via `glidepress_slider_preload_image`). It
claims that slider in `render_block_data`, which runs outer-first in document order, because the
render filter reaches a nested slider before its parent.
`Render.php` filters `render_block_glidepress/slider` with `WP_HTML_Tag_Processor`: it translates
the English that `save.js` bakes in (arrow labels, the default name, both `aria-roledescription`s)
and runs `data-swiper-config` through `glidepress_slider_config`. It is the place for output
changes that should not cost a deprecation. A slider it leaves alone must come back byte-identical
(an English site, no filter), and `RenderTest` asserts exactly that. It also prints
`--gp-per-view-*`/`--gp-space-*` so a multi-up slider has its layout before Swiper builds, and
swaps iframes for poster buttons (the iframe kept in `<noscript>`, which `media.js` plays).
It prints the frame (background, border, shadow, top/bottom padding: supports that skip
serialization, with block.json `selectors` pointing Global Styles at the same element) on the
viewport `.swiper`, never the root, whose bottom padding is the thumbnail room and whose box
peek measures from (`frame_css()`; `frame.js` draws it on the editor canvas).
`Slides.php` is the per-slide render pass: it tracks sliders as a stack in `render_block_data` and
gives slide images loading/`sizes` hints, draws a library cover background as a srcset `<img>`,
adds slide-link ids, the stretched whole-slide link and shape dividers — all at render time, so
none costs a deprecation.
`Preview.php` serves `POST glidepress/v1/preview` for the editor's Live preview: it runs the
block's serialised markup through `do_blocks()` with the post as context, so the frame shows
everything the render pass adds (dividers, slide links, Query Slides' posts, the config filter)
without a JavaScript copy of it. Allowed to whoever can edit that post (outside a post,
`edit_posts`), as core's block renderer is; a failed request falls back to the saved markup.
For a user without `unfiltered_html` the markup first gets the kses pass saving would give it,
since the frame shares the admin's origin.
`Kses.php` keeps a saved slider intact through that kses pass (`wp_filter_post_kses`); only
attribute-name case and, from WordPress 7.2, attribute order change, which validation ignores:
it allows the arrows' `<svg>`/`<path>`, `aria-roledescription` on `div`, and plain
`rgb()`/`rgba()`/`hsl()`/`hsla()` values in inline styles. Without it every slider an author or
contributor saves comes back invalid. New markup in `save.js` must survive that pass too;
`KsesTest` checks it against every shipped pattern, and
`author-save.spec.js` saves a slider through the editor as an author. Sliders and slides saved by authors before it
existed parse through a deprecation (`kses-stripped.js`) whose save is the current one minus what
kses removed; `compatibility.test.js` runs every fixture through it.
`QuerySlides.php` makes `glidepress/query` dynamic (via `block_type_metadata_settings`, with
`skip_inner_blocks`) and renders its template slide once per post the way core's Post Template
does: a `core/null` copy rendered with `dynamic` off and `postId`/`postType` injected through
`render_block_context`. That is what leaves no wrapper, so the slides land directly in
`.swiper-wrapper` where `view.js` counts them. Every query attribute is validated there (viewable
post types only), mirroring the bounds in `src/blocks/query/limits.js`.

### Legacy support (`src/blocks/legacy/`)

1.x content was saved as `jw/slider` / `jw/slide`. Those names stay registered but hidden from the
inserter so old posts still parse, with a "Convert to GlidePress Slider" action and
`mapLegacyAttributes()` handling the migration. `normalizeLegacyConfig()` in `config.js` reshapes
1.x `data-swiper-config` at runtime.

## Invariants

**Block validity is the hard one.** `save.js` output is the contract every published post was
parsed against. `src/blocks/test/` registers the real blocks (real block.json, real deprecations,
real transforms) and runs every fixture through the real `serialize()`/`parse()`: each must
round-trip valid, re-serialize byte-identically, and match a committed snapshot. A snapshot
failure means content already in the wild will stop validating — never `npm test -- -u` on
autopilot. A markup change that is genuinely wanted needs a matching deprecation in
`src/blocks/slider/index.js` and a case in `compatibility.test.js`.

**`src/blocks/test/support/fixtures.js` is the shared corpus.** It feeds the serialization tests,
`bin/kitchen-sink.cjs` (the page `wp-env` seeds and the e2e specs drive, addressed by ARIA label)
and the pattern generator. Adding a configuration there extends all three at once.

**`patterns/*.php` is generated, not written.** `bin/generate-patterns.cjs` serialises
`src/blocks/test/support/patterns.js` through the real save components; `patterns.test.js` fails if
the committed PHP has drifted. Run `npm run patterns` after any save-output change.

**Asset budgets are deliberate.** `view.js` loads for every visitor on a page with a slider. When
an asset legitimately grows, raise its `sizeBudget` entry in `package.json` in the same change.

**`build/` ships.** `.distignore` excludes sources and tooling but deliberately keeps `build/`,
since the release zip is installed without a build step.

**Translations are keyed to `build/`, not `src/`.** WordPress finds a script's translations by
hashing the path of the *registered* script (`build/blocks/slider/index.js`), while `make-pot`
extracts the strings from `src/`. `bin/i18n-map.json` maps one to the other, and `npm run makejson`
is useless without it — the JSON comes out named after a path WordPress never requests, and
`wp_set_script_translations` finds nothing at all. Adding a file that calls `__()` means adding it
to that map, pointing at the bundle it compiles into. `npm run i18n` (a CI job) enforces both that
and the `.pot` being current. It compares translatable strings rather than diffing the file, because
a `.pot` records the line each string sits on and those move constantly — the check stays quiet for
a refactor that only shifts references, so a failure always means a real string changed.

**The view script never imports `@wordpress/i18n`.** A dependency of a deferred script prints
render-blocking in the head, so `wp-i18n` would put two blocking requests (it and `wp-hooks`) on
every page with a slider. Its strings are translated in `Plugin::view_strings()`, printed inline
before `view.js` as `window.glidepressSliderStrings`, and read through `strings.js`, which holds
the English fallbacks; the editor preview passes the same strings into its iframe. A new
frontend string goes in both places. Never `wp_set_script_translations()` the view handle: it
adds `wp-i18n` back as a dependency.

## Testing notes

- **Jest** (`jest.config.js`) transforms all of `node_modules` — `@wordpress/blocks` pulls in a
  varying chain of ESM-only leaves. First run is slow, then cached. Don't "optimise"
  `transformIgnorePatterns` back to an exception list.
- **Playwright** defaults to one worker locally, for simplicity while iterating on one spec.
  `rtl.spec.js` is the only spec that mutates shared server state — it switches the site language
  for its file's duration — so it is the only one that has to run alone; CI fans the rest out with
  `--workers` and `--fully-parallel` on the command line and runs `rtl.spec.js` by itself afterward.
- **Editor specs never log in themselves.** `test/e2e/support/global-setup.js` logs in once and
  saves the session to `.playwright/admin.json`; open admin pages with
  `browser.newPage( { storageState: ADMIN_STATE } )`. Concurrent logins race on WordPress's
  `session_tokens` user meta and can drop one session, bouncing a spec to the login screen.
- **`waitForSlidersReady` (`test/e2e/support/helpers.js`) primes every top-level slider into view
  before polling for the ready flag**, because `view.js` now defers building Swiper until a slider
  is near the viewport and the kitchen sink is far taller than one screenful — without the primer
  most sliders would never be built and the poll would time out. Nested sliders are left alone:
  one comes into view along with whichever slide of its parent is already active, and jumping to
  one directly would target a bounding box a Swiper transform can have pushed off to the side.
  `test/e2e/lazy-init.spec.js` is the one spec that asserts the deferral itself, so it deliberately
  navigates without this helper.
- **Screenshots** (`visual.spec.js`) are baselined on Linux only (`…-chromium-linux.png`), because
  CI is the only environment that re-records them — a second committed set rots the first time a
  style changes and fails for that platform's developer alone. A missing baseline for the current
  platform skips rather than fails, so they are inert off Linux, and `.gitignore` allows only
  `*-chromium-linux.png` into the snapshot directory. Regenerate via the CI workflow's
  `update_snapshots` dispatch — nothing is pushed from CI, the PNGs are uploaded for review and
  committed by hand.
- **PHPUnit is pinned to 9.x** and run from `vendor/`, not the container's copy: WordPress's test
  case still calls an API PHPUnit 10 removed. `composer.json` pins `config.platform.php` to 8.3
  (the container's version) so dev dependencies resolve identically on every host — the plugin
  itself still targets PHP 7.4+.
- **PHP tests are integration tests** against a real WordPress; nearly everything `Plugin.php` and
  `Patterns.php` do is a conversation with WordPress, so mocks would only test the mocks.

## Conventions

- PHP follows WordPress Coding Standards via `phpcs.xml`, with PSR-4 file naming under `includes/`
  and short array syntax allowed. Target: PHP 7.4+, WordPress 6.6+ (the build's JSX needs core's
  `react-jsx-runtime` script, added in 6.6).
- JS uses `@wordpress/eslint-plugin`'s `recommended-with-formatting` — ESLint owns formatting, not
  Prettier. `bin/` and `tools/` are Node-only and deliberately unlinted.
- SCSS entries must be declared explicitly in `webpack.config.js`; block.json auto-discovery only
  finds JS entry points.
- `.npmrc` sets `legacy-peer-deps=true` for a peer conflict inside the ESLint stack — keep it when
  running installs.
