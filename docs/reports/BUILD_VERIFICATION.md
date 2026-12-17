# Gear, paths and recurring rewards

The implementation at `8fca5d1` follows `998c8ac` on main. The [full catalog](BUILD_REWARDS_CATALOG.md) lists seven sets, 312 set pieces, 200 Adventure exclusives, eight Vault rewards, Hunt and signature gear including promotions, all 16 paths, both shops and the weekly tables.

## Player notes

- **↑ Boots +1** means Boots and one other slot have unseen, wearable pieces above the higher of your worn and queued rarities. Tap a marked slot. Seeing the comparison clears the represented copies, even if you keep your gear. A diamond marks a possible set threshold.
- Tap a set above the six slots to check individual traits, missing slots and sources. Compare a replacement and open **Build changes** for the effects you gain, lose and keep. Tracking is a per-class reminder on this device. It does not change drops.
- Save three named builds per learned class. A fight keeps its original build. Changes take effect after settlement. Resetting the combat path can keep your stat ranks. A Hunt point buys a utility on the chosen path.
- Unspent Vigil Seals carry forward. The new event’s reward trail starts at zero. Clan contribution unlocks shared chests. Only you can spend your Clan Tokens. Equip permanent styles under **Seasons → Market → My collection**.

## How to read the comparison

At level 22 the primary pack measure is mean combat time. The timed encounter measure is mean time with a 90-second cost for failure. Lower is better for each. The same 300 seeds, 4001–4300, were held out from tuning the class pairs. Uncertainty is the approximate 95% interval half-width from the paired sample standard error. Results describe these scenarios, without adjustment for multiple comparisons. Rates are combat-only clears per hour, excluding rest, menus, finding the target and entry limits.

| Darkwood | Pack clears/h, full → hybrid | Full saves per pack | Timed wins, full → hybrid | Median seconds on wins | Hybrid saves per timed attempt | Hybrid saves vs identical stats with both exclusive effects disabled | Mean end HP, full → hybrid |
|---|---:|---:|---:|---:|---:|---:|---:|
| Mage | 877 → 836 | 202 ± 61 ms | 300 → 300 | 57.042 → 54.450 | 2.512 ± 0.223 s | 6.611 ± 0.232 s | 599 → 454 |
| Warrior | 742 → 692 | 355 ± 97 ms | 300 → 300 | 56.450 → 55.494 | 1.255 ± 0.261 s | 7.666 ± 0.250 s | 727 → 417 |
| Ranger | 1046 → 1006 | 137 ± 31 ms | 300 → 286 | 61.954 → 57.798 | 2.942 ± 0.658 s | 8.074 ± 1.106 s | 164 → 97 |
| Monk | 665 → 629 | 311 ± 34 ms | 300 → 300 | 64.101 → 63.356 | 0.784 ± 0.132 s | 9.386 ± 0.132 s | 610 → 617 |

All four pairs cross over on these metrics. Ranger lost 14 of 300 attempts. For a scarce appearance, keeping six is rational when a reward matters more than speed. Disabled Ranger won only 232. Every pack attempt won. Mage’s median pack time tied at 4.242 s even though the averages differed.

### What changes in each build

Slots below follow weapon, head, chest, gloves, boots and ring. Unqualified names belong to the named set. All eight replacements are rare, from Harvest Hart in Greenfields. A timely win grants a specific one with probability 0.10. On average, collecting both specified pieces takes 15 timely wins if starting with neither. Encounter checks roll independently at 1% per eligible minute. These costs do not enter the combat comparison.

