#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
PUBLIC_DIR="$ROOT_DIR/admin-web/public"
DOWNLOAD_DIR="$PUBLIC_DIR/downloads"
STAGING_ROOT="$PUBLIC_DIR/.bundle-staging"

rm -rf "$STAGING_ROOT"
mkdir -p "$DOWNLOAD_DIR" "$STAGING_ROOT"
find "$DOWNLOAD_DIR" -type f -name '*.zip' -delete

copy_app_source() {
  local source_dir="$1"
  local target_dir="$2"

  mkdir -p "$target_dir"
  rsync -a \
    --exclude 'node_modules' \
    --exclude '.expo' \
    --exclude 'dist' \
    --exclude '.git' \
    --exclude '.DS_Store' \
    "$source_dir/" "$target_dir/"
}

write_readme() {
  local file_path="$1"
  local app_label="$2"
  local platform_label="$3"
  local app_path="$4"
  local port="$5"

  cat > "$file_path" <<EOF
Machona ${app_label} - ${platform_label} test bundle

Bu fayl hozircha lokal test uchun tayyorlangan download bundle.
Ichida ilovaning source kodi va ishga tushirish uchun kerakli asosiy fayllar bor.

Platform izohi:
- ${platform_label} varianti showcase va demo tarqatish uchun tayyorlangan.
- Real signed installer yoki store-ready build keyingi bosqichda packaging orqali olinadi.

Lokal ishga tushirish:
1. Bundle ichidagi fayllarni oching
2. Terminalda ilova papkasiga kiring
3. \`npm install\`
4. \`npm start\`

Joriy lokal Expo endpoint:
- exp://192.168.0.168:${port}

Asl repo ichidagi yo'l:
- ${app_path}

Eslatma:
- Android uchun bu hozircha Expo source bundle.
- Windows va Mac uchun bu desktop showcase/download pack bo‘lib, keyin Electron/Tauri yoki web-wrapper bilan real installerga aylantirilishi mumkin.
EOF
}

create_bundle() {
  local app_id="$1"
  local app_label="$2"
  local source_path="$3"
  local platform_id="$4"
  local platform_label="$5"
  local port="$6"

  local bundle_name="machona-${app_id}-${platform_id}"
  local stage_dir="$STAGING_ROOT/$bundle_name"

  mkdir -p "$stage_dir"
  copy_app_source "$ROOT_DIR/$source_path" "$stage_dir/app"
  write_readme "$stage_dir/README.txt" "$app_label" "$platform_label" "$source_path" "$port"

  (
    cd "$STAGING_ROOT"
    zip -qr "$DOWNLOAD_DIR/${bundle_name}.zip" "$bundle_name"
  )
}

create_bundle "client" "Mijoz Ilovasi" "mobile" "windows" "Windows" "8081"
create_bundle "client" "Mijoz Ilovasi" "mobile" "mac" "Mac" "8081"
create_bundle "client" "Mijoz Ilovasi" "mobile" "android" "Android" "8081"

create_bundle "seller" "Dokonchi Ilovasi" "seller-mobile" "windows" "Windows" "8082"
create_bundle "seller" "Dokonchi Ilovasi" "seller-mobile" "mac" "Mac" "8082"
create_bundle "seller" "Dokonchi Ilovasi" "seller-mobile" "android" "Android" "8082"

create_bundle "courier" "Kuryer Ilovasi" "courier-mobile" "windows" "Windows" "8083"
create_bundle "courier" "Kuryer Ilovasi" "courier-mobile" "mac" "Mac" "8083"
create_bundle "courier" "Kuryer Ilovasi" "courier-mobile" "android" "Android" "8083"

rm -rf "$STAGING_ROOT"

printf 'Download bundles generated in %s\n' "$DOWNLOAD_DIR"
