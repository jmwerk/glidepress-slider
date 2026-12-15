# Getting started

## Requirements

- WordPress 6.6 or later, PHP 7.4 or later
- Visitors' browsers: Chrome and Edge 110+, Safari 16.4+ (iOS 16.4+), Firefox 110+.
  In anything older, or with JavaScript off, every slide stays reachable as a plain
  row you can scroll sideways.

## Install

In **Plugins → Add New**, search for "GlidePress Slider", then install and activate it.
WordPress offers each new version like any other plugin.

Sites managed with Composer can require it through [WP Packages](https://wp-packages.org),
which mirrors the WordPress.org directory:

```bash
composer config repositories.wp-packages composer https://repo.wp-packages.org
composer require wp-plugin/glidepress-slider
```

## Add your first slider

1. In the block editor, insert **GlidePress Slider**. The inserter also offers ready-made
   variations: **Hero slider**, **Carousel**, **Ticker** and **Post slider**.
2. A new slider asks how to start:
   - **Start from a pattern** shows live previews of the bundled patterns.
   - **Start with empty slides** gives you three blank slides.
   - Or drop images onto it, or pick them from the Media Library: you get one slide
     per image, with its caption as the slide's text.
3. Click into a slide and add any blocks: headings, paragraphs, images, buttons,
   columns, even another slider.
4. Publish, and view the page.

## Choose what kind of slider it is

The first thing in the sidebar's **Layout** panel is the slider's type. Each type shows
only the settings it uses.

| Type | What it does | Good for |
| --- | --- | --- |
| **Single** | One slide at a time | Hero banners, testimonials, galleries |
| **Carousel** | Several slides side by side | Cards, products, team members |
| **Ticker** | A continuous glide that never stops between slides | Logo strips, press mentions |

You can switch type at any time; the settings each type needs are filled in for you.

## Find your way around the sidebar

With the slider selected, the **Settings** tab holds five panels:

- **Layout**: type, slides on screen, space between, centring the current slide, edges
  of the next slides, sliding up and down, minimum height
- **Slides**: every slide in order; click one to select it, drag to reorder, or
  duplicate and remove from its menu
- **Motion**: transition and its speed, autoplay and its timing, pause button,
  countdown, slow zoom
- **Controls**: arrows, position indicator, thumbnails
- **More settings**: loop, random order, a link to each slide, equal heights, slides
  moved at a time, drag and swipe, gliding freely, arrow keys, trackpad and mouse
  wheel, the name screen readers hear

The **Styles** tab opens on **Quick style** (light or dark controls in one click),
followed by the arrow and position-indicator styling, and the background, border,
shadow and padding that frame the slides. Which settings you see depends on the
slider's type and what is turned on.

## See it as visitors will

The editor shows the slider laid out but not moving, so you can edit slides in place.
The arrows and dots in the editor page through the slides, and **Show all slides** lays
them all out at once for reordering.

To see it moving, click **Live preview** in the block toolbar. The preview is rendered
by your site exactly as the published page would be, so slides animate and autoplay
runs. Links and forms do nothing there, so a click can't take you away from your work.
**Resume editing** returns to the editor view.

## Next

- [Slides](slides.md): what each slide can do
- [Layout and devices](layout.md): how many slides show, and how that changes on phones
