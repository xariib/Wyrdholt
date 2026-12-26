# Unique Zone Encounters

Each of the five Adventure zones has a permanent quarry. Its Bestiary entry shows its behavior, both exclusive gear pieces and a Farm action for an unlocked zone. Adventure shows the enemy's name, health, time to escape and possible drops. A victory before 90 seconds automatically awards one of its two pieces with equal probability. Each kill is independent, so duplicates are possible. Defeat, departure or escape gives no gear.

## Appearances

A successful normal or elite Adventure fight credits its actual simulated combat duration. Push, Farm and the pre-clear trail all qualify. Every cumulative 60 seconds of credit rolls a 1% chance in the zone where that interval finishes. Remaining credit and the monotonically increasing roll index carry across runs, zones, saves and offline catch-up. Abandoning a partial fight gives no credit. Rest, idle time, zone bosses, special challenges and the unique fight itself add none.

The arrival happens after the stage pays its normal rewards and before the next fight. A long stage crossing several intervals can produce at most one arrival. An hour consisting entirely of eligible time would average 0.60 appearances. Seeded one-hour farms with ordinary gear, rest and stage bosses yielded **0.36–0.44 expected appearances per hour**, or roughly one per 2¼–2¾ hours. There is no pity timer. Fast kills also spend proportionally less time earning spawn credit.

## Roster and gear

All ten pieces use existing equipment slots, rarities, stats and inventory copies. Every learned class can equip them. The percentages below scale from the wearer's current Attack unless specified.

| Zone and enemy | Behavior | First possible drop | Second possible drop |
|---|---|---|---|
| Greenfields · Harvest Hart | The stag adds a 1.6 s windup before every fourth strike, which hits for double damage. | **Fallowstep Boots** · At half health or less, every third basic hit heals 30%. Cooldown 5 s. | **Tine Band** · Every fourth basic attack forks to up to two other enemies for 45% physical damage each. |
| Darkwood · Shuttlewidow | Every third bite webs the hero, delaying the next basic attack by 0.45 s. | **Shuttlegrips** · Basic hits thread the target for 3 s. Each thread deals 7% per second. A third thread consumes the stack for twice its combined tick damage. | **Silkshroud Hood** · An enemy basic attack that wounds the wearer triggers a 40% physical retaliation with class on-hit damage-over-time effects. Cooldown 5 s. |
| Ashen Mountains · Kilnback | The tortoise closes its shell for the first 2 s of each 6 s cycle, reducing direct strikes by 30%. Bleed, poison and other ticks continue. | **Kilnplate** · Start with a ward worth 3% of max HP. Every fourth basic attack refills an empty ward by 32%, up to the shared ward cap. The piece supplies a 5%-of-max-HP cap. | **Coalwalk Treads** · Every fifth basic hit refreshes 12% haste for 2 s. Every third basic hit within that window adds 50% magic damage. |
| Wisp Fen · Marsh Lantern | On its first attack at half health or less, the lantern rekindles for 8% of its max HP. Once per fight. | **Wickglass Loop** · Every third basic hit adds 52% magic damage against a target carrying a damaging status. | **Reedlight Crown** · A critical basic hit heals 38%. Cooldown 4 s. |
| Cinder Spire · The Bell Keeper | Every third strike applies a burning knell. It ticks after 1 and 2 s for 18% of the Keeper's base strike power each time. | **Tollkeeper's Gauntlets** · Every fourth basic hit adds 110% magic damage against a target at or below 35% health. | **Clapper Band** · Every sixth basic hit delays the target's next basic attack by 0.5 s. Cooldown 6 s. Damage-over-time ticks continue on schedule. |

Greenfields gear is Rare, Darkwood and Ashen gear is Epic, and Fen and Spire gear is Legendary. Each piece occupies one slot. Basic attacks advance the hit counters once, independently of extra strikes and status ticks. Healing stops at maximum HP. Ward sources share the highest cap, and refreshing haste keeps a single status line. The three-thread burst consumes only its own threads. The Hood uses the class's on-hit status effects with their own chances and stack limits. These limits apply in every fight where the pieces are equipped.

## Boss-relative tuning

The reference is the zone's actual stage-20 boss formation, after active rules and underlevel pressure. The unique inherits the lead enemy's attack cadence and damage type. Its armor is the HP-weighted mean of the formation's armor. For the damage budget, each member contributes its DPS multiplied by the fraction of total formation HP the hero normally clears through that member's death. This accounts for a dead boss ceasing to attack while the hero finishes its adds.

The target is twice the **incoming damage over the fight**, including damage absorbed by wards. The HP and damage factors below apply before encounter behavior. The Bell Keeper can use less base DPS than its reference because its burns add pressure. The deadline especially affects builds with slow single-target damage.

