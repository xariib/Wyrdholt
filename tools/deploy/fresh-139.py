"""Fresh character smoke test on an empty, disposable GitHub runner."""
import os
import re
import runpy
import time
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
find("Gear")
find("Adventurer")
print("Created default character on clean 139.", flush=True)
adb("shell", "input", "keyevent", "KEYCODE_HOME")
time.sleep(3)
adb("shell", "am", "force-stop", package)
launch()
find("Adventurer")
for label in ("Character", "Gear", "Adventure", "Challenges", "Menu"):
    find(label)
print("PASS: Adventurer and all five tab names after reopening 139.", flush=True)
