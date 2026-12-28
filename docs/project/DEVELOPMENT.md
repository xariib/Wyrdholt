# Wyrdholt 0.18–0.22

Resume at the first open row after fetching main and inspecting local changes, commits and the current implementation. [Original commission](../design/WYRDHOLT_BRIEF_DA.md) contains the detailed acceptance criteria and feature lists. Use a scoped branch per playable delivery. Update this log at each checkpoint.

| ID | Depends on | Status | Exit check |
|---|---|---|---|
| 18.1 | 41918c6 | Integrated dc122df, candidate 80 | Lose, keep rewards, train, retry and see the difference, including queued choices, legacy history, reload and offline. No balance change. |
| 18.2 | 18.1 | Integrated 66c5b85, candidate 81 | Clear class roles, early milestones, actionable return, four-class first-session study and human observations where available. |
| 18.3 | 18.2 | Integrated daab413, candidate 82 | Training Grounds from Gear and losses, pinned single and 100 paired trials, inspect, cancel and apply with no trial side effects. |
| 18.4 | 18.3 | Study complete | Measure all classes to 40 across schedules, compare choices, waiting, damage and economy before tuning. |
| 19.1 | 18.4 | Elder Root integrated 2eb3e6e, candidate 87. Hollow Matron in study | Elder Root first, then four bosses with tells, counters, rewards, boundary and offline tests. |
| 19.2 | 19.1 | Open | Distinct branches and finishers, viable solo tradeoffs for all 16 through the full path. |
| 20.1 | 19.2 | Open | Growing village, eight functional destinations, companions, chapters I–V and retroactive unlocks. |
| 20.2 | 20.1 | Open | Collection book, sources, ownership and appearances, targeted hunting and duplicate model study. |
| 20.3 | 20.2 | Open | Decide mutable copy semantics first. Verify crafting, runes, powers and outfits across replay, offline, failed writes and two devices. |
| 21.1 | 20.3 | Open | Complete Frostveil first, then three regions through Worldtree with full campaign integration. |
| 21.2 | 21.1 | Open | Resumable Tower, rotating dungeons and expeditions with bounded, retry-safe payouts. |
| 22.1 | 21.2 | Open | Test helper cap first, then history, guild projects, moderation and access changes. |
| 22.2 | 22.1 | Open | Scheduled raids, asynchronous clan and world bosses. Test concurrent endings and retries. |
| 22.3 | 22.2 | Open | Opt-in snapshot Arena, replay, matchmaking, ranking ties and payout safety across all 16 paths. |

Keep character saves and replay identities compatible. Present progression, balance, schema and economy proposals separately before adoption. Keep unapproved experiments isolated. Follow the [art review](../../.agents/skills/wyrdholt-pixel-art-director/SKILL.md), audio and portrait requirements in the brief, [checks](../../README.md) and [signed release workflow](../technical/BUILD_AND_DEPLOY.md). Report simulation, disposable browser, hosted Android, physical Android and human results separately. Never launch a local emulator. Track the exact candidate and verify the stable feed and downloaded checksum before announcing availability.

## 18.1 · feature/18-1-rematch

