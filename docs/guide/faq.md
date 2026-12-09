# Questions and troubleshooting

## The slider doesn't move in the editor

That's intended: the editor lays the slides out so you can edit them in place. Use the
arrows under the slider to page through, or **Live preview** in the block toolbar to
see it moving.

## My slider stops at the end instead of looping

Looping needs more slides than are on screen at once. Add slides, or show fewer at a
time; the Slider check tells you how many it needs.

## Autoplay doesn't start on my phone

Check whether your phone is set to reduce motion (iOS: Accessibility → Motion; Android:
Accessibility → Remove animations). Autoplay respects that setting unless you turn on
**Play for visitors who prefer less motion**.

## Slides are different heights and the page jumps

Turn on **Equal height slides** (More settings), or give the slides a **Minimum height**
(Layout panel). New sliders start with equal heights; an older one keeps the height of the
slide on screen until you turn it on.

## Can I put a slider inside a slide?

Yes. Each nested slider works on its own.

## Does it work with my page builder or caching plugin?

GlidePress is a block, so it works wherever blocks render: posts, pages, templates
and synced patterns. Page caches are fine; random order still shuffles on every visit.
Themes that load content without a page reload can tell the slider to build new
content; see [JavaScript](../developers/javascript.md#content-loaded-after-the-page).

## Does it slow my site down?

Its script loads only on pages with a slider, and sliders further down the page wait
until a visitor scrolls near them. Features such as thumbnails or the fade transition
load only for sliders that use them. The first slider's opening image is fetched early,
so it doesn't hold up the page.

## Does it work without JavaScript?

Every slide stays reachable as a row that scrolls sideways and snaps to each slide. The
arrows, indicator and autoplay need JavaScript, so they're hidden.

## Does it collect data or contact outside services?

No. It stores no options and sends nothing anywhere. The one outside request it can
cause is a YouTube embed's poster image, which comes from YouTube.
