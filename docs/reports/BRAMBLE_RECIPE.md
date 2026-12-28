# Brambleback recipe study · 20.3

**Proposal only.** After clearing Greenfields, exchange one spare **Brambleback Signet** of the active class, **80 Gold** and **3 Forge Scrap** for a new locked **Briar Tempo Band** of that class. Keep at least one other genuine Signet. The boss drop itself is the material. This uses the existing inventory, currencies, class artwork and item definitions. No changes to earned rewards, Forge, salvage, loot rules, saves or the live catalog are in this study.

The recipe gives a player who already owns a duplicate a cheaper, certain way to complete one Tempo slot. From an empty inventory, ordinary Farm can deliver the Band much sooner than a second rewarded Hunt. A player building toward an Epic Brambleback promotion may prefer to keep both Signets.

## What the player would review

| | Give up | Receive |
|---|---|---|
| Copy | Selected spare `hunt_brambleback_<class>`, Rare ring | Fresh `tempo_ember_seal_<class>`, Rare ring |
| Stats | +15 HP, +4 Attack, +3 Armor | +3 Attack, +0.06 attacks/s |
| Trait | Briar Revenge has a 35% chance to retaliate for 35% Attack after taking health damage, with a 2s cooldown | Wind Shell adds 10% Attack as Ward every fourth attack, capped at 7% max HP |
| Other uses | A Hunt anchor for [Forge promotion](../../packages/game-core/src/items/forge.ts) | A Tempo set piece, locked in the bag until the player chooses otherwise |

Show the two exact item identities and stats side by side, the selected material ID, the retained Signet, the fee and the balances after payment. These are item stats. Crafting would leave the equipped build unchanged. A comparison against the worn ring should include any changed set bonuses.

## Reproduce

Run from the repository root with the workspace dependencies installed. The transaction checks use Node's built-in SQLite module. The recorded run used Node 24.

```sh
node --import tsx tools/sim/bramble-recipe.mjs
```

The [offline study](../../tools/sim/bramble-recipe.mjs) pins the version and hash of `emberbound-content/0.28.0-class-identity`. It uses disposable in-memory profiles, existing gameplay commands and the existing save codec. The proposed exchange runs on an isolated clone. It writes no files and needs no service, APK or personal save.

### Income and exchange

Each class starts at level 25, Mastery 12, Greenfields cleared, without equipped gear, seed 888. A supplied spare Rare Seer's Circlet, copy 1, pays 50 Gold and 3 Scrap via normal salvage. Supplying this spare isolates the price test from the wait for salvage material.

Enter the [Brambleback Hunt](../../packages/game-core/src/boss/ladder.ts) at 12:00 UTC on 29 and 31 December 2026. Settle the first through normal advancement and the second through offline catch-up. Reload after each. [The rotation](../../packages/game-core/src/boss/progress.ts) offers Mossfang on the intervening day. Same-window retries and entry on the closed day fail. Each rewarded victory supplies 80 Gold and a class Signet. Farming a signature target does not repeat the daily payout.

| Class | First fight | Second fight | Output |
|---|---:|---:|---|
| Monk | 9.456s | 9.456s | `tempo_ember_seal_monk` |
| Mage | 7.450s | 7.450s | `tempo_ember_seal_mage` |
| Warrior | 7.116s | 7.116s | `tempo_ember_seal_warrior` |
| Ranger | 7.450s | 8.450s | `tempo_ember_seal_ranger` |

All four earn **210 Gold and 3 Scrap** and hold Signets 2 and 3. Exchanging 3 leaves a net gain of 130 Gold, zero Scrap, Signet 2 and the locked Band 4. Both rings have the same [salvage value](../../packages/game-core/src/items/salvage.ts) of 50 Gold and 3 Scrap when free and unlocked. Selling the result loses the full fee compared with selling the input. The existing all-Scrap exchange pays one Gold per Scrap. No Rift Shards, new currency, promotion, free additional Rare or signature credit are involved.

### Ordinary Farm and Forge comparison

The [Greenfields Forge tier](../../packages/game-content/src/forge.ts) caps output at Rare. Five Uncommon rings and 300 Gold buy one uniform Rare ring roll, with zero critical chance. One of four eligible results is the Band. A fresh five-ring batch per draw therefore averages **20 Uncommon rings and 1,200 Gold** per Band. Other Rare outputs keep their value. Each class also runs one real fusion to verify the tier and cost. The proposed conversion starts one rarity higher than those five inputs and produces exactly one item at the same rarity as its material. It never advances the Forge ceiling.

The table compares direct finds with gathering the 20 Amber Rings for that average Forge cost. Each row covers four independent two-hour repeat Greenfields Farm runs, seeds 4001–4004, starting at the same level and Mastery. Normal progression, rests, unique fights and repeat caches remain active. No upgrades or salvage are applied during the runs.

