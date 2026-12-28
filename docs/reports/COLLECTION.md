# Collection and duplicate rewards · 20.2

**Keep the current drops and signature guarantees.** Show the selected target, eligible activities, next chance and remaining guaranteed rolls. For time-limited uniques, show the appearance roll, encounter deadline, conditional item chance and number found. A win guarantee would change the economy and needs a separate decision. This study makes no live change.

If the aim is one chosen piece, a bonus on the tenth eligible victory is easiest to explain. In the measured Cinder Spire build it reduces the estimated mean hunt from **27.71 to 18.05 simulated hours**. Five duplicate fragments help more when filling the last gaps. Both alternatives retain every original drop. Neither helps a player who cannot beat the encounter.

## Reproduce

Run from the repository root with the workspace dependencies installed.

```sh
node --import tsx tools/sim/collection-study.mjs
node --import tsx tools/sim/collection-history.mjs
```

The [study](../../tools/sim/collection-study.mjs) pins the released `emberbound-content/0.28.0-class-identity` catalog by version and hash. It asserts the real reward pools, draws, locks, signature resets, first-clear payouts and Farm time accounting, then prints one JSON object per measurement. The alternative counters exist only in this script. The run uses no player saves or network services.

## How much history can the book recover?

The [history probe](../../tools/sim/collection-history.mjs) compares two hours of Darkwood Farm at level 22, Mastery 11 and seed 4001. Start with six equipped designs. Keep all loot on one run and salvage every eligible arrival on the other. Reload both. The book can still see inventory and recorded copies. Victories, defeats, XP, Mastery, encounter results, item allocation and signature history agree. Gold and scrap reflect the selected loot rules.

| Class | Wins | Salvaged copies | Designs with Keep | Visible after salvage | Lost designs | Sorted list bytes |
|---|---:|---:|---:|---:|---:|---:|
| Warrior | 989 | 25 | 28 | 6 | 22 | 704 |
| Mage | 1,102 | 28 | 29 | 6 | 23 | 684 |
| Ranger | 1,154 | 29 | 29 | 6 | 23 | 750 |
| Monk | 1,109 | 28 | 29 | 6 | 23 | 736 |

In a second trial each class fused 25 Common hoods into five Uncommon items and then one Rare in a single batch. Counting only the final inventory misses two or three distinct designs. Stale confirmation and repeat submission left the entire serialized save unchanged. The trial kept a separate list of confirmed outputs for comparison. No history field was written.

**Proposed migration.** Seed a distinct design list from owned gear and positive recorded copies. Older consumed gear without evidence stays unknown. Record awarded items before automatic cleanup, including intermediate Forge outputs, and commit history with the transaction. Ignore previews, failed writes, misses, reservations and escapes. Keep this list independent of signature counters. The proposed JSON array alone needs 30,184 bytes for all 1,027 catalog IDs. Newer clients would have to replay the same transition on Realms before restoring a migrated save.

## What is already guaranteed

The [signature selector](../../packages/game-core/src/loot/targets.ts) remembers one choice per source and class. Each base item keeps its own misses and copies. Switching targets preserves the counters. A new copy resets that item’s misses. After the flat opening, the chance rises by seven percentage points per miss until a guaranteed roll. All 56 non-promoted signatures were checked at the last eligible roll for both a first and a repeat copy.

| Source | Base items | Eligible victory | First chance / cap | Repeat chance / cap | Mean rolls, first / repeat |
|---|---:|---|---:|---:|---:|
| Wisp Fen and Cinder Spire | 16 | Stage 15 elite or stage 20 boss | 18% / 8 | 24% / 6 | 4.00 / 3.27 |
| Hunts and Rift Hunts with signature targets | 24 | Tier 1 | 10% / 16 | 16% / 12 | 6.12 / 4.88 |
| Ashen King, trials and seasons with signature targets | 16 | Tier 1 or higher | 10% / 12 | 16% / 9 | 6.09 / 4.74 |

