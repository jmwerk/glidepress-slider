=== GlidePress Slider ===
Contributors: jmwerk
Tags: slider, carousel, block, swiper, gallery
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 2.14.0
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
* Copy a slider's settings and paste them onto any other, or save them as a preset to reuse.

= More than a row of slides =

* **Slides from posts**: design one slide and it repeats for each post. Filter by any category, tag or other taxonomy, pick posts by hand, or use an archive template's own posts.
* **Fixed content**: a headline or button that stays put while the slides change beneath it.
* **Thumbnails**, **whole-slide links**, **shape dividers** and a **link to each slide** for sharing.
* Per-device settings: slides on screen, spacing, height, and arrows or dots shown or hidden.
* Vertical sliders, and carousels that keep the current slide in the middle.
* A frame around the slides: background, border, rounded corners and shadow.
* Fade, flip and push-back transitions, loop and random order.
* Autoplay with a countdown bar, a slow zoom on background images, and a time of its own for any slide.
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

= 2.14.0 =
* Added: A **Focal point** picker for a slide's background image, in the Slide panel, to choose the part of the image kept in view when the slide crops it.
* Fixed: A carousel showing several slides at once with Inset arrows (the default) no longer squeezes each slide's content into a thin column. The arrows now sit beside the slides instead of reserving room inside every one of them; a slider showing one slide at a time is unchanged.
* Fixed: Fixed content keeps clear of Inset and Gutter arrows instead of sitting under them.
* Fixed: Clicking a link or Button block in the live preview no longer loads that page inside the preview; links and forms there do nothing, and the slider's own controls keep working.
* Changed: The "compiled assets are missing" warning, shown only for an unbuilt source checkout, appears on the Plugins screen instead of every admin screen.

= 2.13.1 =
* Changed: The plugin's homepage link points to the new website.
* Changed: The WordPress.org listing keeps only the last two versions' changelogs, as the directory asks; the full history stays on the website.
* Changed: Swiper, the slider library underneath, updates from 14.4.0 to 14.5.0.

The [full changelog](https://jmwerk.github.io/glidepress-slider/changelog/) lists every release.

== Upgrade Notice ==

= 2.15.0 =
A slider filled only by Query Slides is now left off the page when no post matches, instead of showing empty. Adds vertical and centred sliders, presets, a countdown, slow zoom and more ways to choose posts.

= 2.13.0 =
Requires WordPress 6.6. Adds the type-first sidebar, Query Slides, fixed content, the
ticker and thumbnails, and keeps sliders saved by authors and contributors intact.

= 2.0.0 =
Contains a critical security fix for the bundled Swiper library. The blocks have been
renamed, but existing sliders keep working and can be converted from the editor.
