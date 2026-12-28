# Gear discovery history · 20.2 decision

**Approved and implemented in schema 11.** Record each exact design once, starting at the first upgraded session. Seed the record with gear still held and documented positive rewards. A blank entry on an older character means “No record”. Some earlier finds are impossible to recover. Ownership still counts current copies. Wearing an appearance, setting a reminder and choosing a preferred reward remain separate decisions. See [production checks](../../tools/sim/collection-history.mjs) and [authority rollout](../technical/ONLINE_AUTHORITY.md). The original study below describes the pre-upgrade format.

The [isolated study](../../tools/sim/discovery-ledger.mjs) uses disposable characters, a fixed timestamp and the approved 0.28.0 class identity catalog. Run it from the repository root.

```sh
node --import tsx tools/sim/discovery-ledger.mjs
```

The script uses actual core rolls, settlement, Forge, salvage, deliveries and the current save codec. The proposed record is an external set paired with a temporary profile. No field enters a game save. No server, player data, app build or device is involved.

## What survives today

Two histories can produce **identical saves**. The first pair starts with the same seed, character and 15 materials. Fuse five common weapons or five common boots, salvage that output and the other five ingredients, then fuse the same five chest pieces. The last Forge receipt now describes the same chest piece. All 2,327 bytes of both old saves match, including the checksum. Only one history earned Briar Edge. Only the other earned Windstep Boots.

A second pair unlocks and salvages either a delivered Warrior Vault ring or Vault boots. Both leave the same 1,644 bytes. These examples rule out reconstructing complete discovery history from a legacy profile alone. Totals, gaps in instance numbers and the latest receipt cannot resolve either pair.

## Measured boundaries

| Case | Result |
|---|---|
| Old save and repeated opt-in | A missed Wisp Fen signature contributes nothing. Two held copies of its Legendary variant contribute one distinct design. A salvaged signature with a positive copy count contributes its exact ID. Opting in again leaves both records unchanged. |
| Repeated awards | Granting the missed signature twice and salvaging both raises the ledger from two to three designs. The real reward history counts two copies. The initial seed left first-clear targeting unchanged. |
| Automatic salvage | Seed 24 wins the first Greenfields fight. An observer on the disposable inventory sees Briar Edge before cleanup. By the settlement event instance 1 is gone. Both live and offline advance modes end at 19 Gold and 2 Scrap with exactly the same save bytes as the unobserved control. Enabling only afterwards recovers zero designs. |
| Reserved unique | A saved Greenfields reservation for a Monk counts zero new designs. Leaving contributes zero. Finishing the same encounter offline delivers the reserved, locked copy and records its exact ID once. |
| Batch Forge and cleanup | 25 Wayfarer Blades become five Briar Edges, then one Bloodletter. A committed batch retains all three designs even though only Bloodletter remains. Committed cleanup on the starting bag merges five times and retains the two relevant designs. |
| Rejected or repeated work | Preview, stale Forge or cleanup keys, discarding a successfully simulated batch and rejecting a Vault delivery after a Scrap overflow all leave the original pair unchanged. Repeating each accepted single fusion returns the prior receipt and identical save bytes. |

## Storage budget

The proposed member is a versioned, sorted list of distinct catalog IDs. The experiment rejects duplicated, unknown and out-of-order IDs. UTF-8 byte counts include the key and leading comma. The last column also counts quote escaping inside the current string-valued save payload. It excludes any schema-number change and storage outside that payload.

| Example | Designs | Member bytes | Escaped bytes |
|---|---:|---:|---:|
| Enabled, empty | 0 | 33 | 39 |
| Warrior | 240 | 7,570 | 8,056 |
| Warrior and Mage | 480 | 14,528 | 15,494 |
| All four books | 960 | 28,879 | 30,805 |
| Whole pinned catalog including archives | 1,027 | 30,215 | 32,275 |

The last two rows are stress cases. A character has two classes. Duplicates add no bytes once the ID is present. Use stable IDs across content versions and preserve the archive for retired IDs. A class conversion or promotion only adds its concrete result. Never infer every variant from a shared design.

## Original rollout checklist

1. **Keep the ledger separate from reward counters.** Seed once from validated inventory and exact known keys with positive `discoveries[id].copies`. Preserve the existing [signature calculations](../../packages/game-core/src/loot/targets.ts), Hunt and unique histories. Never turn misses, planned rewards, previews or active reservations into discoveries. Keep the current counters unchanged during initialization. Historical provenance can be absent after encoding.
2. **Make writes atomic.** Record accepted [instance creation](../../packages/game-core/src/items/inventory.ts) before automatic cleanup, plus [unique delivery](../../packages/game-core/src/adventure/unique.ts) and in-place catalog replacements. Keep private candidate data isolated. Copy it through the successful [Forge batch](../../packages/game-core/src/items/bulkForge.ts) and [cleanup](../../packages/game-core/src/items/lootRules.ts) branches. Persist character, journal and discovery changes through the guarded commit. Check failed writes and interrupted recovery on all save slots.
3. **Version the save.** Add a separately gated schema after 10 and update [codec](../../packages/game-core/src/save/codec.ts) envelope bounds, migration, domain validation, item locks and unique state guards. Today schema 9 or later requires unique state even for characters that never rolled one. Handle that case explicitly without inventing a reservation. Distinguish an absent record from an opted-in empty one. Keep legacy parsing and replay byte-stable. Verify new saves block older writers through [SaveGuard](../../apps/mobile/src/game/saveGuard.ts).
4. **Deploy compatible authority first.** Add an explicit [CloudSync](../../apps/mobile/src/game/cloudSync.ts) action that the [authority](../../apps/server/src/authority/cloud.ts) replays at the same boundary. Keep pre-existing pending requests, hashes and old-catalog steps intact. Stop merging live steps across the boundary. Gate subsequent writes by client capability even when the combat catalog stays unchanged. Validate exact IDs and size at initial link, including the existing Vault restrictions. For linked accounts derive history from accepted actions and receipts. Check the 1,900,000-byte hosted record limit with near-full profiles.
5. **Verify before release.** Exercise local restore, a fresh link, old pending batches followed by opt-in, an interrupted upload and retry, stale cursors and a second device on both client versions. Compare authoritative checksums, retained history, ordinary payout, first-clear targeting, Forge receipts and pinned active unique payouts. These integration checks require the approved implementation.
