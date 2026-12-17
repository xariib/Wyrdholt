# Gear build options

Adventure unique encounters offer additional individual pieces for each class. Their traits reward specialized builds and can be mixed with wardrobe and ordinary gear. [Class-specific encounter catalog](../reports/CLASS_UNIQUE_ITEM_CATALOG.md)

[Specialization measurements and release notes](../reports/BUILD_VERIFICATION.md) · [Full catalog](../reports/BUILD_REWARDS_CATALOG.md). Human playtesting remains open.
Introduced in `emberbound-content/0.11.0-level-skills`. The later `emberbound-content/0.13.0-build-progression` catalog staggers discovery of the Legendary armor and rings for all three styles. Gear shows the next slot and level. Players can try changes against a repeatable encounter in Sparring. [Current discovery levels and Sparring rules](GAMEPLAY_SYSTEMS.md#implemented--gear-and-loot)

Every class has three additional gear choices in each of the six slots at Rare,
Epic and Legendary. These 216 definitions, their promoted Mythic variants and
the four class wardrobes support equipment sets.

## Set bonuses and loadouts

Each equipped piece contributes its base stats immediately. Any two pieces of the
same set activate the individual traits on all matching equipped pieces. Four
pieces unlock a combat bonus. Six pieces retain the four-piece bonus and unlock
both the six-piece effect and the full-set talent. Rarities can be mixed. For
example, four Precision and two Stillbell pieces activate both groups of item
traits and Precision's True Aim. Adventure encounter uniques and signature gear
carry their own independent powers.

| Set | Four pieces | Six pieces | Full-set talent |
|---|---|---|---|
| Precision | True Aim | Weak Point | Last Word |
| Tempo | Count In | Overtone | Final Measure |
| Bulwark | Rampart | Iron Hide | Counterweight |
| Stillbell (Monk) | Still Water | Bell Guard | Bell Peal |
| Anvilwatch (Warrior) | Hard Temper | Hot Rivets | Hammer Fall |
| Glassfire (Mage) | Glass Veil | Stray Spark | Kiln Bloom |
| Thornrunner (Ranger) | Thorn Point | Briar Net | Greenflight |

Tap a set above the Gear slots, inspect an item or open **Gear → Build summary → Effects** to see the thresholds
and exact effects. The set structure draws on the incremental bonuses and
completion talent in Ubisoft's gear design. [The Division 2 · The Pact](https://www.ubisoft.com/en-gb/game/the-division/the-division-2/news-updates/3DFEM2OnnbfRsDrQWXsbbO)

**Gear → Build summary → Loadouts** stores three named builds per learned class.
Saving captures the equipment currently worn, the allocated skill and stat tree,
and the attuned Rift Art and rank. Restoring a build uses owned gear copies and
applies the entire build after an active fight. Saved copies are reserved from
salvage and fusion until the loadout is replaced or forgotten. A legacy saved
outfit opens in slot one and restores equipment alone until the player replaces it.

| Style | Gains | Gives up |
|---|---|---|
| Precision | Attack and critical-hit chance | Gear health, armor and attack speed |
| Tempo | Attack speed, allowing more attacks and effect triggers | Critical-hit chance, gear defenses and some attack |
| Bulwark | Health and armor | Gear attack speed, critical-hit chance and some attack |

Each alternative retains the source rarity and encounter-level
gate and contributes its own linked trait. Precision weapons boost finishing
damage, Tempo weapons grant haste, and Bulwark weapons retaliate. The other slots
offer combinations of armor piercing, extra strikes, splash damage, healing, wards
and damage over time. Effects have unique source IDs for deterministic event
attribution. Each style, class, tier and slot has its own equipment illustration
in the inventory, comparison preview and combat renderer.

## Class wardrobes

The class wardrobes add 24 Rare and Epic items in the combined content version 0.21. Each class gets a weapon, headpiece, chest, gloves, boots and ring. Each piece carries its own effect and can be mixed with existing gear.

| Class | Wardrobe | Example interaction |
|---|---|---|
| Monk | Stillbell | Critical hits with Stillbell Wraps heal the wearer. The Mantle stores excess healing as ward. While any ward holds, the Circlet adds a strike every third basic hit. |
| Warrior | Anvilwatch | The Blade adds armor-scaled damage to every third hit. The Helm can retaliate and apply class Bleed. The Signet can spend a damage-over-time stack for healing. |
| Mage | Glassfire | The Robe supplies ward to power the Staff’s extra bolts. The Diadem scorches on critical hits and the Gloves deal extra damage against targets taking damage over time. |
| Ranger | Thornrunner | The Bow spreads class Poison to a second enemy. The Hood strikes on a fresh target and the Treads grant haste when the Ranger switches targets. |

Adventure drops, caches and Forge draw these pieces from their ordinary class, slot and rarity pools. Rare pieces use encounter level 5 and Epic pieces use level 9 for Adventure discovery. Their larger pools change the odds of receiving a particular named piece within a rarity. Each wardrobe has a distinct palette on the class’s fitted equipment cuts.

## Provisional stat tuning

Let `rank` be 1 for Rare, 2 for Epic, and 3 for Legendary. The source is the first
existing compatible item in catalog order for that class, slot and rarity.

- Precision: source attack + `2 × rank`; source crit + `300 × rank` basis points.
- Tempo: source attack minus `rank`, floored at zero; source attack rate +
  `60 × rank` thousandths of an attack per second.
- Bulwark: source attack minus `2 × rank`, floored at zero; source health +
  `10 × rank`; source armor + `2 × rank`.

Stats not listed for a style contribute zero. Each new style gains and loses
stats against both other styles at the same tier; this does not establish equal
combat power. Build viability and class feel require separate balance playtests.
No changes were made to class techniques, XP curves, zone difficulty, rarity
weights, drop chances, Forge recipes, costs or unlocks. Expanding the eligible
item pool changes which named item a loot or Forge draw selects, and reduces the
chance of any particular existing item within that pool.

## Integration and compatibility

Adventure loot, caches and Forge use the existing class-compatible catalog pools.
Gear and Inventory search accept style names and trait tags. Comparisons show
the stats and effects gained and lost by swapping a piece. Equipment applies
through the existing safe-boundary commands in game-core.

New gear uses ordinary item definitions and instances, with no save fields or
schema migration. Older owned copies, equipment and pinned fight content retain
their identifiers. The intentional content update has its own version and parity
goldens; old content fixtures remain intact.

Automated checks cover all classes and slots, tradeoffs, effect parameters,
deterministic combat, loot eligibility, Forge output, save round-trips and skins.
Browser checks are separate from physical-device validation and human playtesting.

The Chromium walkthrough verified all 216 added icons, 72 equipment changes through
the real UI, 12 reloads after background saving, distinct style materials and three
mobile viewport sizes. All 31 simulation reference cases matched in Node,
Chromium and WebKit. No physical-device validation or human balance playtest was
performed for these additions.
