# Private Composer distribution (Cloudflare Worker + KV)

`glidepress/glidepress-slider` is distributed through a token-protected Composer
repo at **https://glidepress.jmwerk.com** (same domain as the showcase site).

The Worker source lives in the [glidepress-site](https://github.com/jmwerk/glidepress-site)
repo — it serves the static site plus `/packages.json`, `/dist/*.zip`, and the
`/admin` token UI. This repo only *publishes into* the shared KV namespace
(`glidepress-composer-repo`, id `aa76fbd3fc1d46949e678aa4ff87512d`), so plugin
releases never require a Worker deploy.

Consumers download **built zips only** — no git history, and `.distignore`
exclusions apply, so dev files never ship.

## Publish a release

The automated path (bump everywhere, changelog, commit, tag, push — CI then
packages, creates the GitHub Release, and publishes here):

```sh
npm run release -- patch      # or minor / major / an explicit 2.3.0
```

Requires the `CLOUDFLARE_API_TOKEN` GitHub Actions secret (an API token with
**Workers KV Storage: Edit** on this account) for the publish step in
`.github/workflows/release.yml`.

Manual fallback:

```sh
bin/package.sh                          # build dist/glidepress-slider-<version>.zip
node bin/publish-composer.mjs publish   # upload zip + register version
```

Re-publishing the same version overwrites it.

## Manage access tokens

Web UI: **https://glidepress.jmwerk.com/admin**

Unlock it with the admin key (stored as the `ADMIN_KEY` worker secret; rotate
from a glidepress-site checkout with `wrangler secret put ADMIN_KEY`). Create,
list, copy, and revoke tokens there — each new token comes with a ready-made
`composer config` command to hand to the consumer. Revocation takes effect
within ~60s everywhere (KV edge propagation).

CLI alternative:

```sh
node bin/publish-composer.mjs token my-laptop     # create (prints the token once)
npx wrangler kv key delete "token:gp_..." --namespace-id=aa76fbd3fc1d46949e678aa4ff87512d --remote   # revoke
```

## Consumer setup (a WordPress site)

`composer.json`:

```json
{
    "repositories": [
        { "type": "composer", "url": "https://glidepress.jmwerk.com" }
    ],
    "require": {
        "composer/installers": "^2.0",
        "glidepress/glidepress-slider": "^2.1"
    }
}
```

Credentials (never commit `auth.json`):

```sh
composer config --global http-basic.glidepress.jmwerk.com token <TOKEN>
```

In CI, use the `COMPOSER_AUTH` env var instead:

```json
{"http-basic":{"glidepress.jmwerk.com":{"username":"token","password":"<TOKEN>"}}}
```

## KV schema

| Key | Value |
| --- | --- |
| `token:<token>` | JSON `{ "label", "created" }` |
| `versions` | JSON array of `{ "version", "sha1", "time" }` |
| `dist:<version>` | zip binary (KV limit: 25 MiB per value) |
