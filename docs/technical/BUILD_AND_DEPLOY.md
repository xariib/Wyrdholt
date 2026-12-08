# Build and deploy

Use the npm workspaces from the repository root. [README](../../README.md) lists the clean-install, build, and save checks. The built browser game lives in `apps/mobile/dist` and uses relative asset URLs. Serve it with `npm run preview:web` or use a static HTTPS host.

## Android

The imported Android project uses JDK 21 and Android SDK platform 36. Install build-tools 35.0.0 and 36.0.0 and use the checked-in Gradle wrapper.

```sh
npm run build:web
cd apps/mobile
npx cap sync android
cd android
./gradlew assembleDebug
```

On Windows use `gradlew.bat assembleDebug`. Set `ANDROID_HOME` or point the local, ignored `local.properties` to the SDK. The debug APK is under `apps/mobile/android/app/build/outputs/apk/debug/`.

A signed update must use the installed app's package ID and signing certificate, and its version code must exceed the last distributed APK's. See [Android signing](ANDROID_SIGNING.md). Validate the signed update and save preservation on a physical device before distributing it. Keep signing secrets outside Git.

Each implementation push to `main` builds a signed Android update. The workflow advances the patch version and Android version code by the number of mainline commits since the preceding Android tag. It exercises the in-game update flow with a disposable browser save, runs the Android unit tests, verifies the signed APK and attaches it and its checksum to a GitHub prerelease.

The hosted Android check creates a character in the previous stable APK, downloads the candidate through the game, confirms the Android installer and checks the character after relaunch. For a prerelease, the test supplies cached update metadata on the disposable device. For the current stable release it uses the public in-game feed. This check can also be run from **Check in-game Android installation** with both release tags. It runs only on GitHub’s Android virtual device.

When the repository Actions variable `WYRDHOLT_AUTO_PUBLISH_ANDROID` is `true`, a passing implementation build becomes the stable in-game update after the hosted installation check. With the variable unset or `false`, a maintainer promotes the candidate after physical-device testing. Manual builds always produce a candidate.

Install the exact candidate over the last stable version on a physical Android test device with Play Protect enabled and a disposable character. Confirm that Android completes the update and the character loads afterward. To offer that build in game, run **Build signed Android APK** on `main` with the candidate’s version name and code, select **Promote the existing device-tested candidate to the in-game feed**, and enter the tested APK’s SHA-256. The workflow checks both published files and promotes the same release. Players on 0.17.1 or later can then use **Menu → App updates → Check for updates → Download update** and confirm **Update** in Android.

## iOS

On macOS with Xcode, build the web app, then run `npx cap sync ios` and `npx cap open ios` from `apps/mobile`. The imported Xcode project uses Swift Package Manager.
