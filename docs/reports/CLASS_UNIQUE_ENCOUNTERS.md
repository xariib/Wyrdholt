# Class-specific Unique Zone Encounter implementation

The current catalog has 200 active rewards across 20 zone and class pools. Each pool contains two weapons, one headpiece, two chests, two gloves, one pair of boots and two rings. The catalog lists every stable ID, slot, stat, trigger and build role. [Complete item catalog](CLASS_UNIQUE_ITEM_CATALOG.md)

## Audit of the previous system

The implementation starts from `origin/main` at `b051758`. At that revision, Adventure had five independent enemies with shared six-item reward pools, preceded by compatible two- and four-item catalogs. The encounter clock already rolls once per cumulative minute of completed, victorious non-boss combat, pauses the current run, and automatically enters combat after a five-minute warning. The combat scheduler gives escape precedence at the 90-second deadline. Separate seed labels drive appearance, combat and gear. The original delivery path reserves the item and inventory ID before combat and writes its lock and receipt during victory settlement.

The audit traced Adventure, cooldowns and statuses, class mastery and skills, equipment commands, automatic reconciliation, saved loadouts, Gear comparison, inventory ownership, salvage and Forge, codec recovery, active replay snapshots, online authority and the offline worker. The original reward selection ran after the ordinary fight applied its pending class switch. The new reservation runs after stage rewards and before that switch, so the class that earned the qualifying fight supplies the reward and combat build.

## Implementation and compatibility

- The live catalog keys each reward pool by zone and class. A zone’s current shared list is empty. The pinned archives retain their original ordering, rarity IDs and mechanics. Validation checks the playable zone and class roster, slot counts, source assignments, highest ordinary rarity, IDs, names, trait IDs and class technique references.
- The appearance probability is 1% per 60 seconds of qualifying combat. The gear stream draws a single unbiased index from the locked class pool. Discovery, current ownership, duplicate history, elapsed farming time and defeat counts are outside selection. No pity, duplicate protection, exchange or missing-item guarantees were added.
- The reservation contains the occurrence, source zone and enemy, selected item, reserved instance, locked class, reward algorithm version and content version. Restored state validates the reservation against its archived catalog and deterministic draw. The authority publishes timers and settled results. The selected ID stays out of player-facing preparation and combat responses.
- Preparation allows equipment and skill edits for the locked class. A previously queued class switch waits for settlement. New switch commands are refused while the occurrence is open. Manual equip, application of queued items, loadouts, automatic reconciliation, stat resolution, equipped art and Gear comparisons all use the catalog or instance class restriction.
- Legacy inventory copies keep their IDs, rarity, stats, traits, locks and ownership. Historical ownership did not save acquisition class, so migration binds those copies to the effective active class. A legacy encounter still in progress supplies its recorded combat class when the reward is delivered. The binding lives on the ownership record and is persisted by the compact save codec. The original combat records, timers, reward draws and reserved IDs survive. Archived catalogs also retain server-side live rotations for replay.
- Ordinary loot, caches, milestone choices, Forge output and developer grants exclude encounter equipment. A locked copy must be explicitly unlocked before ordinary consumption. Forge’s last-effect check distinguishes legacy copies bound to different classes. Collection progress counts discoveries even if all copies are later consumed.
- Foreground and offline advancement share the same scheduler, combat, delivery, locks and discovery code. The offline limit remains 24 simulated hours. The offline summary names earned pieces with rarity and class. Bestiary previews all class pools with their own discovery totals, and the 200 icons use fitted Wyrdholt silhouettes with regional palettes and inlays.

## Exact and seeded collection results

The expected number of victories is the sum of ten geometric waiting times, `10 × H(10)`. A BigInt recurrence for the number of ordered histories with each discovery count matched an independent inclusion-exclusion calculation for victories 0–150 in both pools. Two sets of 100,000 seeded collections used the production reward selector.

| Model | Exact mean victories | Simulated mean and 95% CI | Median | P90 | P95 | P99 | Max observed |
|---|---:|---|---:|---:|---:|---:|---:|
| Previous six items | 14.70000 | 14.70933 [14.67063, 14.74803] | 13 | 23 | 27 | 36 | 75 |
| Current ten items | 29.28968 | 29.33256 [29.26307, 29.40205] | 27 | 44 | 51 | 66 | 120 |

