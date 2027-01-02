"""Exercise the release-signed updater on the disposable GitHub Actions Android device."""
import json
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "com.xariib.wyrdholt"
CHARACTER = "UpdateFixture"


def adb(*args):
    return subprocess.check_output(["adb", *args], text=True, timeout=100).strip()


def launch():
    adb("shell", "am", "start", "-W", "-n", PACKAGE + "/com.emberbound.spike.MainActivity")


def find(pattern, timeout=90, installer=False):
    deadline = time.monotonic() + timeout
    labels = []
    previous = None
    while time.monotonic() < deadline:
        candidate = None
        try:
            dump = subprocess.run(["adb", "shell", "uiautomator", "dump", "/sdcard/window.xml"],
                                  capture_output=True, text=True, timeout=40)
        except subprocess.TimeoutExpired:
            previous = None
            print("Android UI dump stalled, retrying within the original timeout.", flush=True)
            continue
        if "dumped to:" in dump.stdout:
            nodes = ET.fromstring(adb("shell", "cat", "/sdcard/window.xml")).iter("node")
            labels = []
            for node in nodes:
                label = node.get("text") or node.get("content-desc", "")
                if label:
                    labels.append(label)
                if installer and "packageinstaller" not in node.get("package", ""):
                    continue
                if node.get("enabled") == "true" and re.fullmatch(pattern, label, re.IGNORECASE):
                    if not installer:
                        return node
                    # The installer can publish the Open button while the dialog
                    # is moving. A tap at the first bounds can dismiss the whole
                    # dialog. Require consecutive, matching native touch targets.
                    candidate = (node.get("package"), label, node.get("bounds"))
                    if candidate == previous:
                        return node
                    break
        previous = candidate
        time.sleep(1)
    raise RuntimeError(f"Could not find {pattern!r}. Visible labels: {labels}")


def tap(pattern, **options):
    node = find(pattern, **options)
    left, top, right, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
    if right <= left or bottom <= top:
        raise RuntimeError(f"{pattern!r} has no visible touch target: {node.attrib}")
    print(f"Tap {pattern!r} at {node.get('bounds')}", flush=True)
    adb("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))


def network(enabled):
    adb("shell", "cmd", "connectivity", "airplane-mode", "disable" if enabled else "enable")
    if enabled:
        time.sleep(8)


def cache_candidate(release, version, code, digest):
    # A stable client only discovers stable releases. Seed the same cached metadata
    # it keeps after discovery, so a prerelease can be tested before promotion.
    binary = next(asset for asset in release["assets"] if asset["name"] == "Wyrdholt-Idle.apk")
    assert binary["digest"] == "sha256:" + digest
    data = {"code": code, "version": version, "size": binary["size"],
            "sha256": digest, "url": binary["browser_download_url"]}
    prefs = ET.Element("map")
    ET.SubElement(prefs, "string", name="release").text = json.dumps(data)
    ET.ElementTree(prefs).write("app-updates.xml", encoding="utf-8", xml_declaration=True)
    private = "/data/user/0/" + PACKAGE
    uid = adb("shell", "stat", "-c", "%u", private)
    assert uid.isdigit()
    dest = private + "/shared_prefs/app-updates.xml"
    adb("push", "app-updates.xml", "/data/local/tmp/update-test.xml")
    adb("shell", "mkdir", "-p", private + "/shared_prefs")
    adb("shell", "cp", "/data/local/tmp/update-test.xml", dest)
    adb("shell", "chown", uid + ":" + uid, dest)
    adb("shell", "chmod", "600", dest)
    adb("shell", "restorecon", dest)


def enter_character_name():
    # The first tap can return before WebView has attached its input connection.
    # Retry only on the creation screen, before starting the game or installer.
    tap("Adventurer")
    for attempt in range(3):
        time.sleep(1)
        adb("shell", "input", "keyevent", "123", *(["67"] * 16))
        adb("shell", "input", "text", CHARACTER)
        try:
            find(CHARACTER, timeout=15)
            return
        except RuntimeError:
            if attempt == 2:
                raise
            find("Begin in Greenfields")
            print("Character field was not ready. Replacing the test name.", flush=True)


def main():
    if os.environ.get("GITHUB_ACTIONS") != "true" or not adb("get-serialno").startswith("emulator-"):
        raise RuntimeError("Run on the disposable GitHub Actions emulator.")
    release = json.loads(Path("update.json").read_text())
    tag = release["tag_name"]
    match = re.fullmatch(r"android-v(\d+\.\d+\.\d+)-(\d+)", tag)
    assert match and tag == os.environ["UPDATE_TAG"] and not release["draft"]
    version, code = match[1], int(match[2])
    assert code > int(os.environ["INSTALLED_TAG"].rsplit("-", 1)[1])
    digest, filename = Path("target/Wyrdholt-Idle.apk.sha256").read_text().split()
    assert re.fullmatch(r"[a-f0-9]{64}", digest) and filename == "Wyrdholt-Idle.apk"
    adb("install", "Wyrdholt-Idle.apk")
    network(False)
    launch()
    enter_character_name()
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    tap(r"ranger Ranger.*")
    adb("shell", "input", "swipe", "360", "1050", "360", "450", "350")
    time.sleep(1)
    tap("Begin in Greenfields")
    find("Gear")
    find(CHARACTER)
    print("Created a disposable character in the previous signed APK.", flush=True)
    if release["prerelease"]:
        adb("shell", "input", "keyevent", "KEYCODE_HOME")
        time.sleep(2)
        adb("shell", "am", "force-stop", PACKAGE)
        cache_candidate(release, version, code, digest)
        launch()
        find("Download update")
        print("Using cached candidate metadata. APK download and verification are live.", flush=True)
        network(True)
    else:
        network(True)
        tap("Menu")
        tap(r"App updates.*")
        tap("Check for updates")
        find("Install version " + re.escape(version) + " to continue playing.")
        print("Discovered the update through the live in-game feed.", flush=True)
    tap("Download update")
    prompt = find("Allow from this source|Update", timeout=180)
    if prompt.get("package") == "com.android.settings":
        tap("Allow from this source")
        adb("shell", "input", "keyevent", "KEYCODE_BACK")
    tap("Update", installer=True, timeout=180)
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        if re.search(rf"\bversionCode={code}\b", adb("shell", "dumpsys", "package", PACKAGE)):
            break
        time.sleep(2)
    else:
        raise RuntimeError("Android did not install the expected version.")
    tap("Open", installer=True)
    try:
        find(CHARACTER)
        find("Gear")
    except Exception:
        # Only runs on a newly provisioned Actions device with a synthetic hero.
        # Report failure without exporting app storage, network traffic or full logcat.
        lines = adb("logcat", "-d", "-t", "2000", "-v", "brief").splitlines()
        errors = [line[:360] for line in lines if re.search(
            r"Uncaught |FATAL EXCEPTION|ANR in com\.xariib|OutOfMemoryError|SyntaxError|ReferenceError|TypeError|Render process gone",
            line)]
        print("WebView and runtime errors:", errors[-12:], flush=True)
        print("Current window:", [line.strip() for line in adb("shell", "dumpsys", "window").splitlines()
                                  if "mCurrentFocus" in line][:1], flush=True)
        raise
    print(f"PASS: confirmed native installation of {tag} and reloaded {CHARACTER}.")


if __name__ == "__main__":
    main()
