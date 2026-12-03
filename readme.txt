=== GlidePress Slider ===
Contributors: jmwerk
Tags: slider, carousel, block, swiper, gallery
Requires at least: 6.6
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 2.13.0
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A free, accessible slider block. Any blocks on any slide; keyboard, screen-reader and reduced-motion support built in.

== Description ==

GlidePress Slider adds a slider block to the block editor. Each slide holds any
blocks you like (headings, images, buttons, columns, even another slider), and
the published slider runs on the Swiper library.

The sidebar starts with one question: what kind of slider is this?

* **Single**: one slide at a time, for hero banners, testimonials and galleries.
* **Carousel**: several slides side by side, one to six per device.
* **Ticker**: a continuous glide for logo strips, with a pause button that stops it on the spot.

It then shows only the settings that kind uses.

= Build it in the editor =

* Edit slides in place; a Slides panel lists every slide to select, drag into order, duplicate or remove.
* Start from a variation (hero, carousel, ticker, post slider), a pattern with a live preview, or a starting layout for each new slide.
* Drop in images from the Media Library to get one slide per image.
* Light or dark controls in one click, Circle, Square or Minimal arrows, and dots, numbers or a progress bar.
* Live preview shows the slider moving, exactly as the published page will.
* Copy a slider's settings and paste them onto any other.

= More than a row of slides =

* **Slides from posts**: design one slide and it repeats for each post a query finds.
* **Fixed content**: a headline or button that stays put while the slides change beneath it.
* **Thumbnails**, **whole-slide links**, **shape dividers** and a **link to each slide** for sharing.
* Per-device settings: slides on screen, spacing, height, and arrows or dots shown or hidden.
* Fade, flip and push-back transitions, autoplay, loop and random order.
* Video-aware: playback pauses when its slide leaves, and autoplay waits while a video plays.

= Accessible by default =

* Named regions, labelled controls, keyboard support and a pause button for anything that moves by itself.
* Visitors who prefer reduced motion get no autoplay and a gentle fade instead of a slide.
* A Slider check flags problems as you work (a missing pause button, slides too fast to read, images without alternative text), with one-click fixes.
* Right-to-left languages are mirrored, and without JavaScript every slide stays reachable.

= Light on the page =

* Its script loads only on pages with a slider, and only the features each slider uses.
* Sliders further down the page wait until visitors scroll near them.
* Responsive slide images, and the first slider's opening image is fetched early.

= For developers =