The exact and simulated quantiles agree. Mean expected duplicates rise from 8.70000 to 19.28968. Observed means were 8.70933 and 19.33256. Duplicates represented 59.21% and 65.91% of all pre-completion draws, respectively, and adjacent repeats represented 16.67% and 10.01%. The observed streak maxima were ten and seven. A separate lifecycle test supplied twelve consecutive identical valid gear draws and verified twelve independently reserved, locked copies and twelve discovery credits. A ten-item collection has no finite completion bound.

| Draw index | Six-item share | Ten-item share |
|---:|---:|---:|
| 1 | 16.6691% | 9.9880% |
| 2 | 16.6885% | 10.0055% |
| 3 | 16.6508% | 10.0037% |
| 4 | 16.6521% | 10.0326% |
| 5 | 16.6638% | 10.0260% |
| 6 | 16.6756% | 9.9626% |
| 7 | — | 9.9894% |
| 8 | — | 9.9889% |
| 9 | — | 9.9868% |
| 10 | — | 10.0164% |

The ten first-draw shares from independent seeds ranged from 9.908% to 10.111%. Their binomial standard error at a true 10% draw rate is 0.095 percentage points. All shares were within the prespecified 4.5-standard-error tolerance. Each of the ten theoretical shares is 10%.

### Reference farming assumptions

At 0.44 appearances per hour, expected hours per pool are the exact mean victories divided by appearances per hour and the victory rate. At 50% victories, the ten-item pool takes 58.58 appearances and 133.13 hours on average. Five pools for one class take 665.67 hours. All twenty take 2,662.70 hours under the same assumptions.

| Victory rate | Successful encounters per hour | Previous six-item hours | Current ten-item hours |
|---|---:|---:|---:|
| 100% | 0.440 | 33.41 | 66.57 |
| 80% | 0.352 | 41.76 | 83.21 |
| 50% | 0.220 | 66.82 | 133.13 |
| 25% | 0.110 | 133.64 | 266.27 |

These assumptions describe a reference model. Actual appearances depend on the share of an hour spent in qualifying combat and actual win rates depend on build and progression.

## Measured zone and class results

The ordinary-gear references used level/mastery pairs 10/7, 20/15, 30/20, 35/23 and 40/25 in zone order. Each fixture spent level-earned skill and stat points. It used the corresponding Rare, Epic or Legendary ordinary gear without Rift Arts. The paired comparison ran 32 combat seeds per class and zone. The farm used twelve two-hour sessions per class and zone, with the same seed set across fixtures. The expected rate uses measured qualifying combat credit and the fixed 1% roll. Win rate uses resolved sightings. A warning still developing at the end of a session counts as an appearance and stays outside the win-rate denominator.

| Zone | Class | Appearance count / 24h | Observed per hour | Expected per hour from credit | Resolved wins | Estimated hours per pool |
|---|---|---:|---:|---:|---:|---:|
| Greenfields | Monk | 5 | 0.208 | 0.352 | 4/4 | 83.1 |
| Greenfields | Mage | 5 | 0.208 | 0.374 | 5/5 | 78.4 |
| Greenfields | Warrior | 5 | 0.208 | 0.363 | 5/5 | 80.7 |
| Greenfields | Ranger | 5 | 0.208 | 0.349 | 4/4 | 83.9 |
| Darkwood | Monk | 7 | 0.292 | 0.399 | 6/6 | 73.4 |
| Darkwood | Mage | 7 | 0.292 | 0.395 | 6/6 | 74.1 |
| Darkwood | Warrior | 7 | 0.292 | 0.406 | 6/6 | 72.1 |
| Darkwood | Ranger | 7 | 0.292 | 0.390 | 5/5 | 75.2 |
| Ashen Mountains | Monk | 7 | 0.292 | 0.403 | 6/6 | 72.7 |
| Ashen Mountains | Mage | 7 | 0.292 | 0.392 | 5/5 | 74.8 |
| Ashen Mountains | Warrior | 7 | 0.292 | 0.418 | 7/7 | 70.1 |
| Ashen Mountains | Ranger | 6 | 0.250 | 0.381 | 5/5 | 76.8 |
| Wisp Fen | Monk | 8 | 0.333 | 0.423 | 7/7 | 69.3 |
| Wisp Fen | Mage | 8 | 0.333 | 0.425 | 7/7 | 68.9 |
| Wisp Fen | Warrior | 8 | 0.333 | 0.438 | 7/7 | 66.9 |
| Wisp Fen | Ranger | 8 | 0.333 | 0.424 | 7/7 | 69.2 |
| Cinder Spire | Monk | 8 | 0.333 | 0.426 | 7/7 | 68.8 |
| Cinder Spire | Mage | 8 | 0.333 | 0.422 | 7/7 | 69.5 |
| Cinder Spire | Warrior | 9 | 0.375 | 0.441 | 7/7 | 66.4 |
| Cinder Spire | Ranger | 8 | 0.333 | 0.424 | 7/7 | 69.1 |

