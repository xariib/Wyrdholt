# Three Hunt adjustments for review

**Recommend testing this revision with players before adoption.** It restores most of Stormcall's early Rift performance, gives Mirrorcraft a choice between speed and ward, and leaves room for better equipment to improve Forked Bow's survival. Three Hunt skills change relative to the [identity study](../../../docs/reports/PATH_IDENTITY.md). No rules have been activated.

| Path and choice | Previous experiment | Revision |
|---|---|---|
| Stormcall A · Static field | Every fourth basic heals 10% Attack per living enemy, up to three. 5s cooldown. | Heal 13.5% per enemy on that same count, with a 4s cooldown. The maximum is 40.5% Attack. |
| Mirrorcraft B · Glass lance | Last reflection added a 7% max HP ward once when HP crossed 50%. | Every third basic while warded adds a 4% Attack magic hit against a surviving target. The hit spends ward for equal bonus damage, capped at the lowest of current ward, 18% Attack and 6% maximum HP. |
| Forked Bow B · Briar screen | Start with 1% max HP ward. Every fourth basic with an empty ward adds 20% Attack. | Refill 6.5% Attack. The opening amount, empty check and 4% max HP ward cap stay the same. A larger cap from other gear or skills still applies. |

These are the only changes to [the previous effects](effects.md). The other Hunt skill on each path remains available, and every talent and mechanic ID keeps its original value.

## What changed in combat

Each entry compares the same Hunt slot in the previous experiment and the revision. The Rift is Ironroot Sentinel. HP is the median percentage left across all attempts, including losses. Times are median seconds over 100 victories against the same timed target at each level, Shuttlewidow at 22 and Marsh Lantern at 40.

| Path | Level | Rift wins of 100 | Rift HP | Timed seconds | Timed HP |
|---|---:|---:|---:|---:|---:|
| Stormcall A | 22 | 11 → 51 | 0 → 0% | 37.96 → 37.96 | 76 → 81% |
| Stormcall A | 40 | 100 → 100 | 74 → 96% | 59.33 → 59.33 | 100 → 100% |
| Mirrorcraft B | 22 | 100 → 100 | 100 → 20% | 40.93 → 38.51 | 100 → 94% |
| Mirrorcraft B | 40 | 100 → 100 | 100 → 100% | 61.71 → 60.02 | 100 → 100% |
| Forked Bow B | 22 | 100 → 41 | 42 → 0% | 38.45 → 38.45 | 80 → 55% |
| Forked Bow B | 40 | 100 → 83 | 31 → 4% | 61.23 → 61.23 | 85 → 63% |

All three paths won every ordinary pack, elite, zone boss and first timed fight with either Hunt choice in both experiments. All metrics for the unchanged Hunt choices matched. The remaining tradeoffs matter.

- **Stormcall** was close to the [released 0.27 result](../../../docs/reports/PATH_BASELINE.md) of 48 Rift wins at level 22. The other Hunt choice, Ball lightning, saved 0.67 seconds per pack at that level but lost every Rift. At level 40 both choices won every Rift, with 96% versus 50% median HP remaining.
- **Mirrorcraft** gained 2.42 seconds per early timed fight and 1.74 seconds per late boss compared with Silver lining, which kept full median Rift HP at both levels. The defensive cost of Glass lance was most visible at 22. At 40 both options still finished the Rift at full median HP. Against The Bell Keeper, Glass lance won once and timed out 99 times. Silver lining timed out every time.
- **Forked Bow** still lost every Rift with Gather arrows. On the late boss it kept 93% HP compared with Briar screen's 86%. Briar screen improved the late Rift and first timer relative to Gather arrows but gave up some protection against Bell. It now recorded 66 timeouts and 34 deaths, compared with 100 timeouts before this revision.

The Bell Keeper remains an equipment check. At level 40 and Mastery 25 with six Legendary Tempo pieces, all three paths won 100/100 Rifts and 100/100 Bells before and after the revision. This held on the first choices, the Deep cut alternative and the second Hunt choice. The setup assumes those items have already dropped.

## Second sample and reproduction

The first series uses the [baseline protocol](../../../docs/reports/PATH_BASELINE.md#reproduce). The second series used Training Grounds master seed 8917, reserved until after tuning. Each triplet shows 0.27, the first identity experiment and this revision, in order. The selected Hunt slot is constant across the three catalogs, even when the ability changes.

| Path | Level 22 Rift wins of 100 | Level 40 Rift wins of 100 |
|---|---:|---:|
| Stormcall A | 48 / 13 / 45 | 100 / 100 / 100 |
| Mirrorcraft B | 100 / 100 / 100 | 100 / 100 / 100 |
| Forked Bow B | 0 / 100 / 44 | 0 / 100 / 88 |

The targeted comparison covers 18,600 outcomes, including the second Rift series and the Tempo checks. The seven tests cover caps, cooldowns, depleted ward, dead targets, preserved allocations, alternative Hunt logs, replay and finisher cadence. Run from the repository root with Node 24 and Git history containing `2eb3e6e`.

```sh
node --import tsx --test tools/sim/path-identity/revision.test.mjs
node --import tsx tools/sim/path-identity/revision.mjs
```

The isolated catalog is `experiment/path-hunt-revision`, hash `3a64141fb174e6307087f3eb44614221c5a447e01db9ef7ec8207e64c5860164`. No other branch was rerun. These are combat samples with fixed equipment and stats. They do not measure acquisition time, production save migration, mobile readability or human play.