| Class | Six pieces | Tested hybrid in the same slot order | Lost at six → five | Retained at four |
|---|---|---|---|---|
| Mage | Glassfire Staff, Diadem, Robe, Gloves, Boots, Loop | Staff, Seedseer Hood, Lamplit Husk Mantle, Gloves, Boots, Loop | Stray Spark, Kiln Bloom | Glass Veil |
| Warrior | Anvilwatch Blade, Helm, Cuirass, Gauntlets, Greaves, Signet | Oakhide Falchion, Helm, Cuirass, Gauntlets, Greaves, Hawthorn Seal | Hot Rivets, Hammer Fall | Hard Temper |
| Ranger | Thornrunner Bow, Hood, Cloak, Grips, Treads, Band | Bow, Hood, Haytrail Jack, Grips, Treads, Vetchseed Ring | Briar Net, Greenflight | Thorn Point |
| Monk | Stillbell Wraps, Circlet, Mantle, Cuffs, Treads, Band | Cloverbound Handwraps, Circlet, Fallow Grove Vest, Cuffs, Treads, Band | Bell Guard, Bell Peal | Still Water |

Each swap also removes the outgoing piece’s own trait. Proc counts below are totals over the 300 timed attempts.

- **Mage** loses Silver Lining and Glass Scorch. Mirrorcraft and Glass Veil supplied enough ward for 3,017 Husk strikes, versus zero in short packs. Seedseer added 1,895 burns. The chest spends ward before the Vault ring in a simultaneous check.
- **Warrior** loses the armor-scaled weapon hit and Signet stack spending. Oak Answers triggered 2,677 times, Hawthorn applied 5,070 bleeds and struck 1,621 times. A fully absorbed hit cannot trigger a health-damage counter. Four Anvilwatch with Bulwark weapon and ring took 61.246 s median and ended at 451 HP on average.
- **Ranger** gained exactly 600 Haytrail haste triggers across packs and zero against the isolated enemy. Vetchseed triggered 5,349 times on the timed foe from the wearer’s stacks. The loss of control and secondary attacks costs safety. The 2+2+1+1 alternative below won 298 attempts.
- **Monk** never triggered the low-health Clover heal on this timed target. Other heals supplied excess for Fallow’s bank. The new ward-dependent sixth consecutive hit triggered 2,961 times. Keeping Stillbell’s critical heal on the weapon with Fallow chest and Bulwark boots instead gave 72.162 s and 608 ending HP. Dawn Palm provides a timed healing alternative with no item requirement.

### Other obtainable choices

Median Darkwood timed wins in seconds. The no-set kit uses ordinary non-signature items. The trio uses Precision weapon/head, Tempo chest/gloves and Bulwark boots/ring. Split keeps both Harvest Hart items and two class pieces, adding a Tempo weapon and gloves for Mage, head and chest for Warrior, weapon and head for Ranger, or head and gloves for Monk. The Hunt replaces the ring with the Brambleback reward. The Vault replaces boots and ring. Each 4+2 uses Bulwark in the two Harvest Hart slots. The prior column uses the archived 0.25 tree and item definitions.

| Class | Prior full / hybrid | 4+2 | Trio | Split | Hunt | Vault | No set | Full Precision | Full Tempo |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Mage | 58.440 / 58.440 | 64.450 | 41.853 | 48.942 | 61.284 | 58.102 | 47.450 | 42.950 | 42.636 |
| Warrior | 58.517 / 60.200 | 61.246 | 36.834 | 45.397 | 57.350 | 55.340 | 41.450 | 35.158 | 38.304 |
| Ranger | 64.642 / 59.216 | 62.515 | 42.948 | 55.450 | 65.092 | 64.140 | 47.450 | 39.459 | 46.810 |
| Monk | 67.369 / 74.553 | 72.137 | 43.782 | 51.628 | 75.788 | 73.929 | 47.546 | 40.860 | 47.496 |

The class sets are situational. Two-piece mixes and ordinary gear can outperform both sides of the headline pair. No social drop was necessary. The first general-set pass had full Tempo leading every Darkwood activity by median among those shared kits. Moving its procs toward kills and extra targets changed timed medians from 33.643 to 42.636 s for Mage, 31.569 to 38.304 for Warrior, 38.791 to 46.810 for Ranger and 38.028 to 47.496 for Monk. It remains strong in packs. Precision and Thorn Point still share 8% penetration. Glass Veil and Rampart share 3% starting ward. Their other traits and complete effects differ. Ward openings add up to the largest cap. Direct penetration sums to at most 100%.