The five-pool totals under these trained fixture assumptions are Monk 367.3h, Mage 365.7h, Warrior 356.2h, Ranger 374.2h. These are point estimates with few resolved sightings per row and correlated appearance samples. The observed per-hour column gives the actual finite sample. Earlier or undergeared players can win far less often.

Summing the four classes within each region gives Greenfields 326.1h, Darkwood 294.8h, Ashen Mountains 294.4h, Wisp Fen 274.3h and Cinder Spire 273.8h.

| Zone | Class | Ordinary boss median | Unique median | Unique wins / 32 | Incoming pressure ratio |
|---|---|---:|---:|---:|---:|
| Greenfields | Monk | 10.4s | 14.5s | 32 | 1.90× |
| Greenfields | Mage | 9.3s | 14.2s | 32 | 2.00× |
| Greenfields | Warrior | 10.1s | 15.6s | 32 | 1.93× |
| Greenfields | Ranger | 9.7s | 16.9s | 32 | 2.53× |
| Darkwood | Monk | 18.0s | 27.4s | 32 | 1.93× |
| Darkwood | Mage | 17.1s | 30.1s | 32 | 2.01× |
| Darkwood | Warrior | 17.7s | 29.5s | 32 | 1.98× |
| Darkwood | Ranger | 17.2s | 33.1s | 32 | 2.63× |
| Ashen Mountains | Monk | 21.8s | 33.0s | 32 | 1.96× |
| Ashen Mountains | Mage | 24.5s | 36.9s | 32 | 2.02× |
| Ashen Mountains | Warrior | 27.5s | 40.8s | 32 | 1.97× |
| Ashen Mountains | Ranger | 25.7s | 38.3s | 32 | 2.00× |
| Wisp Fen | Monk | 27.2s | 44.1s | 32 | 1.84× |
| Wisp Fen | Mage | 25.7s | 51.0s | 32 | 2.11× |
| Wisp Fen | Warrior | 34.8s | 58.3s | 32 | 1.89× |
| Wisp Fen | Ranger | 26.7s | 57.3s | 32 | 2.82× |
| Cinder Spire | Monk | 44.7s | 68.6s | 32 | 1.91× |
| Cinder Spire | Mage | 43.1s | 73.2s | 32 | 2.02× |
| Cinder Spire | Warrior | 56.5s | 87.3s | 31 | 1.98× |
| Cinder Spire | Ranger | 42.7s | 84.4s | 32 | 2.22× |

All 640 ordinary bosses fell. The heroes won 639 of 640 unique trials. The remaining Cinder Spire Warrior attempt exhausted its timer.

The zone median incoming pressure, including ward absorption, was 1.96×, 1.99×, 1.98×, 2.00× and 2.00×. With points unspent, the level-9 Common and Uncommon Monk fixtures won 32/32 ordinary Greenfields bosses and 0/32 and 15/32 Harvest Harts respectively. The level-36 Legendary Monk won 32/32 Cinder Spire bosses and 0/32 Bell Keepers.

## Equipment performance

The equipment pass exercised every new piece as a single swap, all sixteen six-slot combinations within each class and zone, a wardrobe mix and a cross-zone mix. Including ordinary reference builds, it evaluated 580 builds and 9,860 ordinary-pack, boss and unique fights. The clear-time figures below are medians across eight wins. Outfits that won fewer than eight trials are excluded from the speed and survivability rankings.

