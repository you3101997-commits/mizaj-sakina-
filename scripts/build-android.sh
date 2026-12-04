#!/usr/bin/env bash
# Builds the Smart Tasbeeh web bundle (static export) and syncs it into the Android project.
#
#   bash scripts/build-android.sh            # export + cap sync
#   bash scripts/build-android.sh debug      # ... then assemble a debug APK
#   bash scripts/build-android.sh release    # ... then assemble a signed release APK (needs keystore.properties)
#
# Requirements for the APK step: JDK 21 (Capacitor 7), Android SDK (ANDROID_HOME) with platform 35 / build-tools,
# and Gradle 8.11.1 (or use ./gradlew inside android/, which downloads it).
# In CI the same steps are done by .github/workflows/build.yml.
set -euo pipefail
cd "$(dirname "$0")/.."

# The server-only health route (PostgreSQL) cannot be part of a static export.
API_DIR="src/app/api"
HIDDEN="src/_api_hidden"
restore() { [ -d "$HIDDEN" ] && mv "$HIDDEN" "$API_DIR" || true; }
trap restore EXIT
[ -d "$API_DIR" ] && mv "$API_DIR" "$HIDDEN"

rm -rf out
CAP_BUILD=1 npx next build

restore
trap - EXIT

node scripts/make-sounds.mjs android/app/src/main/res/raw
npx cap sync android

case "${1:-}" in
  debug)
    (cd android && ./gradlew assembleDebug)
    echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"
    ;;
  release)
    (cd android && ./gradlew assembleRelease)
    echo "APK: android/app/build/outputs/apk/release/app-release.apk"
    ;;
esac
