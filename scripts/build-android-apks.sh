#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_HOME_DEFAULT="/opt/homebrew/share/android-commandlinetools"

if [[ -z "${ANDROID_HOME:-}" ]]; then
  export ANDROID_HOME="$ANDROID_HOME_DEFAULT"
fi

export ANDROID_SDK_ROOT="$ANDROID_HOME"
export JAVA_HOME="${JAVA_HOME:-$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home}"
export PATH="$(brew --prefix openjdk@17)/bin:$PATH"

if [[ ! -d "$ANDROID_HOME" ]]; then
  echo "ANDROID_HOME not found: $ANDROID_HOME"
  echo "Install Android command line tools first."
  exit 1
fi

build_apk() {
  local app_dir="$1"
  local label="$2"

  printf '\n==> Prebuild Android project for %s\n' "$label"
  (
    cd "$app_dir"
    CI=1 npx expo prebuild --platform android --clean
  )

  printf '==> Assemble debug APK for %s\n' "$label"
  (
    cd "$app_dir/android"
    ./gradlew assembleDebug
  )
}

build_apk "$ROOT_DIR/mobile" "client"
build_apk "$ROOT_DIR/seller-mobile" "seller"
build_apk "$ROOT_DIR/courier-mobile" "courier"