| Zone | Class | Ordinary baseline | Fastest all-unique outfit | Highest median HP remaining among all-unique builds that won 8/8 | Fastest single swap |
|---|---|---:|---:|---:|---|
| Greenfields | Monk | 15.01s | 15.57s | 86.7% | Strawrunner Jerkin · 13.23s |
| Greenfields | Mage | 14.32s | 14.88s | 100.0% | Lamplit Husk Mantle · 13.53s |
| Greenfields | Warrior | 15.95s | 18.38s | 88.9% | Flaxsteel Jack · 15.12s |
| Greenfields | Ranger | 17.24s | 19.62s | 72.3% | Vetchseed Ring · 15.94s |
| Darkwood | Monk | 27.45s | 22.49s | 99.9% | Spindle Dancer's Sash · 24.51s |
| Darkwood | Mage | 30.13s | 26.28s | 77.7% | Mothflame Mantle · 27.43s |
| Darkwood | Warrior | 29.23s | 28.33s | 97.5% | Spindletooth Saber · 27.29s |
| Darkwood | Ranger | 33.08s | 35.40s | 65.2% | Shadethorn Recurve · 32.66s |
| Ashen Mountains | Monk | 32.88s | 34.80s | 72.4% | Lavastreak Mantle · 29.61s |
| Ashen Mountains | Mage | 36.93s | 45.28s | 100.0% | Crucible Drapery · 34.12s |
| Ashen Mountains | Warrior | 40.19s | 46.12s | 37.1% | Lavacut Seal · 38.58s |
| Ashen Mountains | Ranger | 38.18s | 44.25s | 41.0% | Obsidian Trail Jack · 35.68s |
| Wisp Fen | Monk | 43.86s | 55.36s | 100.0% | Stillpool Band · 41.35s |
| Wisp Fen | Mage | 51.01s | 64.80s | 100.0% | Drowned Mirror Mantle · 47.26s |
| Wisp Fen | Warrior | 58.01s | 71.41s | 98.4% | Mosschain Hauberk · 53.00s |
| Wisp Fen | Ranger | 57.06s | 78.48s | 90.8% | Siltglass Jack · 53.94s |
| Cinder Spire | Monk | 68.74s | 64.24s | 62.2% | Brass Overture Band · 59.92s |
| Cinder Spire | Mage | 72.43s | 73.48s | 100.0% | Cracked Bell Mantle · 68.18s |
| Cinder Spire | Warrior | 87.00s | 84.48s | 9.9% | Shattered Peal Hauberk · 76.34s |
| Cinder Spire | Ranger | 84.12s | 80.37s | 97.7% | Vesperstalk Jack · 67.77s |

The initial builds sacrificed too much ordinary armor and cadence across six slots. Tuning raised glove and boot cadence and restored a portion of armor and health to head and chest pieces. The Bell Keeper tests also justified targeted changes to sustained Warrior Bleed and Ranger cadence. Ward and armor contributions still use the existing bounded mechanics. Full unique builds win in every tested class and zone, while a selected unique mixed with ordinary gear often achieved a faster clear or higher remaining health. Cinder Spire remains a tight damage check for defensive Warrior combinations. No enemy tuning changed.

## Combat and economy audit

The static loadout bounds cover 250,000 possible all-unique class outfits per class when mixing zones. For delay stacking, the maximum cooldown-normalized delay from any six legal pieces, including ordinary, archived and wardrobe gear, is 0.351, 0.298, 0.285 and 0.341 seconds per second for Monk, Mage, Warrior and Ranger. Simulated fights checked the scheduler attack floor, valid HP, finite proc counts and bounded ward. Ward is a shared pool with a cap. Raw Armor contributes to extra hits only up to the item’s cap. Criticals, opening hits, extra strikes, echo, retaliation and damaging ticks reuse the existing event engine. They have finite cadence and cooldowns, and secondary strikes and ticks cannot recursively advance basic attack triggers.

Bleed, Burn and Poison keep separate status ownership. Expending ward reduces protection. Early Poison bursts trade stack uptime and can replace a later class Venom Burst in the same fight. Status cleansing and control are situational advantages against hostile status or difficult attack cadence. During this audit, the new loadout combinations exposed no infinite attack, healing or ward loop and no permanent invulnerability, cross-class stat leak, reward duplication or reroll through ordinary commands. Performance simulations cover the named sample matrix. The static bounds cover the larger loadout space.

## Verification and release status

