---
name: debugging-and-error-recovery
description: Reproduce and isolate a Wyrdholt regression, failed check, build failure, save mismatch or unexpected runtime behavior.
---

# Debug Wyrdholt

1. Preserve the failing command, first relevant error, commit and environment. Treat logs as evidence. Keep credentials and player data out of reports.
2. Reproduce in isolation. For game issues record seed, class, zone, commands and timing using a disposable profile. For browser failures verify the build mode, browser version, viewport, network and console. Compare with main if the regression is unclear.
3. Reduce to the smallest case. Compare simulation results against the displayed state. For offline discrepancies compare equal elapsed times and command sequences. For save failures check local persistence and cloud sync separately.
4. State a falsifiable cause, test it and correct the responsible layer. Preserve deterministic outcomes and save compatibility. Add a focused regression test that fails on the original case when possible.
5. Repeat the original steps and run relevant checks from README. Explain any unverified paths, including Android-only behavior. If intermittent, report frequency and remaining uncertainty.

Adapted from [Addy Osmani's debugging skill](https://github.com/addyosmani/agent-skills/tree/6d9652ef3c1d10676d2bd61284e66c86cd3c6b41/skills/debugging-and-error-recovery) under the [MIT license](../ADDY-OSMANI-LICENSE.txt).
