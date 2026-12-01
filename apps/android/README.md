# STREET RACING — Android Build & Release Guide

> Target Platform: **Android only** (`minSdkVersion 24`, `targetSdkVersion 35`). No iOS configuration is included.

## 1. Prerequisites
- Android Studio Ladybug+ with Android SDK 35
- Java 17 JDK
- Node.js 22+
- Root web build generated via `npm run build` (`dist/`)

## 2. Initialize & Sync Capacitor Android Project
From `apps/android/` (or after adding `@capacitor/core`, `@capacitor/android`, `@capacitor-community/admob` inside a dedicated mobile workspace):

```bash
npm run build
npx cap add android
npx cap sync android
```

Copy `AndroidManifest.template.xml` settings into `android/app/src/main/AndroidManifest.xml`:
- `android:screenOrientation="sensorLandscape"` locks gameplay into landscape mode.
- `android:hardwareAccelerated="true"` + `glEsVersion="0x00030000"` ensures WebGL 2 hardware acceleration.
- Replace the Google AdMob test App ID (`ca-app-pub-3940256099942544~3347511713`) with your verified AdMob Android App ID for Play Store builds.

## 3. Release Keystore & Signed AAB Generation
Never commit `.keystore` files or passwords into Git:

```bash
keytool -genkey -v -keystore release.keystore -alias streetracing \
  -keyalg RSA -keysize 2048 -validity 10000

cd android
./gradlew bundleRelease
```

The signed Android App Bundle is output to:
`android/app/build/outputs/bundle/release/app-release.aab`
