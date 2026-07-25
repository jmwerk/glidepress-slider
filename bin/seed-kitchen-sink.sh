#!/usr/bin/env bash
#
# Seeds (or refreshes) the "Slider Kitchen Sink" page in the wp-env dev site.
# Run by the afterStart lifecycle script in .wp-env.json, or by hand:
#
#   npm run seed:kitchen-sink
#
set -euo pipefail

cd "$(dirname "$0")/.."

SLUG="slider-kitchen-sink"
TITLE="Slider Kitchen Sink"
# An explicit path template rather than `mktemp -t <prefix>`: BSD/macOS treats
# the argument to -t as a prefix and appends its own random characters, while
# GNU coreutils treats it as a template and rejects one that does not end in
# XXX. Spelling the template out works the same way on both.
CONTENT_FILE="$(mktemp "${TMPDIR:-/tmp}/glidepress-kitchen-sink.XXXXXX")"
trap 'rm -f "$CONTENT_FILE"' EXIT

node bin/kitchen-sink.cjs > "$CONTENT_FILE"

# wp-env mounts the plugin directory at /var/www/html/wp-content/plugins/<name>,
# so the generated file is readable from inside the container by that path.
PLUGIN_DIR_NAME="$(basename "$PWD")"
CONTAINER_FILE="/var/www/html/wp-content/plugins/${PLUGIN_DIR_NAME}/.kitchen-sink.html"
cp "$CONTENT_FILE" ".kitchen-sink.html"
trap 'rm -f "$CONTENT_FILE" "$PWD/.kitchen-sink.html"' EXIT

# wp-env prints its own progress lines around the wp-cli output, so keep
# only the last bare-number line rather than trusting the whole stream.
# No match means no page yet, which is the normal first run — grep exiting
# 1 there must not take the script down under `set -o pipefail`.
post_id_from() {
	tr -d '\r' | { grep -E '^[0-9]+$' || true; } | tail -n 1
}

POST_ID="$(npx wp-env run cli wp post list \
	--post_type=page --name="$SLUG" --field=ID --format=ids | post_id_from)"

if [ -n "$POST_ID" ]; then
	npx wp-env run cli wp post update "$POST_ID" "$CONTAINER_FILE" \
		--post_title="$TITLE" --post_status=publish
	echo "Updated kitchen sink page (ID $POST_ID)."
else
	POST_ID="$(npx wp-env run cli wp post create "$CONTAINER_FILE" \
		--post_type=page --post_title="$TITLE" --post_name="$SLUG" \
		--post_status=publish --porcelain | post_id_from)"
	echo "Created kitchen sink page (ID $POST_ID)."
fi

echo "  http://localhost:8888/?page_id=${POST_ID}"
