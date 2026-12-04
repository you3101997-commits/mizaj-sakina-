# المسبحة الذكية — Smart Digital Tasbeeh

Offline, Arabic (RTL) electronic tasbeeh with an Android shell (Capacitor) for **real native local notifications**.

```
src/lib/tasbeeh.ts      counting rules (pure functions) + persistence
src/lib/reminders.ts    Android notification channels + scheduling (web fallback)
src/lib/native.ts       haptics + offline chime
src/components/*        UI (main screen, beads view, settings, dialogs)
android/                complete Android Studio / Gradle project (package com.smarttasbeeh.app)
scripts/                build-android.sh · make-sounds.mjs · verify-logic.mjs
```

## Build the APK

### Option A — GitHub Actions (no local tools needed)

Push the project (files in the repository root, including `.github/workflows/build.yml` and the `android/` folder) to GitHub.
The workflow runs on every `push` and on *Run workflow* (`workflow_dispatch`), and uploads the APK as the artifact **`smart-tasbeeh-apk`** (open the run → *Artifacts*).

| piece | version |
|---|---|
| Node.js | 22 |
| JDK (Temurin) | 21 — required by Capacitor 7 |
| Gradle | 8.11.1 — installed by the workflow (`gradle/actions/setup-gradle`), no `gradlew` / wrapper jar needed |
| Android Gradle Plugin | 8.7.2 (compileSdk / targetSdk 35, minSdk 23) |

Steps performed: `npm ci` → logic tests → apply Android permissions/Gradle memory (`scripts/apply-android-config.mjs`) → Next.js static export + notification sounds + `cap sync` (`scripts/build-android.sh`) → `gradle assembleDebug` → verify signature/manifest → upload.
The debug APK is signed with the Android debug key, so it installs directly on any phone (allow "install unknown apps").

Optional signed **release** APK: add the repository secrets `ANDROID_KEYSTORE_BASE64` (`base64 -w0 tasbeeh-release.keystore`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` — the workflow then also uploads `smart-tasbeeh-release.apk`.

### Option B — locally

> The sandbox this project was generated in has no JDK / Android SDK, so the APK itself could not be compiled there.
> On your machine you need **JDK 21** and the **Android SDK** (`ANDROID_HOME`, platform 35).

```bash
npm install
bash scripts/build-android.sh debug      # -> android/app/build/outputs/apk/debug/app-debug.apk
```

Signed release APK:

```bash
keytool -genkeypair -v -keystore android/tasbeeh-release.keystore -alias tasbeeh -keyalg RSA -keysize 2048 -validity 10000
cp android/keystore.properties.example android/keystore.properties   # edit passwords / path
bash scripts/build-android.sh release    # -> android/app/build/outputs/apk/release/app-release.apk
```

Or open the `android/` folder in Android Studio → *Build → Build APK(s)*.
`scripts/build-android.sh` exports the Next.js app (`CAP_BUILD=1`, static export to `out/`), regenerates the two notification sounds and runs `npx cap sync android`.

## Counting rules (verified by `node scripts/verify-logic.mjs`)

| value | behaviour |
|---|---|
| `dhikrTotal` | +1 per press; resets only when switching dhikr or after confirming "reset session" |
| `roundCount` / `roundTarget` | +1 per press; at target → celebration popup, haptic, chime, reset to 0 (default target 10; 10/33/99/100/custom) |
| `completedRounds` | `floor(dhikrTotal / roundTarget)` |
| `grandTotal` | +1 per press for any dhikr; never reset by switching, session reset or target change; at exactly 100,000 → congratulation dialog, restarts from 0, cycle saved in history |

## Notifications

* Native (installed APK): `@capacitor/local-notifications` — 3 channels (custom chime, soft bell, system sound), morning / evening daily repeats (`on: {hour, minute}`), optional interval reminders inside a daily time window (rolling 8-day batch, rebuilt every time the app opens/resumes), `allowWhileIdle`, boot-restore receiver, `POST_NOTIFICATIONS` runtime permission, Android 12+ exact-alarm setting shortcut. Tapping a notification opens the app.
* Browser / PWA preview: Web Notifications while the page is open (the UI says so).
* Manufacturers with aggressive battery savers (Xiaomi, Huawei, Oppo…) may need "unrestricted battery" for the app.

## Storage / permissions

`localStorage` inside the Android WebView (persistent app data, no cloud). Permissions: `POST_NOTIFICATIONS`, `VIBRATE`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` — **no INTERNET permission**.
