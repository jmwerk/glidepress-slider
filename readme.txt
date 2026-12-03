=== GlidePress Slider ===
Contributors: jmwerk
Tags: slider, carousel, block, swiper, gallery
Requires at least: 6.6
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 2.12.1
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A responsive, accessible Swiper-powered slider block for the WordPress Block Editor.

== Description ==

GlidePress Slider adds four blocks — GlidePress Slider, GlidePress Slide,
GlidePress Query Slides and GlidePress Fixed Content — built on the Swiper library.
Slides accept arbitrary inner blocks, so you can build image carousels, testimonial
rotators or full-width hero sliders with the blocks you already use.

Assets load only on pages that actually contain a slider, and each optional feature's
script loads only for a slider that uses it. The plugin stores no options, adds no
admin screens and contacts no service of its own. The one outside request it can
cause is a YouTube video's poster image, from YouTube, for a YouTube embed you put
in a slide.

Features:

* Slide, fade, flip and creative transition effects
* Per-breakpoint slides-per-view and spacing (mobile, tablet, desktop)
* A sidebar that asks what kind of slider you want (Single, Carousel or Ticker)
  and then shows only the settings it uses, one value for every device until you
  set them per device
* A Slides panel listing every slide to pick, drag into order, duplicate or remove
* Light and dark control colours in one click
* Starting layouts for new slides, and copy/paste of slider settings
* An editor canvas that shows arrows, indicator, pause button and thumbnails as
  they will publish
* A Slider check that flags problems such as a missing pause button or an image
  without alternative text, with a one-click fix
* Inserter variations for a hero slider, carousel, ticker and post slider
* Configurable arrows and pagination with colour, size and placement controls
* Marquee mode: a continuous glide for logo strips that pauses on the spot
* Video-aware slides: media pauses when its slide leaves, and autoplay holds while it plays
* Optional thumbnail navigation built from each slide's image or background
* Autoplay and loop, pausing on hover, while scrolled off screen, and when the
  visitor prefers reduced motion
* Keyboard navigation and screen-reader announcements
* Right-to-left locale support, with mirrored arrows and controls
* Equal-height slides and an overflow/peek mode
* Per-slide height, content position and vertical spacing controls
* Per-device minimum height, and arrows or pagination hidden per device
* Whole-slide links, with Query Slides linking each slide to its post
* Fixed content: a headline or button that stays put while the slides change
* Random order, fresh on every visit even from a cached page
* A link to each slide by URL fragment, for sharing one slide directly
* Add slides from the Media Library: one slide per image, its caption as the text
* Shape dividers along a slide's top or bottom edge
* A gentle fade instead of motion for visitors who prefer reduced motion
* Responsive background images with srcset, loading hints for slide images, and
  the next slides' images fetched ahead
* YouTube embeds show a lightweight poster until played
* Works with the core Image block's "Expand on click" lightbox
* Extensible: other plugins can add features that load only where used
* Nested sliders that initialise and navigate independently of their parent
* Slides built from posts: one designed slide repeated for each post a query finds
* Five starter block patterns: hero, testimonials, logo strip, showcase and cards,
  also offered with live previews from a freshly inserted slider
* Arrow and pagination styling in the Styles tab, each setting resettable
* Sliders far down the page defer building Swiper until they scroll near the
  viewport, keeping Core Web Vitals metrics off a slider a visitor has not
  reached yet

Browser support: the underlying Swiper library targets Chrome and Edge 110+,
Safari 16.4+ (iOS 16.4+) and Firefox 110+ as of version 2.11.0. Plugin
versions up to 2.10.1 supported a wider range of older browsers.

== Installation ==

1. In Plugins → Add New, search for "GlidePress Slider", then install and activate
   it. Or upload the plugin zip through Plugins → Add New → Upload Plugin.
2. Activate the plugin.
3. Insert the GlidePress Slider block in the editor and add slides inside it.

== Frequently Asked Questions ==

= How do I update the plugin? =

Like any plugin from the directory: WordPress offers each new version under
Dashboard → Updates, and can install them automatically if you turn that on.

= I upgraded from 1.x and my sliders still look right. Do I need to do anything? =

No. Sliders built with 1.x keep rendering after the update. To move one onto the 2.0
block and gain the new settings, open the post and click "Convert to GlidePress
Slider" on the block.

= What happens to my 1.x settings when I convert? =