The level-40 Ashen Mountains comparison includes all 16 paths with the first utility, each class set, its two-item hybrid and both tier-eight choices. Gale Fist led the original Monk comparison. Hollow Bell’s revised Peal deals 95% Attack every third hit only while at least two foes remain. Across the three isolated Vault waves it recorded 10.666 s median with Stillbell against Gale Fist’s 11.125 s. It gave up single-target time. Some higher-zone timed encounters had no wins with the fixed rare/epic budget, including Cinder Spire. Do not extrapolate those runs to endgame promoted gear.

### Path ideas

These pairings are starting points, without a claim of optimal play.

| Path | Full set and interaction | Partial build to try |
|---|---|---|
| Red Blade | Anvilwatch rewards ongoing Bleed | Four Anvilwatch plus Oakhide and Hawthorn for fresh stacks |
| Shieldwall | Bulwark sustains counters | Four Bulwark plus Anvilwatch Blade and Helm for armor and retaliation |
| Ironbound | Anvilwatch restores ward | Four Anvilwatch plus Bulwark chest and ring for defense |
| Breaker | Precision rewards finishing | Four Precision plus Oakhide and Hawthorn for steady single-target pressure |
| Gale Fist | Tempo speeds up successive kills | Four Stillbell plus Cloverbound and Fallow for warded hits |
| Stone Form | Stillbell banks healing | Four Stillbell plus Fallow and Cloverbound for a late strike |
| Dawn Palm | Stillbell supplies overheal | Four Stillbell plus Fallow and Cloverbound for two uses of excess healing |
| Hollow Bell | Tempo chains pack attacks | Four Tempo plus Stillbell weapon and gloves for recovery |
| Cinderweaving | Glassfire rewards burns | Four Glassfire plus Seedseer and Husk for extra fire lines |
| Mirrorcraft | Glassfire protects the opening | Four Glassfire plus Seedseer and Husk for ward spending |
| Stormcall | Tempo spreads discharges | Four Tempo plus Glassfire Staff and Robe to retain a ward source |
| Frostscript | Precision rewards a long focus | Four Glassfire plus Seedseer and Husk against one foe |
| Forked Bow | Thornrunner spreads Poison | Four Thornrunner plus Haytrail and Vetchseed for transfers |
| Adder Fang | Precision helps execute | Four Thornrunner plus Haytrail and Vetchseed for stack payoffs |
| Deadeye | Precision adds wounded damage | Four Precision plus Thornrunner bow and gloves for Poison |
| Trailblazer | Tempo grants speed after kills | Four Thornrunner plus Haytrail and Vetchseed for repeated openings |

## Combat protocol

Run `node --import tsx tools/sim/builds.mjs`, then repeat with `--shared` and `--forks`. Results go to the ignored `tools/smoke/out/builds-review` directory. The CSV files contain wins out of 300, median milliseconds among wins, mean end HP across attempts, combat clears per hour, total trigger counts and mean damage by source. JSON also includes all six base IDs per kit and paired observations for the main comparisons. The main run has 1,060 rows.

- Each character uses actual instances at level 10 in Greenfields, 22 in Darkwood and 40 in Ashen Mountains and Cinder Spire. Mastery is half character level. Invest in Health up to the track limit of 14. Take the first option at each unlocked fork. Main paths are Mirrorcraft, Red Blade, Forked Bow and Stone Form. No Rift Art, promotions or seasonal buffs. The dedicated path study grants the first Hunt utility. The historical comparison uses the previous skill schedule.
- Match the unpromoted class set’s rarity by slot in the ordinary comparisons. Mage and Warrior have three Epics each, Ranger and Monk two each. All other slots are Rare. Source-specific replacements use their actual rarity, including downgrades. The disabled variant keeps those exact items and removes the two standalone mechanics only.
- Each kit faces a pack, an elite, a final stage, a 90-second unique and three isolated Briar Vault waves. Those solo waves start at fresh HP and end on the first failure. They measure effects against the enemy lineups. The separate party test below measures actual party clears.
- Mean hybrid damage per Darkwood timed attempt, rounded to whole points, follows the engine’s attribution.

