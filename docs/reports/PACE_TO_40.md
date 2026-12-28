# 18.4 · Time and choices to level 40

**Keep the current XP curve for the boss study.** The 16 deterministic runs all reached level 40. They took 159–209.54 calendar days, including 30.46–41 days between the combat points at levels 35 and 38. The model still spent stat points in that interval. Its longest wait between build decisions from 35 through 40 was 10.98–15 days. A weekly comparison alone did little to fix that wait when the alternative had to improve at least one metric.

The next useful test is a player choosing a faster farming outfit from actual inventory after seeing a paired comparison. Check whether a new player understands the damage versus survival tradeoff and equips the faster set without prompting. Recheck the late encounters after class and boss changes. We have no player evidence to justify a global progression or economy change.

## Scope and method

- Content 0.26 at `79fb282`. Two seeds per class and two schedules, 30,668,328 recorded campaign fights. Small controlled sample, no population estimate. The [historical Mage 17 case](BUILD_VERIFICATION.md) ran a different policy and catalog. It pursued two classes and collection goals.
- Both schedules start 28 November 2026 at 19:00 UTC for 30 minutes. Short plays five minutes every morning at 08:00. Long adds 30 minutes each evening at 19:00. Offline settlement uses the actual return time and cap. The longest planned absence was 23 h 55 min, so no time was clipped. Offline hours are credited time. Foreground checks use 30-second steps. Levels gained offline are first observed at the next visit.
- The player stays on their primary class, picks the first path, invests in Attack, Health then Armor, reviews owned gear and uses Forge, salvage, daily challenges, Rift Arts and manual Push. The gear heuristic scores damage, survival and effect count. It cannot guarantee the fastest clear. The fixtures can act instantly and may miss a review during a locked fight. Active hours count scheduled foreground time.
- The gap analysis groups actions at visit end. It counts a changed item, skill, stat, Art, new zone, new Hunt or new boss tier. Repeated fights, duplicate processing and automatic rewards alone do not count. All 16 runs had five visits with decisions between first observing 35 and first observing 40, including spending at 35. Only skill and stat selections appeared. The next unspent points at 40 are outside the interval.

## Weekly choice experiment

At the first otherwise quiet visit at least seven days after observing level 35 or the previous comparison, try an already unlocked alternative. Rotate through three forks and three reached opponents per category, selected by HP budget before seeing results. Keep the remaining build intact. Use 100 matched fights on each side per comparison. A is the player's chosen path. B changes only one fork. We test the option on copies and check that the original profile is byte-identical after every comparison.

- All 126 batches had 100 wins on both sides. Of 12,600 pairs, none changed the victory outcome. At the batch level, B increased median DPS 14 times, lowered it 68 times and tied 44 times.
- **Distinct** counts any measured change in win count, time, HP, enemy HP or DPS. The 99 distinct batches shortened the longest gap for 10 of 16 profiles. **B gains** requires an improvement in at least one metric, with shorter time rewarded only for two perfect win rates. Just 48 batches qualified, including 26 tradeoffs. Applying this stricter test shortened the longest gap for 5 of 16 profiles. Even a small change counts. Neither test measures a human preference or an actual switch.
- The table compares longest waits in days under both definitions. The experiment adds no payout, no simulated time and no forced equipment change. It therefore changes completion time, XP, gold, scrap and drops by zero **by design**. Time spent reading or watching a replay is unmeasured.

## Matched outfit experiment at level 40

The Monk finished later with the longer visit schedule under both seeds. To test gear separately, duplicate each long-visit character at its first level-40 observation. Compare its worn items with copies already owned by that same character that match the short-visit outfit. Preserve skill, stat, Mastery and Rift Art choices. Start a fresh Cinder Spire Farm with the same run index. Measure 100 paired boss fights and then settle 24 hours on each Farm copy.

The two Monk swaps gave 55 and 56 additional full clears. The Warrior swaps slowed Farm by 30 clears on both seeds. The Mage outfits were identical and reproduced every metric. Faster kills can change daily income substantially. This endpoint test cannot explain the entire preceding campaign. Both sides are already XP capped.

