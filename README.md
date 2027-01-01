# Wyrdholt: Idle

Wyrdholt is a portrait idle-fantasy RPG. Choose a class, push into Adventure, farm for gear, and adjust your build before trying again. The browser and Capacitor apps share the same deterministic game core.

For development with Claude, start on `main` with [CLAUDE.md](CLAUDE.md) and [the project guide](AGENTS.md).

In **Gear → Inventory**, choose a set to see worn, owned and missing pieces for your class. Tap a slot for details. Brass badges identify sets. Pointed silver shields identify special gear by source or power. In **Forge**, tap a ready stack to review its ingredients, result and price before confirming.

## Play on Android

[**Download Wyrdholt for Android**](https://github.com/xariib/Wyrdholt/releases/latest/download/Wyrdholt-Idle.apk) · [Latest release notes](https://github.com/xariib/Wyrdholt/releases/latest)

Open the downloaded APK on your Android device and follow the installation prompts. Wyrdholt checks for updates before play. Starting with 0.17.1, tap **Download update** to download inside the game and open Android’s installation prompt. Confirm **Update** to keep your adventure. When updating from 0.16.0 or 0.17.0, open the finished browser download for this upgrade. You can also check from **Menu → App updates**.

Progress saves automatically on this device. **Menu → Cloud save & login** links your current character and both classes to a username and password. **Reset save** asks for confirmation before deleting this device’s save and local backup. Your last synced cloud save stays on the server.

**Character** shows the active class and Mastery progress. A check marks a learned technique and gold highlights the next unlock. Tap any icon to see its rank and exact effect, including locked techniques. **Bonuses** shows earned crown and promotion benefits. **Switch** changes class. Technique details are also in **Encyclopedia → Classes**.

Open **Skill tree** or **Stat tree** directly from Character. The badges show how many points you can spend. At level 2, learn the first skill in a combat path to choose it. The other path stays locked until you reset that class’s tree. The stat tree gives one separate point per character level for Health, Attack, Armor, or that class’s specialties. A free reset refunds both skills and stat ranks. After
clearing a region, open **Challenges → Hunts** for its daily boss and exclusive
gear. Android Back, including a system swipe from either edge, closes the top
sheet or returns to the previous menu.

Defeating the Greenfields stage 5 elite opens **Challenges → Rifts**. A different Rift opens at 00:00 UTC each day. Ironroot Sentinel, Glasswing Wisp, Cairn Colossus and Emberveil Seer rotate over four days. One victory pays 1,500 XP, 240 Mastery XP, three Shards and exclusive gear for the entering class.

**Challenges → Seasons** opens the 14-day event, daily orders and market. New season missions arrive over the first eight days. Two daily orders arrive every eight hours. **Gear → Build → Loadouts** stores three named builds per class. Matching equipment activates bonuses at two, four and six pieces, with an additional talent for the complete set.

Each Adventure zone has a rare unique enemy that starts fighting as soon as it appears. Its health and effective damage per second roll 50–75% above the zone boss formation. The class that triggered the encounter stays locked through the fight, which also runs during offline catch-up. A timely win awards one locked item from the zone’s ten-piece pool for that class, with an independent 10% chance per piece. Duplicates are possible. [Unique encounter rules](docs/design/UNIQUE_ZONE_ENCOUNTERS.md)

This repository starts from the game snapshot identified as `81153feef35d1bad949fe11329ecfe4223b7ac59` in the source ZIP. The active branch is `main`.

## Build and test

Use Node 24 and run from the repository root.

```sh
npm ci
npm run typecheck
npm run check:purity
npm test
npm run check:art
npm run build:web
```

Run `npm run dev` for development or `npm run preview:web` to play the built game. The build is written to `apps/mobile/dist`.

### Browser profiling and pull request checks

After `npm run build:web`, run `npm run check:devtools` from the repository root with Chrome 149 or newer. Set `CHROMIUM_EXECUTABLE_PATH` to select Chrome for Testing. On Windows the launcher also looks for `artifacts/test-browsers/chrome-win64/chrome.exe` before using the system installation.

The check starts a local preview and a fresh Chrome profile, creates a disposable character and records five seconds of Adventure at 360 × 640. It verifies the viewport, one combat canvas, horizontal fit and console errors. Open the compressed trace from `tools/perf/out/` in Chrome DevTools Performance. The reported p95 measures the interval between animation callbacks during tracing. Compare repeated runs on the same machine and verify gameplay on physical Android separately.

For interactive debugging, start `npm exec -w @emberbound/mobile -- vite preview --host 127.0.0.1` and give the project’s `chrome-devtools` MCP server the printed URL and port. Use the `emulate` tool to set the exact phone viewport. The server uses an isolated profile, restricts page traffic to that loopback host and disables usage reporting and CrUX queries.

[Pull request checks](.github/workflows/review.yml) run against proposed changes to main. The separate read-only Codex review uses the repository Actions secret `OPENAI_API_KEY` for eligible same-repository, non-draft pull requests. Configuring it enables billable API calls. Without it, the workflow reports the skipped review and continues testing. Findings appear in the Actions summary. The workflow has no signing, publishing or merge steps.

## Online play

For isolated testing on a physical phone use the [local Wi-Fi world](docs/technical/PHONE_WORLD.md). The **Clan** tab previews The Bellwarden before login. Link a disposable hero and join or start a clan to fight alone for shared goals. The [journey and playtest plan](docs/playtests/BELLWARDEN_DA.md) covers the first loss, clan entry and returning after a day or two.

To refresh the local browser client, run `node --import tsx tools/dev/phone-world.mjs <private-IPv4> --refresh` on the same PC. Choose **Menu → App updates → Save and reload** in the phone browser. The browser checks that the build is ready and the local save succeeded. Restart the test world for authority or simulation changes. Use `node --import tsx tools/smoke/phone-update-check.mjs` to exercise this flow on loopback.

The [paired Android variant](docs/technical/LOCAL_ANDROID.md) can check a private PC for signed APKs through **Menu → App updates**. It needs one manually installed update signed with the original release key. An unsigned verification build cannot upgrade an installed app.

Play one character with two classes, online and offline. Open **Menu → Cloud save & login → Link save** to create a login for the adventure already on your phone. The signed Android build uses Wyrdholt Realms. Play continues without a network connection. The game syncs again when you reconnect.

Before switching phones, tap **Sync now** and check the last sync time. On the new phone, choose **Log in to restore** on the first screen. A private recovery key also works, including keys issued before cloud saves. If a local adventure exists, review both saves before choosing one. Saves cannot be combined. If two devices play independently, the first sync wins and the other phone keeps its local progress for review.

Open **Party**, **Clan** or **Leaderboard** in **Menu**. Taller screens also show these shortcuts above Adventure. Guests can browse clans and standings. Once you link a login and enter Adventure, your rank appears beside your name. **Leaderboard → Players** updates automatically from synced saves. It compares the furthest region entered, then the best stage reached. Defeating the region boss ranks above reaching it. Players with identical progress share a rank. Returning to farm, losing a fight or changing seasons keeps your best result.

**Clan** lists online members first, then the most recently seen. Tap **All members** on longer lists. **Party → Friends** shows mutual friends and lets you share your dungeon build. Friends and clanmates see your status while your linked game is open and the time since your last contact afterward. “Online” can linger for about 90 seconds after closing the game. “Last seen unknown” means the server has yet to receive a status update.

Player standings show each hero's current clan. With a linked save, tap a member count in **Leaderboard → Clans** or the clan directory to see the leader and members. **Clan → Browse clans** opens the directory without leaving your current clan. Tap a member to inspect their synced equipment, skills, stat training and Rift Art. Sharing a build for dungeons is a separate choice.

Starting or joining a clan requires a username and password. Leaders can open **Clan → Add member** to invite a friend or enter a code from **Party → Friends**. The player accepts under **Clan**. Tap another member and confirm **Remove member** to remove them. They need a fresh invitation to rejoin, even in an open clan.

- **Party → Dungeon** · After Greenfields, tap two shared builds to take friends or clanmates into Briar Vault. They can be offline. Tap a selected hero again to remove them.
- **Clan → The Bellwarden** · Fight solo for your clan. Help complete a phase to keep its Gold and story, even when changing clans. Each contribution starts four hours of rest. Visit at any time after that. The journal adds eight lasting keepsakes as the clan finishes more phases you helped with.
- **Party → Raid** · The clan leader opens Cinder Breach after building the Expedition Table. Three to six clanmates join the same lobby. Everyone taps **Ready** and stays there. One eligible player taps **Start raid**. The server checks every connection and shows everyone the same automatic combat result.

For local browser development, enable registration and start a disposable authority service.

```powershell
$env:WYRDHOLT_AUTHORITY_REGISTRATION = 'true'
npm run authority
```

In the browser app terminal, set `VITE_WYRDHOLT_AUTHORITY_URL=http://127.0.0.1:8787` before starting Vite, or select a test server under **World settings** on the login screen. [Authority and live configuration](docs/technical/ONLINE_AUTHORITY.md)

## Browser save tests

```sh
npx playwright install chromium
npm run build:web:qa
npm run test:save:web
```

The tests serve the built game locally and use disposable browser contexts. They cover save recovery, offline catch-up, the C3 inventory, Forge, and salvage flow, and C4 boss entry and settlement across reloads. To use an installed Chromium-based browser, set `CHROMIUM_EXECUTABLE_PATH` to its executable. Reports go to `tools/smoke/out` by default.

After the QA build, run `node --import tsx tools/smoke/cloud-save-check.mjs` to check offline play, login on a fresh device and stale-device protection. Run `node --import tsx tools/smoke/online-check.mjs apps/mobile/dist` for social play and `node --import tsx tools/smoke/raid-party-check.mjs` for six independent browser sessions against a disposable local world.

## Visual regression checks

Use `npm run build:web:qa` for browser diagnostics that inspect the renderer or saved game. The development server also enables the DEV panel. `npm run build:web` creates the player build with developer commands and inspection hooks disabled.

Gear opens on a six-slot loadout. The armory fills the space between the header
and navigation. The outfit stands above two equipment columns in portrait and
between them on short landscape screens.
Inventory shows the character wearing their current
equipment. In **Build → Effects**, tap a class icon for its effect or a gear row for the item that grants it. Inventory and slot lists
show six item types per page, copy management shows four copies, and Encyclopedia
shows four entries with a dedicated detail view. Paging controls sit above each list. In Inventory, hover
over an item's name or focus it with the keyboard to see its stats, traits, and
full effect. Tap the name to keep the card
open. Choose **Compare**, then **Equip** to wear the item. Android Back closes a
pinned item card first. From comparison it returns to the slot list, inventory list
or copy list where the item was opened, preserving filters, page and scroll position.
Run `node --import tsx tools/visual/menu-navigation-check.mjs` after building to check
these routes on four mobile layouts and desktop. Evidence stays in ignored
`tools/smoke/out/menu-navigation`; browser checks do not replace device validation
or human playtesting.

For a matched five-tab phone review set `EMBERBOUND_QA_DIST` to an absolute QA build path and run `node --import tsx tools/visual/mobile-icons-check.mjs`. Use `--baseline` with the previous build. Review both sets under ignored `tools/smoke/out/mobile-icons`. Open **Menu → Village → Beacons** to light the road and track regional finds. The beacon and clan flows can be checked after a QA build with `node --import tsx tools/visual/beacons-check.mjs` and `node --import tsx tools/smoke/expedition-check.mjs`. Gear has Inventory, Forge and Build.

Run `node --import tsx tools/visual/menu-navigation-check.mjs --skills` to check path locking, stat purchases, the displayed Health bonus, reset and reload across phone and desktop layouts.

The 27 enemy designs and six regional variants have dedicated pixel art for idle, attack, hit, defeat and flash. See the [enemy art contract](docs/design/REFINED_PIXEL_ENEMIES.md).
Run `node --import tsx tools/visual/enemy-art-check.mjs` to check all enemy poses,
native-scale formations, shared textures and disposal in a real browser. Evidence
stays in ignored `tools/smoke/out/enemy-art`.

The four heroes use the same equipment artwork in combat and portraits. The base
wardrobe has 364 illustrations, including eight Rift rewards. Gear comparison shows
the current and prospective outfits side by side before equipping a piece. Heroes,
gear and enemies share color ramps for outlines, cloth, leather, metal and magic.
See the [refined pixel character contract](docs/design/REFINED_PIXEL_CHARACTERS.md)
for source artwork, reference credits, equipment attachment and rendering details.
Run `node --import tsx tools/art/build-hero-portraits.mjs` after changing bare hero
art or idle poses. Class selection uses these packaged strips on its first frame.

Each of the six playable regions has a pixel landscape anchored to its combat
floor. The [regional art brief](docs/art/region-scenery-prompts.json) records the
landmark, palette and composition for the first five scenes. See the [Frostveil report](docs/reports/FROSTVEIL.md) for chapter VI. Use the [21.0 comparison](docs/reports/PIXEL_OVERHAUL.md) to review the six regions, portraits, outfits and combat effects together.
The [armory and archive art brief](docs/art/menu-art-prompts.json) records the
interior artwork and the two card layout references.

After building, run `node --import tsx tools/visual/mobile-review.mjs` for disposable-fixture screenshots at six phone/tablet sizes, including short landscape, large balances, safe areas, equipment sheets and boss combat. Run `node tools/visual/combat-layout-check.mjs` to check all four classes and poses against the actual canvas clipping bounds in all five regions. Both tools start a local preview, accept `CHROMIUM_EXECUTABLE_PATH`, and keep evidence under ignored `tools/smoke/out`.

Short browser viewports scroll instead of shrinking away the combat area. Android remains portrait. Browser screenshots do not replace physical-device visual acceptance.

Run `node --import tsx tools/visual/character-animation-check.mjs` to verify empty starting inventories and equipment, unarmed attack movement, steady health labels, animated portraits and reduced-motion support for all four classes.

Run `node --import tsx tools/visual/attack-readability-check.mjs` to check eight visual
attack keys per class, bare and gloved grips, bow and staff clearance, the warrior's
blade against an overlapping enemy, Pixi playback and texture memory.
It starts a local Vite server and saves a frame sheet and animation
video under ignored `tools/smoke/out/attack-readability`.

After a QA build, run `node --import tsx tools/visual/attack-fx-check.mjs --frames`
for four armed heroes in Darkwood and a bare-handed Warrior in Greenfields.
The disposable browser checks damage timing, effect cleanup, reduced motion
and texture memory. Compare the contact sheets in `artifacts/pixel-impact/fx-after`
with a preceding QA build by passing its directory and `--baseline`. Omit
`--frames` to skip the 50 ms animation strip. See the [art audit](docs/art/VISUAL_AUDIT.md).

Run `node --import tsx tools/visual/gear-skins-check.mjs` to check equipped appearances:
all four classes from empty slots through Mythic gear and mixed outfits, distinct
shapes/details for every named item and class in grayscale, equipment
attachment in every pose, integer pixels, matching combat/portrait layers, pose clipping, queued equipment
through the real Gear UI, and appearances after reload. It also checks four distinct
unarmored silhouettes and produces a class body/attack comparison sheet. It starts a local Vite server
and writes a visual review sheet and disposable-fixture screenshots to ignored
`tools/smoke/out/gear-skins`. This browser check does not replace device testing or
human art acceptance.

Run `node --import tsx tools/visual/unarmed-combat-check.mjs` after building to verify
all four classes with empty Weapon slots: melee approach, fist hits without weapon
effects, all four attack poses with a smooth recovery, queued weapon equips, the
restored weapon animation, and reload behavior.
It uses disposable browser saves and keeps evidence in `tools/smoke/out/unarmed-combat`.

Bare-handed attacks take 1.32 seconds to step in, make contact and return.
Armed attacks take roughly 1.34–1.63 seconds per gesture. Faster logged hits apply
damage and impact effects during recovery. The next visible shot or swing starts
when the actor can perform it from the beginning.
Run `node tools/visual/damage-attachment-check.mjs` after building to check incoming
damage during movement for all four classes: health updates, flashes matching the
visible pose, and impacts following the moving character. Screenshots and reports
stay in ignored `tools/smoke/out/damage-attachment`; physical-device acceptance
and human animation review remain separate.

Run `node --import tsx tools/visual/class-gear-check.mjs` to check mixed-class
inventories through the actual Gear, Inventory and Forge screens, including all
six slots, copy counts, class switching, preserved ownership and reload. It starts
a local Vite server and writes disposable-fixture evidence to
`tools/smoke/out/class-gear`.

Run `node --import tsx tools/visual/build-gear-check.mjs` after building to check
Precision, Tempo and Bulwark across all four classes and rarities. It checks the
item icons, trait and rarity search, all six slots through comparison and equip, distinct
materials, mobile widths and reload. Evidence stays in ignored
`tools/smoke/out/build-gear`. New build tuning still needs human balance testing.

Run `node --import tsx tools/visual/hunt-regressions.mjs` after building to check
repeated backup restores with reused item IDs (combat stats, skins and health bars)
and the living, healed pose during rest after a defeat. It uses disposable saves;
reports and screenshots stay in ignored `tools/smoke/out/hunt-regressions`.

Run `node --import tsx tools/visual/active-effects-check.mjs` after building to check
equipment effect descriptions and sources, the Build summary shortcut, effect
inspection and class effect descriptions for all four classes at three
viewport sizes, including scrolling and reload. It uses
disposable browser saves; evidence stays in ignored `tools/smoke/out/active-effects`.

## Mobile performance checks

After `npm run build:web:qa`, run `node tools/perf/combat-profile.mjs`. It serves the build locally and checks all four classes with seed 17 at 360 × 640 with six-times CPU throttling. The report separates renderer work from callback spacing, counts gaps above 50 ms, checks the 32 MiB decoded art limit and verifies that drawing stops behind Gear. The default forces a software adapter. Set `COMBAT_GPU=native` to let Chromium choose the adapter and `COMBAT_CLASSES=Monk,Mage` for a subset. Set `CHROMIUM_EXECUTABLE_PATH` to use an installed Chromium browser. Reports stay in ignored `tools/perf/out`.

For before/after comparisons, preserve the earlier build and pass its directory and a report name: `node tools/perf/combat-profile.mjs artifacts/performance/before-dist before`. Startup profiling is available through `node tools/perf/startup-profile.mjs http://127.0.0.1:4173/ --rate=6 --runs=3` against a running preview.

Browser throttling is a comparison tool, not an older-phone guarantee. Validate the Android build on a physical budget phone as well: cold start, a two-minute combat measurement including three enemies and Mage ward, navigation with a large inventory, offline return, background/resume, and a longer session for heat and battery use. The build compatibility check retains the Chrome/WebView 97 target.

## Project guide

- [Development roadmap and milestone gates](docs/ROADMAP.md)
- [Game systems and rules](docs/design/GAMEPLAY_SYSTEMS.md)
- [Unique Zone Encounter roster, gear traits and farming odds](docs/design/UNIQUE_ZONE_ENCOUNTERS.md)
- [C4 Ashen King and Ashen Crown](docs/design/C4_SOLO_BOSSES.md)
- [C5 promotions and seasons](docs/design/C5_LONG_TERM.md)
- [Architecture](docs/ARCHITECTURE.md) and [save and lifecycle behavior](docs/technical/CLIENT_RUNTIME.md)
- [Build and Android update requirements](docs/technical/BUILD_AND_DEPLOY.md)
- [First-session simulation and browser checks (Danish)](docs/playtests/FIRST_SESSION_DA.md)
- [C1–C3 human playtest guide](docs/playtests/C3_HUMAN_GUIDE_DA.md)
