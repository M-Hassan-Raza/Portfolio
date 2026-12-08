#!/usr/bin/env bash
# Satoshi (Indian Type Foundry, ITF Free Font License) may be self-hosted on
# this site but not redistributed, and this repository is public. So the font
# files stay out of git: this fetches them from Fontshare into static/fonts
# before dev and build, and does nothing once they are there.
set -euo pipefail

cd "$(dirname "$0")/.."
dest=static/fonts
files=(Satoshi-Variable.woff2 Satoshi-VariableItalic.woff2)

missing=0
for file in "${files[@]}"; do [ -f "$dest/$file" ] || missing=1; done
[ "$missing" -eq 0 ] && exit 0

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl --fail --silent --show-error --location \
  --output "$work/satoshi.zip" "https://api.fontshare.com/v2/fonts/download/satoshi"
for file in "${files[@]}"; do
  unzip -q -j -o "$work/satoshi.zip" "*/Fonts/WEB/fonts/$file" -d "$dest"
done
echo "fetch-fonts: Satoshi ready in $dest"