| Start | Swaps | Boss DPS | Boss seconds | Clears | Gold in 24 h | Drops |
|---|---:|---:|---:|---:|---:|---:|
| monk 17 | 5 | 2861.21 → 3261.29 | 26.305 → 23.078 | 501 → 556 | 3716756 → 4127522 | 669 → 730 |
| mage 17 | 0 | 3465.99 → 3465.99 | 21.715 → 21.715 | 625 → 625 | 4637450 → 4637450 | 821 → 821 |
| ranger 17 | 4 | 3505.71 → 3303.23 | 21.469 → 22.785 | 611 → 593 | 4535512 → 4401736 | 775 → 745 |
| warrior 17 | 2 | 2742.36 → 2414.86 | 27.445 → 31.167 | 509 → 479 | 3777604 → 3554552 | 687 → 646 |
| monk 29 | 5 | 2872.39 → 3261.29 | 26.203 → 23.078 | 499 → 555 | 3703794 → 4119202 | 654 → 712 |
| mage 29 | 0 | 3463.2 → 3463.2 | 21.733 → 21.733 | 627 → 627 | 4651310 → 4651310 | 803 → 803 |
| ranger 29 | 4 | 3305.84 → 3505.71 | 22.767 → 21.469 | 595 → 613 | 4415040 → 4547690 | 738 → 769 |
| warrior 29 | 2 | 2734.35 → 2421.78 | 27.526 → 31.078 | 510 → 480 | 3785912 → 3561840 | 670 → 632 |

## Calendar days and active hours

| Start | Visits | 35 | 38 | 35 → 38 | 40 | Active h | Offline h |
| --- | --- | --- | --- | --- | --- | --- | --- |
| warrior 17 | short | 138.54 | 178.54 | 40.00 | 207.54 | 17.75 | 4963.25 |
| warrior 17 | long | 128.54 | 166.00 | 37.46 | 192.54 | 112.53 | 4508.50 |
| mage 17 | short | 117.54 | 148.54 | 31.00 | 170.54 | 14.67 | 4078.33 |
| mage 17 | long | 116.54 | 147.00 | 30.46 | 169.00 | 98.58 | 3957.42 |
| ranger 17 | short | 105.54 | 138.54 | 33.00 | 161.54 | 13.92 | 3863.08 |
| ranger 17 | long | 105.54 | 137.00 | 31.46 | 159.00 | 92.75 | 3723.25 |
| monk 17 | short | 116.54 | 150.54 | 34.00 | 174.54 | 15.02 | 4174.00 |
| monk 17 | long | 120.00 | 157.54 | 37.54 | 185.00 | 107.92 | 4332.08 |
| warrior 29 | short | 140.54 | 181.54 | 41.00 | 209.54 | 17.92 | 5011.08 |
| warrior 29 | long | 127.54 | 165.54 | 38.00 | 192.00 | 112.00 | 4496.00 |
| mage 29 | short | 116.54 | 147.54 | 31.00 | 169.54 | 14.58 | 4054.42 |
| mage 29 | long | 114.54 | 145.54 | 31.00 | 167.00 | 97.42 | 3910.58 |
| ranger 29 | short | 106.54 | 137.54 | 31.00 | 159.54 | 13.75 | 3815.25 |
| ranger 29 | long | 105.54 | 138.00 | 32.46 | 161.00 | 93.92 | 3770.08 |
| monk 29 | short | 114.54 | 148.54 | 34.00 | 172.54 | 14.83 | 4126.17 |
| monk 29 | long | 119.54 | 157.54 | 38.00 | 184.54 | 107.83 | 4321.17 |

## Longest gaps from level 35 until level 40

