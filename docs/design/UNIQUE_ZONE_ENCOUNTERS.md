# Unique Zone Encounters

Every playable Adventure zone has one unique enemy and a separate ten-item reward pool for every implemented class. A timely victory independently awards one locked copy. Each item has a 10% chance within the locked class and source zone. Duplicates can repeat indefinitely, and discovery, inventory, failures and farming time never affect selection.

| Zone | Enemy | Rarity | Behavior |
|---|---|---|---|
| Greenfields | Harvest Hart | Rare | Pauses before every fourth blow to charge for double damage. |
| Darkwood | Shuttlewidow | Epic | Every third bite webs the hero and delays the hero’s next basic by 0.45 seconds. |
| Ashen Mountains | Kilnback | Legendary | Its shell reduces direct strikes by 30% for the first two seconds of each six-second cycle. |
| Wisp Fen | Marsh Lantern | Legendary | Rekindles once for 8% maximum health on its first attack at half health or below. |
| Cinder Spire | The Bell Keeper | Mythic | Every third blow applies a burning knell that ticks twice. |

Each pool contains two weapons, one headpiece, two chests, two gloves, one pair of boots and two rings. The rarity matches the highest ordinary obtainable rarity of the source zone, including its cache. Each piece stands on its own and can be combined with wardrobe and ordinary gear. [Complete 200-item catalog](../reports/CLASS_UNIQUE_ITEM_CATALOG.md)

## Appearances

Each completed, victorious normal or elite Adventure fight credits its actual simulated combat duration in Push, Farm and Trail. Every cumulative 60 seconds rolls a 1% chance in the zone where that interval finishes. Combat credit and the monotonically increasing roll index carry through zone changes, saves and offline catch-up. Rest, bosses, other activities, the unique fight itself and abandoned or lost fights give no credit. A stage boundary can produce at most one sighting.

Ordinary stage rewards settle before the unique fight starts at the same stage boundary. The fight uses the current build, and the class that earned the appearance stays active until settlement. Any queued build changes take effect after the encounter. The enemy escapes at 90 seconds. The scheduler processes escape before any attack or tick at the exact deadline. Leaving, losing and running out of time award zero unique items.

## Saves, ownership and offline play

The occurrence reserves its reward catalog, class, algorithm version, selected base item and inventory ID before combat. The appearance, combat and gear draw use separate seeded streams. An active fight retains an immutable starting record and a simulated cursor. Foreground play and the 24-hour offline simulation share the same scheduler, reward reservation and settlement. A timely victory writes the reserved copy, its lock, discovery credit and receipt together.

Previous definitions remain in their original catalogs for saved fights and historical replay. Owned copies keep their IDs, stats, rarity, traits and locks. Shared copies with no recorded acquisition class permanently bind to the active class at migration. A legacy fight completed after migration supplies its recorded combat class for the copy it awards. An older save in preparation enters combat as soon as simulation resumes. It retains its reserved gear and uses the original catalog.

The Bestiary defaults to the active class and can show other classes’ pools. Discovery persists after a copy is consumed. Exclusive pieces stay outside ordinary drops, caches, milestone choices and Forge outputs. After explicit unlocking, players can review and consume a last-copy effect in manual Forge. Bulk Forge preserves the last copy of each effect.

## Difficulty and verification

The enemy inherits the lead zone boss’s cadence and damage type and uses the formation’s HP-weighted armor. Each occurrence rolls one seeded multiplier from 1.50× to 1.75× for both total boss-formation health and effective damage per second. Effective damage accounts for enemies in the boss formation dropping out as they fall. The roll stays fixed across reloads, replays and offline simulation. Each unique enemy retains its own behavior and the fixed escape timer.

The exact ten-item collector mean is 29.28968254 victories, with a median of 27 and a 99th percentile of 66. The tail has no finite completion bound. [Implementation and verification report](../reports/CLASS_UNIQUE_ENCOUNTERS.md)
