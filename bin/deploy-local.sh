#!/usr/bin/env bash
# Build the plugin and deploy it into a local WordPress install.
# Syncs only the distributable files (per .distignore) into the site's
# wp-content/plugins/<slug>/ directory, so the local copy matches a real install.
#
# Usage:
#   bin/deploy-local.sh [WP_SITE_ROOT]
#
# WP_SITE_ROOT defaults to the vectorandink.test install and can also be
# overridden with the GLIDEPRESS_LOCAL_SITE environment variable.
set -euo pipefail

cd "$(dirname "$0")/.."

SLUG=glidepress-slider
SITE_ROOT="${1:-${GLIDEPRESS_LOCAL_SITE:-/Users/chia/Sites/vectorandink}}"
DEST="$SITE_ROOT/wp-content/plugins/$SLUG"

if [ ! -d "$SITE_ROOT/wp-content/plugins" ]; then
	echo "Error: '$SITE_ROOT/wp-content/plugins' not found." >&2
	echo "Pass the WordPress site root as an argument or set GLIDEPRESS_LOCAL_SITE." >&2
	exit 1
fi

npm run build

mkdir -p "$DEST"
# --delete keeps the destination in sync (removes stale files); .distignore
# controls what ships, matching bin/package.sh. dist/ is excluded explicitly.
rsync -a --delete --exclude-from=.distignore --exclude=dist ./ "$DEST/"

echo "Deployed $SLUG to $DEST"