Most settings carry across. The custom breakpoints are replaced by fixed 768px and
1024px tiers, the per-effect option objects are replaced by tuned defaults, and the
reduced-motion setting is now handled automatically from the visitor's system
preference.

= Does the slider work without JavaScript? =

Every slide stays reachable. With scripting switched off the slider becomes an
ordinary horizontal scroller that snaps to one slide at a time, using the
browser's own scrolling, so the content is all still there and still navigable.
The arrows and pagination are hidden, since both drive a slider that was never
built; autoplay, effects and the other scripted behaviour do not apply.

== Changelog ==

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

= 2.9.1 =
* Fixed: PageUp and PageDown scroll the page again. Swiper listens for keys on
  the document and cancels whatever it acts on, and its paging-key binding is on
  by default — so any slider with a corner in the viewport was taking those two
  keys and moving itself instead of letting the page scroll. Nothing had to be
  focused in the slider for it to happen, and the visitors least able to do
  without those keys are the ones navigating by keyboard or screen reader. The
  arrow keys still drive the slider.
* Fixed: a looping slider no longer pads itself with empty slides. When the
  slides per group does not divide the number of slides, Swiper evens up the
  groups by appending blank ones — real slides, which the visitor could land on
  and which each took a pagination bullet and a screen-reader label. The loop now
  leaves its last group short instead. The padding also outlived the tier that
  asked for it: it was only cleared again on a breakpoint whose own group size
  was above one, so a desktop tier at two per group left blanks behind for a
  mobile tier at one per group to inherit as ordinary slides.
* Fixed: the "this is the first slide" and "this is the last slide"
  announcements are translatable. Both are read out when a keyboard visitor
  presses an arrow at either end of a slider that does not loop, and both were
  announced in English however the site reads.

= 2.9.0 =
* Added: a glidepress-slider:destroy event takes sliders down, so a theme that
  swaps content out can release what it is removing. Its target scopes the
  sweep: one slider, everything inside a container, or all of them when it is
  fired on the document. glidepress-slider:refresh — which already built sliders
  that had arrived — now also releases any that have since left the page, so a
  theme already firing it after AJAX pagination needs no second call.
* Fixed: every slide stays reachable when the view script never runs. The saved
  markup is a flex row of full-width slides inside a clipped viewport, so until
  the script arrives the slides after the first sit past the clip with nothing
  able to scroll to them. That is the right holding state while the script is on
  its way and a silent loss of content if it never comes — scripting switched
  off, a blocked request, a rejected CSP. With scripting off the viewport now
  becomes a scroll-snap container instead, handing every slide back one swipe at
  a time through the browser's own scrolling. Peeked sliders keep their gutters,
  and the arrows and pagination are dropped rather than left driving a slider
  that was never built. 1.x markup gets the same treatment, where the failure
  was louder: nothing clipped the track at all, so the slides ran off the side
  of the page.
* Fixed: a slider taken off the page is now released with it. The reduced-motion
  listener, the breakpoint rebuild listeners and the observer watching the page
  for the peek breakout all outlived their slider, each holding the removed
  markup and a dead Swiper instance. Harmless once, but a paginated archive that
  re-scans after every page left one set behind each time. Teardown also gives
  back what the slider borrowed: the inline styles Swiper strips from every
  slide — where padding and background are saved — and any slide the current
  breakpoint had taken out of the page, so the same markup builds again cleanly.
* Fixed: pagination bullets are announced. A bullet is an empty button, so its
  name has to come from an attribute and nothing was setting one: every bullet
  reached a screen reader as an unnamed button, on every slider using bullets
  rather than only those explicitly set to them. Existing posts pick the names
  up without being re-saved.
* Fixed: translated strings now load on the frontend and in the editor. The
  plugin pointed WordPress at its bundled translations correctly, but the files
  were generated under the paths of the source files rather than the built ones
  WordPress actually asks for — so every translation was looked for under a name
  nothing had written, and a translated string was indistinguishable from an
  untranslated one. No user-visible change until a translation ships; this is
  what makes one possible.

= 2.8.2 =
* Fixed: a looping slider with overflow / peek and three slides no longer skips
  one. "Next" from the first slide landed on the third and the second could not
  be reached at all. The extra looped slide this mode keeps to fill the peek
  gutters was only ever weighed against whether Swiper could loop at all; three
  slides at one per view passes that by exactly one, but the wrap moves the run
  by up to twice that slide and re-seats the reading position by the same
  amount, which at that count runs off the end of the run. The gutter slide is
  now given up whenever the slides cannot carry the wrap as well.
