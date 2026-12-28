# Combined boss and specialization smoke test

The commands run two isolated experiments. Each covers 16 paths with the same eight master seeds, 4001–4008. From the repository root with Git, Node 24 and the locked dependencies installed, run

```sh
node --import tsx tools/sim/path-boss-study/study.mjs
node --import tsx tools/sim/path-boss-study/study.mjs --revision
```

The loader restores 0.27 from `2eb3e6e` and applies the existing path, Matron, King and Drake patches inside ignored scratch directories. It merges only the two overlapping files, resolves the five edits to existing lines, then checks the merged source hashes. The shared damage function retains Shieldwall blocking, cocoon absorption and King exposure. The scheduler retains hatch, weave and eruption deadlines. The Matron B and King selectors receive the same experimental version name. The Drake uses a single eruption for 25% of its attack after two seconds of warning.

The [initial skill catalog](../path-identity/catalogs.mjs) is `200e8990`. The [Hunt revision](../path-identity/revision.mjs) is `3a64141f`. Both runs select **Hunt B on Mirrorcraft and Forked Bow, Hunt A on all fourteen other paths**. This exercises all three revised choices, including Stormcall's Static field, Mirrorcraft's Last reflection → Glass lance and Forked Bow's Briar screen. The script prints and checks the actual skill selection.

## Encounters

The [ordinary kits](../../../docs/reports/PATH_BASELINE.md#reproduce) use six attainable class drops and the first options at each normal fork. Matron is checked in Darkwood at level 22, Mastery 11 with Rare pieces, and again at level 40, Mastery 20 with Legendary pieces. The latter build faces the Ashen Mountains Drake, The Bell Keeper and all five King tiers. The hero earns the normal Crown bonuses as each tier is cleared. No tier is skipped. Adventure bosses use Training Grounds at full HP. The unique fight and King use normal reservations and settlement on separate disposable copies.

The harness compares events and complete summaries after JSON round-trip replay and verifies the same counters and result with logging disabled. It checks matching encounter seeds, dormant egg targeting, the cocoon's entire absorption budget, interrupted casts, eruption timing, both King transitions, closure of every finisher wind-up and the unique reward paid or withheld. Each Bell fight is also compared event by event against the matching talent catalog with no merged boss mechanics.

One separate level 40 Stone Form case uses Mastery 11, Rare gear, seed 4008 and unspent stat points. Slowing the kill lets Mountain Stance hit a woven cocoon. The normal level 40 kit ends the boss phase too quickly to exercise this interaction.

## Results

| Check | Initial | Hunt revision |
|---|---:|---:|
| Combined catalog hash prefix | `c6f376b8` | `7fe31ba7` |
| Replays and matching silent results | 1,153 | 1,153 |
| Level 22 Matron wins / cocoons / interrupted by Brood deaths | 128 / 125 / 3 | 128 / 125 / 3 |
| Level 40 Matron wins / interrupted by boss death / no cast | 128 / 93 / 35 | 128 / 92 / 36 |
| Drake wins / eruptions | 128 / 128 | 128 / 128 |
| Full King ladders completed | 128 | 128 |
| King fights with a finisher hit after entering form III | 529 / 640 | 531 / 640 |
| Bell wins / escapes at 90 seconds / defeats | 22 / 92 / 14 | 22 / 87 / 19 |
| All finisher releases, including separate probe | 8,746 | 8,731 |
| Wind-ups canceled by victory / defeat / escape | 271 / 4 / 19 | 271 / 4 / 19 |
| Separate cocoon collision observed | Yes | Yes |

Both experiments reproduced every Bell event from their respective unmerged talent engines. The Hunt revision had five more deaths and five fewer escapes in this small sample with the same victory count. Bell victories in both runs came from Cinderweaving (8), Gale Fist (8), Hollow Bell (5) and Deadeye (1).

This is a deterministic integration check with eight shared seeds per path. The veterans revisit earlier bosses at full HP, so these results cannot establish first-clear difficulty. The checks cover solo simulation, excluding real-time app playback, save migration to a shipping catalog, party behavior, complete offline catch-up and device performance. All generated patches and source material stay under ignored artifacts. No game package is changed.
