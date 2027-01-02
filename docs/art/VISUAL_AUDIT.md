# Visual audit

## 2027-01-02 — Effects and high-density phone screens

- Reviewed 51 phone views and started with the text-heavy guide, catalogue, Seasons market and Synergy Codex. The field guide now places its category buttons beside the back control. The Bestiary and gear catalogue fit four complete cards on the 320 × 568 fixture. Filters, exact rank thresholds, try-on and clues stay in reach. At the same size, the selected Vault curses, difficulty, entry button and actual payout fit above the bottom navigation. Six Shrine choices fit in two columns. The Codex keeps the matched weapons, live cooldowns, first overlap and Build Lab together. Its secondary views scroll only as far as needed.
- The 320/360/390/412 Chromium checks for the Codex, Ascension and Four Paths exercised actual equipment, research, upgrade and battle commands. The first Vault mock set a dry streak longer than the entire win record. Save validation correctly rejected it. The revised test plays every qualifying battle and verifies the quoted payout against the receipt.
- Compared three successive PixelFX contact sheets and combat samples. The final lightning, arrow and fall have stronger outlines. The 20 reaction checks covered normal and reduced settings, full absorption, overlay fallback, eight pulses and disposal. Peak decoded art was 23,754,872 bytes. The earlier six pulse fixtures peaked at 20,669,512 bytes. Recording events preserved the outcomes of 500 fights. These are browser and core measurements.
- The four-width Journal check verified 28 distinctions per profile, the original one-time payments, the hidden routes and an unchanged save on inspection. Both a returning profile and a profile with no historical path data use the same presentation. Ordinary and hidden creatures have separate data sources. Never turn route milestones into estimated defeat counts or grant knowledge, loot or Farm access for viewing a record.

## 2027-01-02 — Campaign and Path review

- Compared 144 browser compositions before and after the region changes at 320, 360, 390 and 412 CSS px. For each region the review includes a group, an elite, a boss and the Unique Encounter. Peak decoded texture memory rose from 20,873,416 to 22,140,616 bytes. The separate `combat-layout-check.mjs` covered 560 cropped scenes, including short landscape and tablet layouts. All health bars fit. `trail-wind-check.mjs` exercised nine maps at four widths. Both overlay rows changed pixels in motion, with no drift in reduced motion. The first test confused Pixi's empty texture with an old atlas during resize. The final check follows the loaded source until disposal.
- `realm-gestures-check.mjs` measured 216 contacts across 108 one-second and 240 ms attack samples. Six charge points moved after inspecting contact pixels. The single-enemy approach keeps the target edge in reach. Peak memory in these Chromium Canvas samples was 24,802,264 bytes. `enemy-art-check.mjs` caught the Darkwood attendants using the large spider's dye map. After the silk fix and an isolated retry following a page-load timeout under memory pressure, all 945 cels across 63 cuts, 756 attachment points and 1,620 formations passed, including pose and texture reuse across deaths and scene changes.
- Path art progressed from the unadorned Greenfields references to a trial with new equipment, another with facets and counter-moving hems, and the final one with the sword, grille and eye. `path-scenes-check.mjs` used 22 disposable Chromium captures, covering both gameplay and the Lab for seven ordinary and four hidden guardians across four phone widths. Verify the Last Stand pose in the Mythic Lab capture because the normal enemy had fallen in the live capture. Motion stops in reduced mode. Measured peak decoded bytes in that set were 11,553,904. No physical device or human observation is inferred.

## 2027-01-02 — Class strikes and the wardrobe

- Three rounds of enamel proofs sharpened the lens of the brooch, the light along the hem, the split of Iron and Ashen corners and each banner's crest. The initial QA build resolved the border from the stylesheet folder instead of the application root. The seven static CSS references now point at the built images. `regalia-check.mjs` samples the top right of a screenshot against the corresponding source, checks all 52 owned entries and 44 px controls, removes and re-equips borders, and reloads at 320, 360, 390 and 412 px. Local and system motion preferences both stop the spirit.
- The eight-key combat strips in `attack-readability-check.mjs` include bare and gloved hands. The regular run covered 432 weapons and 4,008 grips. Run again with `--forge` for the individual weapons. After moving the knuckle plate in front of Oathbreaker's closed grip, all 48 samples, including 16 paired Monk mounts, passed. Peak measured decoded sprite memory in that fixture was 19,059,016 bytes. These are desktop browser results.
- The first all-equipment check compared the signature strikes to cached regular elbows. The body mask cache now distinguishes both cuts for each class and weapon form. All 26,856 attachment frames passed with the original contact and overlap thresholds. A separate set of proofs across 104 head and chest combinations caught and removed detached pixels in the cloth and one hidden clasp. 52 resting portraits matched their corresponding battle poses.

## 2027-01-02 — Crucible honors, lab and order receipts

In three Wet Pixels and PixelFX passes the pins acquired a steel hammer bevel, a stronger outline on the far cheek of the helm, distinct brow and muzzle on the stag and a delayed second glint. The two sheets decode to 12,000 bytes. At 320 × 568 the five wave numbers, class choice, free entry and all weekly rewards fit above navigation. The expandable description lists names and ownership. `crucible-check.mjs` checks retry, Monday reset, no extra Sparks or trophy, and the five earned pins. `crucible-honors-check.mjs` submits a second disposable contender to a local authority and checks the current pin and the prior podium separately. Both run at 320, 360, 390 and 412 CSS px.

