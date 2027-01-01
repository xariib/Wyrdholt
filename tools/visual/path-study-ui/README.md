# Specialization presentation study

Both modes run only on a fresh loopback origin with generated saves. Leave `WYRDHOLT_ADVENTURE_TEST_SITE` unset. Set `CHROMIUM_EXECUTABLE_PATH` to an installed browser if needed.

## Current game

Point `EMBERBOUND_QA_DIST` at a QA build from the current revision. For example, in PowerShell from the repository root with Node 24:

```powershell
npm run build:web:qa
$env:EMBERBOUND_QA_DIST = (Resolve-Path apps/mobile/dist).Path
node --import tsx tools/visual/path-study-ui/check.mjs
```

The current check reads the normal skill screens and compares the equipped path against the saved build holding its last point in 100 paired game-core simulations. The comparison must preserve the input profile. On screen, the test uses the real Adventure renderer with a seeded full-health Cinder Spire stage 20 fight. It reads windup and release times from that encounter's recorded events, checks the badge and contact animation, and verifies that the loadout survives as the combat clock advances. Screenshots go to `tools/smoke/out/path-live`. Optional class and path filters work in both modes.

## Reproduce the historical study

Unset `EMBERBOUND_QA_DIST` to rebuild the pinned pre-Beacons interface in a temporary directory. This study needs Git history containing `2eb3e6e` and `8aec14b` and the locked dependencies.

```sh
npx tsc -p tools/visual/path-study-ui/tsconfig.json
node --import tsx --test tools/visual/path-study-ui/signals.test.mjs
node --import tsx tools/visual/path-study-art/check.mjs
node --import tsx tools/visual/path-study-ui/check.mjs --revision
```

Append a class ID such as `ranger` or a quoted path name such as `"Red Blade"` for a single pass. Without flags the harness uses the [original finisher comparison](../../../docs/reports/PATH_FINISHERS.md). Use `--identity` for the [level 11, 26 and Hunt variant](../../../docs/reports/PATH_IDENTITY.md), or `--revision` for the [three adjusted Hunt choices](../../sim/path-identity/revision.md). Keep the temporary comparison trees, built app, fixture saves and screenshots out of Git. The Vite plugin checks the exact source anchors. If a later screen changes, inspect its live behavior before updating an anchor.

## Historical study checks

- Each level 40 profile starts on the ordinary character screen flow. Check the trained skill and refund control, both Hunt skills, the first fork and level 26. The activation and skill costs remain in the test catalog.
- In Menu → Village → Training Grounds compare the current path with the same build holding the last point. Match 100 paired Cinder Spire stage 20 trials against the same engine in Node. Confirm a single count for releases, without counting extra impacts as additional casts. Compare the representative replay at the windup and actual contact. Close it and compare the entire serialized profile with the original.
- Captures under `tools/smoke/out/path-revision` cover four widths, insets, normal and reduced motion. A 320 px pass originally split four-digit counts. The revised layout checks the count on a single line and retains both replay actions and Apply. The browser test records Web Audio calls with a test double, including master mute. It cannot confirm what any cue sounds like on a phone.
- The sixteen 12 px glyphs, procedural contact animation and synthesized sounds are original project code. Intermediate skills reuse the active atlas of skill drawings by trigger. All effects read the recorded events. A separate Pixi overlay packs damage labels within the short arena and suppresses redundant generic hit art. In a crowded frame an old label may disappear before its usual fade. The simulation log stays intact.
- Test geometry checks every release against two real sparring encounters, normal and reduced motion, repeated hits, split casts, and 40 simultaneous floating labels. The standalone review used all 16 paths at 320, 360, 390 and 412 px. No paid assets or external source material.

## Before integration

Obtain the separate balance decision. Reconcile with the approved 19.1 boss versions first. Move only accepted code to the corresponding typed packages and consumers. Preserve old talent trees, encounter and content hashes, replays, in-flight offline sessions, saved choices, pending commands and server compatibility. Replace test-only Vite substitutions with typed imports and retest the real build. The study alone does not establish save migration, production performance, physical audio or Android compatibility.
