# Motion

Everything here lives in the slider's **Motion** panel unless noted.

## Transitions

**Transition** sets how one slide gives way to the next:

| Transition | Effect |
| --- | --- |
| **Slide** | Slides move sideways (the default) |
| **Fade** | The next slide fades in over the current one |
| **Flip** | The slide turns over like a card |
| **Push back** | The current slide recedes as the next one arrives |

Fade, flip and push back show one slide at a time. **Transition speed** offers fast,
normal and slow presets, or an exact duration.

## Autoplay

**Play automatically** moves to the next slide on its own:

- **Time on each slide (seconds)**: how long each slide stays. Give visitors at least
  three seconds to read; the Slider check warns below that.
- **Pause on hover**: holds the slide while the pointer is over the slider.
- **Show pause button**: a button visitors can use to stop the motion. Keep it on for
  any slider that moves by itself; accessibility guidelines require a way to stop
  moving content.
- **Show countdown**: a thin bar along the top of the slider that fills while each
  slide waits its turn, in the indicator's colours (Styles → **Current slide color**
  and its inactive pair). It stops where it is whenever autoplay is held, and starts
  again with the slide's time when autoplay resumes. Screen readers skip it. For a
  visitor who prefers reduced motion it stays still.
- **Slow zoom**: the background image of the slide on screen grows a little while it
  waits, over that slide's own time, and freezes whenever autoplay is held. It zooms a
  slide's [background image](slides.md#background-image) chosen from the Media Library
  and covering the slide; one set by address, or tiled, stays still. Never for visitors
  who prefer reduced motion.

Autoplay also pauses on its own while the slider is scrolled off screen, while a
visitor is using the keyboard inside it, and while a video in it is playing.

### A different time for one slide

A slide with more to read, or a quick one between longer ones, can have its own time.
Select the slide and turn on **Own autoplay time** in its **Slide** panel, then set its
**Seconds on screen**; the other slides keep the slider's time. The setting only shows
while the slider plays automatically, and not for a ticker, which never stops on a
slide. On the template slide inside Query Slides it applies to every post's slide.

The Slider check warns when a slide holds more than about 25 words but is on screen for
under five seconds.

## Ticker

The **Ticker** type glides continuously without stopping between slides, like a news
ticker or a strip of client logos:

- **Speed**: slow, normal and fast presets, or the time one slide takes to pass.
- **Reverse direction**: glide the other way.
- The pause button stops it on the spot rather than at the next slide.

A ticker needs more slides than fit on screen at once; the Slider check tells you how
many.

## Loop and order (More settings)

- **Loop**: after the last slide comes the first. Looping needs enough slides for the
  number on screen; with too few, the slider stops at the ends and the Slider check
  explains why.
- **Random order**: shuffles the slides on every visit, even when the page is served
  from a cache.

## Visitors who prefer less motion

Visitors can ask their device to reduce motion. For them:

- Autoplay does not start, unless you turn on **Play for visitors who prefer less
  motion**.
- Moving between slides becomes a quick fade instead of a slide.
- A ticker stays still.

## Swipe and keys (More settings)

- **Drag and swipe**: on by default. Turn it off for a slider whose slides hold
  controls that are dragged, such as a map.
- **Glide freely**: a swipe carries on with its momentum and can come to rest between
  slides, as a row of cards scrolls on a phone. Only for the slide transition.
- **Arrow keys move the slides**: on by default. With several sliders on a page, the
  keys go to the one with focus, or else the one most on screen, never to all of them.
- **Trackpad and mouse wheel move the slides**: a sideways swipe on a trackpad, or a
  tilt of the mouse wheel, pages through, and scrolling up and down still scrolls the
  page. On a slider that [slides up and down](layout.md#slide-up-and-down) it is the
  other way round: scrolling up and down over it pages through. At either end of a
  slider that does not loop, the page takes over again.