These are **eligible target rolls**. The first three zone-target rolls and the first five challenge-target rolls use their starting chances. The means omit the special first clear. [Challenge entry](../../packages/game-core/src/boss/ladder.ts) still requires a valid tier and an open activity. Target farming after an eligible victory can give further rolls without another daily payout.

The [first zone clear](../../packages/game-core/src/adventure/run.ts) in Wisp Fen and Cinder Spire promises the preferred missing signature, falling back to another missing one for the class. If the normal roll just delivered the promised piece, the promise adds no second copy. With both known, the first clear instead adds 1,500 Gold. The study settled all three cases in each zone. Never derive new signature history from the collection display, equipment or a device tracking reminder. That would change existing odds.

## Unique encounters and two possible alternatives

Each of five zones has four current class pools of ten different items. The 200 live entries are disjoint. Another 42 historical shared entries remain in the catalog and cannot be selected by the current draw. The [unique encounter](../../packages/game-core/src/adventure/unique.ts) rolls 1% per 60 seconds of credited combat across zones. Only completed victorious normal and elite stages contribute. An arrival reserves the entry class’s reward and an instance ID. Winning before 90 seconds delivers that locked item. Losing, leaving and reaching the exact escape time give no piece. For a particular entry the conditional chance is **10% per timely win**.

All three models start with zero progress towards a missing piece. They keep the same appearance, combat, class pool, reward reservation and ten-way natural draw. No ordinary loot, bonus currencies or replacement rolls fund the alternatives.

- **Live.** Keep the original result. Repeats can occur indefinitely.
- **Five fragments.** A repeat of an already discovered item grants one fragment bound to that class and zone. Keep the duplicate. Spend five immediately for one additional missing target. Carry unused fragments into the next target in that pool. Stop issuing fragments once the collection is complete.
- **Tenth win.** Choose a missing target. After the tenth consecutive timely victory without that target, receive it in addition to the reserved piece. A natural target hit ends the hunt immediately. The full-set calculation chooses the next missing target after each successful hunt. It assumes no switches during a hunt.

| Missing target | Other pieces already found | Mean wins | 90th / 95th percentile | Maximum wins | Bonus supplies target |
|---|---:|---:|---:|---:|---:|
| Live | 0, 5 or 9 | 10.00 | 22 / 29 | None | 0% |
| Five fragments | 0 | 7.00 | 12 / 13 | 14 | 30.0% |
| Five fragments | 5 | 5.27 | 8 / 8 | 9 | 47.3% |
| Five fragments | 9 | 4.10 | 5 / 5 | 5 | 59.0% |
| Tenth win | 0, 5 or 9 | 6.51 | 10 / 10 | 10 | 34.9% |

| Full pool from empty | Mean wins | 90th / 95th percentile | Mean extra pieces |
|---|---:|---:|---:|
| Live | 29.29 | 44 / 51 | 0 |
| Five fragments | 18.17 | 22 / 22 | 1.87 |
| Tenth win | 22.19 | 29 / 31 | 1.19 |

The calculation propagates the probability of each pair of discovered count and stored progress. With *k* known pieces, one draw has weights 1 for the target, 9 − *k* for another new piece, and *k* for a repeat. The residual probability at termination is below 10⁻¹⁴. A five-fragment hunt from empty can encounter nine other items before five repeats, hence the 14-win ceiling. A tenth-win cap cuts the early tail more aggressively. Fragments bring the last piece sooner.

## Hunting time

Each time estimate starts from an empty collection, no partial appearance credit and one fixed target. The build is a level 40, Mastery 20 Hollow Bell Monk using the [veteran fixtures](../../tools/sim/path-baseline/fixtures.mjs), six ordinary Legendary items, first forks and first Hunt skill. It has no Crown, Rift Art or gear set. Each zone ran four real two-hour offline Farm sessions with seeds 4001–4004. All ordinary stages were won. The eligible share removes time spent fighting uniques from the denominator and includes stage transitions, rests and bosses. Every eligible stage in these samples lasted under 60 seconds.

Separately, each seed from 4001 through 4256 reserved its first actual appearance and fought to settlement in each zone. This second sample accelerates only the wait to test combat and reward delivery. It supplies fight durations and win rates. It contributes no observed waiting time.

