#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DOWNLOAD_DIR="$ROOT_DIR/admin-web/public/downloads"
DESKTOP_RELEASE_DIR="$ROOT_DIR/desktop-shell/release"
LOCAL_BUILDS_DIR="$ROOT_DIR/local-builds"

mkdir -p "$DOWNLOAD_DIR"
rm -rf "$LOCAL_BUILDS_DIR"
mkdir -p "$LOCAL_BUILDS_DIR"

copy_if_exists() {
  local source_file="$1"
  local target_name="$2"

  if [[ -f "$source_file" ]]; then
    cp "$source_file" "$DOWNLOAD_DIR/$target_name"
    cp "$source_file" "$LOCAL_BUILDS_DIR/$target_name"
    printf 'Published %s\n' "$target_name"
  fi
}

copy_if_exists "$DESKTOP_RELEASE_DIR/client/machona-client-desktop-1.0.0-arm64.dmg" "machona-client-mac.dmg"
copy_if_exists "$DESKTOP_RELEASE_DIR/seller/machona-seller-desktop-1.0.0-arm64.dmg" "machona-seller-mac.dmg"
copy_if_exists "$DESKTOP_RELEASE_DIR/courier/machona-courier-desktop-1.0.0-arm64.dmg" "machona-courier-mac.dmg"

copy_if_exists "$DESKTOP_RELEASE_DIR/client/machona-client-desktop-1.0.0-x64.exe" "machona-client-windows.exe"
copy_if_exists "$DESKTOP_RELEASE_DIR/seller/machona-seller-desktop-1.0.0-x64.exe" "machona-seller-windows.exe"
copy_if_exists "$DESKTOP_RELEASE_DIR/courier/machona-courier-desktop-1.0.0-x64.exe" "machona-courier-windows.exe"

copy_if_exists "$ROOT_DIR/mobile/android/app/build/outputs/apk/debug/app-debug.apk" "machona-client-android.apk"
copy_if_exists "$ROOT_DIR/seller-mobile/android/app/build/outputs/apk/debug/app-debug.apk" "machona-seller-android.apk"
copy_if_exists "$ROOT_DIR/courier-mobile/android/app/build/outputs/apk/debug/app-debug.apk" "machona-courier-android.apk"

cat > "$LOCAL_BUILDS_DIR/README.txt" <<EOF
Machona local test builds

Bu papkada test uchun tayyor artifactlar saqlanadi:
- Windows: portable .exe
- Mac: .dmg
- Android: .apk

Lokal download server papkasi:
- admin-web/public/downloads

Landing page:
- http://127.0.0.1:5175/landing.html
EOF
