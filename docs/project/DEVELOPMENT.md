# Wyrdholt 0.18–0.22

Resume at the first open row after fetching main and inspecting local changes, commits and the current implementation. [Original commission](../design/WYRDHOLT_BRIEF_DA.md) contains the detailed acceptance criteria and feature lists. Use a scoped branch per playable delivery. Update this log at each checkpoint.

| ID | Depends on | Status | Exit check |
|---|---|---|---|
| 18.1 | 41918c6 | Browser verified, release pending | Lose, keep rewards, train, retry and see the difference, including queued choices, legacy history, reload and offline. No balance change. |
| 18.2 | 18.1 | Open | Clear class roles, early milestones, actionable return, four-class first-session study and human observations where available. |
| 18.3 | 18.2 | Open | Training Grounds from Gear and losses, pinned single and 100 paired trials, inspect, cancel and apply with no trial side effects. |
| 18.4 | 18.3 | Open | Measure all classes to 40 across schedules, compare choices, waiting, damage and economy before tuning. |
| 19.1 | 18.4 | Open | Elder Root first, then four bosses with tells, counters, rewards, boundary and offline tests. |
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
- Next action is to finish the 512-session rerun and production profile, then track the signed candidate and upgrade result. Physical and human gates remain open. Continue with 18.2 while release validation is pending.