| Start | Visits | Choice visits | Batches | Distinct | B gains | Tradeoffs | Before d | Distinct d | Gain d |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| warrior 17 | short | 5 | 9 | 5 | 1 | 0 | 15.00 | 13.00 | 15.00 |
| warrior 17 | long | 5 | 9 | 9 | 6 | 6 | 13.52 | 7.00 | 12.00 |
| mage 17 | short | 5 | 7 | 6 | 0 | 0 | 11.00 | 11.00 | 11.00 |
| mage 17 | long | 5 | 7 | 6 | 0 | 0 | 11.00 | 11.00 | 11.00 |
| ranger 17 | short | 5 | 7 | 7 | 7 | 3 | 12.00 | 7.00 | 7.00 |
| ranger 17 | long | 5 | 7 | 3 | 2 | 0 | 11.00 | 10.98 | 11.00 |
| monk 17 | short | 5 | 8 | 6 | 0 | 0 | 12.00 | 12.00 | 12.00 |
| monk 17 | long | 5 | 9 | 7 | 3 | 3 | 13.98 | 9.00 | 13.98 |
| warrior 29 | short | 5 | 9 | 8 | 2 | 0 | 15.00 | 8.00 | 15.00 |
| warrior 29 | long | 5 | 9 | 9 | 9 | 6 | 13.45 | 7.00 | 7.00 |
| mage 29 | short | 5 | 7 | 6 | 1 | 1 | 11.00 | 8.00 | 11.00 |
| mage 29 | long | 5 | 7 | 6 | 1 | 1 | 10.98 | 7.52 | 10.52 |
| ranger 29 | short | 5 | 7 | 3 | 2 | 0 | 11.00 | 11.00 | 11.00 |
| ranger 29 | long | 5 | 7 | 7 | 7 | 3 | 11.52 | 7.00 | 7.00 |
| monk 29 | short | 5 | 8 | 5 | 2 | 0 | 12.00 | 12.00 | 12.00 |
| monk 29 | long | 5 | 9 | 6 | 5 | 3 | 13.52 | 13.52 | 13.52 |

## Balances and drops at first observation of level 40

| Start | Visits | Gold | Scrap | Drops |
| --- | --- | --- | --- | --- |
| warrior 17 | short | 376267461 | 35306 | 109575 |
| warrior 17 | long | 372056224 | 34916 | 107451 |
| mage 17 | short | 376328046 | 34933 | 107872 |
| mage 17 | long | 375721837 | 34657 | 106865 |
| ranger 17 | short | 377710803 | 35343 | 106566 |
| ranger 17 | long | 374607323 | 34683 | 106433 |
| monk 17 | short | 372352015 | 35448 | 108264 |
| monk 17 | long | 368779694 | 29508 | 107331 |
| warrior 29 | short | 377464602 | 36773 | 110157 |
| warrior 29 | long | 375566025 | 34473 | 107594 |
| mage 29 | short | 379123701 | 34695 | 108296 |
| mage 29 | long | 374306789 | 31392 | 106928 |
| ranger 29 | short | 377605343 | 34998 | 106809 |
| ranger 29 | long | 374797613 | 30697 | 105606 |
| monk 29 | short | 375839181 | 32881 | 107611 |
| monk 29 | long | 371101611 | 29504 | 106918 |

## Minimum, median and maximum by schedule in days

| Visits | 35 → 38 | 40 | Longest gap | With distinct results | With a gain for B |
| --- | --- | --- | --- | --- | --- |
| short | 31.00 / 33.50 / 41.00 | 159.54 / 171.54 / 209.54 | 11.00 / 12.00 / 15.00 | 7.00 / 11.00 / 13.00 | 7.00 / 11.50 / 15.00 |
| long | 30.46 / 34.96 / 38.00 | 159.00 / 176.77 / 192.54 | 10.98 / 12.49 / 13.98 | 7.00 / 8.26 / 13.52 | 7.00 / 11.00 / 13.98 |

## Paired practice at levels 35–39

| Alternative | Batches | Targets | Median DPS A | Median DPS B | B higher / same / lower | Different win counts |
| --- | --- | --- | --- | --- | --- | --- |
| Deep cut | 48 | 3 | 2287.55 | 2303.26 | 14 / 22 / 12 | 0 |
| Hold ground | 40 | 3 | 2886.41 | 2883.55 | 0 / 8 / 32 | 0 |
| Field dressing | 38 | 3 | 3103.16 | 3069.74 | 0 / 14 / 24 | 0 |

DPS columns show medians of batch medians. Gold and scrap at 40 are balances after spending, distinct from earned gold in the matched 24-hour test. Differences in check-in frequency, combat seeds, crafting outcomes and equipment selection can all affect timing.

## Reproduction

Use Node 24 from the repository root. The study can take over an hour. Outputs, checkpoints and disposable characters stay in ignored `artifacts/18-4-matrix`. The final runner now also fingerprints the simulator source and can rebuild a missing summary directly from a level-40 checkpoint. The original measurements ran continuously without this recovery path.

```sh
node --import tsx --test tools/sim/pace-report.test.mjs tools/sim/pace-resume.test.mjs
node tools/sim/pace-matrix.mjs --jobs 3 --days 400
node tools/sim/pace-report.mjs
node --import tsx tools/sim/pace-gear.mjs
```