- Automated checks cover all 20 class and zone reward paths, offline and foreground equivalence, a full 24-hour catch-up with multiple independent occurrences, class and loadout restrictions, ownership-independent selection, twelve repeated rewards, the exact escape boundary, versioned saves, pre-upgrade active fights and atomic, retry-safe delivery. Type checking, core purity, art validation and all 1,888 Vitest tests passed. Node, Bun, Chromium and WebKit matched all 38 archived hashes plus a new digest covering the current catalog’s 20 replay and offline cases.
- Browser verification covered a 360 × 740 viewport and the 390 × 844 online-authority flow. It decoded 200 distinct fitted item illustrations and checked all class and zone combinations, individual item traits and odds, short and full preparation windows, gear and skill edits, native browser save/reload behavior, class inventory filtering, collection progress, a simulated offline return and server settlement. The built-app IndexedDB, Web Locks, worker and C3 gear-economy integration checks passed.
- The broader legacy smoke runner still reports four failures. All four reproduced on a clean `b051758` build: the Gear screen intercepts a touch in `ui-smoke`, the class-card expectations in `classes-check` are stale, and `overlay-check` and `strict-csp-check` wait for obsolete benchmark text. Zone, offline mastery and renderer-independence smoke checks passed on the feature branch. The separate historical `sim:classes` script stops on builds missing from its reference table on both revisions. The expanded encounter simulation covers all five zones and four classes.
- The production and QA web builds passed, including Chrome/WebView 97 compatibility. Android `assembleDebug` passed with JDK 21, API 36 and a temporary machine-local override selecting installed Build Tools 36.0.0. The ordinary local invocation requested Build Tools 35.0.0, which was absent. The native verification was a debug build. Physical Android play and human balance playtesting remain unverified.
- The production dependency audit found zero vulnerabilities. The full audit found the same 12 development-dependency advisories on `main` and this branch (7 moderate, 4 high, 1 critical). The lockfile and security checks retain their baseline settings.

The branch is `codex/class-unique-encounters`, based on `b051758`. Delivery is a local commit with no pull request or release.

### Reproduce the encounter checks

- `npm run verify`
- `npm run build:web:qa` and `npm run test:save:web`
- `node --import tsx tools/visual/unique-encounters.mjs`
- `node --import tsx tools/sim/unique-collections.mjs`
- `node --import tsx tools/sim/unique-zones.mjs`

### Files in the implementation

