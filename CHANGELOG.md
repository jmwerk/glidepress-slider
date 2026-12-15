# Changelog

Every release of GlidePress Slider. The WordPress.org listing (`readme.txt`) carries a
shorter version of each entry.

## Unreleased

## 2.15.0

**Added**

- A Carousel can keep the current slide in the middle (**Centre the current slide** in
  Layout), opening that way before the page's scripts run. With loop and peek it keeps
  slides on both sides.
- **Glide freely** (More settings): a swipe carries on with its momentum and can rest
  between slides.
- **Trackpad and mouse wheel move the slides** (More settings): sideways trackpad
  swipes page through, while scrolling up and down still scrolls the page.
- Documented: a paragraph, heading, image or button in Query Slides bound to a custom
  field (block bindings) shows each post's own value. See Slides from posts.
- A Slider check warning can be dismissed for one slider, and brought back with **Show
  N dismissed warnings**. A missing pause button, an accessibility failure, stays.
- Slider presets: **Save as a preset…** and **Apply preset: …** in a slider's block menu
  keep named settings for you, and themes can add their own through the
  `glidepress_slider_presets` filter.
- **Slow zoom** (Motion): an autoplaying slider's current slide can grow its background
  image a little over its time on screen. Never for visitors who prefer reduced motion.
- **Slide up and down** (Layout) stacks the slides and pages through them vertically, each
  slide as tall as the minimum height. The up and down keys move it only while it has
  the focus.
- Arrow and indicator colours picked from the theme's palette stay linked to it, so
  changing the palette in the Site Editor recolours them. Quick style does the same
  for any of its colours the palette holds. Custom colours are unchanged.
- Sliders take a background (colour or gradient), border, corner radius, shadow and
  top and bottom padding from the Styles tab. They frame the slides, not the whole
  block, and theme.json and the Site Editor's Styles style the same frame.
