=== GlidePress Slider ===
Contributors: jmwerk
Tags: slider, carousel, block, swiper, gallery
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 2.15.0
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

= 2.15.0 =
* Added: A Carousel can keep the current slide in the middle (**Centre the current slide** in Layout), opening that way before the page's scripts run. With loop and peek it keeps slides on both sides.
* Added: **Glide freely** (More settings): a swipe carries on with its momentum and can rest between slides.
* Added: **Trackpad and mouse wheel move the slides** (More settings): sideways trackpad swipes page through, while scrolling up and down still scrolls the page.
* Added: Documented: a paragraph, heading, image or button in Query Slides bound to a custom field (block bindings) shows each post's own value. See Slides from posts.
* Added: A Slider check warning can be dismissed for one slider, and brought back with **Show N dismissed warnings**. A missing pause button, an accessibility failure, stays.
* Added: Slider presets: **Save as a preset…** and **Apply preset: …** in a slider's block menu keep named settings for you, and themes can add their own through the `glidepress_slider_presets` filter.
* Added: **Slow zoom** (Motion): an autoplaying slider's current slide can grow its background image a little over its time on screen. Never for visitors who prefer reduced motion.
* Added: **Slide up and down** (Layout) stacks the slides and pages through them vertically, each slide as tall as the minimum height. The up and down keys move it only while it has the focus.
* Added: Arrow and indicator colours picked from the theme's palette stay linked to it, so changing the palette in the Site Editor recolours them. Quick style does the same for any of its colours the palette holds. Custom colours are unchanged.
* Added: Sliders take a background (colour or gradient), border, corner radius, shadow and top and bottom padding from the Styles tab. They frame the slides, not the whole block, and theme.json and the Site Editor's Styles style the same frame.
* Added: A slide can stay on screen for its own time while the slider plays automatically (**Own autoplay time** in the slide's panel), and the Slider check warns when a slide with a lot of text moves on in under five seconds.
* Added: An autoplaying slider can show a countdown: a thin bar along its top that fills while each slide waits, at each slide's own pace (**Show countdown** in Motion). It freezes while autoplay is held and stays still for visitors who prefer reduced motion. Its styles load only on pages with a slider that shows one.
* Added: Query Slides can filter by any taxonomy the post type has, not only categories: tags, a custom post type's own taxonomies, WooCommerce product categories and tags. Each gets its own field, and you type to find terms rather than scrolling a list.
* Added: Query Slides can order posts by when they were last updated, by menu order (pages and other post types that have one) or at random, and can show sticky posts first.
* Added: Query Slides can show posts you pick by name, in the order you pick them, instead of the posts its settings find.
* Added: Query Slides in a Site Editor template can show the posts of the page it is on (**Use the page's posts**), so an archive, category, search or blog template can slide the posts that page lists.
* Added: Developers: `glidepress_slider_query_max` changes how many posts one Query Slides block may show, `glidepress_slider_query_empty` what it shows when no post matches, and `glidepress_slider_hide_empty` whether an empty slider stays on the page.
* Added: Developers: each slider dispatches `glidepress-slider:change` with the slide's index whenever a visitor lands on a different slide, so analytics and other scripts need no Swiper code and keep working when the slider rebuilds.
* Added: The Slider check warns when another slider on the page has the same name for screen readers (two unnamed sliders included), and when a linked slide has neither a Link name nor a heading, so screen readers would only say "Open slide".
* Fixed: The pause button of an autoplaying slider further down the page has its name and icon from the start. Until someone scrolled near the slider, screen readers and accessibility checks such as Lighthouse found a button with no name.
* Fixed: A slide's background image or gradient, and fixed content's gradient, with Inset arrows now fill the whole slide, as the background colour does, instead of starting inside the arrows' room and repeating into it.
* Fixed: In a looping slider with edges showing, an image set to **Expand on click** now opens from every slide. On a wide screen some of those slides are copies, and clicking one did nothing.
* Fixed: Screen readers name every slider setting in the sidebar ("Transition speed", "Arrow color") instead of reading "[object Object]" for button groups, ranges and palettes.
* Fixed: Pagination dots are easier to tap: each now takes clicks across 24px and the dots sit further apart, meeting the WCAG 2.2 target size minimum. On a narrow slider with a pause button, the dots no longer run under the button.
* Fixed: Screen readers no longer announce every slide a Ticker glides past, and once an autoplaying slider is paused (or held by hover, focus or reduced motion) they announce the slide each arrow or dot brings up.
* Fixed: The pause button is now the first thing the keyboard reaches in an autoplaying slider, so it can be stopped before tabbing into moving slides. It stays where it was on screen.
* Changed: Query Slides can show up to 50 posts, up from 20.
* Changed: A slider whose only slides come from Query Slides is left off the page when no post matches, instead of showing arrows and dots over an empty track. The editor now says why the query adds no slides.
* Changed: New sliders start with **Equal height slides** on, so slides of different heights no longer make the page below jump as they change. Sliders already on your pages are unchanged.
* Changed: Pages with a slider load less CSS: the main stylesheet is about a quarter smaller (17.5 kB to 12.8 kB), leaving more of WordPress's room for inlining block styles. The fraction and progress bar indicators and the pause button now have small stylesheets of their own, loaded only for sliders that show them.

= 2.14.0 =
* Added: A **Focal point** picker for a slide's background image, in the Slide panel, to choose the part of the image kept in view when the slide crops it.
* Fixed: A carousel showing several slides at once with Inset arrows (the default) no longer squeezes each slide's content into a thin column. The arrows now sit beside the slides instead of reserving room inside every one of them; a slider showing one slide at a time is unchanged.
* Fixed: Fixed content keeps clear of Inset and Gutter arrows instead of sitting under them.
* Fixed: Clicking a link or Button block in the live preview no longer loads that page inside the preview; links and forms there do nothing, and the slider's own controls keep working.
* Changed: The "compiled assets are missing" warning, shown only for an unbuilt source checkout, appears on the Plugins screen instead of every admin screen.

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
