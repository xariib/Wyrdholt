# Caldera Drake · a single eruption

**Recommend testing a quarter-strength eruption with players.** All four strengths preserved every win and loss in 2,048 matched Push attempts with fully allocated stats. A separate low-health Mage sample lost 21 wins at quarter strength and 75 at full strength. The figures come from an isolated simulation of 0.27. Shipping a balance change needs a separate decision.

## What the player can do

At half health the Drake warns once. Two seconds later it deals a single magic hit if both combatants are alive. The hit uses a fixed fraction of its nominal strike, rounded down, without variance or a critical roll. Armor, Guard, Ward, Last Stand and reactions to damage still apply. The normal attack clock keeps running. Only the ordinary Ashen Mountains boss has this behavior. Kilnback and encounters elsewhere keep their existing rules.

On the first climb, prepare defenses. None of the 2,017 releases per variant was stopped by killing the boss. At level 25 a Mage with Cinderweaving and 11 Health ranks lost a median 4.52 HP to the quarter strike and finished at 145.32 HP instead of 149.84. Median boss time stayed at 47.45 seconds. Mirrorcraft absorbed every eruption on all 64 seeds at every strength.

## First climb

Each row uses seeds 1–64. Four classes and four branches each ran at level 25 and again at 24, all at Mastery 25. Each build spent 14 Attack ranks, its remaining stat points on Health and its unlocked tiers on one path. No Hunt talent or Mana Surge was used. Starting XP and Mastery were set to balances attainable through the Trail. This isolates combat and does not measure time to acquire those levels.

The original game ran Greenfields, Darkwood and 19 stages of Ashen Mountains. Only actual milestone drops were equipped. Every checkpoint reached the Drake with the stage 5, 10 and 15 Epic items. Each variant reused the same build, gear, HP, rules and fight seed. All 1,024 level 25 attempts won. At level 24, with the existing 130% extra damage below the recommended level, Dawn Palm and Mirrorcraft accounted for all 128 wins in 1,024 attempts.

The sensitivity test left stat points unspent on purpose. The first path of each class spent 14 Attack and zero Health, with three more rows for Cinderweaving. The other three classes won all 192 attempts even at full strength.

| Cinderweaving wins out of 64 | 0.27 | 25% | 50% | 75% | 100% |
|---|---:|---:|---:|---:|---:|
| 0 Health ranks | 9 | 6 | 5 | 4 | 2 |
| 1 Health rank | 32 | 18 | 10 | 10 | 7 |
| 2 Health ranks | 58 | 56 | 50 | 41 | 21 |
| 3 Health ranks | 64 | 62 | 60 | 60 | 58 |
| Wins lost across these rows | 0 | 21 | 38 | 48 | 75 |

No sample gained a win. At one Health rank, quarter strength cost an average 112.44 XP and 353.50 gold per Push through missed clears. Those 14 additional losses occurred after the eruption. Failed attempts kept every prior stage reward. Matching outcomes always gave identical run totals and drop IDs. Only a clear unlocked Wisp Fen.

## Returning with endgame equipment

The return study paired 2,048 full-health Farm rematches with and without a full-strength eruption at each timing. It recreated the six Mythic items earned per class in the short-visit progression study on seed 17. Level 40 builds had five Crown tiers, promotion, a rank 3 Rift Art, a Hunt talent and 14 Health, 14 Attack and 12 Armor ranks. Half moved six Armor ranks to their first technique stat. All rematches won.

Automatic combat never interrupted the eruption. The study also issued the real Channel Mana command at the warning and after 250 or 500 ms, subject to charge time. Adder Fang with six Poison damage ranks stopped 14, 13 and 18 of 64 eruptions respectively. The fastest finish took 1,542 ms after the cue. Cinderweaving with six ranks shifted stopped 1, 1 and 0. These timings depend on attack and tick alignment. Present defenses as the reliable option and burst as an occasional late-game opportunity.

## Reproduction

Run from the repository root with Node 24 and Git history containing `2eb3e6e`. The loader reconstructs the baseline and patches a second copy under ignored `artifacts/19-drake-study`. No save or live service is needed.

```sh
node --import tsx --test tools/sim/drake-study/tests.mjs
node --import tsx tools/sim/drake-study/study.mjs 64
node --import tsx tools/sim/drake-study/return.mjs 64
```

All 14 tests passed, including released golden cases, Training replay, defenses, odd HP and same-millisecond kills by direct hits, damage ticks and retaliation. A normal fight allows release on its final millisecond. An escape at the same deadline preempts it. Each variant also checked 34 mid-warning reloads against the uninterrupted replay and offline settlement. Offline wins resumed Ashen Mountains Farm and losses resumed Darkwood Farm. This study covers simulation only. Mobile readability, reaction time and enjoyment need separate review.
