# Slides from posts

**GlidePress Query Slides** fills a slider with your posts: you design one slide, and it
repeats for each post the query finds. Use it for latest posts, a portfolio, products
or any public post type.

## Set it up

1. Insert the **Post slider** variation, or add **GlidePress Query Slides** inside an
   existing slider (alongside ordinary slides, or instead of them).
2. Design the slide inside it. By default it holds the post's featured image, title
   and excerpt; these are WordPress's own post blocks, so add the date, author or
   anything else they offer.
3. Choose which posts in the block's sidebar:

| Setting | Effect |
| --- | --- |
| **Post type** | Posts, pages or any public custom post type |
| **Choose posts** | Pick posts by name instead of by the settings below (see below) |
| Number of items | 1 to 50 |
| Order by | Newest or oldest first, recently updated first (or last), by title (A→Z or Z→A), menu order (for post types that have one, such as pages), or random |
| **Offset** | Skip this many posts from the start, up to 100 |
| Categories, Tags, … | One field per taxonomy the post type has (see below) |
| **Sticky posts first** | Posts only: sticky posts that match the query come first (see below) |
| **Exclude the current post** | Leave out the post the slider is on (on by default) |

Only published posts are shown.

### Use the page's posts (templates)

In the Site Editor, Query Slides can stand in for a template's post list: turn on
**Use the page's posts** in a template such as Archive, Category, Search or Blog Home,
and the slider shows the posts that page lists, the way a Query Loop set to the
default query does. On a category archive it slides that category's posts; on page 2
of the archive, that page's posts. How many it shows is the **Blog pages show at
most** number in **Settings → Reading**, and the other query settings are hidden
because the page decides.

The editor cannot know which archive the template will show, so it previews your
latest posts. On a page that lists no posts, such as a single post, the slider falls
back to its own settings. The option only appears in templates and template parts.

### Choose posts by hand

Type in **Choose posts** to find a post of the chosen post type by its title, and pick
it from the list. Up to 50 posts can be picked. The slider then shows exactly those
posts, in the order you picked them, and the number of items, order, taxonomy, sticky
and offset settings are hidden because they no longer apply. **Exclude the current
post** still does. To change the order, remove a post and pick it again: it moves to
the end. Clear the field to go back to choosing posts by settings.

A picked post that is unpublished or deleted later simply drops out. Changing the post
type clears the picks.

### Filter by category, tag or any taxonomy

The sidebar shows one field for each taxonomy of the chosen post type: Categories and
Tags for posts, Product categories and Product tags for WooCommerce products, and the
same for any custom post type. Type to find a term and pick it from the list. A post
type with no taxonomies shows no fields.

- Terms in one field widen the query: a post in any of them is shown.
- Fields together narrow it: a post must match every field that has terms.
- Only posts with the chosen term itself are shown, not those filed under its child
  terms.

Changing the post type clears these filters.

### Sticky posts first

With **Sticky posts first** on, the sticky posts that match the query come first, in
the chosen order, followed by the rest. A sticky post outside the chosen terms is not
added. The number of items and the offset count sticky posts like any others: with
an offset of 1, the first sticky post is the one skipped.

### Random order and page caching

**Random** picks a new order each time WordPress builds the page. If your site uses a
page cache (most hosts and caching plugins add one), visitors all see the order that
was cached until the cache clears. To shuffle on every visit, turn on **Random order**
in the slider's **More settings** instead: it shuffles the slides in the visitor's
browser, so it still works on cached pages. Use both to pick random posts and then
shuffle them.

### When no post matches

If no published post matches, Query Slides adds no slides, and the editor says so
above the slide you are designing. A slider whose only slides come from Query Slides
is then left off the page entirely rather than shown empty; slides you added yourself
still show. A developer can show a message instead (see
[PHP filters](../developers/php-filters.md#when-no-post-matches)).

## Link each slide to its post

Select the slide inside Query Slides and turn on **Link each slide to its post**. The
whole slide then opens that post.

## Show custom fields

A paragraph, heading, image or button in the slide can show a custom field of each post
through WordPress's block bindings: each slide reads the field of its own post. The
field has to be registered for the REST API (`show_in_rest`), and not be a protected
one whose name starts with an underscore. In the block's markup that looks like:

```html
<!-- wp:paragraph {"metadata":{"bindings":{"content":{"source":"core/post-meta","args":{"key":"subtitle"}}}}} -->
<p></p>
<!-- /wp:paragraph -->
```

A slide's own background image can't be bound to a field: bindings only reach a block's
top-level attributes, and the background lives inside its style.

## In the editor

The editor shows the slide you are designing filled in with the first post the query
finds; the others repeat it. **Live preview** shows the slider with every post, as
visitors will see it.

## More control

A developer can change the query in code, for example to show only featured posts.
See [PHP filters](../developers/php-filters.md#query-slides).
