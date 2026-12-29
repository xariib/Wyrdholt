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
    while time.monotonic() < deadline:
        try:
            dump = subprocess.run(["adb", "shell", "uiautomator", "dump", "/sdcard/window.xml"],
                                  capture_output=True, text=True, timeout=12)
        except subprocess.TimeoutExpired:
            print("Waiting on UI hierarchy for", pattern, flush=True)
            subprocess.run(["adb", "get-state"], timeout=8, check=True)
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
                    return node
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
    adb("install", "old/Wyrdholt-Idle.apk")
    network(False)
    launch()
    tap("Adventurer")
    adb("shell", "input", "keyevent", "123", *(["67"] * 16))
    adb("shell", "input", "text", CHARACTER)
    find(CHARACTER)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1)
    tap(r"ranger Ranger.*")
    adb("shell", "input", "swipe", "360", "1050", "360", "450", "350")
    time.sleep(1)
    tap("Begin in Greenfields")
    find("Gear")
    find(CHARACTER)
    print("Created a disposable character on 126, upgrading to stable 133.", flush=True)
    adb("shell", "input", "keyevent", "KEYCODE_HOME")
    time.sleep(3)
    adb("shell", "am", "force-stop", PACKAGE)
    adb("install", "-r", "Wyrdholt-Idle.apk")
    assert re.search(r"\bversionCode=133\b", adb("shell", "dumpsys", "package", PACKAGE))
    launch()
    find(CHARACTER)
    find("Gear")
    print("Confirmed the inherited character in stable 133 before starting its in-game updater.", flush=True)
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
        # Exercise the real startup check. The automatic Greenfields defeat
        # report can cover the menu while the network is being restored.
        adb("shell", "input", "keyevent", "KEYCODE_HOME")
        time.sleep(2)
        adb("shell", "am", "force-stop", PACKAGE)
        network(True)
        launch()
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
    find(CHARACTER)
    find("Gear")
    print(f"PASS: confirmed native installation of {tag} and reloaded {CHARACTER}.")


if __name__ == "__main__":
    main()
