# Arrows, indicator and thumbnails

## Turn them on and off

In the **Controls** panel:

- **Show arrows**: previous and next buttons. **Arrows on** picks the devices that
  show them, for example desktop only, since phone visitors swipe.
- **Show position indicator**: where you are in the slider. **Indicator on** picks
  its devices the same way.
- **Show thumbnails**: a strip of small images under the slider, one per slide, built
  from each slide's image or background (or its number when it has neither).
  **Thumbnail size (px)** sets how big they are. Thumbnails work from the keyboard and
  mark the current slide.

The pause button for autoplay is in the [Motion](motion.md) panel.

## Style them

The slider's **Styles** tab has a **Quick style** panel: choose **Light** or **Dark**
controls to suit your slides, and the arrow and indicator colours change together.

Under **Arrows**:

| Setting | Choices |
| --- | --- |
| Style | **Circle**, **Square** or **Minimal** |
| **Placement** | **Over** the slides at their edges, **Inset** (inside the edges) or **Outside** the slides |
| **Size (px)** | 24 to 80 |
| **Corner rounding (%)** | 0 (square) to 50 (round) |
| **Arrow color**, **Background color** | Any colour |

Under **Position indicator**:

| Setting | Choices |
| --- | --- |
| **Style** | **Dots**, **Numbers** ("2 / 5") or **Progress bar** |
| **Placement** | **Over slides** or **Below slides** |
| **Dot size (px)** | 4 to 24 |
| **Current slide color**, **Other slides color** | Any colour |

Each group has a reset in its menu that puts its settings back to the defaults.

A colour picked from your theme's palette stays linked to it: change that palette
colour in the Site Editor (**Styles → Colors → Palette**) and every slider using it
follows. A custom colour stays exactly as picked. **Quick style** links the same way
when one of its colours is in the palette.

The editor draws the controls the way the published slider will, on the device you
are previewing.

## Frame the slides

**Background**, **Borders** (colour, width, style, corner radius, and **Shadow** from
the panel's menu) and **Dimensions → Padding** frame the slides rather than the whole
block: the arrows, indicator and pause button sit over the frame, and the thumbnail
strip stays below it. Padding is top and bottom only, since padding at the sides
would show the neighbouring slides. **Margin** still spaces the whole block.

With **Show edges of the next slides** on, the frame stretches with those edges to the
screen edges.

A theme can set the same styles for every slider in `theme.json`
(`styles.blocks["glidepress/slider"]`), or in the Site Editor's Styles; they apply to
the same frame.

## The name screen readers hear

**Name for screen readers** (More settings) names the slider, such as "Customer
stories". Name every slider on a page differently, so visitors using a screen reader
can tell them apart.
