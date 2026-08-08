#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DESKTOP_DIR="$ROOT_DIR/desktop-shell"

variants=(client seller courier)

for variant in "${variants[@]}"; do
  case "$variant" in
    client)
      app_dir="$ROOT_DIR/mobile"
      ;;
    seller)
      app_dir="$ROOT_DIR/seller-mobile"
      ;;
    courier)
      app_dir="$ROOT_DIR/courier-mobile"
      ;;
  esac

  printf '\n==> Exporting web bundle for %s\n' "$variant"
  (
    cd "$app_dir"
    npx expo export --platform web
  )

  printf '==> Preparing desktop shell for %s\n' "$variant"
  (
    cd "$DESKTOP_DIR"
    node scripts/prepare-variant.mjs "$variant"
  )

  printf '==> Building macOS dmg for %s\n' "$variant"
  (
    cd "$DESKTOP_DIR"
    MACHONA_VARIANT="$variant" npx electron-builder --config electron-builder.config.cjs --mac dmg --arm64
  )

  printf '==> Building Windows app bundle for %s\n' "$variant"
  (
    cd "$DESKTOP_DIR"
    MACHONA_VARIANT="$variant" npx electron-builder --config electron-builder.config.cjs --win dir --x64
  )

  printf '==> Archiving Windows app bundle for %s\n' "$variant"
  (
    cd "$DESKTOP_DIR/release/$variant"
    rm -f "machona-${variant}-desktop-1.0.0-x64.zip"
    ditto -c -k --sequesterRsrc --keepParent win-unpacked "machona-${variant}-desktop-1.0.0-x64.zip"
  )
done
