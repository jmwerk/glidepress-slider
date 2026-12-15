# ADR 0001: A scroll-snap engine for simple sliders

- **Status:** Proposed
- **Date:** 2026-12-14
- **Issue:** #132 (roadmap item 25)

## Context

Every page with a slider loads `view.js`, which is Swiper 14 plus the plugin's
runtime: about 36 KB gzipped. Swiper core and the five modules every slider uses
(A11y, Keyboard, Navigation, Pagination, Autoplay) are about 27.6 KB of that; the
plugin's own code is the other 8 KB or so. Many sliders are simple: one effect
(slide), no loop, no autoplay, no add-ons. For those, the browser's own scrolling
with CSS scroll snap could do the work, and Swiper's bytes would be spent for
nothing.

The question for this record: is a second runtime for simple sliders worth
building? It would be chosen per slider, at render time, from the saved config.
Building it is a separate decision. This record only weighs the evidence.

## What was tried

A prototype lives in `tools/scroll-snap/`. It is not built or shipped.

- **`snap.js`** takes a top-level slider whose config uses the slide effect and
  none of: loop, autoplay, ticker, thumbnails, hash links, free scrolling,
  centring, wheel paging, vertical, peek, fraction or progress indicators, nested
  sliders, fixed content or Query Slides. It needs no change to saved markup. The
  stylesheet's pre-build layout already sizes the slides from
  `--gp-per-view`/`--gp-space`, so the prototype only makes the viewport scroll
  and snap, then wires up the arrows, the bullets, the arrow keys, and `inert` on
  off-screen slides. Like `view.js`, it waits until a slider nears the viewport.
- **`page.cjs`** cuts the kitchen sink down to the sliders the prototype takes:
  24 of 58. Both runtimes are measured on that page, so neither pays for a slider
  the other skips.
- **`measure.cjs`** loads that page in Chromium with the CPU slowed 4x, with
  `snap.js` served in place of `view.js` on alternate runs. It records:
  - LCP, counted from the first response byte. The local server's response time
    varies too much to count from navigation.
  - Long-task time over 50 ms during load and a scroll that builds every slider.
  - Event timing for a real click on every slider's next arrow. The slowest of
    these stands in for INP.

To reproduce:

```sh
node tools/scroll-snap/page.cjs > .snap-page.html
npm run env -- run cli -- wp post create .snap-page.html --post_type=page --post_status=publish --post_name=snap-bench
node tools/scroll-snap/measure.cjs 7
NETWORK=slow node tools/scroll-snap/measure.cjs 5
```

## Results

Medians on a 1280×900 viewport with the CPU slowed 4x. The fast runs use the local
network (7 runs each); the slow runs add Lighthouse's mobile network, 150 ms and
1.6 Mbit/s (5 runs each). Every run reported an LCP.

| | Swiper (`view.js`) | Scroll snap |
| --- | --- | --- |
| Script, gzipped | 35,914 B | 2,635 B |
| LCP after first byte, fast | 226 ms | 256 ms |
| LCP after first byte, slow 4G | 405 ms | 399 ms |
| Long-task time over 50 ms, fast / slow | 7 / 9 ms | 5 / 0 ms |
| Slowest arrow click, fast and slow | 24 ms | 16 ms |
| Median arrow click | 16 ms | 16 ms |

Event timing rounds durations to 8 ms, so 24 ms against 16 ms is one frame. The
LCP differences are within run-to-run noise in both directions.

## Findings

1. **Bytes are the only clear win.** On a page where every slider qualifies, the
   script drops from about 36 KB to about 2.6 KB gzipped. Swiper's core CSS
   (about 1.3 KB gzipped, inlined in the main sheet) could go too. But the
   prototype covers only what it declines nothing for. Arrows, bullets and keys
   are the easy part. The plugin's live region, its slide labels, the change event,
   per-device rebuilds, media pausing, RTL and the editor's live preview would
   all need porting. Most of the 8 KB of plugin code would come back.
2. **LCP and INP do not move.** `view.js` is deferred and builds sliders only as
   they near the viewport. The pre-build stylesheet already paints the slides
   where Swiper will put them. So the runtime is not on the LCP path for either
   engine. A click on an arrow is a cheap interaction in both: under 25 ms with
   the CPU slowed 4x.
3. **Native snapping has a measurement trap.** In the first run, a peeking
   slider's mandatory snap point sat inside the viewport's padding, so the
   browser scrolled the slider by itself on load. Chromium then reported no LCP
   at all for the page: it stops recording at the first scroll. A real site would
   have lost its LCP field data. Any snap engine must make sure its rest position
   is a snap point. The no-JS fallback already does this with `scroll-padding`
   (finding 6). The prototype declines peek instead.
4. **The public JavaScript contract is Swiper's.** `glidepress-slider:ready` hands
   out the Swiper instance ("the whole Swiper API is yours"). So does
   `glidepress-slider:change`. Third-party features get `setup( swiper )`. A slider
   moved to another engine would break every integration built on them, unless
   the engine ships a Swiper-shaped shim. That shim is a third thing to maintain.
5. **Native scrolling changes behaviour.** The Transition speed setting has no
   native equivalent: `scroll-behavior: smooth` runs at the browser's pace. A
   swipe follows the browser's scroll physics, not Swiper's. A visitor can also
   scroll partway, which Swiper never allows outside free mode. None of these is
   worse in itself, but a slider would feel different depending on which options
   it happens to use.
6. **The CSS half already exists.** The `scripting: none` block in
   `style-index.scss` already turns the unbuilt viewport into a scroll-snap
   container, with `scroll-padding` for peek (the fix finding 3 calls for). It
   gives no-JS visitors every slide. An engine would reuse it. That also shows how
   little of the work is layout: what a snap engine would really maintain is the
   behaviour around the scroll.

## Decision

Proposed: do not build a second runtime. The saving is real, but only on pages
whose sliders are all simple. The measured user-facing metrics are unchanged. And
it would split the public JavaScript API, the editor preview and every future
feature across two engines.

Instead:

- Keep shrinking what loads by default. Opt-in features already load on demand
  (`features.js`). Moving the A11y live region and pagination rendering out of
  `view.js` where a slider doesn't use them is the same pattern, with no new
  engine.
- Revisit if Swiper's core grows sharply, if Swiper stops being maintained, or if
  CSS carousels (`::scroll-button()`, `::scroll-marker()`) ship in every major
  browser. Those would supply arrows and dots natively and make a much smaller
  engine possible.

## Consequences

- `view.js` stays the one frontend runtime. Its size budget stays the lever for
  byte cost.
- The prototype and its harness stay in `tools/scroll-snap/` so the measurements
  can be repeated against a future Swiper or a CSS-carousel prototype.
