# Slides

A slide is a container for any blocks. Select one (click it, or pick it in the slider's
**Slides** panel) and its sidebar opens on a navigator: "Slide 2 of 5", with buttons to
the slides either side and back to the slider.

## Add, reorder and remove slides

- **Add slide** under the slider offers starting layouts: **Image and text**,
  **Heading, text and button**, **Quote** and **Text only**. They are ordinary blocks,
  so change anything afterwards.
- The slider's **Slides** panel lists every slide. Drag to reorder; each slide's menu
  has **Move earlier**, **Move later**, **Duplicate** and **Remove**.
- To build slides from images, select several images in the Media Library from an
  empty slider: each becomes a slide, with its caption as the text.

## Background image

**Background image** sets an image behind the slide's content. On the published page it
becomes a responsive image (served at the size each screen needs) rather than a CSS
background, and the first slide's image is fetched early so the page shows it sooner.

**Focal point** picks the part of the image to keep in view when the slide crops it:
click or drag on the image. A slide whose height is **Match image** shows the whole
image, so the focal point only matters once the slide is cropped, for example by a
fixed height or the slider's minimum height. Choosing a new image resets it to the centre.

Colour, gradient and padding come from the usual **Styles** tab, as for a Group block.

## Height

| Setting | Effect |
| --- | --- |
| **Auto** | As tall as the content |
| **Fixed** | The **Slide height** you enter, such as `400px` or `60vh` |
| **Match image** | The background image's own proportions, so nothing is cropped |

The slider's **Minimum height** (Layout panel) sets a floor for every slide at once,
per device if you like.

## Content position and spacing

**Change content position** in the block toolbar places the content: top, middle or
bottom, left, centre or right.

**Vertical spacing** decides what happens to spare height: **Normal** keeps the blocks
together, **Between** pushes the first and last apart, **Evenly** spreads them out.

## Link a whole slide

**Link the slide** makes the entire slide clickable. Give the link a **Link name**,
which is what screen readers announce; without one the slide's heading is used. Buttons
and links inside the slide keep working on their own.

## Shape dividers

**Shape dividers** draw a **Wave**, **Curve**, **Tilt** or **Triangle** along the slide's
**Top** or **Bottom** edge, in the **Divider color** you pick. Use the colour of the
section next to the slider to make the slide seem to flow into it.

## Show a slide only on some devices

**Show on** picks the devices a slide appears on (**Mobile**, **Tablet**, **Desktop**),
and **Hide this slide** turns it off everywhere without deleting it. The slider recounts
its slides, dots and thumbnails for each device.

## Time on screen

When the slider plays automatically, a slide can stay for a time of its own instead of
the slider's: see [Motion](motion.md#a-different-time-for-one-slide).

## Enlarge an image on click

An image block in a slide can use WordPress's own lightbox: turn on **Expand on click**
in the image's settings. Clicking the image, or its expand button, opens it over the
whole page, and the arrow keys then belong to the lightbox rather than the slider. It
works in looping sliders and with **Show edges of the next slides**, from every slide on
screen.

## Video and audio

Slides can hold video, audio and YouTube or Vimeo embeds:

- Playback pauses when its slide moves away.
- Autoplay waits while something is playing.
- Dragging a video's progress bar never swipes the slide.
- A YouTube embed shows a lightweight poster image until it is played. The poster
  comes from YouTube, the only outside request the plugin can cause.

## A slider inside a slide

Insert another slider inside a slide. Each slider has its own arrows, keys and
autoplay, and moving the outer slider never moves the inner one.