| Class | Basic | Item | Class | Damage over time |
|---|---:|---:|---:|---:|
| Mage | 6,508 | 3,240 | 4,030 | 1,545 |
| Warrior | 5,596 | 1,894 | 6,287 | 4,271 |
| Ranger | 6,464 | 1,411 | 5,891 | 3,923 |
| Monk | 9,001 | 2,119 | 2,657 | 0 |

## Briar Vault

`node --import tsx tools/sim/vault-window.mjs` uses seeds 4001–4100, three same-level members, no trained talents and full Glassfire, Thornrunner and Stillbell. Each level won 100/100. Median combat lasted 13.145 s at 10, 8.305 s at 22 and 5.214 s at 40. The daily entry window determines farming cadence. A leader spends the day’s one lead even on defeat. The existing reward limit of three wins including borrowed participation still applies to ordinary rewards.

The server rolls once for an eligible winning leader’s recorded class. The 15% bonus splits equally between Briarheart Seal and Wayfarer’s Treads. A specific item averages 13.33 eligible wins, with a median of nine. Its chance by win n is 1 − 0.925ⁿ. Lending a snapshot does not grant equipment. The authority retry test forces a winning roll with seed 12 and submits concurrent identical requests. It received one locked pair of Treads. The delivery path can defer collection when storage is full. Existing Gold and Marks remain separate. No previous gear pool lost probability and no new set or rarity was added.

## Sixteen weeks of purchases

`node --import tsx tools/sim/markets.mjs` exercises real mission, reward and purchase functions with synthetic activity. It covers eight solo events and two independent Clan rotations. The baskets model fixed activity. Actual player behavior may differ.

### Vigil Seals

Each event opens two missions a day for eight days, then allows six catch-up days. Sixteen missions worth 12 + 16 + 20 each give 768 Seals. The trail counts this event’s earnings at 72, 216 and 420. Daily Gold contributes zero. The upgrade retains the live wallet and purchases once. Previously expired balances have no recoverable history. Spending does not change the trail.

A single first tier buys a 12-Seal purse or tonic as early as day one. The first Scrap bundle costs 16. The script settles boards on day nine. Active earns all tiers, casual adds limited progress across six activities, and missed skips events three and seven. Each attended event tries the relic, one purse, one Smith’s bundle and affordable featured collection items.

| Mode | Earned | Spent | Left | Relics | Purses / bundles | Frames / outfits / familiars |
|---|---:|---:|---:|---:|---:|---:|
| Casual | 1,664 | 1,320 | 344 | 3 | 8 / 8 | 3 / 3 / 2 |
| Active | 6,144 | 1,460 | 4,684 | 3 | 8 / 8 | 3 / 3 / 3 |
| Missed | 4,608 | 1,404 | 3,204 | 3 | 6 / 6 | 3 / 3 / 3 |

The 12 offers include the existing 48-Seal relic and 12-Seal tonic. Victory sparks keep Rift Shards exclusive. Savings accumulate rapidly once a theme repeats. There is no repeatable permanent stat purchase. Heavy tonic spending and long-run Forge acceleration still need monitoring.

### Clan Tokens

Monday 00:00 UTC starts the week. The first ledger access settles outstanding claims and freezes targets based on verified activity in the preceding week, bounded to 1–20. A new clan starts with its founding roster. A member must contribute 10 personally to receive shared chests. The first clan in which they score holds that week’s contribution. Leaving settles earned rewards. Balances and styles stay personal.

Two first tiers in a one-member clan pay four mission Tokens and unlock five from Chest I. This can buy Gold for six or Scrap for eight during week one. The five first tiers give 25 contribution and 25 Tokens including chests I and II. Full completion gives 100 contribution and 30 + 50 Tokens, or 640 per eight weeks. Two regulars can reach the last chest at 140 without raiding.

