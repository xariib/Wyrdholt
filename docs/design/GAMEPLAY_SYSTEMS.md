# Gameplay systems

## Resolve

Content 0.43 adds optional version 1 Resolve counters to each uncleared main Adventure region. Missing counters start at zero. No retroactive rewards. Defeats and timeouts on Push stages 5, 10, 15 and 20 count on settlement, never on abandon. The furthest unresolved gate takes precedence. A victory at that gate removes its assistance. A later defeat on another attempt starts fresh.

Every three losses on that gate grant one rank. From the first loss, finishing the preceding region in Farm grants another rank at 30 and 60 completions, including offline. Five ranks maximum. Each rank lowers enemy direct attack damage before armor by 6% and HP by 3% on that gate only. At rank five and 1,800 training completions a Watchfire's pressure counts the hero two levels higher. This changes neither hero stats nor XP. Training uses completed Farm runs, so stronger builds can earn it faster. There is no preceding region for Greenfields. The defeat panel shows the counters, the affected stage and class advice. Watchfires shows training during Farm.

The replay and cache key carry the applied rank and extended training. Earlier snapshots retain their original rules. Cloud import bounds defeats by lifetime defeats and practice by completions after the first clear. Normal commands settle in authoritative game time.

## Watchfires

From Ashen Mountains, the first Push through a region has four fires at stages 5, 10, 15 and 20. Tap Watchfires to inspect a region's thresholds, earnings and guard. Elite leaders gain 15% attack speed, 5 armor or 20% HP respectively. Each missing level adds 150% damage at an elite or 240% at a guardian in 0.42. Starting in 0.43 the three unlit elite fires from Cinder Spire onward instead add 250% damage and 100% HP per missing level. Once lit, those patrols return to their ordinary encounters on subsequent runs. Pressure replaces the regular level modifier on those encounters. Gear and builds can overcome it early. The four fires pay extra Gold (500 × region order × fire number) and Mastery (100 × order × number), once. Cleared regions retain their ordinary Farm fights. Old clears count and do not pay twice. Replays record the encounter variant.

| Region | Levels at the four fires |
|---|---|
| Ashen Mountains | 21, 22, 23, 24 |
| Wisp Fen | 24, 25, 26, 27 |
| Cinder Spire | 27, 28, 29, 30 |
| Frostveil Peaks | 29, 30, 31, 32 |
| Sunken Kingdom | 32, 33, 34, 35 |
| Hollow Realm | 35, 36, 37, 38 |
| Worldtree | 37, 38, 39, 40 |

## Class guard
In Frostveil Peaks, Sunken Kingdom, Hollow Realm and Worldtree, Warrior reduces incoming direct Adventure boss damage by 24%, 20%, 24% and 20% respectively. Ranger gains 16%, 18%, 16% and 18%. Mage gains 5% throughout. Monk retains the previous damage curve. Guard applies before armor, after level pressure. Unique Encounters, Hunts and Solo Boss fights are unchanged. Replays use the recorded class and version.

## The road to Ashen and the first fortnight

Adventure still waits for a manual Push at each new gate. After Darkwood the route goes through Moonveil Marsh and Ironroot Pass before Ashen Mountains. Cleared exits are reconciled at a safe fight boundary. Saves with Ashen already open retain it. The leaderboard respects the old entrance without awarding missing clears. Region order no longer determines the original campaign's milestone tier. The nine Tavern chapters keep their original sequence.

Both crossings have 20 stages. First victories at stages 5, 10, 15 and 20 grant a class weapon, chest, ring and boots respectively. The two regional Hunts alternate daily between gloves and headgear. The third and tenth clears of each crossing also guarantee gloves and headgear respectively for the class that wins the fight. Existing clear counts carry over. Past milestones do not pay retroactively. The three elite fights now prepare the player for a level 19 or 24 boss respectively. Darkwood pressure ends at level 15. Each Adventure boss win in that region adds one independent 10% roll across the six pieces, including repeat Farm wins. The Moon Heron and Brass Ram encounters each draw from ten separate items per class. These sources stay out of ordinary gear and random Forge pools.

Through level 24, Darkwood through Wisp Fen pay 1.5× Mastery. XP pays 1.5× below level 18, then 3×. The table shows training values before multipliers. Flat milestone awards are separate from XP multipliers. At 25, regular stage and cache bases resume. Darkwood through Worldtree use Journey rates for levels 25–39 (175% at 25, 160% at 30, 123% at 35, 69% at 39). Warrior earns 30% more and Mage 15% more on this rate for slower clears. Those adjustments fade over the last five levels. At 40 the existing 54% late rate resumes. Greenfields keeps its old rates throughout. A fight keeps its original catalog and starting level when it crosses a boundary.