| Class | Stage victories | Bands observed / expected | Amber Rings observed / expected | Hours per natural Band | Hours for 20 natural Amber Rings |
|---|---:|---:|---:|---:|---:|
| Monk | 5,884 | 3 / 2.024 | 8 / 10.433 | 3.95 | 15.34 |
| Mage | 6,891 | 3 / 2.433 | 10 / 12.035 | 3.29 | 13.29 |
| Warrior | 6,222 | 3 / 2.208 | 11 / 11.035 | 3.62 | 14.50 |
| Ranger | 6,461 | 4 / 2.213 | 9 / 11.435 | 3.61 | 13.99 |

Expected counts sum [per-item chances](../../packages/game-core/src/loot/collection.ts) over observed victories at their actual fight lengths and entry levels, including the repeat cache gate. Hours use eight divided by expected Bands or 160 divided by expected Amber Rings. These are rates for this sample, with no guaranteed wait. The Amber estimate excludes upgrading Commons and using existing stock. Farm averaged over 13,000 Gold per hour for each class. Ring supply dominated the comparison. The two rewarded Hunt entries were 48 hours apart at the same time of day. A late first entry can shorten that gap, and stocked duplicates remove it.

## Saving and retrying an exchange

The study stores a proposed receipt alongside the balances, consumed ID, locked output and next nonce in **one disposable profile**. The receipt contains the original owner, recipe version, nonce, quoted copy and costs, output base and assigned instance ID. A separate counter leaves Forge draws alone. Only an exact replay of the most recently confirmed request returns its receipt. Reusing the nonce with a different eligible material fails. After a second exchange the first nonce is stale. An unknown owner, retired version, skipped nonce and counter exhaustion also fail.

For the sequence check alone, a separate profile receives one extra Signet and 3 Scrap. After exchanging 3 then 2, the player retains Signet 4 and newly locked Bands 5 and 6. Rejected requests and a repeated confirmation leave the final save unchanged. The price comparison above receives none of this extra stock.

### Local recovery

Each class went through six independent interruptions using the mobile [SaveGuard](../../apps/mobile/src/game/saveGuard.ts) and core [MemorySaveFs and save reader](../../packages/game-core/src/save/safeWrite.ts). All **24** retries finished with one debit, one remaining Signet, one locked Band and the original receipt. Each recovery compared the complete profile with either the starting state or the single successful exchange.

| Interruption | Fresh inspection chose | Action on retry |
|---|---|---|
| Before writing temp | Original main | Perform the exchange once |
| Writing the backup | New temp | Confirm the stored receipt and checkpoint main |
| Removing the old main | New temp | Confirm the stored receipt and checkpoint main |
| Renaming temp to main | New temp | Confirm the stored receipt and checkpoint main |
| Reading main after rename | New main | Return the stored receipt |
| Lost response after verified write | New main | Return the stored receipt |

**A failed write can leave a completed exchange recoverable.** The fixture gives temp a timestamp one millisecond newer than the original main. The reader chooses the newest valid save and prefers main on a tie. The first five faults block the original guard. Reload before deciding whether another debit is due. Successful readback verifies the bytes visible through the adapter. Power-loss durability on a device remains untested.

### Two readers

Two independent reads of revision 0 each produced a valid preview, one spending Signet 3 and the other spending 2. A simulated journal failure after updating the profile exercised the actual [SQLite transaction](../../apps/server/src/authority/sqlite.ts) in `:memory:`. Both the revision and the journal rolled back. Retrying the first request committed revision 1. Its reply was discarded. A write prepared from the second reader's old revision failed. An exact replay returned the first receipt and a changed request under the same ID failed. Each class finished with one committed revision and one journal entry.

The proposed submission and receipt handling live in the simulator. The existing [CloudSaves](../../apps/server/src/authority/cloud.ts) code rejected an empty sync from the second reader's stale cursor. Its refreshed download restored the full single-exchange profile and original receipt. No experimental command was submitted to the live parser. Both readers used the same in-memory store without network traffic.

## Boundaries for implementation

- The probe rechecks the ID, base item, active class, output, costs and live balances. It blocks the last real same-class Signet, DEV stock, modified inputs, a pending class switch, locked, equipped, queued and saved-loadout copies, even if a different item supplies the same trait. A stale input cannot silently switch to another copy. The output lock survives reload and blocks Forge, salvage and cleanup. After manual unlock the ordinary Band is eligible for cleanup.
- The [codec](../../packages/game-core/src/save/codec.ts) strips provenance on save. Use the exact Hunt-only base ID and authoritative ownership. Provenance cannot prove acquisition or protect the output. The probe verifies the remaining copy, new ID, unchanged discovery and Forge state, safe inventory counter and room for a pending Hunt reward. The separately preallocated unique encounter ID must remain reserved.
- The fixture's extra `studyRecipe` field round-trips through the codec without production validation. A real feature still needs explicit schema and reader compatibility, trusted owner identity, modification checks, a command parser, authoritative replay and validated receipts. Test the actual session and UI with interrupted writes, Android process death, competing devices, disconnected queues and the deployed store. Visual review and human balance testing remain open. No live recipe or price is authorized by this result.
