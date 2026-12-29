"""Fresh character smoke test on an empty, disposable GitHub runner."""
import os
import re
import runpy
import time
import xml.etree.ElementTree as ET
from pathlib import Path

check = runpy.run_path(str(Path(__file__).with_name("check-android-update.py")))
adb, launch, find, tap = (check[name] for name in ("adb", "launch", "find", "tap"))
package = check["PACKAGE"]
if os.environ.get("GITHUB_ACTIONS") != "true" or not adb("get-serialno").startswith("emulator-"):
    raise RuntimeError("Only run on GitHub Actions Android.")

assert package not in adb("shell", "pm", "list", "packages", package)
adb("install", "Wyrdholt-Idle.apk")
assert re.search(r"\bversionCode=139\b", adb("shell", "dumpsys", "package", package))
check["network"](False)
launch()
find("Adventurer")
adb("shell", "input", "swipe", "360", "1050", "360", "450", "350")
time.sleep(2)
tap("Begin in Greenfields")

def check_tabs():
    find("Gear")
    # Read all five controls in the same window that exposed Gear.
    nodes = ET.fromstring(adb("shell", "cat", "/sdcard/window.xml")).iter("node")
    labels = [node.get("text") or node.get("content-desc", "") for node in nodes]
    for label in ("Adventurer", "Character", "Gear", "Adventure", "Challenges", "Menu"):
        assert label in labels, (label, labels)
    print("Confirmed Adventurer and all five tab names.", flush=True)

check_tabs()
print("Created default character on clean 139.", flush=True)
adb("shell", "input", "keyevent", "KEYCODE_HOME")
time.sleep(3)
adb("shell", "am", "force-stop", package)
launch()
check_tabs()
print("PASS: Adventurer and all five tab names after reopening 139.", flush=True)