* Fixed: the peek gutter behind the slide being moved onto no longer comes up
  blank. Swiper wraps the run on its way into a move and measures that against
  the viewport, which in this mode stops short of the gutters, so the slide that
  belongs in the far gutter was never wrapped into place. Sliders with enough
  slides to keep a gutter slide in reserve were unaffected; it showed on the
  tight counts, where the gutter stayed empty from the first move onwards.
* Fixed: the slide arriving in a peek gutter now moves in with the rest of the
  slider instead of appearing once everything has stopped. The wrap that brings
  it in happens before the transition rather than after it, so it travels in
  from the edge like every other slide.
* Fixed: a two-slide peeking loop keeps its peeked slide on one side. Two slides
  leave a single slide over and only one gutter can hold it, and which one was
  left to wherever the previous move happened to put it — so it hopped from one
  side of the slider to the other as the visitor moved. It now stays on the side
  the slider is heading, previewing what comes next. Two slides can still only
  fill one gutter, and one slide neither: that is the slide count, not a setting.

= 2.8.1 =
* Changed: overflow / peek mode fills the screen. The peeked neighbours used to
  stop at the edge of the content column — a strip of slide in the block's own
  gutters, then page background out to the window — and they now run all the way
  to both screen edges. The slides themselves stay on the column, so nothing
  about the reading position moves; only the gutters grow. A full-width slider
  has no room outside its column to grow into and is unchanged, as is a slider
  nested inside a slide, where breaking out would only reach a parent that clips
  it.
* Changed: that room is measured per side at runtime rather than written in CSS.
  "100vw" counts the scrollbar gutter and "calc(50vw - 50%)" takes the block for
  centred on the page, and either one hangs the gutters past the screen edge —
  which is the sideways-scrolling document 2.5.1 fixed. It is re-measured when
  the page resizes and when a scrollbar appears, so a late image cannot leave it
  stale.
* Changed: with arrows in Gutter placement each arrow keeps its own column, but
  the peek now runs behind it rather than stopping beside an empty gutter.

= 2.8.0 =
* Added: five starter block patterns, grouped under a "GlidePress" category in
  the inserter — a full-screen hero, a testimonial rotator, a logo strip, an
  image showcase with peek, and a card carousel. Each is a worked example of a
  configuration the settings panels support but do not suggest.
* Added: the pattern markup is generated from the blocks' own save components
  rather than written by hand, so a pattern cannot drift from what the blocks
  actually save and start showing "this block contains unexpected content".
* Fixed: arrow keys now move the slider the visitor is actually in. With focus
  inside a nested slider, an arrow key moved the outer slider and the inner one
  did not move at all. Both keyboards were live at once and Swiper listens on
  the document, so the outer slider — registered first — won the keypress, which
  moved the slide holding the inner slider out of the active position and made
  Swiper's own nested guard bail out of the inner handler. The keys now belong
  to exactly one slider at a time: entering an inner slider takes them from the
  outer, and leaving hands them back, but only if that outer slider has keyboard
  navigation switched on in the first place.
* Changed: Composer is now documented as the supported way to install the plugin
  and the supported way to move between versions. This file previously told
  people to install it from the WordPress.org plugin directory, where it has
  never been listed.
* Changed: the plugin now ships "Update URI: false". WordPress therefore finds
  no update source of its own for it, and the header tells WordPress.org not to
  serve updates for this slug. That second half is the point: "glidepress-slider"
  is an unregistered slug there, so without the header anyone who published a
  plugin under that name would have it offered as an update to every site
  running this one — and sites with auto-updates on would take it.

= 2.7.0 =
* Added: a "Change content position" control on the Slide block's toolbar — the
  same nine-point matrix the Cover block uses. It places the slide's content in
  any corner, edge or the centre. On an Auto-height slide there is no spare room
  for the vertical half to use.
* Added: content position composes with "Vertical spacing" — when both are set,
  Between/Evenly keep the vertical axis and the position supplies only the
  horizontal, so the two controls never fight over the same axis.
