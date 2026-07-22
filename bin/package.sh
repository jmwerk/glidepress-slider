#!/usr/bin/env bash
# Build the plugin and assemble an installable zip in dist/.
# Mirrors the packaging step in .github/workflows/release.yml.
set -euo pipefail

cd "$(dirname "$0")/.."

VERSION=$(sed -n 's/^ \* Version:[[:space:]]*//p' glidepress-slider.php)
SLUG=glidepress-slider
ZIP="$SLUG-$VERSION.zip"

npm run build

rm -rf dist
mkdir -p "dist/$SLUG"
rsync -a --exclude-from=.distignore --exclude=dist ./ "dist/$SLUG/"
(cd dist && zip -rq "$ZIP" "$SLUG")

echo "Created dist/$ZIP"
unzip -l "dist/$ZIP" | tail -5