| Zone | HP factor | Base DPS factor | Measured pressure ratio¹ | Median unique win time across class fixtures² | Expected appearances per farming hour³ |
|---|---:|---:|---:|---:|---:|
| Greenfields | 1.50 | 1.41 | 1.96× | 14–17 s | 0.36 |
| Darkwood | 1.40 | 1.16 | 1.99× | 27–33 s | 0.41 |
| Ashen Mountains | 1.40 | 1.33 | 1.98× | 33–41 s | 0.41 |
| Wisp Fen | 1.40 | 1.20 | 2.00× | 44–58 s | 0.44 |
| Cinder Spire | 1.50 | 0.92 | 2.00× | 69–87 s | 0.44 |

1. Median of the four class median ratios for paired victories. Individual class medians ranged from 1.84× to 2.82×. Builds that dispatch ordinary boss adds quickly lose that advantage against a single enemy.
2. The simulation compared 32 seeds per class and zone, with the same build and seed for each paired normal and unique fight. In zone order the fixtures used character level/mastery/gear of 10/7/Rare, 20/15/Epic, 30/20/Legendary, 35/23/Legendary and 40/25/Legendary. Each had level-earned skill and stat points, ordinary gear and no Rift Art. The builds won 640 of 640 normal fights and 639 of 640 uniques. One Cinder Spire Warrior timed out.
3. Eligible combat time in one hour of Monk farming at those same build anchors, multiplied by the configured roll rate. Individual sessions can have several appearances or none.

The same seeds also test the gap between a first clear and a repeatable hunt. A level-9, mastery-4 Monk with unspent points defeated the ordinary Greenfields boss 32/32 times in both Common and Uncommon gear. Against the Harvest Hart the same builds won 0/32 and 15/32 respectively. A level-36, mastery-22 Monk with unspent points and Legendary gear won 32/32 against the ordinary Cinder Spire formation and 0/32 against the Bell Keeper.

## Saves and delivery

An arrival holds the next ordinary stage at its existing HP, rest and run settings. The unique starts as a separate full-HP fight. Schema 9 stores the occurrence ID, pinned combat record, elapsed combat milliseconds, selected gear ID and reserved inventory ID. Replaying the record through its saved cursor reconstructs both combatants' HP and statuses exactly. The same scheduler drives attacks, ticks and escape. At the deadline the enemy leaves before any simultaneous attack or damage tick.

Active play and offline catch-up use the same settlement and the existing 24-hour offline cap. Only simulated milliseconds advance combat or the deadline. On a win, one ownership record, its lock and its receipt are written together. The inventory grows dynamically. Reserving its ID at entry allows delivery even if another operation allocates a later copy before the fight ends. Pending build changes apply at a safe boundary. Ordinary run rewards, HP and settings survive the interruption. A manual departure closes the occurrence and starts the chosen activity.

The new copy arrives locked and marked new. Forge, single salvage and bulk salvage respect that lock. An owner may explicitly unlock a copy for consumption under the ordinary rules, including Forge's last-effect protection. Exclusive pieces are absent from ordinary loot, caches, milestone choices and Forge outputs. The first eligible stage upgrades an old save to schema 9. An already-running archived fight completes on its previous rules.

The roster covers every playable Adventure zone. The hidden test zone and endless Solo Boss tiers are separate activities. Adding a playable zone requires its own encounter and disjoint multi-piece pool, checked when the catalog loads. [Encounter definitions and tuning](../../packages/game-content/src/uniqueEncounters.ts)

## Verification

- The automated suite passed 1,813 tests across 63 files. The encounter lifecycle tests settled 160 seeded victories across all five zones. Each victory delivered exactly one locked copy from the correct pool, and both pieces appeared in every zone. Separate cases covered escape at the exact deadline, defeat, departure, crowded inventory, save recovery, repeated settlement, offline progression and gear effects in combat.
- All 35 replay hashes matched on Node, Bun, Chromium and WebKit, including a Shuttlewidow fight with exclusive gear equipped. Type checking, core purity, art validation and Chrome/WebView 97 bundle compatibility passed.
- Chromium exercised the live countdown, enemy HP and sprite, both routes to revisit a zone, all five Bestiary entries, a saved escape, and victory with its gear and trait visible after reload. The built-app save recovery and inventory/Forge flows also passed. Run `node --import tsx tools/visual/unique-encounters.mjs` to repeat the encounter flow. [Browser verification](../../tools/visual/unique-encounters.mjs)
- Two existing checks fail on both the main baseline and this feature. The 320 × 568 zone-layout check expects no scrolling where the regular combat view uses 590 px in a 491 px viewport. The standalone Forge parity fixture attempts to consume a protected last copy of Rend. Physical Android testing and human balance playtesting remain open.

Run `node --import tsx tools/sim/unique-zones.mjs` to reproduce the balance and farming measurements. [Balance simulation](../../tools/sim/unique-zones.mjs)