* Note: the centre column behaves slightly differently from Cover's. In Cover a
  centred position leaves its container full width, so the content still sits
  flush left until a text alignment is set as well. Here all three columns
  shrink to their content, so "Center" visibly centres.
* Fixed: equal-height mode no longer stretches every block in a slide to the
  full slide height, which made a slide holding several blocks overflow by a
  multiple of its own height. Only a lone wrapper block — the pre-2.0 Group, or
  any single block meant to fill the slide — is stretched.

= 2.6.1 =
* fix(slider): keep gutter-mode controls inside the viewport

= 2.6.0 =
* Changed: arrows sit "Inset" by default instead of overlaying the slides. The
  slides still run full width, with a background colour or image reaching both
  edges, and only their content is padded inward so the arrows clear it.
  Existing sliders are untouched — one saved before this release keeps its
  overlay arrows, and the editor records that placement explicitly the next
  time the post is saved.
* Fixed: a full-width slider reaches both edges of the screen again. It sat
  flush against the leading edge but stopped one page gutter short of the
  other, because the block pinned its own width to the content column — and a
  theme breaks a full-width block out with margins, which have nothing to
  widen against a width that is already fixed. Wide and default alignments are
  unaffected.

= 2.5.1 =
* Fixed: overflow / peek mode is a peek again. The neighbouring slides were
  revealed by dropping the clip on the slider entirely, which does not peek —
  with nothing holding the track in, every following slide rendered across the
  page and the document itself grew wider than the window, scrolling sideways.
  The peek room is now the slider's own gutters, so the neighbours show there
  and stop, at any width.
* Fixed: a peek slider set to loop no longer opens with a blank gutter on one
  side. Both gutters are filled from the start and stay filled through the wrap
  in either direction.
* Fixed: the peeked neighbours shrink away from the slider edge rather than
  about their own centre, so the peek still shows on a phone, where the gutter
  is barely wider than that inset.
* Fixed: a slider nested inside a slide no longer hangs past that slide's edge
  in the editor, and its "GlidePress Slider" badge no longer lands on top of
  the block above it.

= 2.5.0 =
* Added: an arrow placement control in the renamed "Arrows" panel (was "Arrow
  Style") — Overlay (over the slides, the default), Inset (the slides stay full
  width, with a background colour or image still reaching both edges, and only
  their content padded inward so the arrows clear it) or Gutter (the slides are
  narrowed so the arrows sit in the gutters to either side). A preview shows
  where the arrows land. It defaults to Overlay, so existing sliders render
  unchanged and need no re-save, and a nested slider places its own arrows
  correctly under each mode.
* Accessibility: right-to-left (RTL) support — in an RTL locale the arrows swap
  sides, the chevron glyphs mirror, and Swiper flows the slides right-to-left
  with the arrow keys following suit. Driven by the page direction, and the
  pre-generated RTL stylesheet is served automatically, so there is nothing to
  configure.

= 2.4.0 =
* Added: block transforms between core/Gallery and GlidePress Slider. Convert a
  Gallery into a slider — each image becomes its own slide, preserving the
  image, alt text, caption and link settings — and convert a slider back to a
  Gallery (the first image in each slide is kept; slides with no image are
  dropped). Selecting several Image blocks and converting them also builds a
  slider with one slide per image. Galleries of three or more images default to
  1 / 2 / 3 slides per view on mobile / tablet / desktop.
* Added: a pagination type control — bullets (default), a "1 / N" fraction or a
  progress bar — with the Pagination Style preview mirroring the chosen type.
  The progress bar always hugs the bottom edge of the slider.
* Added: a pagination placement control for bullets and fraction — overlay them
  on the slides (default) or render them below in normal flow. Both options
  default to the previous behaviour, so existing sliders render unchanged and
  need no re-save.
* Added: a "Slides to advance" control in the Responsive panel — with more than
  one slide per view, each arrow, swipe or keyboard step can move a whole group
  of slides instead of one, set per breakpoint. It is capped at that
  breakpoint's slides per view, so a step never skips past an unseen slide, and
  defaults to one at a time, leaving existing sliders unchanged.
* Added: a "Drag and swipe" toggle (on by default) to turn off mouse-drag and
  touch-swipe navigation, leaving the arrows, pagination and keyboard.
* Added: nested slider support — a slider inside another slider's slide now
  initialises on its own. Dragging, swiping or arrow-keying the inner slider no
  longer advances the outer one, and each slider controls only its own arrows,
  pagination and slides. Nesting is capped at one level: a slide already inside
  a nested slider will not accept a further slider.