| Region | Stage base XP | Cache XP | First elite XP each | First boss XP |
|---|---:|---:|---:|---:|
| Darkwood | 8 | 150 | 20,000 | 120,000 |
| Moonveil Marsh | 65 | 650 | 35,000 | 180,000 |
| Ironroot Pass | 140 | 1,400 | 68,000 | 235,000 |
| Ashen Mountains | 220 | 2,200 | 100,000 | 300,000 |
| Wisp Fen | 255 | 3,000 | 0 | 0 |

Adventure → Today → 14 Days is available to existing and new heroes. Claim day one after three Adventure wins. Each following chapter opens at midnight UTC relative to that first claim. Tasks use permanent achievements and can be completed in advance. Missed dates accumulate, rewards never expire and claims stay in order. Day 5 requires a weapon choice. Day 7 is the one-time Seven Fires special event with 10 Elder Sparks. Day 12 unlocks the Firstlight weapon effect and day 14 grants Legendary class armor. Full companion, map or relic collections pay 2,500 Gold instead of a duplicate. An active purchased map finishes first.

The first claim opts the profile into save schema 27. Previous saves remain unchanged until participation. Server validation records each paid day, checks its objective, guards UTC and source totals, and uses the existing Paths revision and cloud request receipt. Older pending cloud batches retain their original request format. Firstlight changes appearance only. See the [release record](../project/WYRDOHLT_MASTER_ROADMAP.md) for measurements and test scope.

## Master roadmap implementation

The [development record](../project/WYRDOHLT_MASTER_ROADMAP.md) tracks implementations and release candidates separately. The sections below on older features describe the rules at the time they were introduced. Use the record and the current game-core code for later interactions.

| Where to play | Persistent decisions | Try first |
|---|---|---|
| Adventure → Today | Pin up to three goals, collect Daily Orders and chests, check event points and track an Elder Sparks target | Open each project, missing set or encounter from its summary |
| Challenges → Paths | Clear Greenfields stages 2, 4, 10 and 15 for the four activities. Each pays its daily base reward once per UTC day. Progress and the Challenge Journal survive retries | Select a difficulty or change routes while Adventure continues |
| Grand Library | Five slots unlock through regional progress. Auto Research respects each slot's Gold reserve. Time continues past the Adventure offline limit. Aether Dust counts down during active work | Pause a slot or change its queue |
| Challenges → Crucible | A weekly common character, seed and temporary equipment replace the player's build. Only server-replayed runs qualify for the boards | Retry freely and choose a different upgrade every three fights. Your best clear wears a weekly pin in Rankings from wave 30, improving every five waves through 50. Only the first five milestones pay Sparks |
| Elder Arms | A purchased cooldown cannot be undone. Turning an Arm back on starts a full interval. Elder Sparks come from events, including the Crucible, and the Daily Chest | Compare 3 or 15 minutes, 1 hour or 8 hours on the timeline before buying. The 60-second economy trio costs 440 Sparks beyond unlocks |
| Challenges → Wallet | All eight personal currency balances show their uses. Elder Sparks include the same pending credit as Elder Arms | Tap a row for sources and the remaining Wyrdsteel guarantee. Clan balances are shown separately in Clan |
| Ancient Forge and Runes & Relics | Awaken individual copies. Socketed gear is protected from dismantling and fusion. One Ancient Relic can be active per class | Move stones for free. Check discovered combinations in Encyclopedia |
| Village and Forgotten Paths | Finish Greenfields, bring Brann home and clear all three Forgotten Forge routes for The Buried Forge. Keep discoveries from all nine regions | Read Tavern and Beacon clues and choose a route |

Simulation outcomes stay in game-core. New saves can reach schema 26. The [version selectors](../../packages/game-core/src/rules/version.ts) retain previous combat rules for historical records. Load a known-good older save into a disposable profile when testing a change. Do not copy a progressed candidate save back to an older client.

## Clan expedition · The Bellwarden

Clan previews the flooded nave when the selected world advertises support. See [the expedition journal](EXPEDITION_JOURNAL.md) for eight lasting keepsakes. A login links the current character to a world. Adventure and its offline settlement work independently. Start or join a clan, then tap **Fight solo**. No Expedition Table, party, simultaneous presence or class requirement. Each attempt uses the synced class, equipment and training at full HP against a level-based formation. The expedition does not advance Adventure, spend its HP or move the player into another zone.

