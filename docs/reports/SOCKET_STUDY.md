# 20.3 · One socket, two tactical choices

**Balance decision open.** A small stat change can flip many closely matched fights. With Wispglass Bow, Adder Fang survived Ironroot on 3 of 48 seeds before socketing, 21 with extra Attack and 34 with extra HP. Against the Bell Keeper, extra Attack rescued 95 timed attempts across 16 builds. Extra HP rescued none there. A larger stat can also cost a win.

The [study](../../tools/sim/socket-study.mjs) compares one hypothetical socket on the **worn chest**. Baseline, **+2% Attack** and **+3% maximum HP** each start from the same unmodified hero at full HP. The projection multiplies one final resolved stat and rounds to the nearest hundredth with the core's integer math. It rejects stacking and an unowned item. No game rule, catalog, save or resource changes.

## Reproduce

Run from the repository root with Node and the installed workspace dependencies. The first command runs all 24 cases. A case name filters the run. A final master seed selects one fight.

```sh
node --import tsx tools/sim/socket-study.mjs
node --import tsx tools/sim/socket-study.mjs ranger.rift.lone 4006
node --import tsx tools/sim/socket-study.mjs mage.bell.full 4015
node --import tsx tools/sim/socket-study.mjs warrior.rift.plain 4020
node --import tsx tools/sim/socket-study.mjs monk.bell.full 4019
```

Filtered output includes the six gear IDs and three outcomes in baseline, Attack, HP order. Each outcome prints result, milliseconds, remaining hero HP and remaining enemy HP, with both HP values in hundredths. The summary gives paired wins gained and lost, then the median duration difference in milliseconds and sample count for seeds won by both the baseline and that choice. The last two counts compare Attack directly with HP.

## Survival against Ironroot Sentinel

Each cell gives **wins out of 48 as baseline / Attack / HP**. All 139 baseline losses across these eight cases were deaths. `plain` uses six ordinary Legendary items. `lone` replaces only the weapon with one Wisp Fen unique.

| Class and path | Plain | Lone unique | Weapon in lone |
|---|---:|---:|---|
| Warrior · Red Blade | 12 / 24 / 26 | 21 / 40 / 38 | Reedscythe Saber |
| Mage · Cinderweaving | 46 / 48 / 47 | 44 / 46 / 47 | Deepfen Lanternstaff |
| Ranger · Adder Fang | 27 / 46 / 45 | 3 / 21 / 34 | Wispglass Bow |
| Monk · Gale Fist | 47 / 48 / 48 | 45 / 47 / 48 | Lanternfist Wraps |

Across 384 comparisons, Attack converted 76 losses and reversed one victory. HP converted 88 losses and retained every victory. Attack alone won 16 pairings and HP alone won 29. The Wispglass Bow case accounts for 13 of those HP-only wins, the entire net difference. Cinderweaving and Gale Fist started close to the maximum possible wins.

On seed 4006, Adder Fang with Wispglass Bow died at 49.377 s with either the baseline or Attack. With HP, the Ranger won at 49.977 s with 14.32 HP left. On Red Blade's plain kit, seed 4002 needed HP and seed 4005 needed Attack.

## The Bell Keeper's 90-second limit

All 425 baseline losses across these 16 cases were escapes. The four kits are `full` with six Tempo pieces, `mix` with four Tempo plus Precision weapon and gloves, `five` with five Tempo plus an ordinary weapon and `unique` with five Tempo plus the Wisp Fen weapon above. Comparing the last two isolates just the weapon swap.

| Class and path | Full | Mix | Five | Unique |
|---|---:|---:|---:|---:|
| Warrior · Red Blade | 22 / 29 / 22 | 15 / 21 / 15 | 18 / 26 / 18 | 40 / 45 / 40 |
| Mage · Mirrorcraft | 23 / 32 / 23 | 21 / 27 / 21 | 27 / 34 / 27 | 32 / 38 / 32 |
| Ranger · Forked Bow | 11 / 15 / 11 | 14 / 16 / 14 | 11 / 16 / 11 | 1 / 6 / 1 |
| Monk · Dawn Palm | 12 / 17 / 11 | 26 / 32 / 26 | 33 / 39 / 32 | 37 / 45 / 37 |

Across 768 comparisons, Attack converted 95 escapes and retained all 343 baseline wins. HP lost two wins. On shared wins with full Tempo, Attack saved a median 1.628 s for Red Blade, 1.564 s for Mirrorcraft, 1.790 s for Forked Bow and 1.416 s for Dawn Palm. On seed 4015, Mirrorcraft in full Tempo won at 88.816 s with Attack. The other two runs both reached the deadline with 1,015.28 enemy HP remaining.

Equipment can matter more than the proposed socket. Switching the ordinary weapon in a five-piece Tempo kit to the unique gained 22 baseline wins for Red Blade and lost 10 for Forked Bow. Mixing Precision into full Tempo gained 14 for Dawn Palm. These comparisons change the items' own effects and stats as well as the active set bonuses.

## Two reversals checked against the event log

- **Red Blade, plain, seed 4020.** The baseline defeated Ironroot in 62.073 s. Attack triggered Relentless Finish at 48.046 s where the original did not. The changed fight had 11 Red pulse triggers versus 14 and ended in defeat at 60.486 s. The event histories diverge, so a simple damage multiplier cannot predict the result.
- **Dawn Palm, full Tempo, seed 4019.** At 15.899 s the original Ward let 0.01 HP damage through, triggering Turn the tide. With extra HP, Ward absorbed the full hit and the counter never fired at that instant. The original won at 89.902 s. The HP build timed out with 728.30 enemy HP left. The other HP reversal used the five-piece kit at seed 4005.

## Scope and recommendation

The study uses the 0.28 catalog (`7ecf8165`), level 40, mastery 20, first talent forks and first Hunt choice. It equips existing class Legendary items through normal equip commands on disposable [veterans](../../tools/fixtures/veteran.mjs). No Crown, class promotion, Rift Art or extra action. The equipment is supplied directly. The study measures combat, excluding acquisition time, material prices and progression.

The exploratory screen used seeds 3701–3703 to find close matchups. The tables use separate master seeds 4001–4048. All kits and classes share each encounter's combat seed. Ironroot uses the tier 1 attempt 1 record. The Bell uses the first reserved unique appearance and actual escape clock. The study checks the first baseline replay per case and runs projections through `executeRecord` with cloned hero inputs. Only the baseline is a self-contained playable replay. See the [gear identity probe](GEAR_IDENTITY.md) for what real sockets would need to preserve.

Treat these as selected fights, with repeated seeds across builds. They cannot establish general win rates or a safe power budget. If the owner selects these values, keep a single active rune in the first test, show the exact stat change and allow direct comparison before spending. Repeat with actual rune records and carried HP before enabling stacking or pricing materials.