| Zone | Eligible share | Timely wins / 256 | Mean unique fight, seconds | Hours per win | Live mean / P90 h | Fragments mean / P90 h | Tenth win mean / P90 h |
|---|---:|---:|---:|---:|---:|---:|---:|
| Greenfields | 44.6% | 256 | 3.65 | 3.74 | 37.35 / 85.80 | 26.14 / 50.35 | 24.33 / 45.50 |
| Darkwood | 60.2% | 256 | 11.85 | 2.77 | 27.74 / 63.72 | 19.42 / 37.40 | 18.07 / 33.78 |
| Ashen Mountains | 67.6% | 256 | 31.25 | 2.48 | 24.76 / 56.84 | 17.33 / 33.36 | 16.12 / 30.13 |
| Wisp Fen | 73.0% | 256 | 49.77 | 2.30 | 22.98 / 52.76 | 16.08 / 30.95 | 14.97 / 27.96 |
| Cinder Spire | 73.7% | 211 | 85.37 | 2.77 | 27.71 / 63.20 | 19.40 / 37.68 | 18.05 / 33.98 |

At 1% per roll the expected wait is 100 credited minutes. Divide by the measured eligible share, add the mean encounter duration including losses, then divide by the measured win probability. Multiplying this rate by **mean** required victories gives the mean forecast. For P90 the study sampled 50,000 matched hunts per zone with seed 20201228. Each hunt draws geometric appearance waits, resamples the 256 actual combat outcomes with their durations, and uses the same natural item draws for all three models. All simulated means were within 2% of the rate estimates.

These are forecasts of continuous simulated Farm time. They assume stationary performance, independent rolls, no skipped encounters and no change of class, zone or equipment. Stage-boundary rounding is approximated by the measured rate. Real calendar time varies with play, resets and the 24-hour offline cap per settlement. There is **no maximum wait** in hours. The same equipment tier on Forked Bow Ranger won 0 of 256 Bell Keeper fights. That sample cannot support a finite timing estimate for this build. Show the encounter deadline and offer training or gear advice before suggesting more attempts.

## Ordinary loot and duplicate value

The following are observed totals over the same eight Farm hours per zone. The salvage columns quote every ordinary stage and cache item together using the existing bulk preview. No items were consumed. Signature and unique drops are excluded from both the ordinary count and the quote.

| Zone | Stages | Appearance rolls | Ordinary pieces | Salvage Gold / scrap | Signature copies | One unlocked unique spare, Gold / scrap |
|---|---:|---:|---:|---:|---:|---:|
| Greenfields | 11,483 | 212 | 242 | 7,280 / 584 | 0 | 50 / 3 |
| Darkwood | 7,192 | 287 | 151 | 8,790 / 465 | 0 | 100 / 4 |
| Ashen Mountains | 4,338 | 322 | 87 | 6,900 / 301 | 0 | 200 / 5 |
| Wisp Fen | 3,123 | 344 | 69 | 5,375 / 236 | 90 | 200 / 5 |
| Cinder Spire | 2,006 | 347 | 52 | 4,665 / 185 | 53 | 500 / 6 |

Ordinary [drop rolls](../../packages/game-core/src/loot/loot.ts) retain their own seeds, speed scaling, eligible pool and cache gates. The faster Greenfields kills actually earn **less** unique encounter credit per hour because more time goes to transitions. The ordinary items still equip, fuse or salvage at their current value. Finishing a hunt earlier also means fewer hours collecting that zone’s ordinary loot.

Forcing players to forfeit five Cinder Spire duplicates would sacrifice up to **2,500 Gold and 30 scrap** in salvage value. The fragment model avoids that cost by adding materials while the locked items stay intact. It also issues more bonus pieces than the tenth-win model, which may affect future fusion and salvage income. Before adoption, decide whether bonus pieces can be consumed, how switching targets affects progress, and whether old discoveries count. Credit only settled wins. Never replace a reserved reward or grant fragments for an escaped encounter.
