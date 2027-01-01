# Wyrdholt development roadmap

The milestone order comes from the original `docs/ROADMAP.md` in the Wyrdholt Mobile source archive. The integrated test build is on `feature/roadmap-c5-c9`, based on `main` in [xariib/Wyrdholt](https://github.com/xariib/Wyrdholt). Update the Android playtest from **Menu → App updates**. [Latest release notes](https://github.com/xariib/Wyrdholt/releases/latest)

| Milestone | Scope | Status |
| --- | --- | --- |
| A | Deterministic combat, replay and cross-engine parity | Delivered |
| B | Mobile shell, saves, lifecycle and offline simulation | Delivered |
| Village | Beacons replace Training Grounds | Nine regions and three story lines per region. Physical readability and human playtests remain open. |
| C1 | Adventure zones, pacing, Push and Farm, offline progression and manual zone entry | Implemented. Human pacing retest open. |
| C2 | Four solo-capable classes, Mastery and Mage Ward | Implemented. Four-class human validation open. |
| C3 | Named gear effects, Forge, inventory review, locks and salvage | Implemented. Human economy and usability validation open. |
| C4 | Ashen King ladder, Artifact milestones, boss telemetry and challenge UX | Implemented. Signed candidate passed emulator upgrade testing. Physical-device and human balance checks open. |
| C5 | Promotion trials, finite seasons, Season Rules, Relics and seasonal rollover | Four promotion paths and two scheduled six-week seasons in the app. [Gameplay rules](design/C5_LONG_TERM.md) |
| C6 | Account and profile boundaries, authoritative commands, server replay validation and leaderboard submissions | Account-bound commands and a transactional journal in the local authority service. |
| C7 | Asynchronous three-character dungeons, versioned snapshots and friend or guild borrowing | Briar Vault supports consenting friends and guildmates with three individually simulated builds. |
| C8 | Guild membership, shared resources, projects and multi-phase raids | The Expedition Table opens the live Cinder Breach lobby. The separate Bellwarden expedition supports solo and asynchronous clans on Realms 22 and the local test world. Human pacing and phone checks remain open. |
| C9 | Seasonal content loading, event definitions, remote configuration, reward tracks and leaderboards | The authority loads a versioned rotation manifest and serves events, season reward tracks and validated standings. |

## Milestone gates

Run typecheck, core purity, unit tests, cross-engine parity and relevant browser smoke tests. Update gameplay contracts, prepare browser and Android test builds, and record balance and UX risks. Human playtesting follows the integrated roadmap build. Record browser, emulator, physical-device and human results separately.

The [Android Ashen King playtest](design/C4_SOLO_BOSSES.md#android-playtest) and [earlier human checks](playtests/C3_OBSERVATIONS_DA.md) are queued for that playtest. Online play is available against the [local authority service](technical/ONLINE_AUTHORITY.md).

## Integrated test candidate

The `0.4.0-roadmap.1` Android APK was built from `666e0f3` with version code 4 and the existing Wyrdholt release certificate. On the Android 15 emulator it installed over the C4 candidate, retained the test character and active class, and opened the new Challenges screen. The browser build passed the save, gear, promotion, season rollover and online dungeon flows. Authority tests covered SQLite restart, dungeon retries, raid rewards and leaderboard validation. All 1,537 tests passed. Node, Chromium and WebKit matched all 31 golden cases, including all 29 prior hashes.

Physical-device checks, human playtesting and public hosting for the online authority remain pending.

## Design boundaries

Keep one persistent character, with automatic combat and manual entry into new content. Preserve rewards earned before a failed Push. Game outcomes belong in the deterministic game core, with versioned content and replayable rules. React presents state and submits commands. PixiJS renders combat.

Only the Season Relic resets. The permanent character, classes, inventory and progression persist. [C5 rules](design/C5_LONG_TERM.md)
