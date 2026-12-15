# Layout and devices

## Three devices

The slider has three sizes of screen, and many settings can differ between them:

| Device | Screen width |
| --- | --- |
| Mobile | below 768px |
| Tablet | 768px to 1023px |
| Desktop | 1024px and up |

A per-device setting shows one field while every device agrees. **Set per device**
splits it into three; **Same on every device** joins them again. Clicking a device name
switches the editor's preview to that device, so you see the layout you are changing.

## Slides on screen and spacing

In the **Layout** panel:

- **Slides on screen**: 1 to 6 per device. A Carousel typically shows one on mobile
  and three on desktop.
- **Space between (px)**: 0 to 100, per device.
- **Minimum height**: a floor for every slide, per device.

**Slides to move at a time** (More settings) makes the arrows move a whole group,
such as three cards, instead of one slide.

## Centre the current slide

**Centre the current slide** keeps the slide being read in the middle of a Carousel,
with its neighbours either side, instead of at the start of the row. A slider that does
not loop opens on its first slide in the middle, with empty space to its left. Pair it
with **Loop** to keep slides on both sides, and with **Show edges of the next slides** for
a row that runs off both edges of the screen. The editor pages a centred slider one
slide at a time.

## Show edges of the next slides

**Show edges of the next slides** lets the neighbouring slides peek in at the sides,
which tells visitors there is more to see. The edges reach to the edge of the screen,
even on very wide displays, and a looping slider keeps them filled in both directions.
Peeking is not available with the fade, flip and push-back transitions, which stack
slides on top of each other.

## Slide up and down

**Slide up and down** stacks the slides and pages through them vertically, for a Single
slider or a Carousel with the slide transition. A vertical slider needs a fixed height:
each slide is as tall as **Minimum height** for the device (480px when it is empty), and
the slider is as tall as the slides on screen plus the space between them. Content taller
than that is cut off, so set the height to fit the tallest slide.

Edges of the next slides do not peek on a vertical slider, and the slides keep the
height you set rather than following their content. The up and down arrow keys page it
only once a visitor has moved into it with Tab or clicked one of its controls;
otherwise they keep scrolling the page. On a touch screen, a swipe up or down on the
slider moves its slides, not the page. With **Trackpad and mouse wheel move the slides**
on, scrolling over the slider pages it until the first or last slide, then hands the
scroll back to the page.

## Equal height slides

**Equal height slides** (More settings) makes every slide as tall as the tallest one, so
the page below never moves as the slides change, and cards with buttons line up. A new
slider starts with it on. Turned off, each slide is as tall as its content and the slider
follows the slide on screen, which is how sliders added before this default keep working
until you turn it on.

## Width

Use the block toolbar's alignment to make the slider **Wide** or **Full width**, like
any other block.

## Arrows and dots per device

Arrows and the position indicator can be hidden on some devices: for example, no arrows
on mobile, where visitors swipe. See [Arrows, indicator and thumbnails](controls-and-style.md).
