---
name: performance-optimization
description: Profile Wyrdholt startup, combat frame times, memory growth, menu lag or offline simulation. Use before changing code for speed and when validating an optimization.
---

# Measure Wyrdholt performance

1. Pick a repeatable player action and a metric. Record the commit, browser, viewport, build mode, class, elapsed time and throttling. Use a disposable save on an isolated local site.
2. Run `npm run build:web` and `npm run check:devtools` for a 360 × 640 Adventure trace. For further inspection, use the chrome-devtools MCP server on the dedicated 127.0.0.1 preview. Set the viewport with `emulate` and confirm the page dimensions. Keep evidence in `tools/perf/out/`.
3. Use the trace to separate scripting, layout, paint and graphics costs. Compare combat with Gear open. For simulation time use `npm run bench:offline`. A console warning alone cannot establish a bottleneck.
4. Change one cause at a time. Repeat under the same conditions, compare multiple samples and check correctness. Keep only repeatable wins. Add a regression check where practical.
5. Report browser measurements separately from physical device results. Software rendering, tracing and CPU throttling can distort frame times. Follow the art director skill for rendering changes.

Adapted from [Addy Osmani's performance skill](https://github.com/addyosmani/agent-skills/tree/6d9652ef3c1d10676d2bd61284e66c86cd3c6b41/skills/performance-optimization) under the [MIT license](../ADDY-OSMANI-LICENSE.txt).
