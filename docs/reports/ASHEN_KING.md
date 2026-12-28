# Ashen King · three forms on the Crown ladder

**All four classes cleared the five permanent tiers in all 64 level 30 trials with either Epic or Legendary gear.** Across 8,832 matched tier attempts, the three-form prototype changed one defeat to a victory. All 8,831 matching outcomes gave identical rewards. This experiment runs on a private copy of the 0.27 simulation and leaves the live game unchanged.

## What the three forms do

| King's remaining HP | Attack interval | Damage per strike | Damage the King takes |
| --- | ---: | ---: | ---: |
| I · Above two thirds | 1,250 ms | 100% | 100% |
| II · At most two thirds, above one third | 1,000 ms | 80% | 100% |
| III · At or below one third | 1,250 ms | 100% | 110% |

The second form makes 25% more attacks per second. Its smaller strikes keep nominal outgoing damage per second steady. Actual losses depend on armor, damage rolls, wards, healing and effects that trigger on being hit. In the final form the King takes 10% more damage from direct hits after armor, pure hits and damage ticks.

Each hit or tick uses the form active when it lands. Crossing a threshold changes subsequent events, including later hits in the same millisecond. The remaining time to the King's next strike scales with the interval. A strike already due stays due. A single large hit can trigger both transitions in order. The prototype applies only to the five authored tiers. The endless ladder begins at tier 6 and keeps its existing forms and gold.

## Solo progress

Each build started 64 ladders per class under each ruleset. Every attempt began at full health. A loss ended that ladder. The next tier always used the Crown earned so far.

| Character / Mastery | Equipment | Highest tier cleared on every seed |
| --- | --- | --- |
| 25 / 18 | Epic | Monk and Warrior 4, Mage and Ranger 3 |
| 26 / 18 | Epic | All classes 4 |
| 29 / 20 | Epic | All classes 4 |
| 30 / 20 | Epic | All classes 5 |
| 28 / 20 | Legendary | All classes 4 |
| 29 / 20 | Legendary | All classes 5 in the prototype. The 0.27 Mage won tier 5 on 63 seeds. |
| 30 / 20 | Legendary | All classes 5 |

Level pressure still matters. Tier 4 deals 40% extra damage per level below 26. Tier 5 deals 65% extra per level below 30. At level 29, changing from Epic to Legendary gear brought every prototype build from zero to 64 tier 5 clears. These fixed builds do not establish a minimum viable level.

## Tier 5 timing

Medians for level 30, Mastery 20, Legendary gear. Each row has 64 paired wins. Times for the two transitions are measured from combat start in the prototype. The paired change is the median of the time differences for individual seeds.

| Path | Fight seconds, 0.27 → prototype | Paired change | Form II / III start | King attacks | HP remaining |
| --- | ---: | ---: | ---: | ---: | ---: |
| Monk · Gale Fist | 30.52 → 29.68 | −0.83 s | 11.89 / 21.90 s | 24 → 25 | 588.72 → 599.55 |
| Mage · Cinderweaving | 35.81 → 34.45 | −1.13 s | 13.29 / 25.11 s | 28 → 29 | 524.65 → 535.40 |
| Warrior · Red Blade | 38.99 → 37.79 | −1.21 s | 16.64 / 31.13 s | 31 → 33 | 545.52 → 563.09 |
| Ranger · Forked Bow | 36.88 → 35.42 | −1.22 s | 13.50 / 26.17 s | 29 → 30 | 559.64 → 573.17 |

With Epic gear at the same level, median prototype fights lasted 46.07–52.05 s. The additional attacks do not always help the player. On tier 1 a level 30 Legendary Monk took a median 9.14 HP in the prototype against 5.38 HP in 0.27.

## Progress and rewards

The [C4 Crown contract](../design/C4_SOLO_BOSSES.md) grants 3%, 6% and 9% Attack after tiers 1, 3 and 5. The comparison checked the entering bonus, highest cleared tier and resulting bonus at every settlement. For matching outcomes it compared signature drops, discovery state, inventory item names, gold, XP and Mastery. The lone extra victory earned the tier 5 milestone. No tier 1–5 reward rule changed.

The tests also cover 28 controlled fights with full and suppressed logs, exact thresholds and one-millisecond offsets, partial windups, simultaneous double transitions, pure damage, damage ticks, retaliation, death, and timeout at 120 s. Each class replayed and practised all five tiers. In 120 saved fights, returning offline just before, at and just after each transition matched foreground settlement. Online auto-push reached tier 6, while offline play settled the active tier and resumed Farm. Further checks cover retry, interruption, tier 6 gold and matching combat logs for tiers 6–8.

## Reproduce

Run from the repository root with installed project dependencies and local Git history containing `2eb3e6ea47918c22a72c040de4b0d6b334375254`.

```sh
node --import tsx tools/sim/king-study/tests.mjs
node --import tsx tools/sim/king-study/study.mjs 64
```

[The shared loader](../../tools/sim/study-catalogs.mjs) restores the pinned engine, content and shared types under `artifacts/19-king-study`. It applies [the three-form rules](../../tools/sim/king-study/simulation.patch) only to the candidate copy. The study compares 1,792 pairs of ladders, 28 builds on seeds 1–64. Both sides use identical encounter seeds, opening stats and gear.

[The fixture](../../tools/fixtures/veteran.mjs) starts after an assumed Ashen Mountains clear. It grants the stated level and Mastery, equips the first ordinary matching class item in each of six slots, follows the first combat path and spends stat ranks on Attack, Health, then Armor. It excludes promotion, Rift Arts and signature gear. The study measures solo combat and permanent progress. It does not measure acquisition time, readability on a phone or player enjoyment.
