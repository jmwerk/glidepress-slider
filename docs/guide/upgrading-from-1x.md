# Upgrading from 1.x

Version 1.x saved its blocks as `jw/slider` and `jw/slide`; 2.0 renamed them
`glidepress/slider` and `glidepress/slide`.

## Nothing breaks

Sliders built with 1.x keep working after the update, with no action needed. The old
blocks stay registered (hidden from the inserter), and the published page recognises
their markup.

## Convert when you're ready

To use the current settings on an old slider, open the post, select the slider and click
**Convert to GlidePress Slider** (or use the block toolbar's transform menu). Most
settings carry across. A few have no equivalent and change on conversion:

| 1.x setting | After converting |
| --- | --- |
| Custom mobile and desktop breakpoints | Fixed tiers: mobile below 768px, tablet 768px to 1023px, desktop from 1024px |
| Per-effect option objects (fade, flip, creative) | Tuned defaults for each transition |
| Reduced-motion setting | Automatic, from the visitor's own device setting |
| Arrow corner radius in pixels | A percentage, from 0 (square) to 50 (round) |

The single 1.x desktop setting is used for both tablet and desktop.