| Phase | Threat | Build opportunity |
| --- | --- | --- |
| Drowned Choir | Two singers each hold one fifth of total HP. Both attack from the outset. | Cleave reaches the guardian. Extra attacks give retaliation more chances. |
| Bronze Veil | The veil halves direct physical and magical damage in turn every 2.5 seconds, starting with physical. | Periodic damage bypasses the veil. Either direct type can still progress. |
| Last Toll | Every second strike applies three Death Knell ticks. At half HP the keeper signals one 250% Tidal Surge two seconds ahead. | Sustain through the curse or finish the guardian during the warning. |

Game-core counts the fraction of total enemy HP removed, rounded down to whole percentage points with a minimum of one for any damage. Losing still counts. Excess progress stops at the phase goal. At the first contribution the goal locks at 140 plus 60 per additional member, capped at 440. Four hours of recovery follow each credited attempt across clans. No midnight refresh, expiry, streak or penalty for missing a visit.

Everyone who contributed to the phase earns its page and 10, 15 or 25 Gold respectively on completion, even after leaving. Claim Gold under Clan. The three story pages in Journal stay unlocked. Completing Last Toll immediately starts the next voyage. The latest replay can be watched without spending a turn. See [authority receipts](../technical/ONLINE_AUTHORITY.md) and [playtest notes](../playtests/BELLWARDEN_DA.md). Realms 22 and the disposable phone world use the same expedition rules. Existing currency, character schema, campaign balance and live raid rules are unchanged.

## Village

Tap the Village label on the Adventure wordmark or open Menu → Village. The highest cleared chapter determines the village scene, including on an existing save. Entering a stage does not count as winning it. Each of the five tavern conversations has an opening, a discovery, a chapter outcome and an optional homecoming tied to a personal goal. Skip and Replay only change the presentation. Travel still requires an explicit action.

The smith opens Forge, the bounty board opens the live season and daily Hunts, and the clan hall opens the existing social features. The alchemist sells Pathfinder’s Tonic for 12 Seals. Its ten charges apply on Adventure stage wins, including offline. Companions are the seven cosmetic Lantern Spirits from the Vigil Market and clan shop. Changing a companion has no effect on a fight.

Trophy Hall distinguishes cleared bosses, recorded finds and the fastest rewarded Rift clear at each class’s highest winning level.

## IMPLEMENTED — character and classes

One persistent character has shared Character Level and two learned classes, Active and Alternate. Each has separate Mastery XP. All four classes (Monk, Mage, Warrior, Ranger) are implemented in the current C2-based Codex integration; human validation is still pending. Build changes during a fight are queued to a safe boundary.

## IMPLEMENTED / HUMAN VALIDATION OPEN — four-class promise