- [`README.md`](../../README.md)
- [`apps/mobile/src/art/gearSkins.ts`](../../apps/mobile/src/art/gearSkins.ts)
- [`apps/mobile/src/art/refinedPixelArt.ts`](../../apps/mobile/src/art/refinedPixelArt.ts)
- [`apps/mobile/src/ui/components/UniqueEncounter.tsx`](../../apps/mobile/src/ui/components/UniqueEncounter.tsx)
- [`apps/mobile/src/ui/gearModel.ts`](../../apps/mobile/src/ui/gearModel.ts)
- [`apps/mobile/src/ui/inventoryModel.ts`](../../apps/mobile/src/ui/inventoryModel.ts)
- [`apps/mobile/src/ui/overlays/Overlays.tsx`](../../apps/mobile/src/ui/overlays/Overlays.tsx)
- [`apps/mobile/src/ui/screens/Adventure.tsx`](../../apps/mobile/src/ui/screens/Adventure.tsx)
- [`apps/mobile/src/ui/screens/Character.tsx`](../../apps/mobile/src/ui/screens/Character.tsx)
- [`apps/mobile/src/ui/screens/Encyclopedia.tsx`](../../apps/mobile/src/ui/screens/Encyclopedia.tsx)
- [`apps/mobile/src/ui/screens/Gear.tsx`](../../apps/mobile/src/ui/screens/Gear.tsx)
- [`apps/mobile/src/ui/screens/Online.tsx`](../../apps/mobile/src/ui/screens/Online.tsx)
- [`apps/mobile/src/ui/screens/UniqueEncounter.tsx`](../../apps/mobile/src/ui/screens/UniqueEncounter.tsx)
- [`apps/server/src/authority/profiles.ts`](../../apps/server/src/authority/profiles.ts)
- [`apps/server/src/live/config.ts`](../../apps/server/src/live/config.ts)
- [`apps/server/test/authority.test.ts`](../../apps/server/test/authority.test.ts)
- [`docs/design/GEAR_BUILD_OPTIONS.md`](../../docs/design/GEAR_BUILD_OPTIONS.md)
- [`docs/design/UNIQUE_ZONE_ENCOUNTERS.md`](../../docs/design/UNIQUE_ZONE_ENCOUNTERS.md)
- [`docs/reports/CLASS_UNIQUE_ENCOUNTERS.md`](../../docs/reports/CLASS_UNIQUE_ENCOUNTERS.md)
- [`docs/reports/CLASS_UNIQUE_ITEM_CATALOG.md`](../../docs/reports/CLASS_UNIQUE_ITEM_CATALOG.md)
- [`docs/technical/ITEMS_CLASSES_CONTENT.md`](../../docs/technical/ITEMS_CLASSES_CONTENT.md)
- [`packages/game-content/src/index.ts`](../../packages/game-content/src/index.ts)
- [`packages/game-content/src/uniqueClassGear.ts`](../../packages/game-content/src/uniqueClassGear.ts)
- [`packages/game-content/src/uniqueClassRecipes.ts`](../../packages/game-content/src/uniqueClassRecipes.ts)
- [`packages/game-content/src/uniqueTraits.ts`](../../packages/game-content/src/uniqueTraits.ts)
- [`packages/game-core/src/adventure/run.ts`](../../packages/game-core/src/adventure/run.ts)
- [`packages/game-core/src/adventure/unique.ts`](../../packages/game-core/src/adventure/unique.ts)
- [`packages/game-core/src/character/stats.ts`](../../packages/game-core/src/character/stats.ts)
- [`packages/game-core/src/commands/commands.ts`](../../packages/game-core/src/commands/commands.ts)
- [`packages/game-core/src/content/index.ts`](../../packages/game-core/src/content/index.ts)
- [`packages/game-core/src/content/kits.ts`](../../packages/game-core/src/content/kits.ts)
- [`packages/game-core/src/items/bulkForge.ts`](../../packages/game-core/src/items/bulkForge.ts)
- [`packages/game-core/src/items/forge.ts`](../../packages/game-core/src/items/forge.ts)
- [`packages/game-core/src/items/inventory.ts`](../../packages/game-core/src/items/inventory.ts)
- [`packages/game-core/src/profile/types.ts`](../../packages/game-core/src/profile/types.ts)
- [`packages/game-core/src/replay/party.ts`](../../packages/game-core/src/replay/party.ts)
- [`packages/game-core/src/save/codec.ts`](../../packages/game-core/src/save/codec.ts)
- [`packages/game-core/src/save/uniqueEncounter.ts`](../../packages/game-core/src/save/uniqueEncounter.ts)
- [`packages/game-core/src/selftest/fixtures.ts`](../../packages/game-core/src/selftest/fixtures.ts)
- [`packages/game-core/test/build-progression.test.ts`](../../packages/game-core/test/build-progression.test.ts)
- [`packages/game-core/test/class-unique-encounters.test.ts`](../../packages/game-core/test/class-unique-encounters.test.ts)
- [`packages/game-core/test/class-wardrobes.test.ts`](../../packages/game-core/test/class-wardrobes.test.ts)
- [`packages/game-core/test/unique-encounter-combat.test.ts`](../../packages/game-core/test/unique-encounter-combat.test.ts)
- [`packages/game-core/test/unique-encounter-lifecycle.test.ts`](../../packages/game-core/test/unique-encounter-lifecycle.test.ts)
- [`packages/game-core/test/unique-encounter-saves.test.ts`](../../packages/game-core/test/unique-encounter-saves.test.ts)
- [`packages/shared-types/src/index.ts`](../../packages/shared-types/src/index.ts)
- [`tools/parity/browser-entry.ts`](../../tools/parity/browser-entry.ts)
- [`tools/parity/class-unique.ts`](../../tools/parity/class-unique.ts)
- [`tools/parity/run-all.mjs`](../../tools/parity/run-all.mjs)
- [`tools/parity/run-node.ts`](../../tools/parity/run-node.ts)
- [`tools/sim/unique-collections.mjs`](../../tools/sim/unique-collections.mjs)
- [`tools/sim/unique-zones.mjs`](../../tools/sim/unique-zones.mjs)
- [`tools/visual/hardening-fixtures.ts`](../../tools/visual/hardening-fixtures.ts)
- [`tools/visual/production-fixtures.ts`](../../tools/visual/production-fixtures.ts)
- [`tools/visual/unique-encounters.mjs`](../../tools/visual/unique-encounters.mjs)
