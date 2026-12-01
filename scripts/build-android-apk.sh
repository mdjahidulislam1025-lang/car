#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# STREET RACING — Automated Android APK Build Script (Capacitor)
# Usage:
#   ./scripts/build-android-apk.sh [debug|release|aab]
#
# Optional env file:
#   Create .env.android in the repository root to supply VITE_* build variables.
# ==============================================================================

BUILD_MODE="${1:-debug}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

EXPECTED_FIREBASE_PROJECT="project-6363d766-d1ce-4493-abf"
EXPECTED_FIRESTORE_DB="ai-studio-ce77e17d-6b8c-491f-b395-eb87fa9a8346"
DEFAULT_BACKEND_URL="https://ais-pre-jcbjk3ypwmbi765nzxnnkq-82217142803.asia-southeast1.run.app"

echo "==> Checking prerequisites..."
for cmd in node npm java; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: '$cmd' is required but not found in PATH." >&2
    exit 1
  fi
done

if [ -z "${ANDROID_HOME:-}" ] && [ -z "${ANDROID_SDK_ROOT:-}" ]; then
  if [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
  elif [ -d "$HOME/Library/Android/sdk" ]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
  else
    echo "ERROR: ANDROID_HOME / ANDROID_SDK_ROOT is not set and default SDK path was not found." >&2
    exit 1
  fi
fi

echo "==> Verifying Firebase configuration (firebase-applet-config.json)..."
if [ ! -f "firebase-applet-config.json" ]; then
  echo "ERROR: firebase-applet-config.json not found in $ROOT_DIR." >&2
  exit 1
fi

ACTUAL_PROJECT="$(node -e "const c=require('./firebase-applet-config.json'); console.log(c.projectId || '')")"
ACTUAL_DB="$(node -e "const c=require('./firebase-applet-config.json'); console.log(c.firestoreDatabaseId || '')")"
if [ "$ACTUAL_PROJECT" != "$EXPECTED_FIREBASE_PROJECT" ]; then
  echo "ERROR: Expected projectId '$EXPECTED_FIREBASE_PROJECT' in firebase-applet-config.json, got '$ACTUAL_PROJECT'." >&2
  exit 1
fi
echo "    Firebase Project : $ACTUAL_PROJECT"
echo "    Firestore DB ID  : $ACTUAL_DB (expected: $EXPECTED_FIRESTORE_DB)"

# Load .env.android if present
if [ -f ".env.android" ]; then
  echo "==> Loading environment variables from .env.android..."
  set -a
  # shellcheck disable=SC1091
  source ".env.android"
  set +a
fi

# Set required Vite build-time variables for Capacitor WebView (loads from https://localhost)
export VITE_API_BASE_URL="${VITE_API_BASE_URL:-$DEFAULT_BACKEND_URL}"
export VITE_SOCKET_URL="${VITE_SOCKET_URL:-$DEFAULT_BACKEND_URL}"
export VITE_ASSET_BASE_URL="${VITE_ASSET_BASE_URL:-}"
export VITE_ADMOB_ANDROID_APP_ID="${VITE_ADMOB_ANDROID_APP_ID:-ca-app-pub-3940256099942544~3347511713}"
export VITE_ADMOB_REWARDED_ID="${VITE_ADMOB_REWARDED_ID:-ca-app-pub-3940256099942544/5224354917}"
export VITE_ADMOB_INTERSTITIAL_ID="${VITE_ADMOB_INTERSTITIAL_ID:-ca-app-pub-3940256099942544/1033173712}"
export VITE_WEB_AD_PROVIDER="${VITE_WEB_AD_PROVIDER:-admob_android}"
export VITE_GOOGLE_MAPS_API_KEY="${VITE_GOOGLE_MAPS_API_KEY:-}"
export FIREBASE_PROJECT_ID="${FIREBASE_PROJECT_ID:-$EXPECTED_FIREBASE_PROJECT}"

echo "    API Base URL     : $VITE_API_BASE_URL"
echo "    Socket URL       : $VITE_SOCKET_URL"
echo "    AdMob App ID     : $VITE_ADMOB_ANDROID_APP_ID"

echo "==> Installing root dependencies and building Vite production bundle (dist/)..."
npm ci || npm install
npm run build

echo "==> Installing Capacitor & Android native plugins (no-save to preserve web manifest)..."
npm install --no-save \
  @capacitor/core@^7.0.0 \
  @capacitor/cli@^7.0.0 \
  @capacitor/android@^7.0.0 \
  @capacitor/app@^7.0.0 \
  @capacitor/splash-screen@^7.0.0 \
  @capacitor/status-bar@^7.0.0 \
  @capacitor-community/admob@^7.0.0

# Stage root capacitor.config.ts temporarily if missing
CREATED_CAP_CONFIG=0
if [ ! -f "capacitor.config.ts" ]; then
  cp "apps/android/capacitor.config.ts" "capacitor.config.ts"
  CREATED_CAP_CONFIG=1
fi
cleanup() {
  if [ "$CREATED_CAP_CONFIG" -eq 1 ] && [ -f "capacitor.config.ts" ]; then
    rm -f "capacitor.config.ts"
  fi
}
trap cleanup EXIT

if [ ! -d "android" ]; then
  echo "==> Creating Android native platform project..."
  npx cap add android
fi

echo "==> Applying AndroidManifest template & AdMob App ID..."
MANIFEST_TARGET="android/app/src/main/AndroidManifest.xml"
cp "apps/android/AndroidManifest.template.xml" "$MANIFEST_TARGET"
node -e "
const fs = require('fs');
const file = '$MANIFEST_TARGET';
const appId = process.env.VITE_ADMOB_ANDROID_APP_ID;
let xml = fs.readFileSync(file, 'utf8');
xml = xml.replace('ca-app-pub-3940256099942544~3347511713', appId);
fs.writeFileSync(file, xml, 'utf8');
"

echo "==> Syncing web build & plugins into android/..."
npx cap sync android

echo "==> Compiling Android Gradle build ($BUILD_MODE)..."
pushd android >/dev/null
chmod +x gradlew

case "$BUILD_MODE" in
  debug)
    ./gradlew assembleDebug
    OUTPUT_PATH="android/app/build/outputs/apk/debug/app-debug.apk"
    ;;
  release)
    ./gradlew assembleRelease
    OUTPUT_PATH="android/app/build/outputs/apk/release/app-release-unsigned.apk"
    if [ -f "app/build/outputs/apk/release/app-release.apk" ]; then
      OUTPUT_PATH="android/app/build/outputs/apk/release/app-release.apk"
    fi
    ;;
  aab)
    ./gradlew bundleRelease
    OUTPUT_PATH="android/app/build/outputs/bundle/release/app-release.aab"
    ;;
  *)
    echo "ERROR: Unknown build mode '$BUILD_MODE'. Use: debug | release | aab" >&2
    exit 1
    ;;
esac
popd >/dev/null

echo "==> Build complete!"
echo "    Artifact: $ROOT_DIR/$OUTPUT_PATH"