| Mode | Roster | Earned per observed member | Spent | Left | Gold / Scrap purchases | Frames / outfits / familiars |
|---|---|---:|---:|---:|---:|---:|
| Casual | 1, 2, 5, 20 | 400 | 304 | 96 | 16 / 16 | 2 / 0 / 0 |
| Active | 1, 2, 5, 20 | 1,280 | 924 | 356 | 16 / 16 | 2 / 2 / 2 |
| Every fourth week missed | 1, 5, 20 | 960 | 868 | 92 | 12 / 12 | 2 / 2 / 2 |
| Every fourth week missed | 2 | 880 | 868 | 12 | 12 / 12 | 2 / 2 / 2 |

Staggered absences in the two-member case cost the observed player four final chests. The example baskets buy the first supply price once per attended week. The active Clan basket adds 1,600 Gold and 160 Scrap from the shop over 16 weeks, plus 1,920 Gold and 192 Scrap from chests. The active solo basket adds 960 Gold and 96 Scrap in purchases. Neither store sells skill points, gated drops or additional attempts.

## Skills, elapsed time and save migration

One learned class can spend up to 14 core points on one path. Tiers 4, 8 and 12 each cost one point for either side. The first Hunt adds one utility choice independently of level points. Stat ranks and Mastery remain separate. A second class gets its own allocation at the character’s level.

| Tier | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Level | 2 | 5 | 8 | 11 | 14 | 17 | 20 | 23 | 26 | 29 | 32 | 35 | 38 | 40 |
| First observed hour | 0.03 | 0.12 | 13 | 37.12 | 89.5 | 133 | 192 | 425.5 | 877 | 1,621 | 2,465.5 | 3,360 | 4,313.5 | 4,981 |
| Retained old level | 2 | — | 8 | — | 16 | — | — | — | — | 30 | 32 | 36 | — | 40 |

The calendar row is one Mage/Warrior simulation with `node --import tsx tools/sim/completion.mjs mage 17 300 model` during development, before the final Tempo adjustment. Times reflect check-ins. The level gaps are at most three, but 35 to 38 took 953.5 hours, almost 40 days. Level 40 took 207.5 days. The run did not finish both classes’ gear collections, Mage Mastery, Mage Cindermaw and the third Hollow Frost tier. Global XP stayed unchanged. The long wait warrants further pacing tests.

Legal legacy paths keep their old IDs and effects. The new budget is calculated from character level each time. It cannot grant an extra balance on reload. Existing later IDs work across the new gaps. Missing choices still have to be filled before advancing. The old Hunt entitlement is a separate utility choice, even if a Hunt point previously funded the seventh skill. Historical allocations that already required a refund under the earlier single-path rules retain that exception.

The four class cases in `packages/game-core/test/specializations.test.ts` cover upgrades twice at levels 2, 5, 8, 16, 23, 30, 32, 36 and 40, retaining another class and a saved build. At 40 they reject edits into the three other paths, a cheap mixed path and a skipped tier. They queue a saved second path inside combat, reload the starting snapshot, settle offline, reload again and compare resolved stats and next fight events with a clean allocation. They also switch classes and reset twice. All 16 paths exercise all eight combinations of core forks with each Hunt choice without gear.

## Verification record