- Baseline `41918c6` matched origin/main. The Attack regression failed with an empty diff. Foreground used the profile after queued changes and offline used the profile before catch-up.
- Node 24, content 0.26, `node --import tsx tools/sim/first-rematch.mjs 32`. Immediate retry advanced 9/128, held 103, lost ground 16. One Attack rank advanced 128/128. Both branches start safe Farm without advancing its clock. This preserves the actual retry seed.
- Reproduced in a disposable 320 × 568 Monk session with seed 2. Level 1, M1, stage 3 → 4, Attack 0 → 1, old UI said “Same build”. Mage 19 and Ranger 1 reproduced it too.
- Completed the terminal-fight event, offline worker and main-thread observation, legacy-safe local history, result and next-build UI. No player-save, combat, XP or loot changes. The limit cue now sits beside the zone name because the first version obscured Channel Mana on a short phone.
- All 39 golden results and the unique encounter digest matched on Node, Bun, Chromium and WebKit. Save integration, C3 flow, art checks, purity and the first four training routes passed. The Warrior offline case showed 79.33% → 36.16% enemy HP with the same build despite subsequent Farm leveling.
- 1,983 tests passed. Typecheck, production and QA builds, Chrome/WebView 97 compatibility and the updater bridge test passed. Seed 15 on a 320 px Monk verified the single-drop Compare → Equip → Retry route. Quota errors retain local history in memory.
- Production DevTools passed at 360 × 640. The 512-session rerun finished. [Signed build](https://github.com/xariib/Wyrdholt/actions/runs/52243383709) produced [0.17.41 (80)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.41-80), SHA-256 `317a1c125511a25fec4088fe8d3b6777639ba932fa0b5a4b7721dcdfeb205373`. The downloaded candidate and stable 0.17.37 (76) matched their checksums and signing certificates. Automatic publication is off. Physical and human gates remain open.

- Hosted Android upgrade passed. GitHub installed candidate 80 over stable 76 through the updater and reopened the same disposable character. The owner was asked to verify the physical installation with Play Protect enabled.

## 18.2 · feature/18-2-first-visit

- Independent Active and Alternate selectors. Class creation, swapping and reload passed on 320/360/390/412 px with insets. Local test authority cloud restore and class checks passed.
- [First-session observations](../playtests/FIRST_SESSION_DA.md) now include milestone times. All 128 baseline summary fields matched after introducing caching and parallel simulation. No balance or economy change.
- Tested first level, gear, Rift, boss and simultaneous Rare reward, no repeated notices during Farm, and direct actions after 72 seconds to 26 hours away. The cap remained 24 hours. Web Audio event tests and mute persistence passed. Human onboarding and physical listening have not been tested.
- Passed 1,986 tests, typecheck, purity, art, QA and production builds, save and first-steps checks, production DevTools (Canvas2D readback warning) and the updater bridge.
- [Hosted upgrade](https://github.com/xariib/Wyrdholt/actions/runs/52244968646) passed from stable 76 to [0.17.42 (81)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.42-81). The downloaded APK matched SHA-256 `46566d66811ed878fd1a80979c11a8eed4e12cb245f0fd2a5d63dc1d01e90325` and the stable signer. The physical gate remains open.

## 18.3 · feature/18-3-training-grounds

- Gear and eligible defeats open Training Grounds. A full-HP snapshot previews queued changes, a single replacement or a saved build. Selections stay fixed until refresh. Regular Adventure continues separately.
- Trials use the existing sparring encounter and replay machinery. The first seed matches sparring. Later pairs share one derived combat seed. The worker keeps measurements and at most one replay per side. The representative pair favors majority outcomes and then proximity to the medians. Effect counts total all activations.
- Unit tests cover denied targets, identical seeds under reversed selection, medians, unchanged future offline and daily outcomes, cancellation and ownership changes. Combined enemy HP allows comparisons between losses.
- Six disposable Chromium 159 contexts passed `node --import tsx tools/visual/training-grounds-check.mjs` on a QA build, including exact metrics, 320/360/390/412 with insets, snapshots, cancel after a single trial, both replay weapons, Back, a real loss, Farm and a queued build across reload. A lingering Farm message initially overlapped the actions. The frozen-clock regression now passes. Save integration, C3, first steps, sets/loadouts, builds and the 90-capture mobile review passed.
- Isolated stress probe on Chrome 159, 360 × 640, 6× CPU slowdown, 5,000 gear copies and 100 paired Mage trials. Worker and sliced fallback results matched. Maximum observed frame gap was 26 ms with a worker, 88 ms without. This is a desktop diagnostic. No physical frame timing or human testing yet.
- 2,006 tests passed. Typecheck, purity, art checks, QA and production builds, WebView 97 compatibility, DevTools (Canvas2D readback warning), the updater bridge and all 39 golden replays on four engines passed. No simulation balance or save changes.
- [Signed build](https://github.com/xariib/Wyrdholt/actions/runs/52247801522) produced [0.17.43 (82)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.43-82). Downloaded SHA-256 `bb755809d04500b0d73e6a2f6701a37f67200c98f14550eec64c9a5223043f7c` matched both the release file and the API digest. Same signer as stable 76, which still matches `d83de330e78f2c9e979c927a3d87f232fe75a9ce8b940272e7eb08ffa393ec36`. Physical test requested for candidate 82.

- [Hosted Android 35](https://github.com/xariib/Wyrdholt/actions/runs/52247801522/job/161574073676) installed 82 over 76 through the in-game updater and reopened the same disposable character. Stable publication was skipped.

## 18.4 · feature/18-4-pace

- Study code `79fb282`. Game rules are unchanged. The Mage 17 historical 953.5-hour wait is a reference, not a current measurement. The old collection model can change class, reset stats and continue after level 40.
- Run `node tools/sim/pace-report.mjs --progress` and inspect ignored `artifacts/18-4-matrix.log` and the per-case logs. If inactive, run `node tools/sim/pace-matrix.mjs --jobs 3 --days 400`. Do not launch another copy during a run. Node 24, below-normal priority, checkpoints every 10 visits. A changed input fingerprint invalidates cached runs. Never commit checkpoints. If a day cap is reached, increase the day limit and resume.
- Synthetic profiles start November 28 2026 at 19:00 UTC. Seeds 17 and 29 per class and schedule. First visit 30 minutes. Short gives 5 minutes daily at 08:00, long adds 30 minutes at 19:00. Respect 24-hour offline cap and actual settlement. Decisions use the first path, Attack then Health then Armor, owned gear, Forge and salvage, unlocked challenges and manual Push. No class switching. Observations are visible at return or the next 30-second foreground check. Visit-level choices are grouped at departure.
- At levels 35–39 compare an optional practice prompt on a quiet visit after seven days against exactly the same campaign. Swap one already unlocked fork on copies and measure 100 paired fights. No automatic application or payout. A changed measurement is evidence of a difference, not human engagement. Repeated actions, automatic rewards and identical comparisons do not shorten reported decision gaps.
- Pilot Mage 17 short, four days. A restart from day two and an uninterrupted run produced identical JSON through 79,772 fights. Report fixture tests pass with `node --test tools/sim/pace-report.test.mjs`.
- All 16 runs reached 40. [Pacing report](../reports/PACE_TO_40.md) includes 30,668,328 fights, 126 practice batches and eight matched gear tests. The 35→38 gap ranged from 30.46 to 41 days. The stricter weekly option shortened the longest wait for only five runs. No XP or economy change recommended.
- A missing final report previously led to one extra visit on resume after 40. Reproduced and fixed this edge case. Five checks passed with `node --import tsx --test tools/sim/pace-report.test.mjs tools/sim/pace-resume.test.mjs`. None of the 16 runs had been interrupted. Next action is the approved 19.1 Elder Root test on a fresh scoped branch.

## 19.1 · Owner decision, 2026-12-28

The owner approved an Elder Root experiment and integration conditional on a viable solo path for all four classes. The existing Sproutling telegraphs for two seconds before healing the living boss at 6, 12 and 18 seconds. At most 2% of maximum boss HP per pulse, at most 6% total. Area damage can eliminate the support, focused damage can end the fight early. Keep rewards, XP and the player save format unchanged. This decision covers Elder Root only. Start implementation after 18.4.

### 19.1a · feature/19-1-elder-root

- Selected 1% per pulse, 3% maximum, after testing 1%, 1.5% and 2%. At level 7, Mastery 4 the Ironbound clear counts were 64 without healing, then 57, 38 and 18 respectively. Each class at level 8, Mastery 5 cleared all 64 seeds with three earned milestone items. [Scenario data](../reports/ELDER_ROOT.md).
- Content 0.27, encounter rules 0.4.2. Previous 0.26 hashes and active fights are pinned. The catalog migration only advances the marker. Server-first rollout, no new save schema or database migration.
- Final first-session cohort passed with 128/128 next-visit clears after training and 122/128 with only gear. Reviewed a disposable 0.26 client against the current Worker and an in-memory database for old sync, mixed pending steps, in-flight upgrade, stale downgrade refusal and both season hash families.
- [Realms](https://wyrdholt-realms.xarib.chatgpt.site) Site version 13 deployed at source `7fc83fc`. Only the Worker changed. Public events, guilds and leaderboard returned HTTP 200 with Android CORS, with the expected events hash `b398a70bfec7b14f333e2c60008bdec89d8a27111531621de1a270239159c004`. No gameplay on production.
- Stage 19 preparation, skippable intro, Pixi channel and fall, original sounds, timed warning, cache credit, loss tips and practice playback. Disposable Chromium at 320/360/390/412 with safe insets passed `tools/visual/elder-root-check.mjs`, including reduced motion and a saved legacy fight. Verified milestones, no repeat celebration on Farm, the two-device cloud check and the simulated updater bridge.
- Typecheck, purity, art, 2,049 tests, four-engine parity including 39 golden replays, class-unique and Elder Root digests, and 216 historical plus 216 current Forge vectors passed. Forge’s old golden includes the full 0.23 save, now checked against its own archived catalog. No golden regeneration. The last replay frame clears stale enemy advice, with 31 focused tests rerun. See ignored `artifacts/19-root-*`. Earlier `19-1-*` logs use the 2% experiment.
- [Hosted Android 35](https://github.com/xariib/Wyrdholt/actions/runs/52261304101/job/161618079400) installed [0.17.48 (87)](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.48-87) through the updater over stable 76 with the same disposable character after reopening. Public download SHA-256 `36d1ea897cb706d01d805afdff697217c87ae6b1c3c98a2c486b674f55f735c5` matched both the checksum file and GitHub digest. The stable APK still matched its checksum and both certificates matched. Publication skipped. Awaiting a physical install with Play Protect enabled. No human playtest or physical listening test yet.
- Continue 19.1b Hollow Matron on `feature/19-1-boss-phases`, followed by Caldera Drake, Ashen King and Bell Keeper. Balance decision requested for the remaining bosses. Until confirmed, restrict those balance changes to isolated tests.

### 19.1b–d · isolated balance proposals

- [Hollow Matron](../reports/HOLLOW_MATRON.md) compares 1,792 identical starting points under three rulesets. Recommend variant B. Existing second Brood hatches at 6 s, weave starts at or below 40% HP after hatch with a two-second warning. A single shield worth 4% max HP can break from damage or losing both Brood. Forked Bow prevented it on 64/64 level 18 runs. At level 16 Red Blade with 11 Attack and 5 Health went from 54 to 49 clears.
- [Caldera Drake](../reports/CALDERA_DRAKE.md) compares four eruption strengths. Recommend 25% of a nominal strike two seconds after crossing half HP once, subject to defenses. The fully allocated comparison retained all 2,048 outcomes. In low-Health Mage cases this lost 21 wins, against 75 at full strength. Late Adder Fang rematches can finish the boss during the warning.
- [Ashen King](../reports/ASHEN_KING.md) compares 1,792 pairs of ladders. Recommend normal above two thirds HP, 80% interval and damage below that, then normal tempo and 110% damage taken in the last third. One additional Mage win in 8,832 paired fights. Keep the existing Crown and endless rules beyond tier 5.
- These three prototypes use separate patches in `tools/sim/*-study/` applied only to scratch copies of commit `2eb3e6e`. Reproduction commands and tested limits are in each report. No new balance approval recorded. The next independent deliverable is the existing Bell Keeper curse, with its locked reward, warning and timed combat presentation. Keep 0.27 active until a decision is recorded.
