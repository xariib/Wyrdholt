"""Run with python -B tools/deploy/test_android_update.py. No device or adb required."""
import runpy
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch

check = runpy.run_path(str(Path(__file__).with_name("check-android-update.py")))
find = check["find"]
FIRST = "[522,215][610,289]"
FINAL = "[535,834][623,908]"


def screen(bounds, package="com.android.packageinstaller"):
    return ('<hierarchy><node enabled="true" text="Open" '
            f'package="{package}" bounds="{bounds}"/></hierarchy>')


class InstallerTargets(unittest.TestCase):
    def observe(self, snapshots, installer=True):
        response = subprocess.CompletedProcess([], 0, stdout="dumped to: /sdcard/window.xml")
        with patch.object(subprocess, "run", return_value=response), \
                patch.object(subprocess, "check_output", side_effect=snapshots) as read, \
                patch("time.sleep"):
            matched = find("Open", installer=installer)
            self.assertEqual(read.call_count, len(snapshots))
            return matched.get("bounds")

    def test_waits_until_bounds_stop_changing(self):
        self.assertEqual(self.observe([screen(FIRST), screen(FINAL), screen(FINAL)]), FINAL)

    def test_wrong_package_breaks_sequence(self):
        self.assertEqual(self.observe([screen(FINAL), screen(FINAL, "other"), screen(FINAL), screen(FINAL)]), FINAL)

    def test_disappearing_dialog_breaks_sequence(self):
        self.assertEqual(self.observe([screen(FINAL), "<hierarchy/>", screen(FINAL), screen(FINAL)]), FINAL)

    def test_non_installer_prompts_still_work_immediately(self):
        self.assertEqual(self.observe([screen(FIRST, "other")], installer=False), FIRST)


if __name__ == "__main__":
    unittest.main()
