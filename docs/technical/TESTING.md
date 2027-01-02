# Browser and device checks

Run commands from the repository root with Node 24 after [installing dependencies](../../README.md#build-and-test). Use an isolated local site, disposable saves and test accounts. Keep credentials, traces and screenshots out of commits.

## Master roadmap checks

Set `EMBERBOUND_QA_DIST` to an absolute path to the isolated QA build for the browser checks below. Leave `WYRDHOLT_ADVENTURE_TEST_SITE` unset. Use `node --import tsx tools/visual/<name>.mjs` for one browser run at a time. The gear and animation inspectors also start their own loopback fixtures.

| Inspector | What to verify |
|---|---|
| `challenge-guide-check` | All seven categories, four Path guides and eight Wallet balances on four phone widths. Open the sources, check visibility and compare the save before and after viewing. |
| `cold-hero-check` | First drawn hero on four cold starts. A deliberately held sprite sheet must cause a temporary fallback and then recover. The test reports real browser frames |
| `progress-seals-check` | Level-up while playing, simultaneous offline level-up and completed research, reduced motion and a reloadable save. The game clock is controlled |
| `today-paths-check` | Five slots, three goals, Daily Orders, chests and activity links on four phone widths |
| `combat-pulses-check` | Impact anchors, stationary dust, weapon contact, effect reduction and decoded texture use. Controlled events exercise each effect independently |
| `attack-readability-check` | Full catalogue and playback. Use `--armory` for a shorter iteration. Inspect the eight poses and video under `tools/smoke/out/attack-readability` |
| `gear-skins-check` | Alpha masks, monochrome icons, four class-specific Thornbound settings, mixed equipment, deferred swaps and reload |
| `combat-reactions-check` | Five contact or fall cues at four widths, fallback, full absorption, flash reduction, burst limits and teardown |
| `forgotten-check --bestiary` | Play through the earlier regions on a disposable save. Inspect only revealed trails, rooms and boss tells. The 320 px case stops before the last boss |
| `challenge-journal-check --distinctions` | Four illustrated crests and 28 permanent distinctions. An inspection leaves the save unchanged. Complete a hidden route and check its actual payment |
| `world-events-check` | Six world conditions and enemy trophies. Check the first cel in reduced motion and that the Battle and Village views agree |
| `collection-check` | Inspect, try on and track equipment, open Forge, switch classes and reload. Supply a QA build with local test hooks |

Use `node --import tsx tools/sim/daily-return.mjs` to earn Farm and a research slot on four new profiles. It runs eight hours of offline simulation, five minutes of active play and a separate one-hour active window with Build Lab and duplicate purchase checks. The two active windows are adjacent. For measured weekly outcomes, pass `--participation` to the Ascension study. For the last campaign boss, see [the paired build comparison](../design/WORLDTREE_LOADOUT_STUDY.md).

Use `node --import tsx tools/sim/ascension-study.mjs` for isolated long-term savings comparisons. The assumptions and tradeoffs are in the [master roadmap](../project/WYRDOHLT_MASTER_ROADMAP.md). No browser check certifies physical Play Protect, thermal behavior or human playability.

## Browser save tests

```sh
npx playwright install chromium
npm run build:web:qa
npm run test:save:web
```

The QA build enables inspection hooks in `apps/mobile/dist`. The save suite covers recovery, offline progress, inventory, Forge, salvage and boss fights across reloads. Set `CHROMIUM_EXECUTABLE_PATH` to use an installed browser where supported. Most reports go to `tools/smoke/out`.

## Greenfields reference

After `npm run build:web:qa`, run the following against disposable profiles.

```sh
node --import tsx tools/visual/battle-effects-check.mjs
node --import tsx tools/visual/greenfields-live-check.mjs
node --import tsx tools/visual/forge-bench-check.mjs
node --import tsx tools/visual/unarmed-combat-check.mjs
node --import tsx tools/visual/daily-check.mjs
node tools/visual/combat-layout-check.mjs
node --import tsx tools/visual/world-art-review.mjs
```

For comparison, supply the path to the previous QA build as the first argument of `battle-effects-check.mjs` and append `--before`. Compare the contact captures under `artifacts/greenfields/walk-before` and `walk-after` at 1:1 CSS size. The test pauses the presentation clock at the same logged hit for both builds. Inspect `tools/smoke/out/greenfields-live` separately for Elder Root and the chest. In Menu → Battle effects, play Starfall, enable Reduce motion, reload and verify that the preview is still. Check the system motion preference as well. See the [visual audit](../art/VISUAL_AUDIT.md) for the scope of each fixture.

## Online play

Run the relevant checks against a QA build. These scripts start disposable test services.

| Scenario | Command |
| --- | --- |
| Restore on a second device and handle stale saves | `node --import tsx tools/smoke/cloud-save-check.mjs` |
| Social features | `node --import tsx tools/smoke/online-check.mjs apps/mobile/dist` |
| Six-player raid | `node --import tsx tools/smoke/raid-party-check.mjs` |
| Clan expedition | `node --import tsx tools/smoke/expedition-check.mjs` |
| Local phone update and reload | `node --import tsx tools/smoke/phone-update-check.mjs` |

For interactive testing, start a [local authority](ONLINE_AUTHORITY.md) in PowerShell.

```powershell
$env:WYRDHOLT_AUTHORITY_REGISTRATION = 'true'
npm run authority
```

In a second terminal, run `npm run dev` and choose the test server under **World settings** on the login screen. For a physical phone, see the [Wi-Fi test world](PHONE_WORLD.md) or [paired Android build](LOCAL_ANDROID.md).

## Visual regression checks

Build with `npm run build:web:qa`. In PowerShell, point the checks at the absolute build path and leave `WYRDHOLT_ADVENTURE_TEST_SITE` unset for local testing.

```powershell
$env:EMBERBOUND_QA_DIST = (Resolve-Path apps/mobile/dist).Path
node --import tsx tools/visual/mobile-icons-check.mjs
```

For a comparison, point the variable at the previous QA build and add `--baseline`. Compare the two sets under `tools/smoke/out/mobile-icons`. Restore the current build path before continuing.

Run the checks that cover your changes. Each row gives the arguments to append to `node --import tsx` from the repository root.

| Area | Script and options |
| --- | --- |
| Phone and tablet layouts, safe areas and large balances | `tools/visual/mobile-review.mjs` |
| Navigation, inventory pages and Back behavior | `tools/visual/menu-navigation-check.mjs` |
| Skill paths, stat purchases and resets | `tools/visual/menu-navigation-check.mjs --skills` |
| Regional beacons and finds | `tools/visual/beacons-check.mjs` |
| Portrait alignment at phone sizes | `tools/visual/gear-portrait-check.mjs` |
| Worn, owned and missing set pieces | `tools/visual/inventory-set-check.mjs` |
| Set badges | `tools/visual/set-icons-check.mjs` |
| Special gear marks | `tools/visual/special-marks-check.mjs` |
| Forge preview and confirmation | `tools/visual/forge-bench-check.mjs` |
| Gear across class changes | `tools/visual/class-gear-check.mjs` |
| Equipment artwork and queued equips | `tools/visual/gear-skins-check.mjs` |
| Trait search, comparison and equip | `tools/visual/build-gear-check.mjs` |
| Class and gear effects | `tools/visual/active-effects-check.mjs` |
| Enemy poses, textures and disposal | `tools/visual/enemy-art-check.mjs` |
| Hero animation and reduced motion | `tools/visual/character-animation-check.mjs` |
| Combat clipping | `tools/visual/combat-layout-check.mjs` |
| Weapon grips and attack poses | `tools/visual/attack-readability-check.mjs` |
| Attack timing and effects | `tools/visual/attack-fx-check.mjs --frames` |
| Unarmed movement and weapon changes | `tools/visual/unarmed-combat-check.mjs` |
| Hit effects during movement | `tools/visual/damage-attachment-check.mjs` |
| Rest after defeat and backup restores | `tools/visual/hunt-regressions.mjs` |

For the [attack effects comparison](../art/VISUAL_AUDIT.md), run `node --import tsx tools/visual/attack-fx-check.mjs --frames` and repeat with the previous build directory and `--baseline`. Review `fx-before` and `fx-after` under `artifacts/pixel-impact`.

After changing [hero art](../design/REFINED_PIXEL_CHARACTERS.md) or idle poses, rebuild the packaged portraits with `node --import tsx tools/art/build-hero-portraits.mjs`. See also the [enemy art contract](../design/REFINED_PIXEL_ENEMIES.md).

## Performance and review

For two player builds, set `WYRDHOLT_PERF_DIST` to each absolute web root in turn and run `npm run check:devtools -- --compare-trace`. Compare the five-second samples before and after each trace. Reset the variable afterwards. Capturing the trace can itself delay frames.

For a separate Chromium Canvas lifetime check, run `node --import tsx tools/perf/elder-stress.mjs <qa-dist> chromium --observe-gc`. This watches IDs of retired Pixi graphics during two minutes of replay. The test only reads the installed Pixi version's resource registry. Do not retain object references, force a collection or shorten the normal timeouts during this measurement. On a library upgrade, check the registry and cleanup schedule before comparing samples.

Run `node --import tsx tools/perf/elder-stress.mjs <qa-dist> chromium` and repeat with `webkit` in isolation. The test replays ten rank-five activations at 580 ms and records frame spacing, drawing time, decoded art and scene resources under `tools/perf/out`. Only Chromium exposes heap samples through CDP. Use `--long` for 128 scene switches and an extra control with final drawing suppressed. A stable texture count establishes a narrower result than a stable heap. Record the actual Pixi backend and keep results separate from device measurements.

- **Player build** — Run `npm run build:web`, then `npm run check:devtools` with Chrome 149 or newer. The check records five seconds of Adventure at 360 × 640 in a fresh profile. Open the trace from `tools/perf/out` in DevTools. Compare callback intervals across repeated runs on the same machine.
- **QA build** — After `npm run build:web:qa`, run `node tools/perf/combat-profile.mjs` for all four classes at sixfold CPU throttling. Use `COMBAT_GPU=native` for the system adapter or `COMBAT_CLASSES=Monk,Mage` for a subset. Compare an earlier build with `node tools/perf/combat-profile.mjs artifacts/performance/before-dist before`.
- **Startup** — With a preview running at the indicated address, run `node tools/perf/startup-profile.mjs http://127.0.0.1:4173/ --rate=6 --runs=3`.
- **Physical Android** — Check cold start, sustained combat, large inventories, offline return, resume, heat and battery use. Follow the [signed update procedure](BUILD_AND_DEPLOY.md) for installation and save preservation. Report [human playtests](../playtests/C3_HUMAN_GUIDE_DA.md) separately.

[Pull request checks](../../.github/workflows/review.yml) run against `main`. The optional read-only Codex review uses billable API calls when the Actions secret `OPENAI_API_KEY` is configured. Without it, the other checks still run.
