# Releasing

## Branches

| Branch | Holds | A push runs |
| --- | --- | --- |
| feature branches | One change each | CI on its pull request into `dev` |
| `dev` | Everything queued for the next release | Checks, then a development build |
| `main` | What has been released | Full CI; releases are cut from here |

Changes reach `dev` by pull request. Dependabot opens its pull requests against `dev`
too.

## CI (`.github/workflows/ci.yml`)

| Job | Runs |
| --- | --- |
| **Checks** | Lint JS, CSS and PHP, translation template, build and size budgets |
| **Test JS** | Jest |
| **E2E + PHPUnit** | The end-to-end suite, then the PHP tests (after Checks pass) |
| **Audit dependencies** | `npm audit`, failing on high runtime or critical dev advisories |
| **Development build** | On `dev` only: packages the plugin |

On a push to `dev`, Test JS and E2E are skipped: the pull request already ran them.

## Development builds

Each green push to `dev` replaces the `dev-build` prerelease on GitHub Releases: a zip
stamped with the last release's version plus `-dev.<run>` (such as `2.12.1-dev.200`).
Install it on a test site by uploading it under **Plugins → Add New → Upload Plugin**
and choosing **Replace current with uploaded**.

## Cutting a release

1. Write the release notes under **Unreleased** in `CHANGELOG.md`, grouped under
   `**Added**`, `**Changed**` and `**Fixed**`. Add an Upgrade Notice to `readme.txt`
   when sites need to know something before updating.
2. Merge `dev` into `main`.
3. On `main`, run `npm run release -- minor` (or `patch`, `major`, or an exact
   `x.y.z`). It bumps the version everywhere, moves the Unreleased notes under the new
   version, writes the same entry into `readme.txt`'s changelog (keeping only the two
   newest versions there), commits, tags and pushes. It stops if there are no
   Unreleased notes. It then merges the release back into `dev`, so `dev`'s version
   (and the development builds numbered from it) and changelog start from it. If
   `dev`'s changelog has gained entries since step 2, it prints the steps to do that
   merge by hand instead: git would file those entries under the new version.
4. The tag runs `.github/workflows/release.yml`, which:
   - waits for CI to pass on the tagged commit, and stops if it doesn't
   - builds the zip and attaches it to a GitHub Release
   - deploys to the WordPress.org plugin directory (trunk, `tags/<version>`, and
     `assets/` from `.wordpress-org/`) with the `SVN_USERNAME` and `SVN_PASSWORD`
     secrets; without them the step is skipped

`npm run release -- patch --dry-run` shows what would change without touching anything.

## Updating the listing without a release

`gh workflow run listing.yml --ref main` uploads `readme.txt` and `.wordpress-org/` (icon,
banner, screenshots, and the demo behind the Preview button) as they are on `main`. The
plugin's own files are untouched.

The demo, `.wordpress-org/blueprints/blueprint.json`, is generated: after changing
`site/playground.mjs` or its page in `site/demos.cjs`, run `npm run blueprint`. It runs the
version on WordPress.org, so keep it to settings that version has.

## Translations

Translations come from WordPress.org's language packs. `npm run makepot` regenerates
`languages/glidepress-slider.pot`; CI fails when a translatable string has changed
without it.
