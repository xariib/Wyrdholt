# 20.3 · Which version of an item does a build use?

**Decision open.** A saved set currently follows the owned copy by instance ID. A fight in progress needs a stable snapshot under either choice. The [probe](../../tools/sim/gear-identity-probe.mjs) exercises both choices on disposable profiles. It adds no crafting command, save field or gameplay rule.

Run from the repository root with the workspace dependencies installed.

```sh
node --import tsx tools/sim/gear-identity-probe.mjs
```

The probe asserts the 0.28 catalog hash. The initial run recorded the pre-fix failures below. The regression checks now require the captured record to stay unchanged and both caches to agree with fresh execution. The fixture uses a level 40, mastery 20 Monk, ordinary legendary gear, seed 4001 and Cinder Spire stage 10. Adventure starts at that stage on a disposable Farm run. Training Grounds uses its own paired seed.

## What saved sets remember

Two Stillwater Fists copies carry different test markers in the existing `modifiers` array. Copies 1 and 7 survive save and reload, each in its own set. Training Grounds retrieves the correct copies and markers. Both fights take 25,764 ms with exactly the same events. The recorded inputs give distinct replay hashes. Current stats ignore the markers.

| Choice | Change copy 1 from A to B while wearing copy 7, reload and select set 1 |
|---|---|
| Follow the copy, current command | Equips copy 1 with B. No extra item or saved revision is needed. A change to a shared piece affects every set using it. |
| Pin the version, simulated guard | Refuses the outdated reference and leaves copy 7 equipped. Accepting the revised fingerprint allows copy 1 with B. Recovering A would require a separate policy for ownership and costs. |

The guard compares the owned item with a separate fingerprint of its ID, catalog identity, binding and trait fields. It neither spends resources nor recreates the old effect. The fingerprint exists only in the probe. **Recommendation** — follow the current owned copy and preview which sets change before spending. Pin the active fight independently. A versioned set would need a saved reference and a conflict flow for every affected slot.

## Evidence before the cache repair

- [Compact saves](../../packages/game-core/src/save/codec.ts) preserve both markers because `modifiers` selects the full encoding. An invented `probeSockets` field disappeared on an otherwise plain item, yet survived on one with a marker. A new field needs explicit handling in the compact format. Surviving round-trip alone establishes neither validation nor older-client compatibility.
- [Build keys](../../packages/game-core/src/items/inventory.ts) distinguish IDs 1 and 7. Replacing A with B on ID 1 alone leaves the key unchanged. Before the repair, a warm [fight cache](../../packages/game-core/src/adventure/run.ts) still supplied A. A cold record contains B and yields a different hash, even though today's events match.
- [Logged Adventure](../../packages/game-core/src/adventure/record.ts) shallow-copied items. Editing an array element in place changed a previously prepared record and its hash. The unlogged current-version path held the item itself. A detached replay, [Ashen King record](../../packages/game-core/src/boss/attempt.ts) and [party snapshot](../../packages/game-core/src/replay/party.ts) retained A. The probe checks full replay events and summaries for the detached Adventure and King records.

## Baseline when an effect changes combat

To make stale stats measurable, a separate control projects marker B onto the existing Wayfarer Wraps in a cloned profile. A keeps Stillwater Fists. This is a deliberate same-ID substitution confined to the probe. It exercises real stats, cache, settlement and replay code. The resulting damage difference has no suggested rune value.

| Operation | Measured result |
|---|---|
| Original fight at 1 ms | Attack 200.80, victory at 26,063 ms |
| Immediate projected edit, cold reconstruction of the same fight | Attack 185.80, duration 31,102 ms |
| Immediate projected edit, warm cache | Returned the original prepared fight |
| Skip prepared fight reuse with `reuseFights: false` | Hero cache still supplied 200.80. Record B replayed with different events. |
| Queue the other copy using the existing loadout command | Original fight survived save and reload. Stage 11 used 185.80 with a warm cache. |
| Replace the same ID at rest with the cache still warm | Stage 11 still used 200.80 despite its new seed |
| Clear both caches after replacement | Stage 11 used 185.80. Both stages reproduced their full events and summaries after reload. |

The safe control keeps B outside the live save, restores the active A fight, settles its remaining 26,062 ms, replaces the item at rest and calls `clearFights()`. It earns the same stage rewards as the queued switch. The detached original still replays after the next fight starts. The original and next replay hashes begin with `f2457ffc8a6d7715` and `12bf5d3050fdd905`.

## Regression criteria

Keep `buildKey` as a description of the player's choices. Include equipped item definitions, bindings and canonical bonus values when looking up a fight or its resolved stats. Inventory review flags and provenance must have no bearing on the lookup. Never keep a mutable reference to owned gear in a replay, including a fight simulated without a log.

The [tests](../../packages/game-core/test/fight-cache-isolation.test.ts) exercise a repeated instance ID, array edits, stat rolls, upgrades and seasonal state. Reordering rolls or reading a new item must keep an existing entry usable. The probe requires the next stage to resolve 185.80 Attack from a warm cache without a mandatory flush and to match its detached replay. Applying B in the middle of stage 10 remains intentionally unsafe. A valid implementation keeps A until settlement.

## Conditions for a live implementation

1. Keep the equipped state immutable through settlement. Queue the change durably or defer confirmation to a safe boundary. This probe retains its staged candidate in memory across the reload. It does not test recovery of a pending purchase after process death.
2. Replace item objects and detach every nested combat input from inventory. Include a deterministic fingerprint of equipped combat traits in both cache keys or invalidate both caches at every mutation, including offline boundaries. Cosmetic changes should leave combat identity alone.
3. Validate legal traits, ownership and costs on both save and command paths. Gate clients that cannot preserve or resolve the new state. Keep old fight versions replayable. Repeat these controls with the approved real effects, interrupted transactions, offline progression and server verification before shipping.