Build Lab separates change in percentage points from the absolute plan. Activations count only finished fights. Daily Chest shows which ready orders and milestone rewards will be included. Browser fixture results and the approval record are in the [roadmap](../project/WYRDOHLT_MASTER_ROADMAP.md).

## 2027-01-02 — Phone checks after Today

The expanded weekly chest initially overflowed a 320 × 568 phone by 23 px after the first practice win. The optional rematch now sits beside the standard duel. The entire routine fits with three selected goals, a partially owned set, three new pieces and a ready weekly chest on the four portrait profiles. Opening secondary details can scroll. The spare gear count and nearest set also match the four-class Inventory tests.

`node --import tsx tools/visual/world-art-review.mjs <output> <qa-dist>` checks native scale, nearest sampling and 144 compositions across nine regions. Add `--baseline` for pre-mill builds. Compared with `bca3bea`, only the 16 Greenfields scenes changed in this specific set of idle poses. The largest measured combat texture bank was 19,934,504 bytes (19.01 MiB). At 320 px, the Matron formation crowds the hero and supporting monsters in Darkwood and Wisp Fen on both builds. Revisit these narrow formations before drawing larger bodies.

### Rendering measurements

Windows headless Chrome 159.0.8154.112, 360 × 640 CSS px at device scale 2, disposable local profiles. The five-second production DevTools trace changed from 91 callbacks with a 70.8 ms p95 interval to 87 with 90.2 ms. The two untraced controls bracketing the final trace recorded 302 and 297 callbacks and 19.6 and 19.0 ms at p95. Tracing itself has a large cost on this host. These controls describe the final build only.

For a paired check, set `COMBAT_CLASSES=Warrior` and run `node tools/perf/combat-profile.mjs <qa-dist> <report-name>` in both orders. The fixture uses seed 17, software Canvas, 6× CPU slowdown, a five-second warmup, a 12-second active interval and three seconds behind Gear.

| Build | Draws | Renderer p95 | Callback gap p95 | Behind Gear |
|---|---:|---:|---:|---:|
| Before, first | 306 | 20.7 ms | 59.8 ms | 0 draws |
| After, second | 290 | 23.7 ms | 60.9 ms | 0 draws |
| After, first | 329 | 20.9 ms | 55.4 ms | 0 draws |
| Before, second | 304 | 21.5 ms | 60.7 ms | 0 draws |

The two orders disagree on the direction of the frame-time change. The mill strip adds exactly 262,144 decoded bytes in that opening fight. The measurements do not establish an improvement or prove smooth frame pacing on a phone. Profile a sustained high-haste battle and check thermal behavior on a physical Android before extending the animation budget.

## 2027-01-02 — Greenfields and Forge

Compared the QA build of `bca3bea` to the new renderer at 320, 360, 390 and 412 CSS pixels. The same equipped Warrior on Stage 5 (seed 1042) lands a real hit at 450 ms with the same damage and proc. Reviewed anticipation, contact, recovery and the planted feet. Moved the blade through the target earlier, lifted the cloak during the swing and lowered the chest to the foot line. The two-boar formation and nine-pose strip are controlled staging for silhouette and timing review. Use the Stage 5 captures for a matched gameplay comparison.

Stage 20 (seed 14) produced a boss strike, critical and rare drop from the combat log. Both motion settings preserved the payout and left Darkwood entry manual. Starfall is a menu preview only. The reported peak for this encounter was 11,545,128 decoded texture bytes. The paired formation tests peaked at 12,670,560 bytes against a 32 MiB cap. This measures the combat texture bank only. Browser checks do not establish device frame pacing or total memory use.