Warrior, Monk, Mage and Ranger must all be solo viable. No mandatory Tank/Healer/DPS trinity. Chromium verified class selection, Mastery display and switching on `51b82b7`. Calibration is provisional until human class-feel testing. [Current four-class balance checks](C3_ITEM_EFFECTS.md#validation-boundaries)

## Beacon road

Open **Village → Beacons** or use the shortcut after a failed Push or supported challenge. The old Training Grounds screen, build comparisons and practice links have been retired. Stat points, class skills, archived device notes, the separate daily practice and the game-core analysis tools are unaffected.

Each of the nine playable regions has a brazier with three bowls. The central fire lights when the zone is cleared. Reaching stage 20 alone is insufficient. The left and right fires light after finding half and all of the current class’s regional unique designs respectively, provided the zone is cleared. Each fire reveals a line of a letter on the lantern road. Changing class shows its own set. Find credit uses the union of recorded designs, positive discovery counts and inventory. Duplicate copies cannot add credit. The view never upgrades an old save. Past sales without a surviving discovery record cannot be reconstructed.

Browsing, opening a locked region and reading the letters have no effect on combat. Finds opens the existing device-only tracking and source information. Only an explicit Push or Farm request can change activities, with the same game-core guards and departure rules as Adventure. Watch returns to an active run without restarting it. There is no timer, extra reward claim, stat bonus or added currency.

## IMPLEMENTED — Mastery

Immediately viable, gradually specialized. M1/M5/M10/M15/M20/M25 add or improve class mechanics; other ranks provide a secondary 2.5% class-base-attack foundation per rank above M1, calculated in hundredths. Class XP curves are explicit data. Current parameters and full milestone table: [ITEMS_CLASSES_CONTENT](../technical/ITEMS_CLASSES_CONTENT.md). Techniques remain the majority of measured M1→M20 gain. Keep the tuning fixed during the Android pacing playtest.

## IMPLEMENTED — Adventure

Channel Mana charges during the first two seconds of each standard Push, Farm or Trail fight. One tap grants 50% attack haste for four seconds or until the fight ends. The action uses the current simulation time and carries through a reload or offline settlement. It intensifies active Cinderweaving embers and Mirrorcraft facets. Challenges and unique encounters use their own combat rules.

Greenfields, Darkwood, Ashen Mountains, Wisp Fen, Cinder Spire, Frostveil Peaks, Sunken Kingdom, The Hollow Realm and Worldtree have 20 encounters each. Elites at 5, 10 and 15 each offer a one-time gear and Gold milestone plus a repeatable 12% gear roll. Encounter 20 is the boss. Enemies in a group share the encounter budget.

[The Hollow Realm](../reports/HOLLOW_REALM.md) opens after a Sunken Kingdom clear. Choose Push to enter. The Veil Knight starts with 15% protection against physical hits. Orren starts with 18% against magic. Every six seconds the protected type switches before hits resolve. Damage over time is unaffected. Vesper Moth delays your next attack by 0.2 seconds every fifth hit. One of its ten Mythic finds for your class fulfills Edda's last request.

[Worldtree](../reports/WORLDTREE.md) closes the campaign. After Orren, choose Push to enter. Gallows Knights start with physical protection and Aldren starts with magic protection. These switch type every six seconds. At half HP Aldren loses protection and gives three seconds of warning before one magic strike at 70% power. Find Golden Hare gear to complete Ylva's story.

[Sunken Kingdom](../reports/SUNKEN_KINGDOM.md) opens after a Frostveil clear, including existing clears at the next safe boundary. Select Push to enter. High tide adds one Shoal Ray to the shared budget on stages 1–19. At 55% HP Vaelora warns for three seconds before one extra 70% magic strike. Her defeat interrupts it. Pearl Nautilus closes its shell for two seconds every ten, taking 20% less damage. Its ten Mythic items per class count towards Tor's request.

Frostveil Peaks opens after a Cinder Spire clear. A prior clear opens the route at the first safe fight boundary. Select Push to travel there. At 60% HP Skadiir gets 24 extra armor for three seconds, then strikes for 65% of a basic magic hit. Defeating him cancels the strike. The rare Aurora Stag winds up every fourth attack for one extra second and hits at 140% power. Its ten Mythic gear designs per class are exclusive to the encounter. Find any one to finish the return quest for Runa. The chapter VI star and story use existing progress and discovery records.

Push attempts the selected zone and automatically advances within it. HP carries over, with configurable recovery (current default 18% max HP) between stages. Defeat loses run progress, not previously earned XP, Mastery, gold or gear. Successful full clears pay a cache, unlock the next zone and Farm the completed zone; entering the next zone is manual.

Farm repeats cleared content; safe fallback chooses completed content, with a Trail fallback before a safe full clear exists. Current app glue resumes safe farming after defeat so a result screen does not leave the character silently idle. A failure result remains a decision point to review/retry the build.

Closing or suspending is not death. Checkpoints reconstruct the run; offline uses the same simulation, capped at 24 h. Failed offline Push stops risky attempts and uses remaining time for safe Farm. Successful offline Push farms the just-cleared zone, never pushes the next one.

The Elder Root and its sproutlings deal 90% extra base damage per character level below 9. The Hollow Matron and her brood use the same rate below 18. The Caldera Drake deals 130% extra per level below 25. At or above each target the boss deals base damage. A build can clear earlier. Compared with the build-progression catalog, final encounter health increased 20% in Greenfields and 30% in Darkwood and Ashen. In the latter two regions, the elite gained 25% health and stages 6–9 gained 12%. An Ashen stage awards base Mastery XP of `round((20 + 3 × encounter level) / 10)` before its role multiplier. Its clear cache awards 28 Mastery XP.

From content 0.27, the Greenfields stage 20 Sproutling channels for two seconds before restoring up to 1% of Elder Root’s maximum HP at 6, 12 and 18 seconds. A dead caster or target cancels the channel. The hero must defeat both. Area attacks can kill the Sproutling first. A focused attack can finish Elder Root before the next pulse. [Paired Push results](../reports/ELDER_ROOT.md) cover both strategies.

Content 0.28 changes three encounters and the four paths of each class.

- In Darkwood, the second brood hatches at 6s. With living brood and 40% HP or less after hatching, Hollow Matron can spend 2s weaving one shield worth 4% of her maximum HP. Clear both brood to cancel or strip it. Damage can also break the shield.
- At half health in Ashen Mountains, Caldera Drake telegraphs one eruption for 2s. Finish the fight or guard against an additional hit at 25% of strike power.
- Ashen King changes to 80% attack intervals and 80% strike power at two thirds HP. At one third he returns to normal speed and power and takes 10% more damage. The changes apply on every tier.
- A completed path automatically releases its signature attack every sixth basic hit. Intermediate and Hunt choices retain their existing talent IDs, point costs and refund flow. Check the icon in Skills for exact conditions. See [path effects](../../tools/sim/path-identity/effects.md) and [the final three adjustments](../../tools/sim/path-identity/revision.md).

Darkwood and Ashen Mountains stages and caches grant ×1.5 XP below level 18, ×3 XP at levels 18–24 and ×1.5 Mastery below level 25. First elite wins grant 20,000 and 100,000 flat XP respectively. First bosses add 120,000 and 300,000 XP to the first cache. The existing reward markers prevent repeated claims. Caldera Drake and the Wisp Fen boss gain 15% damage per level below 25. Wisp Fen HP budgets are 88% of their 0.34 values. Ongoing fights keep the catalog they started with. Level thresholds, existing XP and late progression stay intact.

Starting at character level 25, Adventure stages and clear caches pay 54% of their base character XP, rounded to the nearest whole point. The level at the start of the fight sets the rate for both rewards. A saved fight uses the catalog it started with through settlement.

Four fresh characters starting November 28, 2026, checked in at 08:00 and 19:00 UTC. On the build-progression catalog they cleared Ashen Mountains in 6.5–7.5 elapsed days, reached the final Crown rank in 47–87 days, and collected their last permanent goals in 89.5–94.5 days. The final finds were Legendary gear for their two learned classes. Seasonal completion also depends on the install date and the class used before a season closes.

On the Rift catalog, the four twice-daily starters cleared Ashen in 24–31 days and finished permanent progression in 134.54 days. Two new characters on the Monday/Thursday schedule cleared Greenfields on day 2 and Darkwood on day 19. The Mage/Warrior cleared Ashen on day 75 and the Ranger/Monk on day 107. Both bought their first Rift Art on their first return. Starting the same characters on July 25 let them finish both dated seasons and every permanent solo goal in 355 and 348 days respectively, with 34.17 and 33.51 hours of scheduled play. These are deterministic campaign runs.

Run `node --import tsx tools/sim/completion.mjs warrior 1 200 twice 2026-11-28` for two daily check-ins. Use `mage 2 380 twoweekly 2026-11-28` for a 30-minute install followed by 20 minutes every Monday and Thursday at 19:00 UTC. Use `ranger` for the complementary Ranger and Monk collection. The simulator checks solo wearable items, every Forge recipe tier, both Masteries and promotions, the default nodes of each core path through respecs, every class Hunt reward, all learned-class Rift Arts at rank three, the Crown, and both scheduled seasons. Its report lists missed goals when a season expires or the day limit runs out.

Append `emberbound-content/0.13.0-build-progression` after the start date for the preceding balance. After permanent completion, the model compares owned weapons, both skill capstones and both class arts in fixed-seed Sparring. Append `emberbound-content/0.14.0-rift-hunts sparring` to use practice results to choose a weapon before real upper-tier King attempts.

### Unique Zone Encounters

Each playable zone has a rare enemy that starts a dedicated automatic fight as soon as it appears. Its health and effective damage per second roll 50–75% above the zone boss formation. Offline catch-up can finish the fight and award loot without input. Defeat the enemy before its 90-second escape timer to receive exactly one random locked piece from the zone’s ten-piece pool for the active class. Consecutive victories can award the same piece. [Encounter roster, traits and boss comparisons](UNIQUE_ZONE_ENCOUNTERS.md)

## IMPLEMENTED — gear and loot

Six slots: Weapon, Head, Chest, Gloves, Boots, Ring. Fixed named definitions and uniquely identified owned copies; UI groups duplicates. NEW status persists and comparison marks that group's copies reviewed. Loadout opens a slot-filtered item list, followed by in-place comparison; equip may be queued. Build summary describes stats/effects, not a universal rating. No Equip Best.

Rare and Epic Precision, Tempo and Bulwark gear introduce all three styles in every slot. Legendary weapons join their normal loot and Forge pools as soon as the source allows Legendary weapons. Legendary boots of those styles join at character level 22, headpieces at 24, chests at 26, gloves at 28 and rings at 30. The character level at fight entry applies to stage and cache drops. A Forge fusion uses the current character level. Existing owned pieces can be equipped at any level.

From the loot-rules catalog, ordinary stage, elite, boss and repeat-cache gear chances are 20% lower. A normal stage rolls up to 1.2% and a boss up to 3.2%. First-clear caches, milestone items and exclusive rewards keep their existing rules. Gear → Inventory → Loot rules sets each rarity to Keep, Auto-salvage, or Auto-merge where a recipe exists. Rules start on new ordinary drops and run during offline play. Preview inventory cleanup applies the same choices to existing ordinary gear for the active class. Forge outputs are kept.

Adventure's sky tracker shows the ready Promotion Trial, first unclaimed daily Hunt and current open Rift. Tapping an available challenge enters it through the same save and entry flow as Challenges. An unfinished trial shows the active build's level and Mastery requirements. Completing a reward removes it from the available activities until its own reset.

On Adventure victories, coins and XP sparks travel from the last defeated enemy to the run counters. Kept equipment flies to Gear. The green Gear badge names the first slot and counts any other slots with unseen wearable gear above the higher of worn and queued rarity. A visible comparison acknowledges only the represented IDs. The diamond in Gear indicates a possible set threshold regardless of rarity. When those slots are covered, an amber forge mark appears if Auto forge can complete a protected recipe with the available Gold.

### Daily adventures and player goals

Open Adventure → Today for [daily practice, orders, weekly chests and personal goals](../reports/DAILY_ADVENTURES.md). The icon shows the number of unclaimed daily rewards and chests that are ready. Pinning a goal adds its progress to the button. The sky tracker, new-zone confirmation and Welcome back receipt keep their existing roles.

### Targeted rewards and collections

The Bestiary derives Forgotten Paths records from the two cleared-room counters in each region. Only victories reveal a route or boss tell. One room can introduce several species. Three creatures of the same kind in that room mark a single sighting. These records grant neither extra knowledge nor Farm access. The Journal keeps its 48 paid objectives and existing claim bits. Four illustrated crests each have seven further cosmetic distinctions based on persistent deeds, collection history and research. Viewing either collection never writes progress.

The Vault displays the Waystones for a full clear at the current UTC day. The first clear at each difficulty and first hidden clear each add five independently of the daily payment. Each curse contributes one percentage point to the normal Wyrdsteel roll. After 19 eligible clears without a find the displayed probability is 100%. The actual receipt uses the day of settlement.

Challenge screens and Encyclopedia → Regions show the selected weapon, eligible clears, next chance and remaining guarantee. Each class keeps separate progress for each item. Eligible encounters resolve in simulation order during offline farming. [Progression, loot and balance measurements](PROGRESSION_OVERHAUL.md)

## Skill trees and daily Hunts

Each learned class receives a combat point at levels 2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38 and 40. The first point selects one of four combat paths. Tiers 4, 8 and 12 each have two alternatives. Each class gets a separate utility choice from its first Hunt and one stat point per character level. See the [complete skill and reward tables](../reports/BUILD_REWARDS_CATALOG.md).

Warrior also has Ironbound and Breaker, Monk has Dawn Palm and Hollow Bell, Mage has Stormcall and Frostscript, and Ranger has Deadeye and Trailblazer.

| Class | First path | Second path | Class stat upgrades |
| --- | --- | --- | --- |
| Warrior | Red Blade builds and consumes bleeding wounds. | Shieldwall retaliates when enemies hit through to health. | Bleeding Strikes damage and duration |
| Monk | Gale Fist uses haste windows for extra strikes. | Stone Form heals on rhythmic hits and counters incoming attacks. | Restoring Rhythm healing and cooldown |
| Mage | Cinderweaving stacks embers and deals area damage. | Mirrorcraft starts behind a ward and replenishes it during combat. | Ignition damage and Arcane Ward strength |
| Ranger | Forked Bow spreads shots and poison through packs. | Adder Fang stacks venom on a single target for a burst. | Poisoned Shots damage and duration |

Each class can train Health (+15 maximum HP), Attack (+2) and Armor (+2), plus its two class stats. Each basic stat has 14 successive ranks and each specialty has six, at one base-stat point per rank. Stat training is available with any path or before choosing one. Skills trigger during automatic combat.

Character opens **Skill tree** and **Stat tree** separately. Players can review, save or discard changes in each tree. Changes saved during combat take effect after the current fight. Refund the last trained skill first. **Reset skills** can retain stat ranks or refund both trees for free. Restoring a saved build replaces the entire allocation at the combat boundary. On upgrade, single-path builds carry forward. A class with points in both old paths gets its points back to choose again. An in-progress fight settles with its original build and all earned level and Hunt points remain available.

Each clear of Greenfields, Darkwood or Ashen Mountains opens that region’s Hunt roster. At midnight UTC the two opponents in each unlocked region alternate. Greenfields has Brambleback and Mossfang, Darkwood has Gloamweaver and Barkbreaker, and Ashen Mountains has Cindermaw and Ashrunner. Victory after a manual entry pays once per region and UTC day, using the entering class and day even if the fight finishes after reset. Defeats can be retried. Victories grant three times the old Hunt XP, four times the Mastery XP, gold and class-exclusive gear. The first regional Hunt win for each learned class still grants a permanent skill point.

The first skill edit or Hunt entry uses save schema 7. Older saves keep earned
items and progression. The loader still accepts and retires the discontinued
schema 6 Hunt state using the existing migration.

### Daily Rift Hunts

Defeat the Greenfields stage 5 elite to open **Challenges → Rifts**. Ironroot Sentinel, Glasswing Wisp, Cairn Colossus and Emberveil Seer rotate over four UTC days. Preview tomorrow’s opponent and drop before committing. The opponents scale with character level at entry. Physical pressure, armor and attack speed vary by opponent. The first victory each day awards three Rift Shards, 1,500 XP, 240 Mastery XP and the entering class’s Epic drop. The drops are Ironroot Mantle, Glasswing Loop, Cairn Gauntlets and Emberveil Crown respectively. Defeats can be retried. In-flight fights keep their entry reward. The character retains its best rewarded clears by boss, class and level.

The character shares Shards across its two learned classes. Each class has two arts and can equip one at a time. Ranks cost 6, 9 and 15 Shards. A purchase learns and selects the art. Switching owned arts is free. An in-flight build keeps its original art and rank until the fight ends. Learning all four arts at maximum rank on one character costs 120 Shards, or 40 rewarded victories.

| Class | First art | Second art |
| --- | --- | --- |
| Warrior | Iron Riposte retaliates after health damage. | Siegebreaker delivers an extra single-target hit. |
| Monk | Stillwater Breath heals every fourth hit. | Quickening Form opens attack-speed windows. |
| Mage | Starfire Brand stacks a burn. | Prism Nova hits every living enemy. |
| Ranger | Marked Quarry increases finishing damage. | Crosswind Volley spreads hits and poison across a pack. |

The first Rift entry promotes a save to schema 8. The previous catalog remains available to finish and replay an existing solo fight. Zone clears and owned items carry forward.

Monks wield wraps, knuckles and quarterstaves. Mages wield staves, wands and ritual knives. Warriors wield swords, axes, maces, greataxes and greatswords. Rangers wield bows and crossbows. All six slots, including rings, have class-specific gear at every rarity.
Formerly shared armor and rings have one version per class with identical stats
and effects. Adventure drops and clear
caches use the class that fought. Forge results use the active class. Encounter
level gates and zone rarity ceilings still apply. [Effect contract](C3_ITEM_EFFECTS.md).

From Rare onward, every class and slot also has Precision (attack/crit), Tempo
(attack speed), and Bulwark (health/armor) alternatives. Two matching pieces
activate their traits. Four and six unlock further bonuses, with an additional
named talent for the complete set. Rarities can be mixed. Gear stores three named
builds per learned class with their equipment, skills, stat ranks and Rift Art.
Human balance validation remains open. [Build options](GEAR_BUILD_OPTIONS.md).

Stillbell, Anvilwatch, Glassfire and Thornrunner each add six mixable Rare and Epic pieces for one class. Their effects support ward-powered strikes, armor-scaled blows and attacks against afflicted targets. [Class wardrobes](GEAR_BUILD_OPTIONS.md#class-wardrobes)

Gear includes name and effect search, rarity filters, and a NEW filter. A class
only sees compatible gear in Loadout, Inventory, Forge and the gear encyclopedia;
copy counts and NEW badges follow the same active-class view. Other classes' copies
and review state stay saved and become visible when that class becomes active.
A class switch returns incompatible gear to inventory and fills empty slots with the
first compatible owned copy by acquisition order. In an older save, shared copies
become versions for the active class at a safe fight boundary; an unequipped copy
queued for the alternate class becomes that class's version. IDs, locks, bonuses,
and review state are preserved. An incompatible old equipped weapon gets a
same-rarity replacement, retaining the original copy in inventory. Archived shared
definitions remain available to replay old fights but cannot drop or be forged.

Combat presentation uses animated poses with idle motion, anticipation, attack
steps and hit recoil. Health bars remain steady; damage and contact effects still
follow the deterministic event log. Large character portraits play their idle
animation and pause when hidden or when reduced motion is requested.

Character appearance follows the six equipped copies in combat, the header, and
Character/Gear portraits. Each named class item supplies its own visual layer and
matching inventory icon. Signature variants and promotions share their source illustration. Every new character starts with an empty inventory and
all six equipment slots empty. Empty slots show plain clothing, bare hands/feet, or an
uncovered head. Mixed rarities remain visibly mixed. Queued equipment appears only
after it becomes equipped, and current combat uses the fight's pinned build.
An unlocked design chosen in Encyclopedia → Gear → Try on can override the
appearance of an occupied slot for the active class. Only the class and design
choice persist. A look never changes combat stats. Restore equipment look clears it.
An empty Weapon slot uses a bare-handed guard, melee approach, punch and physical
contact effects for every class. Equipping a weapon switches the attack pose,
wind-up and effects to wraps, sword, staff or bow at the same safe build boundary.
Weaponless attacks do not launch arrows or staff bolts; class mechanics and logged
damage timing remain authoritative.
Bare-handed movement uses a longer approach, visible contact and continuous return
through both recovery poses. Incoming hit reactions wait for that return; health
and damage effects still update at their logged times.

## Workshop · 20.3

After Greenfields, Forge → Recipes exchanges a selected spare Brambleback Signet, 80 Gold and 3 Forge Scrap for a locked Rare Briar Tempo Band. The confirmation identifies both the consumed copy and the retained one. Equipment stays in place. The normal Forge and salvage rules still apply after unlocking the result.

In Gear → Inventory → Copies, Modify offers one free chest rune, Ember (+2% final Attack) or Oak (+3% maximum HP). Legendary class chests also offer Quickened. Eligible Legendary weapons can trade 2 raw Attack for 15 HP. See [the class effects and training combinations](../reports/WORKSHOP.md). Remove effects before consuming any modified copy. A saved build always follows the exact copy, including its latest changes. Equipped changes wait until the next fight. Existing replays retain the old equipment values.

## INTEGRATED FOR WEB TESTING / HUMAN VALIDATION OPEN — Forge V1

Individual and bulk fusion use the same same-slot recipes and deterministic item resolver. Equipped, locked, queued and saved-loadout copies are protected. A promotion carries a signature or Legendary anchor into the next tier. Ordinary results roll from discoverable class gear. Greenfields unlocks up to Rare, Darkwood up to Epic and Ashen up to Mythic. Save readback precedes confirmation. [Forge costs and measured income](PROGRESSION_OVERHAUL.md)

## INTEGRATED FOR WEB TESTING / HUMAN BALANCE OPEN — single-copy salvage

SALVAGE-008 adds explicit review/confirmation of one concrete owned copy in Gear.
Locked, equipped, queued and saved-loadout copies are protected in UI and core. Each consumed copy awards its fixed Gold value and one to six Forge Scrap according to rarity. Both rewards and item removal are saved together.
Retries cannot pay twice; schemas 1/2/3 remain unchanged. [Approved rule](C3_SALVAGE.md).
Manual batch salvage uses the same rewards and commits the selected copies together.
The controlled Chromium flow verified single and batch salvage, including recovery
after an injected save fault. Human balance and native acceptance remain separate gates.
[Batch salvage contract](C3_BULK_SALVAGE.md)

## IMPLEMENTED / HUMAN VALIDATION OPEN — Solo Bosses and Artifacts

The Ashen King unlocks after the first Ashen Mountains clear and has five permanent tiers. Each attempt runs automatically from full HP. Defeat and timeout retain completed tiers. Online auto-push is optional. Offline play finishes the active tier and then farms safe Adventure content.

The Ashen Crown grants both classes a permanent Attack bonus that upgrades at tiers 1, 3, and 5. The first attempt creates a schema 4 save. [C4 rules and validation](C4_SOLO_BOSSES.md)

## Seasons and weekly Clan rewards

The recurring 14-day Season opens two missions a day for the first eight days. The last six are catch-up days. Each of the 16 missions pays 12, 16 and 20 Vigil Seals in three tiers. The trail counts this event’s earnings at 72, 216 and 420. Spendable Seals and permanent purchases carry forward. Personal orders still rotate every eight hours and grant Gold.

Clan missions reset Monday at 00:00 UTC. Verified work adds shared contribution before a claim. Earn 10 personal contribution for access to unlocked Clan chests. The first clan you score for holds your contribution until reset. Claim All collects ready personal Tokens and unlocked chests. A member can earn at most 80 Tokens a week. The personal shop rotates every eight weeks. Clan Marks remain in the shared treasury for projects.

See the [mission and chest thresholds](../reports/BUILD_REWARDS_CATALOG.md#clan-missions), [shop rotations](../reports/BUILD_REWARDS_CATALOG.md#rotation-schedules) and [measured examples](../reports/BUILD_VERIFICATION.md).

## OPEN — balance

The next C1 pacing playtest is on the REDMAGIC 11 Pro. Short-fight drop scaling awaits a decision. Do not translate an old Godot feature into an IMPLEMENTED claim for TypeScript.