- A slide can stay on screen for its own time while the slider plays automatically
  (**Own autoplay time** in the slide's panel), and the Slider check warns when a slide
  with a lot of text moves on in under five seconds.
- An autoplaying slider can show a countdown: a thin bar along its top that fills
  while each slide waits, at each slide's own pace (**Show countdown** in Motion). It
  freezes while autoplay is held and stays still for visitors who prefer reduced
  motion. Its styles load only on pages with a slider that shows one.
- Query Slides can filter by any taxonomy the post type has, not only categories:
  tags, a custom post type's own taxonomies, WooCommerce product categories and tags.
  Each gets its own field, and you type to find terms rather than scrolling a list.
- Query Slides can order posts by when they were last updated, by menu order (pages and
  other post types that have one) or at random, and can show sticky posts first.
- Query Slides can show posts you pick by name, in the order you pick them, instead of
  the posts its settings find.
- Query Slides in a Site Editor template can show the posts of the page it is on
  (**Use the page's posts**), so an archive, category, search or blog template can
  slide the posts that page lists.
- Developers: `glidepress_slider_query_max` changes how many posts one Query Slides
  block may show, `glidepress_slider_query_empty` what it shows when no post matches,
  and `glidepress_slider_hide_empty` whether an empty slider stays on the page.
- Developers: each slider dispatches `glidepress-slider:change` with the slide's
  index whenever a visitor lands on a different slide, so analytics and other scripts
  need no Swiper code and keep working when the slider rebuilds.
- The Slider check warns when another slider on the page has the same name for
  screen readers (two unnamed sliders included), and when a linked slide has
  neither a Link name nor a heading, so screen readers would only say "Open slide".

**Fixed**

- The pause button of an autoplaying slider further down the page has its name and icon
  from the start. Until someone scrolled near the slider, screen readers and accessibility
  checks such as Lighthouse found a button with no name.
- A slide's background image or gradient, and fixed content's gradient, with Inset
  arrows now fill the whole slide, as the background colour does, instead of starting
  inside the arrows' room and repeating into it.
- In a looping slider with edges showing, an image set to **Expand on click** now opens
  from every slide. On a wide screen some of those slides are copies, and clicking one
  did nothing.
- Screen readers name every slider setting in the sidebar ("Transition speed", "Arrow
  color") instead of reading "[object Object]" for button groups, ranges and palettes.
- Pagination dots are easier to tap: each now takes clicks across 24px and the dots
  sit further apart, meeting the WCAG 2.2 target size minimum. On a narrow slider
  with a pause button, the dots no longer run under the button.
- Screen readers no longer announce every slide a Ticker glides past, and once an
  autoplaying slider is paused (or held by hover, focus or reduced motion) they
  announce the slide each arrow or dot brings up.
- The pause button is now the first thing the keyboard reaches in an autoplaying
  slider, so it can be stopped before tabbing into moving slides. It stays where
  it was on screen.

**Changed**

- Query Slides can show up to 50 posts, up from 20.
- A slider whose only slides come from Query Slides is left off the page when no post
  matches, instead of showing arrows and dots over an empty track. The editor now says
  why the query adds no slides.
- New sliders start with **Equal height slides** on, so slides of different heights no
  longer make the page below jump as they change. Sliders already on your pages are
  unchanged.
- Pages with a slider load less CSS: the main stylesheet is about a quarter smaller
  (17.5 kB to 12.8 kB), leaving more of WordPress's room for inlining block styles.
  The fraction and progress bar indicators and the pause button now have small
  stylesheets of their own, loaded only for sliders that show them.

## 2.14.0

**Added**

- A **Focal point** picker for a slide's background image, in the Slide panel, to
  choose the part of the image kept in view when the slide crops it.

**Fixed**

- A carousel showing several slides at once with Inset arrows (the default) no
  longer squeezes each slide's content into a thin column. The arrows now sit
  beside the slides instead of reserving room inside every one of them; a slider
  showing one slide at a time is unchanged.
- Fixed content keeps clear of Inset and Gutter arrows instead of sitting under them.
- Clicking a link or Button block in the live preview no longer loads that page
  inside the preview; links and forms there do nothing, and the slider's own
  controls keep working.

**Changed**

- The "compiled assets are missing" warning, shown only for an unbuilt source
  checkout, appears on the Plugins screen instead of every admin screen.

## 2.13.1

**Changed**

- The plugin's homepage link points to the new website.
- The WordPress.org listing keeps only the last two versions' changelogs, as the
  directory asks; the full history stays on the website.
- Swiper, the slider library underneath, updates from 14.4.0 to 14.5.0.

## 2.13.0

The first release for the WordPress.org plugin directory.

**Added**

- A sidebar built around the slider's type (Single, Carousel or Ticker) that shows
  only the settings that type uses, with one field per setting until you set it per
  device.
- A Slides panel to select, drag into order, duplicate and remove slides, and a slide
  navigator ("Slide 2 of 5").
- Starting points: inserter variations (hero, carousel, ticker, post slider), live
  pattern previews in a new slider, starting layouts for new slides, slides from Media
  Library images, and Cover blocks turned into slides.
- Copy and paste slider settings between sliders.
- Quick style (light or dark controls in one click) and Circle, Square and Minimal
  arrow presets.
- A Slider check that flags a missing pause button, autoplay too fast to read, too
  few slides, empty slides and images without alternative text, with one-click fixes.
- Query Slides: one designed slide repeated for each post of a query.
- Fixed content that stays over the slides while they change.
- Ticker (marquee) mode, with reverse direction and an optional pause button.
- Thumbnail navigation.
- Whole-slide links, including each Query Slides slide to its post.
- Shape dividers along a slide's top or bottom edge.
- Random order, fresh on every visit even from a cached page.
- A link to each slide by URL fragment.
- Per-device minimum height, and arrows or indicator hidden per device.
- Video-aware slides: media pauses when its slide leaves, and autoplay waits while it
  plays.
- For developers: the `glidepress-slider:ready` event with the Swiper instance, the
  `glidepress_slider_config` filter, and add-on features that load only where used.

**Changed**

- Requires WordPress 6.6.
- Live preview is rendered by the server, so it shows everything the published page
  adds (shape dividers, slide links, Query Slides posts).
- Optional features (transitions, thumbnails, ticker, slide links, wide-screen peeking)
  load only for the sliders that use them; the main script is slightly smaller than
  2.12.1's.
- Slide background images are served as responsive images, the first slider's opening
  image is preloaded, and nearby slides' images load ahead.
- Visitors who prefer reduced motion get a gentle fade between slides.

**Fixed**

- Sliders saved by authors and contributors (users without `unfiltered_html`) lost
  their arrows and colours to WordPress's content filter and opened as invalid. They
  are now saved intact, and sliders already affected are repaired when opened.
- Peeking edges stay filled on very wide screens.
- With an image lightbox open, the arrow keys no longer move the slider behind it.
- The arrow keys move one slider at a time.
- Many smaller fixes to the ticker, slide links, thumbnails and the editor canvas.

## 2.12.1

**Fixed**

- A peeking slider's gutter fill no longer re-wraps a short loop.

## 2.12.0

**Added**

- A "Live preview" toggle in the Slider block's toolbar shows the block
  exactly as it renders on the published page. It serialises the block
  through the same `save.js` a real save uses, drops that markup into a
  same-origin iframe alongside the real frontend stylesheets, and boots it
  with the real `view.js` — so what appears is Swiper actually running:
  slides animate, autoplay starts, arrows and pagination work, all inside the
  editor. A "Resume editing" control on the block returns to the normal
  canvas.
- The frame exists because the canvas can't show this itself: its blocks
  have to stay selectable, while Swiper's job is to hide all but the active
  slide — and Swiper rewrites the DOM it is given (loop clones, inline
  transforms), which would tear apart nodes React owns if it ran directly
  over the canvas.

## 2.11.0

**Changed**

- The bundled Swiper library moves from 12 to 14. The blocks, their settings and
  their saved markup are all unchanged, and existing sliders keep rendering
  exactly as they did — but Swiper 14 supports a narrower range of browsers than
  12 did: Chrome and Edge 110+, Safari 16.4+ (iOS 16.4+) and Firefox 110+. A
  visitor on something older may not get a built slider, and where the script
  does not run at all the existing no-script fallback still applies, so every
  slide stays reachable as an ordinary horizontal scroller. A site that needs to
  serve browsers below that baseline should stay on 2.10.1.
- The upgrade waited for Swiper 14.1.0 rather than following 14.0. Earlier 14
  releases had changed `elementOffset()` to return document-absolute
  coordinates while the Keyboard module still compared them against
  `window.innerHeight`, so `onlyInViewport` read false for any slider more than
  one viewport down the page and arrow keys did nothing there. Reported as
  [swiper#8209](https://github.com/nolimits4web/swiper/issues/8209) and fixed by
  [swiper#8210](https://github.com/nolimits4web/swiper/pull/8210), which shipped
  in 14.1.0.

## 2.10.1

**Fixed**

- An autoplaying slider no longer keeps advancing once a visitor has scrolled
  past it, so scrolling back finds it where they left it rather than somewhere
  further on, having silently skipped whatever went by in between. Swiper
  already stops autoplay for a backgrounded tab; this is the same argument for
  the far more common case of the slider simply being out of view. Coming back
  into view does not restart autoplay for someone who explicitly paused it or
  who prefers reduced motion, and the pause button ignores the viewport for the
  same reason it ignores hover — that is not the visitor's intent. A browser
  without `IntersectionObserver` gets no viewport pausing rather than a
  slideshow that never runs.

## 2.10.0

**Changed**

- Off-screen sliders defer initialising Swiper until they scroll to within
  200px of the viewport, instead of every slider on the page building at once.
  A slider already in the opening viewport still builds essentially
  immediately — the observer's first callback lands before a visitor could
  have interacted with anything — so nothing above the fold shows a flash of
  un-built markup. Keeps Core Web Vitals metrics like LCP and Total Blocking
  Time off a slider a visitor has not scrolled to yet. A browser without
  `IntersectionObserver` builds every slider immediately, as before.

## 2.9.1

**Fixed**

- PageUp and PageDown scroll the page again. Swiper listens for keys on the
  document and cancels whatever it acts on, and its paging-key binding is on by
  default — so any slider with a corner in the viewport was taking those two
  keys and moving itself instead of letting the page scroll. Nothing had to be
  focused in the slider for it to happen, and the visitors least able to do
  without those keys are the ones navigating by keyboard or screen reader. The
  arrow keys still drive the slider, which is a carousel's to expect.
- A looping slider no longer pads itself with empty slides. When the slides per
  group does not divide the number of slides, Swiper evens up the groups by
  appending blank ones — real slides, which the visitor could land on and which
  each took a pagination bullet and a screen-reader label. The loop now leaves
  its last group short instead. The padding also outlived the tier that asked
  for it: it was only cleared again on a breakpoint whose own group size was
  above one, so a desktop tier at two per group left blanks behind for a mobile
  tier at one per group to inherit as ordinary slides.
- The "this is the first slide" and "this is the last slide" announcements are
  translatable. Both are read out when a keyboard visitor presses an arrow at
  either end of a slider that does not loop, and both were announced in English
  however the site reads. The arrow and pagination labels around them were
  already translated.

## 2.9.0

**Added**

- A `glidepress-slider:destroy` event takes sliders down, so a theme that swaps
  content out can release what it is removing. Its target scopes the sweep: one
  slider, everything inside a container, or all of them when it is fired on the
  document. `glidepress-slider:refresh` — which already built sliders that had
  arrived — now also releases any that have since left the page, so a theme
  already firing it after AJAX pagination needs no second call. Both are
  documented under **Content rendered after load**.

**Fixed**

- Every slide stays reachable when the view script never runs. The saved markup
  is a flex row of full-width slides inside a clipped viewport, so until the
  script arrives the slides after the first sit past the clip with nothing able
  to scroll to them. That is the right holding state while the script is on its
  way and a silent loss of content if it never comes — scripting switched off, a
  blocked request, a rejected CSP. With scripting off the viewport now becomes a
  scroll-snap container instead, handing every slide back one swipe at a time
  through the browser's own scrolling. Peeked sliders keep their gutters, and the
  arrows and pagination are dropped rather than left driving a slider that was
  never built. 1.x markup gets the same treatment, where the failure was louder:
  nothing clipped the track at all, so the slides ran off the side of the page.
- A slider taken off the page is now released with it. The reduced-motion
  listener, the breakpoint rebuild listeners and the observer watching the page
  for the peek breakout all outlived their slider, each holding the removed
  markup and a dead Swiper instance. Harmless once, but a paginated archive that
  re-scans after every page left one set behind each time. Teardown also gives
  back what the slider borrowed: the inline styles Swiper strips from every
  slide — where padding and background are saved — and any slide the current
  breakpoint had taken out of the page, so the same markup builds again cleanly.
- Pagination bullets are announced. A bullet is an empty button, so its name has
  to come from an attribute and nothing was setting one: every bullet reached a
  screen reader as an unnamed button, on every slider using bullets rather than
  only those explicitly set to them. Existing posts pick the names up without
  being re-saved.
- Translated strings now load on the frontend and in the editor. The plugin
  pointed WordPress at its bundled translations correctly, but the files were
  generated under the paths of the source files rather than the built ones
  WordPress actually asks for — so every translation was looked for under a name
  nothing had written, and a translated string was indistinguishable from an
  untranslated one. No user-visible change until a translation ships; this is
  what makes one possible.

## 2.8.2

**Fixed**

- A looping slider with overflow / peek and three slides no longer skips one.
  **Next** from the first slide landed on the third and the second could not be
  reached at all. The extra looped slide this mode keeps to fill the peek
  gutters was only ever weighed against whether Swiper could loop at all; three
  slides at one per view passes that by exactly one, but the wrap moves the run
  by up to twice that slide and re-seats the reading position by the same
  amount, which at that count runs off the end of the run. The gutter slide is
  now given up whenever the slides cannot carry the wrap as well.
- The peek gutter behind the slide being moved onto no longer comes up blank.
  Swiper wraps the run on its way into a move and measures that against the
  viewport, which in this mode stops short of the gutters — so the slide that
  belongs in the far gutter was never wrapped into place. Sliders with enough
  slides to keep a gutter slide in reserve were unaffected; it showed on the
  tight counts, where the gutter stayed empty from the first move onwards.
- The slide arriving in a peek gutter now moves in with the rest of the slider
  instead of appearing once everything has stopped. The wrap that brings it in
  happens before the transition rather than after it, so it travels in from the
  edge like every other slide.
- A two-slide peeking loop keeps its peeked slide on one side. Two slides leave
  a single slide over and only one gutter can hold it, and which one was left to
  wherever the previous move happened to put it — so it hopped from one side of
  the slider to the other as the visitor moved. It now stays on the side the
  slider is heading, previewing what comes next. Two slides can still only fill
  one gutter, and one slide neither: that is the slide count, not a setting.

## 2.8.1

**Changed**

- Overflow / peek mode fills the screen. The peeked neighbours used to stop at
  the edge of the content column — a strip of slide in the block's own gutters,
  then page background out to the window — and they now run all the way to both
  screen edges. The slides themselves stay on the column, so nothing about the
  reading position moves; only the gutters grow. A full-width slider has no room
  outside its column to grow into and is unchanged, as is a slider nested inside
  a slide, where breaking out would only reach a parent that clips it.
- That room is measured per side at runtime rather than written in CSS. `100vw`
  counts the scrollbar gutter and `calc(50vw - 50%)` takes the block for centred
  on the page, and either one hangs the gutters past the screen edge — which is
  the sideways-scrolling document 2.5.1 fixed. It is re-measured when the page
  resizes and when a scrollbar appears, so a late image cannot leave it stale.
- With arrows in **Gutter** placement each arrow keeps its own column, but the
  peek now runs behind it rather than stopping beside an empty gutter.

## 2.8.0

**Added**

- Five starter block patterns, grouped under a **GlidePress** category in the
  inserter: a full-screen hero, a testimonial rotator, a logo strip, an image
  showcase with peek, and a card carousel. Each one is a worked example of a
  configuration the settings panels support but do not suggest.
- The pattern markup is generated from the blocks' own save components rather
  than written by hand, so a pattern cannot drift from what the blocks actually
  save and start showing "this block contains unexpected content".

**Fixed**

- Arrow keys now move the slider the visitor is actually in. With focus inside a
  nested slider, an arrow key moved the **outer** slider and the inner one did
  not move at all. Both sliders' keyboards were live at once and Swiper listens
  on the document, so the outer one — registered first — won the keypress; that
  moved the slide holding the inner slider out of the active position, at which
  point Swiper's own nested guard made the inner handler bail. The keys now
  belong to exactly one slider at a time: entering an inner slider takes them
  from the outer, and leaving hands them back — but only if that outer slider
  has keyboard navigation switched on in the first place.

**Changed**

- Both readmes now say that Composer is the supported way to install the plugin
  and the supported way to move between versions. readme.txt previously told
  people to install it from the WordPress.org plugin directory, where it has
  never been listed.
- The plugin now ships `Update URI: false`. WordPress therefore finds no update
  source of its own for it, and the header tells WordPress.org not to serve
  updates for this slug. That second half is the point: `glidepress-slider` is
  an unregistered slug there, so without the header anyone who published a
  plugin under that name would have it offered as an update to every site
  running this one — and sites with auto-updates on would take it.

## 2.7.0

**Added**

- A **Change content position** control on the Slide block's toolbar — the same
  nine-point matrix core's Cover block uses. It places the slide's content in
  any corner, edge or the centre, and works with the height controls: on an
  Auto-height slide there is no spare room for the vertical half to use.
- Content position composes with **Vertical spacing**. When both are set,
  Between/Evenly keep the vertical axis and the position supplies only the
  horizontal, so the two controls never fight over the same axis.

**Note**

- The centre column behaves slightly differently from Cover's. In Cover, a
  centred position leaves its container full width, so the content still sits
  flush left until a text alignment is set as well. Here all three columns
  shrink to their content, so **Center** visibly centres.

**Fixed**

- Equal-height mode no longer stretches every block in a slide to the full
  slide height, which made a slide holding several blocks overflow by a
  multiple of its own height. Only a lone wrapper block — the pre-2.0 Group, or
  any single block meant to fill the slide — is stretched.

## 2.6.1

**Fixed**

- With the arrows placed in the **Gutter**, the pagination is now exactly as
  wide as the slides. Gutter mode narrows the slider to open a column for each
  arrow, but the pagination kept reaching for the slider's own edges instead:
  the progress bar ran on underneath both arrows, and the dot and fraction rows
  centred on the wrong axis. Every pagination type now lines up with the slides
  it tracks.
- The autoplay pause/play button no longer lands on top of the next arrow in
  Gutter mode. It sat out in the gutter, in exactly the space the arrow
  occupies, so the two overlapped on a short slider. It now sits just inside the
  slides, at the same inset it keeps in every other mode.

## 2.6.0

**Changed**

- Arrows sit **Inset** by default instead of overlaying the slides. The slides
  still run full width — a background colour or image reaches both edges — and
  only their content is padded inward so the arrows clear it, rather than the
  arrows sitting on top of whatever is at the slide's edge. Existing sliders are
  untouched: one saved before this release keeps its overlay arrows, and the
  editor records that placement explicitly the next time the post is saved.

**Fixed**

- A full-width slider reaches both edges of the screen again. It sat flush
  against the leading edge but stopped one page gutter short of the other,
  because the block pinned its own width to the content column — and a theme
  breaks a full-width block out with margins, which have nothing to widen
  against a width that is already fixed. Wide and default alignments are
  unaffected.

## 2.5.1

**Fixed**

- Overflow / peek mode is a peek again. The neighbouring slides used to be
  revealed by dropping the clip on the slider entirely, which does not peek:
  with nothing holding the track in, every following slide rendered right
  across the page and the document itself grew wider than the window,
  scrolling sideways. The peek room is now the slider's own gutters, so the
  neighbours show there and stop — nothing escapes the slider at any width.
- A peek slider set to loop no longer opens with a blank gutter on one side.
  Swiper only wraps slides round in the direction of travel, so on load there
  was nothing sitting before the first slide; both gutters are now filled from
  the start, and stay filled through the wrap in either direction.
- The peeked neighbours shrink away from the slider edge rather than about
  their own centre, so the peek still shows on a phone, where the gutter is
  barely wider than that inset.
- A slider nested inside a slide no longer hangs past that slide's edge in the
  editor, and its "GlidePress Slider" badge no longer lands on top of the
  block above it.

## 2.5.0

**Added**

- Arrow placement control — in the renamed **Arrows** panel (was "Arrow
  Style"), choose where the previous/next arrows sit: **Overlay** (over the
  slides, the default), **Inset** (the slides stay full width — a background
  colour or image still reaches both edges — and only their content is padded
  inward so the arrows clear it) or **Gutter** (the slides are narrowed so the
  arrows sit in the gutters to either side). A preview in the panel shows where
  the arrows land for the chosen mode. Inset and Gutter keep the arrows on
  screen at any width, full-bleed included, and a nested slider positions its
  own arrows correctly under each mode. Defaults to Overlay, so existing
  sliders render unchanged and need no re-save.

**Accessibility**

- Right-to-left (RTL) support — in an RTL locale the arrows swap sides, the
  chevron glyphs mirror, and Swiper flows the slides right-to-left with the
  arrow keys following suit. Driven by the page direction, so there is nothing
  to configure, and WordPress serves the pre-generated RTL stylesheet
  automatically.

**Changed**

- The "Arrow Style" settings panel is renamed **Arrows** and now holds the new
  placement control alongside the existing size, radius and colour settings.
- The "Pagination Style" settings panel is renamed **Pagination**

## 2.4.0

**Added**

- Block transforms between core/Gallery and GlidePress Slider. Convert a
  Gallery into a slider — each image becomes its own slide, preserving the
  image, alt text, caption and link settings — and convert a slider back to a
  Gallery (the first image in each slide is kept; slides with no image are
  dropped). Selecting several Image blocks and converting them also builds a
  slider with one slide per image. Galleries of three or more images default to
  1 / 2 / 3 slides per view on mobile / tablet / desktop.
- Pagination type control — choose bullets (the default), a "1 / N" fraction or
  a progress bar. The Pagination Style preview mirrors the chosen type, and the
  active/inactive colours apply to all three. The progress bar always hugs the
  bottom edge of the slider.
- Pagination placement control — keep the bullets or fraction overlaid on the
  slides (the default) or render them in normal flow below.
- "Slides to advance" control in the Responsive panel — when a breakpoint shows
  more than one slide at a time, the arrows, swipe and keyboard can move a full
  group of slides per step rather than one. Set per breakpoint and capped at
  that breakpoint's slides per view, so a step can never jump over a slide the
  visitor has not seen. It defaults to one at a time, so existing sliders
  behave exactly as before.
- "Drag and swipe" toggle (on by default) in the Navigation panel to turn off
  mouse-drag and touch-swipe navigation, leaving the arrows, pagination and
  keyboard as the only controls.
- Nested slider support — a slider placed inside another slider's slide now
  initialises independently. Dragging, swiping or arrow-keying the inner slider
  no longer advances the outer one, and each slider only controls its own
  arrows, pagination and slides. Nesting is limited to one level: a slide that
  already sits inside a nested slider will not accept a further slider, since
  the keyboard handling only stays unambiguous one level deep.

  **Correction (2.8.0):** the arrow-key half of that was not true as shipped.
  With focus inside a nested slider, an arrow key moved the outer slider and the
  inner one did not move at all. Dragging and swiping did behave as described.
  Fixed in 2.8.0.

Both pagination options default to the previous behaviour, so existing sliders
render unchanged and need no re-save.

**Changed**

- Every slider setting now carries a hover/focus info tooltip in place of the
  help text that used to sit beneath a handful of controls, keeping the panels
  compact while explaining each option.
- The Responsive panel is now a single Mobile / Tablet / Desktop switcher above
  one "Slides per view" and one "Space between" control, replacing the three
  stacked sections; the selected device's breakpoint range is shown beneath the
  switcher. The switcher only chooses which breakpoint the two controls edit —
  it does not change the editor's device preview, which still drives the canvas
  per-view mirror. No stored settings changed, so sliders need no re-save.

## 2.3.0

**Added**

- Visible pause/play button on autoplaying sliders, satisfying WCAG 2.2.2
  (Pause, Stop, Hide). A new "Show pause button" toggle (on by default) in the
  Autoplay panel controls it. The button renders at runtime, so sliders saved
  before this release gain it without a re-save and its label is localised to
  the visitor; it reflects the reduced-motion and explicit-pause state rather
  than the transient hover pause.

**Accessibility**

- `prefers-reduced-motion` now also collapses manual slide transitions (arrows,
  pagination, keyboard) to a near-instant jump, not just autoplay. Applied at
  runtime and updated live when the preference changes, so existing sliders are
  covered without a re-save.

## 2.2.0

**Added**

- "Slide height" control on the Slide block accepting any CSS unit (px, %, em,
  rem, vh, vw) — 100vh makes a full-screen slide. An explicit height wins over
  the background-image match, since browsers ignore aspect-ratio once both
  dimensions are determined.
- "Match background image height" toggle on the Slide block: the slide adopts the
  background image's intrinsic aspect ratio (measured in the editor and saved with
  the block, so the frontend never waits on the image loading) and shows the whole
  image edge to edge.
- "Vertical spacing" control on the Slide block: "Between" pins the first block
  to the very top and the last to the very bottom with equal gaps between;
  "Evenly" adds equal gaps above and below as well — combined with "Equal height
  slides" the content spreads across the full equalised height.

## 2.1.0

**Added**

- Per-slide responsive visibility: each slide can be hidden on mobile, tablet
  and/or desktop, matching the slider's existing 768/1024 breakpoints. Hidden
  slides stay editable in the canvas, dimmed for the previewed device.

## 2.0.1

**Fixed**

- The editor canvas now respects the "Equal height slides" toggle, so the preview
  matches the published page instead of always stretching slides.

## 2.0.0

**Breaking**

- Blocks renamed from `jw/slider` / `jw/slide` to `glidepress/slider` / `glidepress/slide`.
  Existing content continues to render; see *Upgrading from 1.x* for conversion.
- Minimum WordPress version raised to 6.5.

**Security**

- Updated Swiper to 12.x, resolving a critical prototype-pollution advisory
  ([GHSA-hmx5-qpq5-p643](https://github.com/advisories/GHSA-hmx5-qpq5-p643)).
- The view script now rebuilds Swiper options from an allowlist rather than spreading
  parsed JSON from post content, so untrusted keys can never reach Swiper's option merge.
- Colour and numeric attributes are validated before being written into inline styles.

**Accessibility**

- Pagination is no longer hidden from assistive technology while containing focusable
  buttons (WCAG 4.1.2). Existing 1.x markup is corrected at runtime.
- Inactive slides in overflow mode now use `inert` instead of `aria-hidden`, so their
  links and buttons are removed from the tab order rather than just hidden.
- Sliders saved without an ARIA label fall back to a localised default.

**Internationalization**

- Added `wp_set_script_translations()` for the editor, view and compatibility scripts —
  previously no JavaScript string was translatable.
- Frontend ARIA labels are localised at runtime instead of being baked into saved
  markup in the editor's locale.

**Fixed**

- Bundled the per-effect Swiper stylesheets; fade, flip and creative transitions
  previously fell back to an abrupt cut.
- The view script waits for `DOMContentLoaded` and can be re-run via a
  `glidepress-slider:refresh` event for content injected after load.
- Sliders are no longer initialised twice.

**Internal**

- Removed the unused 1.x source tree and the deprecated `register-block.php` stub.
- Added an admin notice when compiled assets are missing.
- Added `LICENSE`, `phpcs.xml`, `composer.json` and `.distignore`.
- Corrected the plugin license metadata (was inconsistently documented as ISC).

## 1.0.2

- Implemented dynamic scaling for slider container and slides
- Added bidirectional scaling for slides shorter or taller than the active slide
- Improved visual appeal and responsiveness of the slider
- Enhanced transitions between slides of varying heights

## 1.0.1

- Improved error handling and file inclusion checks
- Enhanced compatibility with different WordPress setups
- Fixed issues with missing build files
- Updated webpack configuration for better performance

## 1.0.0

- Initial release
