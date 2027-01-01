# Android signing and updates

The current Android release uses application ID `com.xariib.wyrdholt`, release key alias `wyrdholt-release`, and certificate SHA-256 fingerprint `FC:42:52:BE:43:67:99:75:15:42:30:C0:A9:0D:AD:8F:18:53:DC:EF:2F:75:30:80:9D:9F:D2:EC:DB:F3:EA:93`.

The first release starts at version code 1 and installs separately from the historical package `com.emberbound.spike.c2dev`. Before later releases, check the package, signer, and version code against the last APK for `com.xariib.wyrdholt`. Verify the certificate with `apksigner verify --print-certs`. Keep the PKCS#12 keystore and passwords outside Git.

Use a separate test device or disposable test installation for debug builds. Verify the signed APK as an in-place update before release and check that the existing save loads afterward.

## In-game updates

For private PC testing see [Paired Android updates](LOCAL_ANDROID.md). That build uses a different, manual source in the same **App updates** menu and still requires the original signing identity. An existing public installation cannot discover the first paired build.

Install the [latest signed APK](https://github.com/xariib/Wyrdholt/releases/latest/download/Wyrdholt-Idle.apk) for the first setup. Starting with 0.16.0, Wyrdholt checks on startup before starting play. A known newer release blocks play until the app is updated. An unreachable feed allows offline play when the app has no known update. The menu provides a manual check and automatic checks continue on resume and while the game is open.

Starting with 0.17.1, **Download update** saves the active adventure, downloads the APK into the app’s private cache, verifies its size, SHA-256, package, version, Android compatibility and signing certificate, then opens Android’s installer. Android may first ask the player to allow installs from Wyrdholt. If the player cancels the installation, **Install update** reuses the verified download. Versions 0.16.0 and 0.17.0 use the browser for the upgrade to this flow. Version 0.15.0 uses its existing in-game installer.

The updater reads the latest stable GitHub release in `xariib/Wyrdholt`. If the API is unavailable, it uses the official latest APK redirect and pins its release tag before fetching the checksum. The **Build signed Android APK** workflow verifies the package ID, signing certificate, version, target SDK, and allowed permissions before uploading the APK and checksum as an Actions artifact. Signing credentials come from repository Actions secrets. Publishing the verified assets to GitHub Releases exposes the update to players.

Test a candidate over the last signed APK on a physical Android device with Play Protect enabled. Check the security prompt when opening the exact signed candidate from its download, then verify the installed version and retained save. If Google flags the APK, keep it out of the mandatory feed while investigating and use Google's appeal form for an incorrect classification. Developer verification and Play Protect scanning are separate Google processes. [Play Protect and appeals](https://support.google.com/android/answer/2992033) · [Android developer verification](https://developer.android.com/developer-verification/guides)