PHP filters for each slider's options and query, a ready event with the Swiper
instance, events for content loaded later, and add-on features that load only
where they are used. See the [developer reference](https://jmwerk.github.io/glidepress-slider/docs/#extending-the-plugin).

= Documentation =

The [user guide](https://jmwerk.github.io/glidepress-slider/docs/) covers everything step by
step. The source is on [GitHub](https://github.com/jmwerk/glidepress-slider).

== Installation ==

1. In **Plugins → Add New**, search for "GlidePress Slider", then install and activate it.
2. In the block editor, insert the **GlidePress Slider** block and choose how to start.

Composer sites can require `wp-plugin/glidepress-slider` from [WP Packages](https://wp-packages.org).

== Frequently Asked Questions ==

= The slider doesn't move in the editor. =

That's intended: the editor lays slides out so you can edit them in place. Page
through them with the arrows under the slider, or click **Live preview** in the
block toolbar to see it moving.

= My slider stops at the end instead of looping. =

Looping needs more slides than are on screen at once. Add slides or show fewer at
a time; the Slider check tells you how many it needs.

= Autoplay doesn't start on my phone. =

Your phone is probably set to reduce motion, which autoplay respects. Turn on
**Play for visitors who prefer less motion** if the slider should move anyway.

= Does it work without JavaScript? =

Every slide stays reachable as a row that scrolls sideways and snaps to each slide.
The arrows, indicator and autoplay need JavaScript, so they are hidden.

= Does it slow my site down? =

Its script loads only on pages with a slider, sliders further down the page wait
until visitors scroll near them, and features such as thumbnails load only for
sliders that use them.

= I upgraded from 1.x. Do I need to do anything? =

No. Sliders built with 1.x keep working. To use the current settings, select an old
slider and click **Convert to GlidePress Slider**.

== Screenshots ==

1. A Single slider on the published page, with its pause button.
2. A Carousel showing three slides at a time on desktop.
3. The sidebar asks what kind of slider it is, then shows only the settings that kind uses.
4. The Slides panel: select, reorder, duplicate or remove any slide.

== External services ==

The plugin stores no data and contacts no service of its own. One feature can make a
visitor's browser contact YouTube:

* **YouTube video posters.** When a slide contains a YouTube embed, the published page
  shows the video's thumbnail image, loaded from YouTube's image server
  (`i.ytimg.com`), until the visitor presses play; only then does the YouTube player
  itself load. The request sends the video's ID and the visitor's IP address and
  browser details, and is made only on pages whose author put a YouTube embed in a
  slide. YouTube is a Google service: [Terms of Service](https://www.youtube.com/t/terms),
  [Privacy Policy](https://policies.google.com/privacy).

== Changelog ==

= 2.13.0 =
* Added: A sidebar built around the slider's type (Single, Carousel or Ticker) that shows only the settings that type uses, with one field per setting until you set it per device.
* Added: A Slides panel to select, drag into order, duplicate and remove slides, and a slide navigator ("Slide 2 of 5").
* Added: Starting points: inserter variations (hero, carousel, ticker, post slider), live pattern previews in a new slider, starting layouts for new slides, slides from Media Library images, and Cover blocks turned into slides.
* Added: Copy and paste slider settings between sliders.
* Added: Quick style (light or dark controls in one click) and Circle, Square and Minimal arrow presets.
* Added: A Slider check that flags a missing pause button, autoplay too fast to read, too few slides, empty slides and images without alternative text, with one-click fixes.
* Added: Query Slides: one designed slide repeated for each post of a query.
* Added: Fixed content that stays over the slides while they change.
* Added: Ticker (marquee) mode, with reverse direction and an optional pause button.
* Added: Thumbnail navigation.
* Added: Whole-slide links, including each Query Slides slide to its post.
* Added: Shape dividers along a slide's top or bottom edge.
* Added: Random order, fresh on every visit even from a cached page.
* Added: A link to each slide by URL fragment.
* Added: Per-device minimum height, and arrows or indicator hidden per device.
* Added: Video-aware slides: media pauses when its slide leaves, and autoplay waits while it plays.
* Added: For developers: the `glidepress-slider:ready` event with the Swiper instance, the `glidepress_slider_config` filter, and add-on features that load only where used.
* Changed: Requires WordPress 6.6.
* Changed: Live preview is rendered by the server, so it shows everything the published page adds (shape dividers, slide links, Query Slides posts).
* Changed: Optional features (transitions, thumbnails, ticker, slide links, wide-screen peeking) load only for the sliders that use them; the main script is slightly smaller than 2.12.1's.
* Changed: Slide background images are served as responsive images, the first slider's opening image is preloaded, and nearby slides' images load ahead.
* Changed: Visitors who prefer reduced motion get a gentle fade between slides.
* Fixed: Sliders saved by authors and contributors (users without `unfiltered_html`) lost their arrows and colours to WordPress's content filter and opened as invalid. They are now saved intact, and sliders already affected are repaired when opened.
* Fixed: Peeking edges stay filled on very wide screens.
* Fixed: With an image lightbox open, the arrow keys no longer move the slider behind it.
* Fixed: The arrow keys move one slider at a time.
* Fixed: Many smaller fixes to the ticker, slide links, thumbnails and the editor canvas.

= 2.12.1 =
* fix: stop peek gutter fill re-wrapping a short loop
* docs: write the 2.12.0 changelog entry

= 2.12.0 =
* Added: a "Live preview" toggle in the Slider block's toolbar shows the
  block exactly as it renders on the published page. It serialises the block
  through the real save output, drops that markup into a same-origin iframe
  alongside the real frontend stylesheets, and boots it with the real
  frontend script — so what appears is Swiper actually running: slides
  animate, autoplay starts, arrows and pagination work, all inside the
  editor. A "Resume editing" control on the block returns to the normal
  canvas.

= 2.11.0 =
* Changed: the bundled Swiper library moves from 12 to 14. The blocks, their
  settings and their saved markup are all unchanged, and existing sliders keep
  rendering exactly as they did — but Swiper 14 supports a narrower range of
  browsers than 12 did: Chrome and Edge 110+, Safari 16.4+ (iOS 16.4+) and
  Firefox 110+. A visitor on something older may not get a built slider, and
  where the script does not run at all the existing no-script fallback still
  applies, so every slide stays reachable as an ordinary horizontal scroller.
  A site that needs to serve browsers below that baseline should stay on
  2.10.1.
* Changed: the upgrade waited for Swiper 14.1.0 rather than following 14.0.
  Earlier 14 releases had made an internal measurement return page coordinates
  while still comparing them against the visible window, which left arrow keys
  dead on any slider more than one screen down the page — reported upstream as
  swiper#8209 and fixed in 14.1.0.

= 2.10.1 =
* fix: pause autoplay while a slider is scrolled off screen

= 2.10.0 =
* Changed: off-screen sliders defer initialising Swiper until they scroll to
  within 200px of the viewport, instead of every slider on the page building at
  once. A slider already in the opening viewport still builds essentially
  immediately, so nothing above the fold shows a flash of un-built markup, and
  it keeps Core Web Vitals metrics like LCP and Total Blocking Time off a
  slider a visitor has not reached yet. A browser without IntersectionObserver
  builds every slider immediately, as before.

The [full changelog](https://jmwerk.github.io/glidepress-slider/changelog/) lists every release.

== Upgrade Notice ==

= 2.13.0 =
Requires WordPress 6.6. Adds the type-first sidebar, Query Slides, fixed content, the
ticker and thumbnails, and keeps sliders saved by authors and contributors intact.

= 2.0.0 =
Contains a critical security fix for the bundled Swiper library. The blocks have been
renamed, but existing sliders keep working and can be converted from the editor.
