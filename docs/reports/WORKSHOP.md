# Workshop · 20.3

The owner selected **follow the copy**. A saved build references the exact owned ID. A free rewrite changes what that ID provides on the next fight. Existing records keep detached item data and the previous rules version. An equipped edit during combat joins the pending build, including a queued removal. Cancelling pending build changes also cancels that edit. A second identical copy has its own effect. Only one rune can be active per chest.

## Approved rules

- **Economy.** Forge → Recipes after Greenfields. [Study](BRAMBLE_RECIPE.md). Choose a spare Brambleback Signet for the current class and keep at least one. Review both IDs and the exchange before paying 80 Gold and 3 Forge Scrap. The Rare Briar Tempo Band arrives locked with a new ID. This can spend a potential Forge anchor. No automatic equip, new currency, guarantee or extra boss drop. The active recipe accepts version 1 only.
- **Balance.** Gear → Inventory → Manage copies → Modify. Ember adds 2% final Attack, Oak adds 3% max HP. Vitality on a Legendary class weapon trades two raw Attack for 15 HP before multipliers. Quickened uses a Legendary class chest. The preview resolves the actual trained stats. The [socket study](SOCKET_STUDY.md) and [power study](POWER_STUDY.md) cover other targets and separate effects. The main risks are stronger defenses and a trade that varies by target count.
- **Persistence.** Schema 12 starts on the first edit or saved outfit. Each copy stores an optional combination of rune, power or enchant. Runes are freely reusable choices, with no item pool to duplicate. Clear the old choice and set the new one on any eligible copy. Modified copies are excluded from fusion, automatic cleanup and all salvage until cleared. Existing locks and loadout reservations remain independent. Encyclopedia → Gear → Try on can save a discovered design for the current class and slot. The artwork appears on occupied slots only. Restore equipment look removes the override. No combat state depends on the outfit.

| Quickened | Base technique | New base before training |
|---|---|---|
| Warrior | 35% counter chance at 100% Attack | 70% at 50%, same 1s cooldown |
| Mage | 7% Attack ward every fourth spell | 3.5% every second spell, same 20% HP cap |
| Ranger | 80% Attack every other shot on one or two secondary targets | 60% each shot on one secondary target |
| Monk | Heal 30% Attack every third hit, 8s cooldown | Heal 15% every third hit, 4s cooldown |

Training still adds to the modified technique. The six-rank checks cover a 21.5% Mage ward and a 45% Monk heal with a 1s cooldown. Only records with modified equipped items select rules 0.4.4-workshop. Older clients must refuse schema 12. The authority requires workshopVersion 1 for the new commands and for advancing a schema 12 profile. Retrying an accepted request retains the existing receipt identity.

## Matched trials

Run `node --import tsx tools/sim/workshop.mjs` on this branch. Ironroot Rift tier 1 at level 40, mastery 20, four classes × four paths × seeds 4001–4016 gives 256 starts per outfit. No promotion or artifact. Each start runs four variants against the same seed. Both rune columns include Quickened and Vitality. The comparison uses the actual commands and a restored profile. Victories per 256 starts follow.

| Equipment | Unchanged | Quickened | Ember combination | Oak combination |
|---|---:|---:|---:|---:|
| Six Tempo pieces | 256 | 256 | 256 | 256 |
| Tempo weapon, head and chest, three ordinary | 146 | 146 | 149 | 150 |
| One Greenfields unique ring, five ordinary | 182 | 191 | 214 | 220 |
| Total out of 768 | 584 | 593 | 619 | 626 |

No baseline victory became a loss in these Rift pairs. The ceiling for full Tempo obscures smaller changes. Oak gained 14 wins for Ranger with a unique ring, while Ember gained seven. Mage gained five wins with Ember and three with Oak in that outfit. This sample does not establish optimal choices across other encounters, durations or training allocations.

## Reproduce the safety checks

- The same script checks both IDs in paired training, unmodified inputs after a trial, stale confirmations, protected duplicates, stale cleanup, malformed saves, future fight cache invalidation, active unique records, 128 repeated boss and unique replay comparisons and offline settlement.
- Run `npm test -- apps/server/test/workshop-cloud.test.ts apps/mobile/test/session-item-locks.test.ts`. Check the guarded write before commit and after losing acknowledgement. The SQLite cloud fixture exercises edits, class switching, salvage of a discovered reward, wearing that design, 45 seconds offline, exact restore, retry and stale readers. These are isolated clients and storage, without live player credentials.
- Build a disposable QA bundle with `npm run build -w @emberbound/mobile -- --mode qa --outDir ../../artifacts/20-workshop/dist`. Point `EMBERBOUND_QA_DIST` at that absolute output and run `node --import tsx tools/visual/workshop-check.mjs`. Its loopback site uses fresh saves at 320, 360, 390 and 412 CSS pixels. Review selection, cancellation, double submission, the locked result, exact copy controls, preview, reload and restoring the equipment look. Forge loads on first open. The browser test disconnects after loading Forge and reopens it offline, then reconnects for the web reload. This does not verify a cold offline Android start.
- Run `npm test -- apps/server/test/realms-worker.test.ts` to check the Android journal through the Worker with disposable storage. Check [the release log](../project/DEVELOPMENT.md) for the corresponding Realms and Android versions.