* Changed: every slider setting now has a hover/focus info tooltip instead of
  help text beneath the control, keeping the settings panels compact.
* Changed: the Responsive panel is now a single Mobile / Tablet / Desktop
  switcher above one "Slides per view" and one "Space between" control, in
  place of the three stacked sections, with the selected breakpoint range
  shown beneath the switcher. The switcher only chooses which breakpoint you
  are editing; it does not change the editor's device preview. The stored
  settings are unchanged, so sliders need no re-save.

= 2.3.0 =
* Added: a visible pause/play button on autoplaying sliders for WCAG 2.2.2
  (Pause, Stop, Hide). Toggle it with the new "Show pause button" option in the
  Autoplay panel. It renders at runtime, so existing sliders gain it without a
  re-save and its label is shown in the visitor's language.
* Accessibility: prefers-reduced-motion now also collapses manual slide
  transitions (arrows, pagination, keyboard) to a near-instant jump, not just
  autoplay, and reacts live when the preference changes.

= 2.2.0 =
* Added: a "Slide height" control on the Slide block accepting any CSS unit
  (px, %, em, rem, vh, vw) — set 100vh for a full-screen slide. An explicit
  height overrides the background-image match.
* Added: a "Match background image height" toggle on the Slide block — the slide
  adopts the background image's aspect ratio so the entire image is visible.
* Added: a "Vertical spacing" control on the Slide block — "Between" pins the
  first block to the very top and the last to the very bottom with equal gaps
  between; "Evenly" adds equal gaps above and below as well. Both distribute
  across the full height of equal-height slides.

= 2.1.1 =
* feat(build): add private Composer repo tooling and automated releases

= 2.1.0 =
* Added: per-slide responsive visibility — each slide can be hidden on mobile,
  tablet and/or desktop, matching the slider's existing breakpoints. Hidden
  slides are dimmed in the editor canvas for the previewed device.

= 2.0.1 =
* Fixed: the editor canvas now respects the "Equal height slides" toggle, so the
  preview matches the published page instead of always stretching slides.

= 2.0.0 =

Breaking: blocks renamed from jw/slider and jw/slide to glidepress/slider and
glidepress/slide. Existing content continues to render and can be converted from the
editor. Minimum WordPress version raised to 6.5.

* Security: updated Swiper to 12.x, resolving a critical prototype-pollution advisory
  (GHSA-hmx5-qpq5-p643).
* Security: the frontend script now rebuilds Swiper options from an allowlist rather
  than passing parsed post-content JSON straight to Swiper.
* Security: colour and numeric attributes are validated before being written into
  inline styles.
* Accessibility: pagination is no longer hidden from assistive technology while
  containing focusable buttons.
* Accessibility: inactive slides in overflow mode use inert instead of aria-hidden.
* Accessibility: a localised fallback label is used when no ARIA label is set.
* Internationalization: JavaScript strings are now translatable, and frontend ARIA
  labels are localised for the visitor rather than the editor.
* Fixed: bundled the per-effect Swiper stylesheets so fade, flip and creative
  transitions animate correctly.
* Fixed: sliders initialise after DOMContentLoaded, only once, and can be re-scanned
  via a glidepress-slider:refresh event.
* Enhanced: the Slide block now supports the Group block's design tools — layout
  (content width and justification), padding, block gap, background images, borders,
  shadow, minimum height, typography and full colour controls — so a wrapper Group
  block is no longer needed inside slides.
* Changed: new slides place their starter image and paragraph directly in the slide
  instead of inside a nested Group block. Existing slides are unaffected.
* Enhanced: slides inherit the theme's default Group block padding from theme.json
  (and Site Editor customisations), so they match the Group they replace. Slides that
  still contain a legacy wrapper Group are excluded to avoid double padding.

= 1.0.2 =
* Dynamic scaling for the slider container and slides.
* Bidirectional scaling for slides shorter or taller than the active slide.

= 1.0.1 =
* Improved error handling and file inclusion checks.
* Fixed issues with missing build files.

= 1.0.0 =
* Initial release.

== Upgrade Notice ==

= 2.0.0 =
Contains a critical security fix for the bundled Swiper library. The blocks have been
renamed, but existing sliders keep working and can be converted from the editor.
