# Hollow Matron · Darkwood combat study

**Variant B offers a reliable counter for Forked Bow Ranger.** At level 18, all 64 Rangers on this path defeated both Brood before the cocoon could form. Every tested path cleared the encounter at that level. In variant A, no build in 1,792 trials could remove the shield by defeating the Brood. Both prototypes run only in isolated copies of the 0.27 simulation. This study makes no change to the live game.

## What changed in each trial

The second of the two existing Brood waits in an egg. It cannot attack, receive damage or count toward effects based on living targets. The egg signals at 4 s and hatches at 6 s, after any damage ticks due then and before attacks. It first attacks one natural interval later. Victory still requires defeating it, even if the Matron dies before the hatch.

Both variants allow one cocoon worth **249.15 HP** in these fights, 4% of the Matron's maximum HP rounded down to hundredths. Damage from ordinary hits, pure hits and damage over time consumes that amount. Overflow reaches HP immediately. Defeating both Brood removes any remaining shield.

- **A** gives the living Matron the shield at the hatch. At level 18 the first paths depleted it in a median 450–954 ms. The second Brood had barely entered combat.
- **B** starts a two-second weave when the living Matron is at or below 40% HP after the hatch. Losing both Brood before the weave or while casting prevents it. Ticks, attacks and retaliation resolve before a weave due at the same millisecond.

## Which counters worked

Counts are out of 64 at level 18 and Mastery 16. The last column counts fights where the shield formed and the second Brood's death removed the remainder.

| Path | Prevented before weave | Interrupted weave | Dropped active shield |
| --- | ---: | ---: | ---: |
| Ranger · Forked Bow | 7 | 57 | 0 |
| Ranger · Adder Fang | 0 | 5 | 16 |
| Ranger · Deadeye | 0 | 1 | 6 |
| Warrior · Shieldwall | 1 | 3 | 0 |
| Each of the other eight paths | 0 | 0 | 0 |

With seed 1, Forked Bow killed the first Brood at 9.263 s. The Matron began weaving at 12.645 s and lost the second Brood at 14.271 s, 374 ms before completion. Gale Fist Monk saw the warning at 11.328 s, the shield at 13.328 s and the break at 14.052 s. At level 17 Forked Bow also prevented all 64 shields, 23 before casting and 41 during. None of the three Mage paths prevented the shield at level 18.

Countering the weave and finishing fastest are different goals. Against B, Adder Fang finished in a median 21.32 s and Forked Bow in 21.59 s. At the same level, Forked Bow took a median 120.09 HP in damage compared with Adder Fang's 121.41 HP.

## Timing and rewards

Level 18 first paths, medians over 64 seeds each. Times include both Brood. The paired change is the median of each seed's time difference. Whole Push time includes intermissions. Each path won all 64 fights under all three rulesets.

| Path | Stage 20 s, 0.27 → A → B | Paired change B vs 0.27 | Darkwood Push s, 0.27 → B | HP left, 0.27 → B | Shield lifetime B |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gale Fist | 24.04 → 24.81 → 24.81 | +0.45 s | 171.26 → 171.89 | 288.00 → 287.13 | 724 ms |
| Cinderweaving | 23.45 → 24.45 → 24.45 | +1.00 s | 169.00 → 171.00 | 249.17 → 251.34 | 1,000 ms |
| Red Blade | 21.78 → 23.27 → 23.23 | +1.11 s | 175.84 → 176.90 | 357.86 → 361.29 | 668 ms |
| Forked Bow | 21.59 → 22.40 → 21.59 | 0.00 s | 157.24 → 157.11 | 356.29 → 358.90 | Prevented |

The 12 level 18 paths and four level 17 first paths cleared all 1,024 attempts in each ruleset. Every matching outcome retained identical rewards and item names. Darkwood clears earned 1,490 XP, 2,316 gold, 204 Mastery and 4–7 items, unlocked Ashen Mountains and started Darkwood Farm. Defeats at stage 20 kept 1,040 XP, 1,540 gold, 160 Mastery and 3–6 items, including all three elite milestones.

At level 16 and Mastery 15, Gale Fist and Cinderweaving lost all attempts and Forked Bow won all attempts across three stat allocations. Red Blade was sensitive to the changes. Both prototypes gave the same win counts. Fewer attacks from the delayed Brood change the order of random draws, so the same seed can produce a different sequence of hits.

| Red Blade Attack / Health | Clears 0.27 → B | Lost / gained wins | Mean change per attempt in XP / gold / Mastery / items |
| --- | ---: | ---: | ---: |
| 8 / 8 | 61 → 57 | 7 / 3 | −28.13 / −48.50 / −2.75 / −0.06 |
| 11 / 5 | 54 → 49 | 14 / 9 | −35.16 / −60.63 / −3.44 / −0.08 |
| 14 / 2 | 28 → 34 | 11 / 17 | +42.19 / +72.75 / +4.13 / +0.11 |

## Reproduce

Use the repository dependencies and local Git history containing commit `2eb3e6ea47918c22a72c040de4b0d6b334375254`. From the repository root run

```sh
node --import tsx tools/sim/matron-study/tests.mjs
node --import tsx tools/sim/matron-study/study.mjs 64
```

[The loader](../../tools/sim/study-catalogs.mjs) restores the pinned core, content and shared types into a fresh ignored directory under `artifacts/19-matron-study`. It applies [the experimental patch](../../tools/sim/matron-study/simulation.patch) only to the candidate copy. A and B have separate content and rules versions.

The study runs 28 builds on seeds 1–64 under each ruleset. Each synthetic start uses the minimum multiple of six XP for the requested level, with two Mastery per six XP in one class, matching the Greenfields Trail ratio. It sets balances directly and measures combat from there. It takes the selected path through the available talent tiers, spends 14 Attack ranks unless specified and puts the rest into Health. Each hero completes Greenfields, then starts a fresh Darkwood Push. Only guaranteed weapon, chest and ring rewards from stages 5, 10 and 15 are equipped. Other loot stays in inventory. There is no manual Surge. The study checks equal seeds, build, gear, HP, active rules and time before the boss.

The boundary suite covers 23 cases for A and 41 for B with and without event logging. It checks exact millisecond ties, a surviving egg, interruption, shield overflow, death and timeout. It compares 114 unaffected encounters, exercises replay and Training Grounds, and resumes saved fights at 5.0, 6.0 and 6.1 s for all four classes. The study also checks successful offline returns during the hatch shield or weave. These are deterministic simulation results. Device performance, legibility and player preference require separate checks.