- TypeScript, simulation purity, art validation, QA and production builds passed. The production bundle passed the Chrome/WebView 97 compatibility check. Art validation counted 180 approved assets, 960 named pixel gear designs and six archived painted sheets.
- `npm test -- --maxWorkers=4` passed 1,969 tests in 77 files. Updated deterministic fixtures passed complete parity across Node, Bun, Chromium and Playwright WebKit. Coverage includes simultaneous ward spending, dead targets, all seven set counts, class restrictions, a late duplicate after grouping, queued rarity, repeat purchases, invalid prices, expiration, wallet persistence, repeated rollover, replay of older cloud commands and delivery retries.
- Disposable browser runs passed for local saves, cloud saves, the online authority, six-session party and raid flows, skills, Gear and the simulated Android update bridge. The Clan browser case collected nine Tokens, bought Gold for six, retained three and saw the next price of ten. Skill navigation covered narrow portraits, landscape and desktop.
- Run `node --import tsx tools/visual/builds-review.mjs` after building the web app. Repeat with `--ring` and `--paths`. The Ring-only and Ring plus Boots cases ran at 320, 360, 390 and 430 CSS pixels. Navigation retained the alerts. Viewing each comparison cleared the represented copies. A restart retained the original ring with no alert. The main flow also checks the Glassfire loss, a mixed build, the Vault source, an alternative skill, a purse price increase and equipping and removing a title. The path cases covered one width per class. With path A fully trained, each of B, C and D showed disabled first-tier, tier-eight and Hunt purchases. Returning to A showed a complete path with no unsaved changes.
- For comparison, pass the old built web directory as the argument. Screenshots, CSV files and individual trials stay outside Git. Clan captures cover 320, 360 and 390. The other captures include 430.
- [Wyrdholt Realms](https://wyrdholt-realms.xarib.chatgpt.site) was updated to deployment 12. Public event, clan directory and standings requests returned HTTP 200 with the app origin allowed. Gameplay checks used disposable local authority state only.

### Android

[Build and hosted installation](https://github.com/xariib/Wyrdholt/actions/runs/50185960222) passed for [0.17.37, code 76](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.37-76). The GitHub Android API 35 device created a disposable character in 0.17.36, used cached candidate metadata, downloaded the real signed APK, confirmed installation and found the character after relaunch. Both candidate files downloaded successfully. The APK digest matched its checksum file and GitHub asset metadata.

`d83de330e78f2c9e979c927a3d87f232fe75a9ce8b940272e7eb08ffa393ec36`

Automatic publication was skipped. The stable feed and both latest-download links were independently verified at **0.17.36, code 75** at report time. The new candidate still needs a physical test phone with Play Protect enabled and a retained disposable character before manual promotion under [Build and deploy](../technical/BUILD_AND_DEPLOY.md). No local emulator or owner save was used.

## Remaining scope and limitations

- **Gear and discovery.** Single-slot navigation exposes a prominent shortcut. The comparison opens when the player taps it. Ordinary gear gives regional guidance without a per-enemy odds table. Tracking is local to this device. A party already engaged in a raid can require another tap to reach Dungeon. The tests do not cover every queued cross-set preview, late arrival while a sheet is visible, restored cloud alert or Android Back and safe-area combination.
- **Combat and farming.** The four main comparisons meet the chosen crossover test. This does not establish a best build for each endgame challenge. Some late timed fights failed throughout the fixed gear budget. A full solo set can lose to ordinary gear. No social item is required for core progression. The long-term cost of every alternative and complete parity across every fork, loadout, old party replay and offline interval remain unmeasured.
- **Art and cosmetics.** Vault items use adapted silhouettes. Some path icons and collection motifs repeat. Outfits tint existing class art in Gear. Backdrops use a colored scene treatment. They lack separately painted outfits and scenes. Most previews are icons without a full try-on. Preview and equipped music have Mute controls. Muting unequips the active track. Themes transpose the same synthesized loop. Physical audio review remains open. All cosmetics were checked for ownership, saving, equipping and removal in code. Only selected combinations were viewed in-browser.
- **Clan and Seasons.** Weekly activity depends on verified settlement and server synchronization. A continuous offline interval spanning a weekly boundary is not reconstructed into separate historical weeks. Unverified local Adventure totals cannot contribute. The claim alert appears inside Clan. Rollover collection waits for the next ledger access. No exhaustive simultaneous-device, clock rollback, leaver and rejoin race study or production transaction test was performed.
- **Specialization.** New signatures and tier-eight interactions differ, but several intermediate nodes, Hunt utilities and level-40 attacks share mechanics across paths. Frostscript’s Rime uses an isolated target as the damage conversion condition. There is no separate boss resistance flag. Elapsed pacing needs further review. All class lockouts ran in the browser and game-core. The complete matrix was not repeated through separate authenticated cloud clients.
- **Player validation.** No physical Android device, Play Protect validation, screen reader session or human playtest was available. The remote installation is distinct from those checks.