Of 42 views inspected on a 360 × 640 disposable profile, Forge showed the most words. Grouping the material count, outcome and price took the same profile from 69 to 43 words, seven to eight complete rows and 1,137 to 970 px of scroll. Recipe and review targets measured at least 48 px across four portrait widths and short landscape. The confirmation step remains. See the [reproduction steps](../technical/TESTING.md#greenfields-reference). Owner art review and handheld testing remain open.

## 2027-01-01 — Inventory, marks and Forge

Run tools/visual/{inventory-set,special-marks,forge-bench}-check.mjs using the QA bundle and disposable characters. Inspect 320, 360, 390, 412 and short landscape. The six-slot grid counts distinct slots for the active class even with a search applied. Missing pieces use a dashed rim and text. Check the pointed shields against the square set badges on mixed equipment. Confirm Forge shows the total price before review and preserves the confirmation step. Browser captures only. Phone legibility and touch comfort still need physical review.

## 2027-01-01 — Recognising set pieces

Compared mixed sets on the same disposable heroes before and after the
change. Gear, the bag, the slot list and the comparison panel now show
the same badge per set. Ordinary items and the empty ring slot stay
unmarked. The three diamonds beside Set still show the active two,
four and six piece bonuses. The badge remains visible at one piece.

Run `node --import tsx tools/visual/set-icons-check.mjs` with
`EMBERBOUND_QA_DIST` pointing to the local build. Use `--before` with
the previous client for the reference captures. The browser cases cover
320, 360, 390 and 412 CSS pixels and a short landscape layout.

## 2027-01-01 — Storm Tempo Ranger

Compared the 0.17.110 Gear view with a local QA build at 390 × 844,
1.5 device pixels per CSS pixel. The test wears all six epic Tempo pieces
and toggles the Wayfarer outfit. The new view gives each native pixel
three device pixels on each axis. A darker armory window separates the
bowstring from the view outside. Tight layouts retain the fluid fit if a
whole scale would leave too much space.

Run `node --import tsx tools/visual/gear-portrait-check.mjs` with
`EMBERBOUND_QA_DIST` pointing to the QA build. It compares all four
Ranger frames pixel by pixel, checks the Village strip against Gear and
captures all four classes with reduced motion. The changed Ranger pixels
were confined to the waist in every frame. This is browser evidence.

## 2026-12-29 — Control panel study

Compared the 139 navigation against the stone and glass treatment at phone size. The hood and book use the two glass colors as backdrops. Their shape and text distinguish them in grayscale. The breastplate, diagonal sword and skull retain separate silhouettes. The notification markers sit outside the drawings. Reduced the intensity of the stone texture below the icons to keep the labels clear. Keyboard activation, visible focus and a single current tab passed in a disposable browser session.

The slate tile is static. Its grain filter applies only to the texture. Each tab uses a distinct gradient ID, so the two glass colors stay independent. The phone check verifies the individual gradient references and selection state. No change to combat textures or to the game above the navigation.

## 2026-12-29 — Class, creature and field guide study

The baseline is the blue-green guide with illustrated tabs on main, after Worldtree. Compare the same disposable character and clock at 320, 360, 390 and 412 CSS px. Check the starting screen, all five tabs, the village, Darkwood idle and the dressed armory view. The framing study exposed a cropped miniature in the short Character view. Its portrait now centers in a bounded grid track. The header uses a second, closer crop to make the face readable.

The 51 enemy variants were checked against their original alpha masks on all 765 frames. The small idle drawing should match the first combat cell. Check the white flash separately. Compare the four bare silhouettes to the dressed versions, including a mixed set and the extension key. The browser attack sweep covers 412 weapons and 3,768 hand grips. On the trails, check the clear area beneath the health bars and the sides of each 320 px crop. Hold the actors constant to judge the props separately from encounter composition.

Use the art gallery for the 25 technique contours, the class selection and mobile icon checks for the live cards, and the enemy art check for texture and attachment coverage. Test images and generated comparisons belong under ignored output. Device rendering, human playtesting and owner sign-off remain separate.

### Results for the signed 144 candidate

- The [clean installation](https://github.com/xariib/Wyrdholt/actions/runs/52421530565/job/162158469181) on GitHub's virtual Android device created Adventurer on 144 and found the character and all five tab labels after reopening the app.
- The gallery resolved 25 distinct mastery contours, 65 skill glyphs across 304 skill nodes and 128 hero pose strips. Chromium checked class selection, switches, queued equips, reload and all five tabs. The 320 and 390 px village checks covered trophy portraits and the saved inventory on return.
- All 612 contact sockets passed in the enemy sweep. Edge rendered 1,620 combat compositions. The nine-region Chromium check peaked at 18,514,684 decoded art bytes in Wisp Fen, below 32 MiB. This measures the scene textures only.
- [Build and signature](https://github.com/xariib/Wyrdholt/actions/runs/52419683899/job/162152152676) passed with 2,333 tests and the disposable browser updater check. The first hosted Android run stopped during character creation on 137. The [existing-character upgrade](https://github.com/xariib/Wyrdholt/actions/runs/52420717514/job/162155683056) created a disposable character on 126, confirmed it on 137, then downloaded and installed 144 through the updater with candidate metadata. The same character loaded after relaunch. Keep the [signed test release](https://github.com/xariib/Wyrdholt/releases/tag/android-v0.17.105-144) out of the mandatory feed pending a physical phone test with Play Protect.

## 2026-12-29 — Bottom bar and regional lighting

Compared the same veteran on all five tabs at 320, 360, 390 and 412 CSS px in Chromium. The Adventure frame and village regain their earlier lighting. Matched Darkwood captures preserve the hit position, damage and health bars. The active button has a gold point, a crimson field and an accessible current-page state. Each button measures at least 44 px on both axes. Short screens keep the same icon size and reduce the gap to the label.

The two badges on the 320 px screen initially crowded the brass studs. They now sit lower, beside the art. `tools/visual/mobile-icons-check.mjs` checks their descriptions, the space between the icons and badges, and the button bounds. Evidence stays in ignored `tools/smoke/out/mobile-icons`. Physical display and player review remain separate.

## 2026-12-29 — Worldtree

- Reviewed the generated pose sheet in color, silhouette and gray. Lowered the hare's body less on defeat to keep the feet planted. Shared checks passed for 51 enemies, 765 frames, 612 impact contacts and 1,620 combat compositions. Art validation counted 308 approved assets and 1,216 named designs.
- Inspected live captures at 320 and 390 CSS pixels. Kept the same frame-safe slots as VII and VIII after a tighter experiment crowded two health bars. The active blade or star changes with the protection timer. The branching gold root replaces it below half health. Reduced motion retains the timer. The chapter strip scrolls horizontally in a single row with 44 px minimum targets, bringing IX into view without pushing Ylva's actions down.
- The controlled 390 px scene with the Monk and Aldren used 18,024,540 bytes for the measured sprite and environment textures, under the 32 MiB scene check. This excludes other WebView and GPU costs. Browser scheduling passed for all nine regions with audio output muted. No physical display, listening session or human playtest is implied.

## 2026-12-29 — Combat effects

The original midpoint fell on transparent pixels in 123 of 540 contact poses.
Seventeen enemy drawings needed individual chest coordinates. Four regional
variants share those corrections. All 540 points now lie on opaque 5 × 5 native
pixel patches across 45 variants, from idle through the first defeat key.
Head positions, ground anchors and bar placement are unchanged.
`tools/visual/enemy-art-check.mjs` checks this against the packaged strips.

The 320 × 568 browser comparison uses the same loadout, background, clock
and combat events. Compare `normal.png`, `critical.png` and `quiet.png` under
`artifacts/pixel-impact/fx-before` and `fx-after` using the
[README procedure](../../README.md#visual-regression-checks). Each row shows
the approach and 40, 105, 180 and 270 ms after the hit. The final row tests a
low target without a weapon. The optional strip starts 900 ms before contact.

The first draft left straight lines between the raised blade and low targets.
The revised sweep turns at the blade tip and tapers into the iron impact.
Keep the Monk's jade wave clear of the wrist, the Mage's violet shards readable
against the pale hit flash and the Ranger's fletching on the shot axis. The
critical glint starts at the logged hit. Check the quiet capture separately
for an uncluttered pose with no flight, blade trail or expanding particles.
Browser captures do not establish device performance or human art approval.

## 2026-12-28 — Mobile navigation and copy

Compared the 124 implementation with the navigation correction using a disposable Warrior on all five tabs. The earlier 16-unit grid was enlarged to 26 pixels on four tabs and 32 pixels in an elevated 47-pixel ring on Adventure. On compact screens the ring shrank while its icon stayed large. Removed that special case. Tested 320 × 568, 360 × 640, 390 × 844 and 412 × 915 with 12 pixels of bottom safe area and browser scale factors 1, 2 and 3. Tests verify a shared baseline, equal icon dimensions, visible captions and minimum 44-pixel tap targets. See `tools/visual/mobile-icons-check.mjs` and ignored `tools/smoke/out/mobile-icons`. Compare the previous QA build with `--baseline` first.

The longest initial copy in the matched 390-pixel profile was on Adventure, Challenges and Gear. Keep readable names on the five destinations and prices on paid actions. The Gear view has three equal-height shortcuts. It keeps empty slot names and shows an icon beside the effect for equipped pieces. The daily board keeps precise payout and expiry values. The repeat, trophy and timer symbols do not affect simulation outcomes.

## 2026-12-28 — Six-region comparison

Use the [21.0 fixtures and review notes](../reports/PIXEL_OVERHAUL.md). Compare at phone scale before opening a crop. Check the eye line under helmets, the rear shoulder on the Warrior, the elbow over the Ranger quiver, the Mage collar, the Monk sash and the health bars at ground level. Verify the quiet setting and that Welcome back keeps all three totals, All rewards and Continue in reach. The gallery now checks every choice including forks and Hunts, sharing a contour only for a common glyph key.

## 2026-12-17 — Phone interface

Compared with `origin/main` at `8d63c71` using a disposable level 17 Mage at Mastery 12. At 360 × 640, the six-item Build effects panel went from 946 to 119 pixels of vertical overflow. The Solo boss and Daily hunts screens went from 239 and 110 pixels respectively to zero in this fixture. Expanding details, longer lists and other encounter states can still require scrolling.

The old rank badges gave Ignition and Arcane Ward identical markers. The new flame and shield have distinct silhouettes. All 25 mastery icons pass the gallery’s contour check. The four classes retain names in the grid, checks on learned techniques and the exact rank and effect inside each detail. The character screen check covers Mastery 1 and 20, including learned, next and locked states.

The browser review includes 90 captures across six layouts, from 320 × 568 to tablet and short landscape. The checks include expanded loot rules and filters, simulated system insets and space for Farm and Push above navigation. Matched local evidence is under `tools/smoke/out/ui-base`, `ui-v5`, `ui-before`, `ui-after` and `ui-gallery`. Physical phone readability, touch comfort and human recognition of the symbols still need player review.

## Original art baseline

Baseline `origin/main` at `b051758`. Scores describe the baseline, on a 0–10 scale. The matrix covers artistic quality (Art), pixel craft (Pixel), style (Style), silhouette (Sil), anatomy and proportions (Anat), color (Color), lighting (Light), materials (Mat), animation (Anim), phone readability (Phone), and technical integration (Tech). A dash marks an inapplicable dimension. Unseen combinations and device evidence are reported separately.

## Category ratings and findings

| Baseline category | Art | Pixel | Style | Sil | Anat | Color | Light | Mat | Anim | Phone | Tech | Disposition and observed issue |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Warrior | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 6 | 7 | 7 | 8 | **Minor refinement.** Broad shoulders and strong beard read. Tunic and near hand lose separation near some swords. Keep the standing anatomy while refining weapon load, shoulder materials and hand contact. |
| Monk | 7 | 7 | 7 | 8 | 7 | 7 | 7 | 7 | 7 | 8 | 8 | **Preserve** the guard and wrap language. Refine lateral recovery and wrist readability. The spread feet and white waist fold hold up at phone scale. |
| Mage | 8 | 7 | 8 | 8 | 7 | 8 | 7 | 7 | 7 | 8 | 8 | **Minor refinement.** The line of hair and beard and long hem read well. In brighter outfits, dense trim and high flared crowns compete with the staff crown and ward. |
| Ranger | 7 | 7 | 7 | 8 | 7 | 7 | 7 | 7 | 7 | 7 | 8 | **Minor refinement.** Ponytail, angled stance and hand spread are distinctive. Thin bowstrings and elaborate limb openings lose pixels at distance. Several death poses still hold the bow straight above the body. |
| Weapons | 7 | 6 | 7 | 8 | 7 | 7 | 7 | 7 | 7 | 7 | 8 | **Minor refinement.** Staff, bow and sword silhouettes are differentiated. Thin grips and fine ornaments weaken at 30–36 CSS px. Some encounter weapons inherit the source blade intact. |
| Headgear | 7 | 6 | 6 | 7 | 6 | 7 | 6 | 6 | 6 | 6 | 7 | **Major refinement.** Open hood and full helm read very differently. Silkshroud is displayed as a circlet at baseline. Face openings need review in dressed attack poses. |
| Chest armor | 7 | 6 | 7 | 7 | 6 | 7 | 7 | 7 | 6 | 6 | 7 | **Major refinement.** Chest trim can bunch into noisy chips against restored body arms. Map material clusters to shoulder, belt and front opening. |
| Gloves/wraps | 6 | 6 | 6 | 6 | 6 | 7 | 6 | 6 | 7 | 5 | 7 | **Major refinement.** Layer fits have a small space for cuff and knuckle. Contrast and bold material are more useful than stitching on worn gloves. |
| Boots | 7 | 6 | 7 | 7 | 6 | 7 | 6 | 7 | 6 | 6 | 7 | **Minor refinement.** Shafts do separate from the pants in high-contrast sets. Soles and clasps fade on violet kits and harder folds need clearer toe mass. |
| Rings | 6 | 6 | 6 | 6 | 6 | 7 | 6 | 6 | 6 | 5 | 7 | **Major refinement.** Similar circular bands and fine glints dominate the library. Shape the setting boldly and reserve a matching few pixels for the worn ring. |
| Rarity progression and build variants | 6 | 6 | 6 | 6 | — | 7 | 6 | 6 | — | 6 | 8 | **Major refinement.** Precision, Tempo and Bulwark have identifiable silhouettes on many slots. Several upper-tier, promoted and encounter entries share a silhouette. Check every alias against the intended reward presentation. |
| Regular and elite enemies | 7 | 6 | 7 | 8 | 7 | 7 | 7 | 7 | 6 | 7 | 8 | **Minor refinement.** The thornback's raised dorsal mass distinguishes it from the boar. Wolf and hound attacks show convincing forward extension. Some shorter hits and deaths read as squash. |
| Bosses | 8 | 6 | 7 | 8 | 7 | 7 | 7 | 7 | 6 | 7 | 8 | **Minor refinement.** Preserve Elder Root's rooted hands, Hollow Matron's upright torso, and the Drake's wing silhouette. Visually separate encounters that use the same warlord or monster atlas. |
| Zone uniques | 7 | 6 | 6 | 7 | 7 | 7 | 7 | 7 | 6 | 6 | 8 | **Major refinement.** Harvest Hart, Kilnback and Bell Keeper have memorable identities. Marsh Lantern's thin details and the baseline Shuttlewidow's scale, leg spread and value need clearer separation. |
| Greenfields trail | 8 | 7 | 8 | 8 | — | 8 | 8 | 7 | — | 7 | 6 | **Minor refinement.** Keep the windmill and low stone walls. The contrast along the ground and fractional fit remain candidates for cleanup. |
| Darkwood trail | 8 | 7 | 7 | 8 | — | 8 | 8 | 7 | — | 6 | 6 | **Major refinement for combat.** Keep the trunk landmark. The phone crop pulls high-contrast roots into the actor layer and fractional sampling alters apparent pixel size. |
| Ashen Mountains trail | 8 | 7 | 8 | 8 | — | 8 | 8 | 8 | — | 8 | 6 | **Preserve** rocky composition and quarry lift. A dedicated native plate remains a future integration task. |
| Wisp Fen trail | 8 | 7 | 7 | 8 | — | 8 | 8 | 8 | — | 7 | 6 | **Minor refinement.** Water and broken planks identify the region. Lateral highlights and reeds can crowd the actor lanes in a narrow crop. |
| Cinder Spire trail | 8 | 7 | 8 | 9 | — | 8 | 8 | 8 | — | 7 | 6 | **Preserve** the monumental silhouette. Check narrow widths for low contrast on violet enemy shadows. |
| Impact, projectile and status VFX | 6 | 8 | 6 | 6 | — | 7 | 6 | 6 | 6 | 6 | 8 | **Major refinement.** Authored flashes and generated arcs can overlap within one event. Small ring effects understate material. Ward layering is valuable. Visual review of every conditional runtime permutation remains open. |
| Item icons and rarity borders | 7 | 6 | 6 | 7 | — | 7 | 7 | 6 | — | 6 | 8 | **Major refinement.** The same sources drive wearable art and icons. Sparse bands and detailed lace are difficult at gear-card scale. Broad angular edges are a better benchmark. |
| Skills, class portraits and menu illustrations | 8 | 7 | 7 | 7 | 7 | 8 | 8 | 7 | 6 | 8 | 8 | **Minor refinement.** Preserve Armory, Archive and the clearly posed portraits. Distinguish heavily reused skill glyph silhouettes as the skills are reviewed. |
| Procedural art and empty-slot icons | 5 | 9 | 5 | 6 | 5 | 6 | 4 | 4 | 5 | 7 | 8 | **Preserve as fallback.** The simpler forms remain readable. Their shape and value language show visibly during source failure and can use a separate later pass. |
| Archived painted, archived Darkwood frames, inactive proposed lineups | — | — | — | — | — | — | — | — | — | — | — | **Obsolete or unused** for current play, **experimental** for the lineup. Retain the source provenance and checksum manifest. |

## Whole-game follow-up

The next pass sampled each playable region with regular packs, a boss and its unique encounter at 320 and 390 CSS pixels. It retained the strong underlying class silhouettes, regional landmarks, and unique enemies. Native plates now carry the original landmark compositions with quieter actor lanes at the integer combat grid. Fen's adapted hound, imp and warden use reeds, ribbed wing material and a lantern. The Spire adapts its hound, golem and warlord with forge plates and stepped collars. Creature definitions and the original Ashen appearances remain available in their appropriate scenes.

The 32 base skills now have distinct contours, including bare palms for Monk strikes, shield and metal silhouettes for Warrior, split light for the Mage mirror path and teeth for the Ranger venom path. All 56 skill nodes retain their own labels and rank icons inherit the base glyph. Cocoon Mitts use four class-specific cuffs with related silk wraps. Remaining high-tier reward aliases, the other class cuts of the original Darkwood kit, and additional boss collapse motion remain viable refinements.

## Artwork families and coverage

- **Active.** `refined-pixel/poses-v1.png` is sampled into two illustration poses per class. Class gear sheets and wardrobes feed slot-specific fits and UI. Current enemy atlases feed Pixi, including the five zone-exclusive creatures. Scenery and interiors are distinct active families. Packaged bare idle portraits appear on first paint. Dynamic skill and effect art is in code. Darkwood metadata supplies anchors and clip structure, and selected Darkwood effect strips are still active.
- **Legacy and source material.** The painted sheets are historical. The archived Darkwood PNGs are kept under checksum. Registered Darkwood hero strips supply geometry for generated hero texture layouts. The current reader composes slot art rather than loading their image pixels. Individual archived frames, inactive background and superseded strips remain useful as production references. Enemy source atlases are build inputs. The alternate hero lineup is a concept board.
- **Fallback.** `gearArt.ts`, `render/pixelArt.ts`, `render/background.ts` and `placeholderIcons.ts` provide loading or error silhouettes and fallback surfaces. Dev's Test Grounds is hidden and shares a scenery route. Some effect and placeholder art is read conditionally.
- **Named items.** 759 definitions, including 692 explicitly class-bound items. Exact IDs, shared encounter cuts, aliases, material dyes and fallback icons are in the [inventory](ASSET_INVENTORY.json). Rarity runs Common, Uncommon, Rare, Epic, Legendary, Mythic. Class variants, historical promotion bases and styles deliberately share some cells. Suspect cases include near-identical upper-tier full outfits and non-distinct encounter reward bases. The benchmark gives Warrior versions of five Shuttlewidow rewards independent silhouettes and preserves other classes' existing cuts.
- **Visual evidence.** The baseline gallery includes 32 composed hero outfits, 128 hero pose strips, all 21 runtime enemy atlases, named item icons, scenery, effects, and menus. Baseline mobile-review generated 78 captures across six viewports. The timed benchmark uses the actual app, Pixi canvas and real Gear/Inventory screens. Review evidence is under `tools/smoke/out`.
- **Skills.** The live node icons were rendered for all 56 tree nodes. Cross Palm uses the blade motif and several otherwise unrelated nodes share the same impact symbol. Preserve the small grid while assigning stronger branch-specific shapes.
- **Mage combat paths.** Adventure uses the tree's flame and mirror silhouettes for spell charge. Target embers track active Burn, silver facets track the Mage's ward, and the Darkwood browser review checks the meter below the health bar at 320, 360 and 390 CSS pixels.
- **Not yet verified.** Every possible mixed equipment build and conditional hit/buff/ward/death effect combination in live combat, an independent review of every promoted item at its actual UI size, physical Android/CPU-GPU performance, emulator behavior, and owner acceptance. Static definition links and contact sheets have wider coverage than the representative in-game captures.

## Daily challenges and class weapons

The current gallery covers 1,019 item definitions, 56 skill nodes, 27 enemy atlases, 10 regional scenery images and 128 strips from 32 hero outfits. The enemy browser check also exercises 405 individual frames and 756 combat compositions. The nine armory illustrations use the 36 CSS pixel inventory interior. Their matched prior/current sheets place four native-scale combat keys beside each icon so the head, guard, grip, and position of both wrists can be compared.

The great axe has a hooked back spike and a broad crescent. Its supporting elbow drops below the cheek in the wind-up. The quarterstaff has brass bands toward the tips to show its forward travel. Amber light distinguishes the wand's ember from the steel face on the curved knife. The remaining visually shared promoted cuts and Hunted gear aliases are recorded by ID in [the art inventory](ASSET_INVENTORY.json).

## Frostveil Peaks · 21.1
Checked the six enemies against a neutral ground, solid silhouettes and grayscale. Corrected edge clipping in generation before mobile review. The wolf runs low, the stag raises its antlers and the wisp floats. The three armored figures share angular carving, with shield, gold-tipped spear and crystal crown as separate cues. The boss countdown also states the armor value. Ice closes at the feet and breaks at impact. A pale crest and blue environment cover delayed textures.

Reviewed disposable QA renders including the pass, boss and Runa at phone sizes. At 320 × 568 the region name wraps, the full boss name can truncate in the combat strip and Runa’s actions remain visible. At 390 × 844 the full boss name fits. Repeat with `node --import tsx tools/visual/frostveil-check.mjs` against a QA build in EMBERBOUND_QA_DIST. Actual phone visibility and motion comfort require human review.

## Sunken Kingdom · scenery study only
The test site substituted the study for the chapter VI combat PNG on disposable saves. The initial 320 × 568 crop hid the sea life. Moved coral to the sides of the stairs, added two small shoals and dim water reflections outside the foot line. Checked four widths including 390 × 844. Chapter VI actors and frost effects are temporary size references. Repeat with actual chapter VII actors, tide cues, atmosphere and chapter text before accepting this art in the game.

## Chapter VII · Sunken Kingdom

Inspected the contact sheet at native scale and the actual combat scene on disposable saves. The first 320 px version crowded the ray against the crab and clipped the selected VII tab. Redrew the smaller actors with shorter reach, adjusted the formation, made the chapter strip reveal the active button and replaced the redundant activity text with a crest. The tide indicator and name now share one line. The selected chapter retains a 44 px hit area. The combat bars have an explicit separation check. In quiet mode the cast meter remains active with a stationary crest. The lantern appears beside the arch after a clear. Reproduction commands are in [the report](../reports/SUNKEN_KINGDOM.md). These are browser observations, with physical display quality and perceived pacing still untested.

## Chapter VIII · The Hollow Realm

Reviewed the six pose sheets and actual battles on disposable saves. Aligned the fox and Echo to their ground line, adjusted the mirror crop for short displays and moved the sapling beside the waterfall. At 320 px the Knight and both Echoes retain separate bars. The first shield switch left two white marks under the enemy. Added paired combat events to retire each guard and applied the correct two colors. The browser test now checks the active guard set after the switch, plus the label, indicator visibility and bar spacing. Checked the tavern strip with VIII selected. These are browser observations. Physical display quality, human readability and listening comfort remain untested.

## 1990s dark fantasy · skin and environment lighting

- Baseline `29467e7`. Compared the same veteran on all five tabs, Darkwood's timed hero and spider scenes, equipped and inventory views, and eight regional boss compositions. The shared UI uses hard edges and gilded fittings. Hero, enemy, loot, event and rarity images keep their existing art. All eight scene texture totals stayed under 32 MiB. No per-frame filter or extra Pixi texture was added.
- The first pass showed the menu skyline behind combat rewards and repeated scratches across entire panels. Removed the skyline on Adventure and reduced the tile contrast. The first 320 and 360 px Greenfields crops showed fragments of the disc behind goals. Reserve the top 26 logical cells. The shorter layout now shows a raven above the left lamp, and the 390 and 412 px portrait samples show the full disc. Softened daytime village vegetation, moved the shadows behind the light sources and checked the chapel, paths and labels in daylight and at night.
- The release browser check uses a disposable profile and waits for the scenery response directly. The browser timing buffer previously missed the request. Enter Village from Menu with its visible button. The header shortcut exists on Adventure. Freeze CSS transitions during village captures to avoid half-open sheets.
- Run `npm run build:web`, set `EMBERBOUND_QA_DIST` to the absolute path of `apps/mobile/dist` and run `node --import tsx tools/visual/mobile-icons-check.mjs --release`. Check the 24 screenshots in `tools/smoke/out/mobile-icons/release` at CSS size. For matched combat evidence use `node --import tsx tools/visual/art-benchmark.mjs artifacts/night/review <qa-build>` and `node --import tsx tools/visual/realm-art-check.mjs <qa-build> artifacts/night/regions`. Browser observations only. Owner review of the visual treatment and physical screen testing are separate.

## Bellwarden expedition · local benchmark

- Run `node tools/art/draw-bellwarden.mjs` for the native scene and 3× guard, strike and death keys. The first wreck left the visor above the pier. The revised dropped helm rests beside the clapper and gauntlet. There was no prior Bellwarden sheet. No Adventure assets or equipment designs were replaced.
- Run `node --import tsx tools/visual/bellwarden-check.mjs` with `CHROMIUM_EXECUTABLE_PATH` pointing to local Chromium. This starts an isolated loopback Vite fixture with ephemeral level-one profiles. Inspect `artifacts/bellwarden/browser.png` and `grayscale.png`. The columns are Warrior, Monk, Ranger and Mage at 244, 284, 314 and 336 CSS px inside the panel. This fixture exercises the painter, separate from the complete phone navigation flow.
- Inspected 24 samples including static reduced-motion end states. Choir lanes, pointed side shields and radial halo distinguish phases without hue. The hero ward has its own strip. Mirror labels and surge countdown sit above the actors. All four surge samples showed 1.5 s remaining on the logged two-second tell. On this desktop run, the median and p95 of 24 warm groups of 20 canvas submissions were 0.085 ms and 0.160 ms per draw. These exclude image decoding, composition on the first frame, GPU presentation and browser scheduling.
- Inventory regeneration and check, mobile type check and art validation passed locally. Physical phone contrast, readability in sunlight and human motion review are outstanding. See [art progress](ART_PROGRESS.md) for anchors and provenance.

### Integrated Clan review

The 360 × 640 guest view previously opened on a login prompt and directory. It now previews the flooded nave, the reward and the solo option before asking for a login. Compare the local phone preview's `before.png` with `tools/smoke/out/expedition/guest.png`. A full-width journal button initially squeezed the heading to one character per line at 320 px. The compact trigger and a split arena and controls in landscape keep Fight solo visible at 320×568, 360×640, 390×844, 412×915 and 640×320. Replay and journal have separate Back actions.

The current gear check covered 101 outfits, 1,919 frames and 24,912 attachment frames. No detached components, duplicate grayscale icons in the tested groups or clipped poses were reported. The four-class check also verified queued equipment and reloading. The existing crowns, hoods, cape edges and weapon forms remain visible in the reviewed wardrobe sheet. At expedition scale the larger shapes carry more information than trim colors. Verify small rarity differences on a phone.

The four-class Adventure profile at 360×640 with sixfold CPU throttling in Chrome 159 peaked at 6,993,808 decoded art bytes (6.67 MiB). The separate Bellwarden assets add 1.34 MiB, well within the 32 MiB art budget even when added together. This excludes canvas buffers, engine memory and native overhead. Renderer p95 ranged from 15.5 to 111.5 ms. The independent 360×640 DevTools trace had no console errors and a 140 ms callback p95 under concurrent desktop load. These measurements warrant a dedicated sustained phone test.

A repeat in headless Chromium 141 at the same throttle returned renderer p95 of 79.2 ms for Monk, 40.2 ms for Mage, 47.6 ms for Warrior and 42.4 ms for Ranger. The decoded peak was unchanged. Browser version and concurrent work differed between runs, so these numbers cannot establish a speedup.

### Rendering follow-up

The comparison used a preserved QA build and the revised client in Chrome 159.0.8154.112, seed 17, 360×640 at DPR 2, 6× CPU slowdown, a five-second warmup and 12 active seconds per hero. On the software adapter the old client used WebGL via SwiftShader and the new one used Pixi Canvas. The two samples also covered three seconds behind Gear with zero scene submissions. All measurements are in milliseconds except the last column.

| Class | Callback gap p95 before → after | Renderer work p95 before → after | Gaps over 50 ms before → after |
|---|---:|---:|---:|
| Monk | 102.5 → 63.0 | 28.7 → 25.8 | 136 → 32 |
| Mage | 217.8 → 85.4 | 58.1 → 28.9 | 101 → 51 |
| Warrior | 101.2 → 38.4 | 32.4 → 14.3 | 133 → 3 |
| Ranger | 65.1 → 44.5 | 15.9 → 17.9 | 88 → 12 |

With the default hardware adapter Monk stayed on WebGL. The callback gap p95 was 27.2 then 24.3 ms. CPU work per frame rose for Ranger on software even as delivery became more regular. Long gaps remain, particularly on Mage. Each pair is a single desktop observation. These callback measurements include scheduling and compositor pressure and cannot certify presentation times or battery impact on a physical phone.

An independent local DevTools run in the production build at 360×640 measured five seconds before tracing, five during and five after. Callback gaps at p95 were 18.5, 74.6 and 19.2 ms respectively with no console errors. Keep the two untraced controls when investigating large gaps. A separate sixfold CPU run on the default WebGL adapter while other browser suites were active still showed p95 gaps of 53.3–131.9 ms. Avoid treating those concurrent runs as a direct speed comparison.

The normal, critical and reduced-motion contact sheets from `attack-fx-check.mjs` were compared against the preserved QA build. Each sheet covered the four equipped classes and an unarmed hero. Across 1,357,824 pixels per sheet no RGB channel differed by more than 8/255. The event check sampled one millisecond before contact, at contact and through cleanup. Damage and ward labels remained separated on moving targets.

### Mage ward and label follow-up · 2027-01-01

The 360×640 Chrome 159 control on the local production build at `8c75d35` gave 18.8 ms, 78.4 ms and 18.8 ms p95 callback gaps before, during and after tracing. The five-second trace recorded 154 ms of animation-frame callbacks, 3.6 ms of layout and 2.4 ms of paint. A separate software profile showed Pixi rebuilding vector paths for small attack accents. A visible ward and each damage label also switched off and back on within a single frame, invalidating the draw order.

Keep visible labels and ward arcs in the draw list. On Canvas, submit the attack's colored rectangles directly through a Pixi render container in the authored order. WebGL retains Graphics. No new textures, assets, changes to attack keys or simulation rules. The unit checks cover ward form, loop, absorb and break boundaries, visibility transitions, overlapping pigment runs, opacity and bounds. Normal, critical and reduced-motion contact sheets in the local software comparison matched the original PNGs byte for byte.

For a controlled comparison, the local QA harness stepped the attack sequence from `tools/visual/attack-fx-check.mjs` at 16 ms intervals in Chrome 159.0.8154.112, 360×640, DPR 2, using a common Mage outfit facing a spider with the hero ward active. Measure the 500 ms preceding contact through 850 ms afterwards across six attacks alternating normal and critical hits. The display clock, stage lighting and equipment were held constant. The same 504 frames invalidated the draw list 504 times before and 33 times with the visibility fix. With both fixes the median time spent in animation and submission fell from 277 to 199 ms in the first series and from 252 to 216 ms in a second series. Each series alternated the order of the QA builds, discarded the first pass, and measured five warm passes on Canvas. The second series also measured 250 ms with the visibility fix alone.

Use `COMBAT_CLASSES=Mage` and `COMBAT_GPU=native` with `node tools/perf/combat-profile.mjs <qa-dist> <report-name>` for real-time WebGL checks. The `dirtyDrawLists` counter measures pending invalidation at submission. The 6× throttled desktop run with competing jobs still exhibited long callback gaps, even behind Gear with zero scene submissions. The controlled measurements describe renderer work. Sustained frame delivery, device thermals, touch and readability require a physical device.
