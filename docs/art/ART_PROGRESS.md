# Art progress

## 2027-01-02 — Watchfires

The Adventure progress button and its detail view share an original bronze brazier. Rebuild with `python -B tools/art/watchfire.py --ship` and compare with `--check`. The Wet Pixels sheet contains eight 32 × 32 frames at 120 ms with a 16,29 pivot, 32 KiB decoded. PixelFX adds ember glints. Reduced motion holds the first frame. Keep the 32 px pitch and nearest-neighbour scaling. This UI sheet is imported by CSS, separate from the public combat inventory.

## 2027-01-02 — Remaining regional gestures

- Wet Pixels source in tools/art/realm-gestures.py adds 21 campaign cuts and nine unique encounters. The 2× rear plane uses the existing 64,120 pivot and follows the original 14 body frames, splitting the four attack keys in two. The existing regional PixelFX atlas supplies the contact charge. Review with tools/visual/realm-gestures-check.mjs at 320, 360, 390 and 412 CSS pixels.
- The 320 px pass caught a trailing frond at the edge of the Fen formation. Shifted the shoulder inwards, separated the hound's quills and the golem's paired shoulder growths, and kept the nautilus tendrils above the death baseline. All art is local to the project. No new external sources.

## 2027-01-02 — Impact timing, field notes, crests and world trophies

- The new PixelFX atlas contains eight 40 × 36 cels per row. Stormcall, Split Arrow, Hammer Fall and Kiln Bloom use the target anchor. Fall uses the last foot position, independent of the fading sprite. Split Arrow runs at 30 ms per frame, the other strikes at 36 ms and the death sparks at 45 ms. The cuts share one 320 × 180 texture, 225 KiB decoded. Compare `node --import tsx tools/art/combat-reactions.mjs --check` and use `--preview` for the grid. These cues and the reduced flash are presentation only.
- The Bestiary uses the native idle cell and the actual local plate of a revealed Forgotten Path. Actor pixels are presented at half the 2× source resolution. Lazy images limit requests outside the visible gallery. A shaded patch behind the body separates brass and amber armor from the forge and the light in the roots. Only rooms already cleared appear on the trail in a creature's notes. One victory against a group lights one room.
- The Journal's four Wet Pixels crests are The Forked Bough, The Thorn Tower, The Ember Anvil and The Bloodglass Eye. Each has a base and seven earned states, cut at 24 × 24. Check `python -B tools/art/path-crests.py --check`. The shape and material change with the earned distinctions. A dedicated progress list explains each step within a tap.
- The six World Events give the enemy a separate trophy behind its weapon. Use `tools/art/world-trophies.py` for the source and proofs. A single event adds a 72 KiB atlas of eight cels. The lashing follows the rear shoulder through the attack, disappears by the final death cel and stays still in reduced motion. The event, seed and combat outcome remain owned by the core.

## 2027-01-02 — Nine regions and the Four Paths

- Each campaign map has a 16-frame rooted plant and a 16-frame local light or water effect, authored with Wet Pixels and PixelFX. Use `python -B tools/art/trail-wind.py --check` to rebuild and compare both rows. A 768 × 96 atlas costs 288 KiB while the zone is active. The plant is tied to the trail, the light to the landmark. Rain terminates on the ground, fog uses two depths, snow drifts. Changing the motion preference freezes both rows.
- The 27 named cuts in `realmCuts.ts` add moving anatomy to one regular, one elite and one boss in each region. `python -B tools/art/realm-gestures.py` compares 27 × 18 cels against the installed atlases. Rebuild with `--ship`. `node --import tsx tools/art/realm-charges.mjs --check` compares the nine ten-cel PixelFX charges. The Matron's small spider and wisp use matching silk material ramps. All timings follow the existing attack, hold, hit and death clips.
- `python -B tools/art/path-scenes.py --check` and `python -B tools/art/path-guardians.py --check` verify six 256 × 232 plates, six 8-frame strips and seven equipped enemy atlases. Add `--ship` instead of `--check` to republish either set. Center the 48 px strip at (128,120) on each plate. The room replaces the ordinary background and monster slots. Guardian cuts retain their base actor's clock, feet and chest. They carry live wood, cut steel, banners, forge tools or the sealed eye from the door. Hidden chambers keep their own art and material overrides.

## 2027-01-02 — Mantles, class weapons and the seven collections

- Wet Pixels source drawings live in `tools/art/enamel.py`, `forge-strikes.py` and `regalia.py`. Use Python with `-B` and add `--ship` to replace the approved exports. Running the first two without flags compares the generated TypeScript cels. For the third, use `--proof <fresh-directory> --check` to compare each decoded pixel and generate the contact and grayscale proofs.
- Four cloth and metal finishes connect the portrait, cape, breastplate, headdress and item illustration. The long clasp shifts with the cut. Native sleeve and finger placements give Oathbreaker a two-handed low cut, Starweaver a raised staff and forward thrust, Moonpiercer a draw to the cheek followed by release, and Hands of Eternity a load and extended punch with five new arm cels. The carry key and deterministic hit times stay in place.
- Seven 16 px frame borders preserve 7 px corners at any portrait height. Nine columns on an enamel sheet provide 1× header marks and 2× store art for the 52 obtainable items. Banner runes vary by collection. The sheet and seven frames occupy 71,680 decoded bytes outside the Pixi combat budget. Keep the equipped frame URLs in the stylesheet so Vite resolves them against the built asset tree.

## 2027-01-02 — Weekly pins and the Greenfields reference

The owner selected the 390 px Greenfields after-view for further work. Preserve its warm skyline, clear trail and low-contrast foreground. The separate timing checks use the event variant when present. Its art key includes the material suffix.

Five original 20 × 20 pins mark weekly Crucible waves 30 to 50. The Kiln Hammer, Ember Wings, Silver Helm, Verdant Stag and Cinder Crown use hand-placed clusters in Wet Pixels. The same insignia appears in the trial, receipt and standings. PixelFX draws a ten-frame double glint, 70 ms per frame, once on the newly worn pin. The last cel is blank and the still image remains in reduced motion. Neither strip enters the combat texture bank. Run `python -B tools/art/crucible-pins.py --check --proof artifacts/finish/pins-check` for the native sheets, grayscale check, enlarged contact sheet and WebP loop. Use `--ship` to rebuild from source.

## 2027-01-02 — Greenfields reference

The ochre sunset and lanterns silhouette blue-green hedges, a fieldstone mill and a clear fighting lane. Run `python -B tools/art/greenfields-scenery.py --check` and `python -B tools/art/greenfields-beasts.py` to reproduce the Wet Pixels checks. Each script accepts `--ship` to regenerate the PNGs. The meadow uses a 384 × 416 plate with pivot (112,330). Sixteen hand-plotted sail positions turn around (132,246), 150 ms each. Grounded cuts based on the existing boar, Thornback and Elder Root keep their original 144 × 128 cells, pivot (64,120) and pose timing. Copper bristles, a verdigris brow plate and a moss crown distinguish the three. These changes apply in Greenfields. The armed Warrior's eight grip poses, blade angle, forward step and cloth follow-through also apply in other regions.

Run `node tools/art/greenfields-effects.mjs --check` to verify the locally authored PixelFX atlas and TypeScript timings. A 64 × 64 cell anchors slash (8 × 30 ms) and critical (10 × 34 ms) at (32,32) on the target. Elder Root's rupture, the Starfall preview and the rare chest use (32,54) with 12 frames at 40, 60 and 80 ms respectively. The chest uses the last defeated enemy's foot line. No new external artwork or generative models. The [visual audit](VISUAL_AUDIT.md) separates logged actions from previews.

## 2027-01-01 — Armory and slate

The header, panels and controls reuse slate.svg from the tab bar with progressively darker washes. Silver shields distinguish named gear from brass set badges. All 62 original motifs were drawn locally on a 12-unit grid in specialGear.ts and framed in SpecialMark.tsx. They identify encounter, dungeon, signature, hunt or power across 890 definitions. No new packaged textures or third-party assets.

## 2027-01-01 — Gear set badges

Seven original SVG cuts in `apps/mobile/src/ui/components/SetCrest.tsx` carry
the existing set symbols into the item frame. A stepped brass edge and a
dark enamel inset surround each 12-unit motif on a 20-unit grid. Item
thumbnails at least 26 CSS pixels across use the bottom right corner,
leaving the upper rarity marks free. Worn sets, item details and swap
summaries repeat the same shapes. The smallest combat loot thumbnails
keep their existing art. All drawing is local and inline. No packaged
sprites, external artwork or combat textures were added.

## 2027-01-01 — Gear and Village portraits

The Wayfarer outfit used to rotate the entire Ranger palette by 78 degrees.
Gear and Village now use the same expedition thread on a folded sash. The
waist mount in `apps/mobile/src/art/chestFit.ts` sits behind the restored arms,
class clasp and held gear. The four-frame idle strip carries the folds with
the torso. Combat receives no expedition thread.

The Ranger's quiver in `classMantles.ts` has three staggered flights, leather
bindings and a brass rivet. The Storm Tempo vest has a fitted strap and two
edged panels. Those item details use the existing idle and strike mounts.
All additions were drawn locally in TypeScript with the project pixel tools.
The packaged sheets and their inventory hashes are unchanged.

## 2026-12-29 — Stone and glass

The [original Diablo control panel](https://www.mobygames.com/game/339/diablo/screenshots/windows/7741/) and [inventory](https://www.squakenet.com/game/diablo/) were visual references for light on stone, glass and metal. All five Wyrdholt drawings and the veined slate are original SVG work in `apps/mobile/src/ui/components/TabIcon.tsx` and `apps/mobile/src/styles/slate.svg`. No source pixels, game files, external artwork or fonts were imported.

The 48-unit view box renders at 24 CSS px. A shared glass treatment lights the Watcher and the grimoire. Each gradient has a local ID. The recessed frames, selection pointer and badge clearance live in `styles/pixel-finish.css`. The wider game retains its regional lighting. The inventory still uses the same tab component and the packaged sprite list is unchanged.

## 2026-12-29 — The millpond and the nine trails

Original pixel drawings extend the existing blue-green field guide, brass controls and individual regional light. The tabs have their own finish, updated in the stone and glass study above. The game uses the same item IDs, anchors, encounter clips, simulation and save format.

- Draw the four class outfits, straps and faces on the ready and strike rigs in `heroDetails.ts`. Worn and inventory materials share `refinedPixelArt.ts` and `classMantles.ts`. Rebuild the eight starting portraits with `node --import tsx tools/art/build-hero-portraits.mjs`. The top bar uses a crop of the equipped figure so a hood or crown follows the active loadout.
- Keep the 51 original enemy strips as the source. `enemyFinish.ts` uses each illustrated palette, plus facets and creature-specific details on the four later chapters. The combat atlas and field guide idle frame share the same drawing pass. All 15 cells retain the original mask, including the untouched flash.
- `trailLight.ts` draws a different pair of trail edges for each of the nine regions on the existing environment canvas. `art/village/forest.ts` splits the fall around a broken lip and draws the bridge ropes and planks at its existing crossing. The village still follows its original clock, weather and chapter state.
- `art/masteryArt.ts` draws 25 individual techniques at 24 × 24. Rank and finisher art retain their own grids. `node tools/art/draw-field-guide.mjs --ship` reproduces the millpond, brass fittings and armory plinth. The landscape fills spare space below the controls. Update the inventory with `node --import tsx tools/art/build-asset-inventory.mjs`.

The art follows the native drawing and matched proof workflow from the combat effects study. All new marks and drawing sources are local. No imported sprites, paid jobs, new dependencies or external runtime requests.

## 2026-12-29 — Five illustrated tabs

The game uses the colors and regional light from `29467e7` with the later combat effects and Worldtree intact. The dark iron texture now belongs to the bottom bar alone. The five original vector drawings in `apps/mobile/src/ui/components/TabIcon.tsx` use a 24 × 24 view box, centered at 24 CSS px within each button. The two swords share one reflected drawing. The gold pointer, crimson selection and brass studs live in `styles/pixel-finish.css`. No external assets or new texture sheets.

Use the [phone comparison](../../README.md#visual-regression-checks) to inspect each active tab and the separate disposable character with both notifications. Check the original inline symbols at their smaller sizes in the reward strip and equipment screens.

## 2026-12-29 — The last root

Chapter IX follows Edda's thread down to a split trunk in a ruined chapel. A hot amber seam, votive lights and the dark opening behind Aldren keep the player and guard legible. The blade, star and branching root tell the phases apart without color. The village tree flowers on the ninth victory. Ylva wears a mourning hood, a braid and a gold seed.

- Original source in `tools/art/worldtree-scene.mjs` and `tools/art/draw-worldtree.mjs`. Run each with Node for ignored review output or with `--ship` to reproduce just the new plates and six enemy sheets. Rebuild the inventory with `node --import tsx tools/art/build-asset-inventory.mjs`. No external jobs, paid credits or reference sprite reuse.
- Actor export uses the shared two-pixel grid. Check the folded ears, lowered beak, Knight's shield and Aldren's branch tips across idle, strike, hit, defeat and flash. Gear uses the regional red and brass fork mark. The warning glyph and Ylva's portrait and seed are drawn at native resolution in the client.

## 2026-12-29 — Combat contact and flight

Original Wyrdholt effects in `apps/mobile/src/render/attackEffects.ts`. The
[Sprite Fusion article](https://www.spritefusion.com/blog/how-to-make-good-pixel-art-effects-with-claude)
linked from [the author's post](https://www.reddit.com/r/ClaudeGameDev/comments/1y9ashi/how_to_make_good_pixel_art_effects_with_claude/)
and [PixelFX](https://github.com/patch-gg/pixelfx) informed the side-by-side drafts,
curved strokes, directional debris and timing review. No imported artwork,
library code, external jobs, new dependencies or changes to the packaged atlas inventory.

`CombatRenderer.ts` uses the drawn hand or weapon for close strikes and the
projectile origin for arrows. Existing contact strips stay attached to the target.
The procedural accents use four colors per material, integer rectangles at 2× and
nine contact keys within the current effect duration. Reduced motion keeps a
small stationary glint on the target. No new gameplay events or animation delays.
`apps/mobile/src/art/refinedEnemies.ts` records measured native chest points.
See the [comparison and regression checks](VISUAL_AUDIT.md).

## 2026-12-28 — Navigation correction after 124

The owner rejected the enlarged 16-pixel navigation icons. The eight former emblem consumers now use original SVG strokes from `apps/mobile/src/ui/components/GameSymbol.tsx` on a 24-unit view box. Bottom navigation renders at 20 or 22 CSS pixels, with a single active indicator and an unchanged five-tab order. Keep bitmap filtering and integer-scale art rules for game sprites. Let the browser render interface strokes at the native screen density. No external assets or texture sheets were introduced.

Gear now offers Inventory, Forge and Build. Use Menu → Village → Training or a supported defeat to open Training Grounds. Gear slot marks, gold, time, target odds, trophy, class switching and sound controls have corresponding accessible names or labelled parents.

## 2026-12-28 — 21.0 A–E

One [visual update](../reports/PIXEL_OVERHAUL.md) across the six playable regions. Keep the existing illustrations and their provenance. The native Skadiir keys, equipment layers, four portrait retouches, sky and trail overlays, village travellers, battle effects and interface emblems are original project code. Rebuild the eight first-paint class images after editing the lineup or face anchors. Rebuild Frostveil with the two-pixel atlas margin check after changing any joint. Both tool paths are in the report.

## 2026-12-28 — Welcome back

The offline report pairs the starting zone's packaged scenery with the 24 px chest in `art/events/vigil-treasures.png` at 3×. It reuses the currency and Mastery marks, adds a two-tone XP star on a 16-unit grid, and shows the actual equipment skins and encounter portraits. No new texture, external art, or combat animation changes.

Run `node --import tsx tools/visual/welcome-back-check.mjs` after the QA build. Compare the same disposable Darkwood returns at 320, 360, 390 and 412 CSS px with `--before` on the prior build. The local captures under `tools/smoke/out/welcome-back/` show three equal earnings columns with the coin, XP star and Mastery symbol. Large totals scale together. The progress row retains the rank. All rewards holds the item previews and opens the grouped receipt. Native Android appearance and owner review remain separate.

## 2026-12-28 — The Living Village

Wyrdholt original work drawn in source on integer grids. No external assets, paid jobs, texture sheet replacement or new licensing dependencies. The inventory lists the active drawing code. The scene uses a cached local plate with animated water, smoke, windows, wildlife and a separately equipped hero. The tavern layers five 48 × 52 portraits and five 16 × 16 keepsakes on existing region art. The grove, still, tonic and seven spirits use small vector paths on a pixel grid. The same spirit accompanies the hero and reacts to Adventure events. Motion preferences and scene disposal apply.

The existing Pixi environment now adds local light and regional rain, mist or winter snow beneath actors. Mythic gold and pale turquoise inlays are applied to opaque pixels before rig fitting in `refinedPixelArt.ts`. Shared source alpha, weapon grip and body anchors stay intact. The material uses the existing capped layer cache. No new combat sheets.

Reviewed at 320, 360, 390 and 412 CSS px with system insets, including day, night, reduced motion, grayscale and silhouettes. Seven disposable scenarios across levels 0–5, 56/56 targets at least 44 px with no overlap. Use `tools/visual/village-check.mjs`, `village-shops-check.mjs` and `village-tavern-check.mjs` on an isolated QA build. Automated review is separate from owner and device review.

## 2026-12-28 — Class identity

The 16 skill glyphs and their matching charge, strike and contact drawings are original Wyrdholt pixel work from the in-repository studies. Production uses `art/finisherGlyphs.ts`, `render/finisherArt.ts` and `render/finisherMotifs.ts` under `apps/mobile/src`. A scene owns its graphics and clears them on seek or teardown. `render/labelLayout.ts` packs combat numbers away from the screen edges. `ui/components/finisherSounds.ts` synthesizes each cue locally with Web Audio. No third-party art, recordings, paid generation or replacements to approved sheets. See [the portrait review](../../tools/visual/path-study-ui/README.md) and the project log for integrated checks.

## 2026-12-28 — Regional scores

Five original scores and soundscapes for Wyrdholt are authored in `apps/mobile/src/ui/components/regionAudio.ts`. All parts use the project's Web Audio workflow. These are new in-project compositions and synthesized effects with no samples, borrowed recordings, paid services or external licensing dependencies. Source, arrangements and playback are tracked with the game. The existing equipped Camp Music takes priority.

| Region | Theme | Instrument and environment |
|---|---|---|
| Greenfields | The Gate at Dawn | Plucked strings, birds and grass |
| Darkwood | Bark and Shadow | Reed, wood taps and rustling leaves |
| Ashen Mountains | Stonewake | Twin horn voices and gusts |
| Wisp Fen | Lantern Drift | Bell overtones, insects and water |
| Cinder Spire | Furnace Watch | Damped metal, furnace rumble and sparks |

Use Menu → Region audio to keep just combat cues on Adventure. Sound mutes all game audio. Switching tabs advances to the next regional phrase on return. No settings enter combat records or the player save. The regional layer shares the combat audio context and uses one second of mono noise in memory. All scheduled sources have a stop time. A delayed phrase starts cleanly without playing skipped time.

Reproduce the silent offline render with `node tools/visual/region-levels.mjs`. In 80 isolated phrases at 44.1 kHz, absolute peaks ranged up to 0.0476 and RMS ranged from 0.0043 to 0.0059. These measurements exclude combat. They cannot establish speaker response, listening comfort or the audibility of warnings under music on a physical phone.

## 2026-12-28 — Bell Keeper

The original third-strike brass bell, two burn indicators and contact animation use the encounter log. The danger cue changes to an extinguished bell on a real cleanse. The panel links the result to the item reserved for this exact fight. The original sprites and loot tables are unchanged. Other boss cues require matching experimental events. The timed presentation, assets, phone-width checks and hosted Android installation are recorded in [the project log](../project/DEVELOPMENT.md).

## 2026-12-28 — Elder Root

The Sproutling reaches toward Elder Root during the two-second warning. A leafy cross marks the caster and sap travels toward the boss along a root. A second cross appears on the boss only when the log confirms HP restored. The warning stops immediately on interruption. Both creatures finish on the ground among fallen leaves. Reduced motion keeps the warning and heal marks still and omits the falling pieces.

The original pixel shapes in `apps/mobile/src/render/elderRoot.ts` share one Pixi Graphics object per encounter. `CombatRenderer.ts` reuses the existing `root_boss-v1.png` and `sprout-v1.png` keys, including the Sproutling’s extended attack pose between strikes. The 128 × 128 native cells keep their (64, 120) ground anchor and two texels per logical unit. The original 12 × 12 `root_pulse` icon is drawn by hand in `apps/mobile/src/art/skillArt.ts`. `apps/mobile/src/ui/components/AdventureAudio.tsx` synthesizes the original warning, heal and fall cues with Web Audio. No new image files, audio samples or external generation.

The isolated Chrome review used the Greenfields stage 20 log from `tools/fixtures/elder-root.mjs` at 320, 360, 390 and 412 CSS px with safe insets. Before and after captures, grayscale, silhouettes and keyed motion checks are under ignored `artifacts/19-1-root-art`. The Monk scene used 7,142,064 decoded art bytes on both builds against the 32 MiB limit. Reopening mid-warning restored the cue. Reopening after a pulse skipped the old burst. At level 28 the boss fell at 17,586 ms, cancelling the last warning. The old catalog showed no pulse. Physical phone, listening and owner review remain open.

## 2026-12-28 — Training Grounds

Practice has its own target symbol, distinct from the crossed swords used to retry. The encounter banner reuses the actual opponent portrait and zone plate. The replay uses CombatView with the sampled combat record and its own item instances. Adventure releases its canvas on entry so the two renderers do not compete. No new texture source. The short-screen layout keeps Watch, Apply and the replay return on screen at 320 × 568 including insets. See ignored captures under `artifacts/18-3-baseline` and `tools/smoke/out/training-grounds`. Review on a physical phone remains open.

## 2026-12-28 — Class selection and return

CreateCharacter reuses the class scenes and animated portraits. Adventure pairs short, reduced-motion-aware cues with existing gear and ability art. The return panel uses the actual item copy. No new texture source or third-party audio. AdventureAudio synthesizes four original short cues in Web Audio, governed by the same sound preference as camp music. Disposable browser captures cover 320/360/390/412 px under ignored `tools/smoke/out/class-selection`, `return-find` and `adventure-milestones`. An early 320 px capture exposed an oversized symbol. The icon now stays within the banner. Physical listening and owner review remain open.

## 2026-12-28 — Adventure rematch

The defeat journal reuses the active zone card through MenuBackdrop and existing Mastery, coin, gear, Farm and Push symbols. A CSS stage track pairs the numbered change with a raised current stage and a light vertical marker at the previous loss. No artwork or texture allocation changes. Disposable 320/360/390/412 browser captures and the grayscale comparison are under ignored `artifacts/18-before` and `tools/smoke/out/first-steps`. At 320 × 568, the crossing notice moved to the zone heading to leave Channel Mana visible.

## 2026-12-17 — Mastery and phone navigation

The 25 Mastery techniques now have individually drawn 12 × 12 pixel icons in `apps/mobile/src/art/skillArt.ts`. Each technique ID resolves to its own grid, including the two starting Mage abilities. The same palette and canvas cache serve the existing combat skills, a crown and a Rift symbol. `AbilityIcon` shows the art beside the ability name on Character, in Build effects and in the class guide. Technique details enlarge the same drawing. Learned, next and locked techniques also use checks, labels and locks.

The review started with the long Build effects list. Class effects expand in place and equipment effects open the item that grants them. Character now separates skill and stat training. Challenge selectors reuse the field tokens, encounter portraits and item art. The Adventure controls sit beside the arena on short landscape screens. On screens up to 620 CSS pixels high, community links stay in Menu to leave room for combat actions.

The local gallery and screen captures use disposable saves. Run `tools/visual/art-audit-gallery.mjs`, `tools/visual/active-effects-check.mjs`, `tools/visual/mobile-review.mjs` and `tools/visual/menu-navigation-check.mjs` with `node --import tsx`. The gallery checks native dimensions, palette and distinct outlines. No external generation, atlas replacement or new packaged image was required. The asset inventory check still reports 268 packaged images.

## 2026-12-12 — Seasonal mission board

The board uses the existing Wisp Fen, Greenfields and Darkwood regional paintings behind each event title. Twelve original 24-pixel tokens distinguish the three rotating relics, Seal, chest, tonic and six kinds of field work. The lantern's warm glass, the compass needle and the cool bead keep distinct silhouettes in both the market and the smaller reward trail. The drawing source is `tools/art/draw-event-treasures.py` and the packaged atlas is `art/events/vigil-treasures.png`.

The disposable-browser check `tools/visual/field-missions-check.mjs` opens Seasons at 320×568 and 390×844, checks all released objectives on one board, expands a tier ledger, collects a milestone and buys a relic. The screenshots in `tools/smoke/out/season-event-board` cover missions, daily orders and the market.

## 2026-12-02 — Darkwood benchmark

Branch `art/pixel-art-overhaul` in the sibling `Wyrdholt-pixel-art` worktree. Baseline `b05175862c04eb4ed1f6c0ad7bf3f65841e18ebc` from fetched `origin/main`. The original integration checkout contained local art and regression edits and was left in place.

### Implemented

- Installed the `wyrdholt-pixel-art-director` repository skill and routed art work to it in AGENTS.md. Skill Creator validation passed.
- Recorded the asset program, [visual audit](VISUAL_AUDIT.md), [art direction](ART_DIRECTION.md), [quality standards](QUALITY_STANDARDS.md), [plan](ART_OVERHAUL_PLAN.md), and generated [asset inventory](ASSET_INVENTORY.json).
- Drew the Warrior's Iron Vow and five Shuttlewidow rewards as six separable native art cells. The hero keeps his existing body landmarks and appearance ID. The hood has an open cheek line, the chest plate maps to shoulder and belt, and the glove, boot, ring and blade use the existing independent mounting paths. Worn art and inventory icons use the same source. The other classes load their existing cuts. If the optional atlas fails, the Warrior can still use the existing illustrations and fit rules.
- Extended Iron Vow's anticipation and follow-through within the existing clip timings. Replaced the Warrior's contact strip with small directional iron shards and a critical variant. The procedural impact remains a fallback when a contact strip cannot be sampled. Props and damage use the renderer's original event stream.
- Refined the Gloom Spider and Shuttlewidow native atlases. Kept the original articulated legs and ground line, muted the common creature's shell, and added a split silver shell fitted to each Widow pose, with a matching hit flash. Matron's Brood shares the Gloom Spider runtime identity and receives its material refinement.
- Reworked the Darkwood combat plate to preserve the mature tree and quiet the ground behind combat. Added a web landmark above the action. Its integer nearest-neighbour placement is separate from the regional card image. Tall encounter layouts use extra canopy above the same actor ground line.

### Asset sources

The benchmark uses original local pixel drawing and existing Wyrdholt sources, with no external image generation. `tools/art/draw-darkwood-benchmark.py` draws the independent item and effect cells, paints the enemy shell and colors on the archived pre-benchmark atlas frames, and grades the scenery plate from `art/scenery/darkwood.png`. The input enemy and scenery images remain packaged and the original Darkwood production pack remains byte-preserved. Use the script with Pillow and `--check` to compare deterministic pixels and binary sprite alpha. Historical asset provenance and active paths are recorded per file in the inventory.

### Provider checks

| Provider | Verified status |
| --- | --- |
| PixelLab | Project-scoped HTTP endpoint enabled in `.codex/config.toml`. MCP initialize and tools/list succeeded. The free `pixelart_workbench` help call returned HTTP 401 inside its tool result because a bearer token was missing. Account-authenticated drawing, generation, equipment and animation remain unverified. [PixelLab MCP](https://www.pixellab.ai/mcp) |
| Retro Diffusion | Project-scoped HTTP endpoint enabled. MCP initialize and tools/list succeeded. The public `get_service_status` call succeeded. API-key-authenticated editing or generation remains unverified. [Retro Diffusion API and MCP](https://retrodiffusion.ai/app/guide/api) |
| Local tooling | Aseprite and LibreSprite executables were absent from PATH and checked install locations. Python 3.13 with Pillow 13 compiled the hand-authored pixel layers and verified exports. Chromium Canvas produced all visual sheets and Pixi rendered the real scene. [Aseprite CLI](https://www.aseprite.org/docs/cli/) |

Once an account token is available, use local secret configuration or the provider's account authentication flow. Estimate cost with the provider's free tools and ask for approval before any paid call. These endpoints list tools in the configured project without a key. The account-level tools have separate authorization requirements. No secrets or provider job output belong in the repository.

### Verification

| Level | Evidence |
| --- | --- |
| Automated | Workspace TypeScript checks, 1,858 unit tests, game-core purity and Node/V8 golden parity, art manifest and archived pack checks, inventory freshness, source drawing reproducibility, production/QA builds and Chrome/WebView 97 compatibility passed. Browser save integration and the disposable equipment/Forge flow passed. |
| Chromium visual | 78-screen mobile matrix, 480 combat layouts, 315 enemy frames across 21 sprite identities, and 756 enemy composition checks passed. All eight sword keys were captured in order. Benchmark hits at 1,500 ms and 340 ms updated HP at every logged hit, and all four phone widths used integer scenery sampling. Gear validation passed for 101 outfits, 1,919 complete pose frames and 15,480 attachment frames. Unarmed, four-class character motion, incoming attack attachment, and weapon readability checks passed. The unique encounter flow passed with disposable browser and local authority fixtures. |
| Texture memory | Peak benchmark texture-bank decoded art rose from 8,754,240 to 8,865,336 bytes across the four widths, within the 32 MiB cap. The separate tall combat plate is 638,976 bytes of RGBA in the candidate. |
| Throttled browser | Four-class 360×640 Chromium at six-times CPU throttle completed on both builds. Median render samples ranged from 2.0–4.8 ms before and 2.1–4.1 ms after. Candidate Greenfields texture-bank maxima ranged from 5.55–5.92 MiB. Those samples establish browser behavior and allocation under this workload. |
| Device and human | Independent art approval and physical Android, Android emulator, and human playtime remain open. Browser motion and CPU throttling establish behavior in Chromium. |


### Review evidence and resume

The baseline QA build is at `artifacts/art-baseline/dist` in the worktree. Build current QA mode with `npm run build:web:qa` or `node node_modules/vite/bin/vite.js build apps/mobile --mode qa` in the current Windows environment. Run `node --import tsx tools/visual/art-benchmark.mjs <output> [build-directory]` against each build. It seeds the same synthetic six-slot profile, captures four handset sizes, cycles the eight sword keys and verifies immediate health updates under one normal and one high-haste case. It does not import any player save. The full browser mobile matrix is in `tools/smoke/out/art-mobile-baseline` and `tools/smoke/out/art-mobile-after`, and the bulk visual gallery is under `tools/smoke/out/art-audit-gallery-after`. Matched combat, gear and inventory stills plus the swing GIF and contact sheet are in the local `tools/smoke/out/art-benchmark/review` directory. Review captures and the local baseline build are Git-ignored.

**Review state:** The benchmark informed the subsequent whole-game pass. Physical Android, emulator and human playtime remain open.


## Whole-game visual pass

Baseline art branch commit `b784b34`. The user delegated the visual review and targeted improvements across the game.

- Compared all five playable zones in matched Pixi renders with equipped heroes, regular packs, bosses and zone uniques. Preserved the recognizable creation portraits, class bodies, regional card artwork and strong existing creature silhouettes.
- Added native combat plates to Greenfields, Ashen Mountains, Wisp Fen and Cinder Spire. All zones now use a stable integer terrain grid. The walkable row and landmark placement are measured for each plate. Extended top and bottom art covers tall encounters, while muting the actor lane behind silhouettes and health bars.
- Authored six regional enemy atlas cuts for Wisp Fen and Cinder Spire. Fen hounds have reed collars, imps have torn leaf-like wings, and the Warden carries fen glass. The Spire hound has a forge flange, the golem a recessed vent, and the warlord a riveted collar. The runtime selects only their presentation frames by scenery and falls back to the original atlas when a regional file fails to load.
- Replaced generic or misleading skill symbols with 32 hand-drawn ten-pixel glyphs across the four class branches. Focus upgrades keep their parent glyph. Added four cuts for the Cocoon Mitts with readable thumb silhouettes and linked silk wraps. Inventory and the equipped mitts use the same source.
- The plates and regional atlases are reproducible from existing project art with `tools/art/draw-regional-art.py --check`. The glyph and mitten drawings live in their TypeScript art files. The inventory records all 267 packaged images and their provenance.

Use `node --import tsx tools/visual/world-art-review.mjs <output> [build-directory]` against a QA build to reproduce the 30 representative phone scenes. The prior QA build is under `artifacts/whole-game-before/dist`. The expanded asset gallery renders all 759 item definitions, 56 skill nodes, base and regional enemy atlases, and all 32 representative hero outfits. The ignored `tools/smoke/out/world-art` directory holds the gallery, matched renders and actual Character skill tree captures.

The review produced 30 matched combat scenes per build, 16 live skill paths per build and a 78-screen mobile matrix. The 480 layout checks and 756 enemy composition checks passed. The sprite check covered 27 atlases and 405 frames, including regional silhouette, flash, ground anchor and shared texture ownership. Peak decoded texture-bank art in the representative review was 19,868,344 bytes. TypeScript, 1,859 unit tests, Node/V8 parity, production and QA builds, Chrome/WebView 97 compatibility, art inventory freshness and reproducible pixel exports passed.

Further visual opportunities include high-tier reward aliases, other class cuts of the original Darkwood kit, and additional boss collapse motion. Physical Android, emulator and human playtesting remain open.
## Forge workbench

The Forge opens on a mixed equipment grid. Selecting a piece narrows the rack to compatible spares. A complete recipe previews the item from the core simulation above the material sockets. The workbench uses the packaged armory interior, existing item sprites and rarity colors, with brass framing and a dark steel rack.

Matched disposable-save browser captures at 320 × 640, 390 × 844 and 640 × 360 are under the ignored `tools/smoke/out/workbench` directory. The exact-result browser check covers tapping a material, narrowing the rack, filling the recipe and equipping the previewed copy after confirmation.

## Forge merge screen

The full-height Forge uses the existing armory painting and a five-column rack. Each stack has one tap target, a rarity mark and a quantity for duplicates. Selecting a piece shows the inputs and result side by side. Materials opens the exact-copy list. The bottom action fills copies or reviews the fusion. Filter and Auto forge open their own controls when needed.

Matched captures of the old and new screens use the same disposable Warrior at 320 × 640, 390 × 844 and 640 × 360. They are in the ignored `tools/smoke/out/forge-tray` directory.

## Encyclopedia combat paths

The class guide uses the Skill tree's ten-pixel glyphs for each path. Each tile pairs the glyph with its skill name and unlock level. Selecting it reveals the full effect, including previous-rank values for upgrades. Matched Red Blade captures at 320 × 640, 390 × 844 and 640 × 360 are in the ignored `tools/smoke/out/class-guide` directory.

## Adventure spell charge

The Mage wears four runes below the combat health bar. The ten-pixel flame and mirror glyphs come from the corresponding Skill tree nodes. Amber notches follow the current Wildfire interval. Original grid-drawn cinders, Fire Ring, silver hit fragments and ward facets live in `apps/mobile/src/render/mageSpells.ts`. Burn numbers carry a small flame and use the existing damage glyph renderer.

After a QA build, run `node --import tsx tools/visual/spell-charge-check.mjs` to sample both paths in the same Darkwood formation. The check covers target changes, Mastery 1/7/20/25, elapsed-log reconstruction, reduced motion and four viewport sizes. Disposable screenshots are in `tools/smoke/out/spell-charge`.

## Class armory and fit

The Warrior's axe, mace, great axe and greatsword, the Monk's knuckles and quarterstaff, the Mage's wand and ritual knife, and the Ranger's hand crossbow use nine original pixel drawings. Their source and native grip measurements are in `apps/mobile/src/art/armory.ts`. Combat, comparison portraits, inventory and the loading fallback share each weapon drawing. The Warrior's supporting hand follows the heavy weapon through its full arc. The Monk slides the staff through both palms during a thrust. The Ranger raises and lowers the crossbow in an eight-key aim and recoil cycle. The projectile starts at the mounted bolt.

The [character contract](../design/REFINED_PIXEL_CHARACTERS.md#class-weapons) records the four reference class lists. Run `node --import tsx tools/visual/art-audit-gallery.mjs tools/smoke/out/weapon-fit-after` for the whole-game sheets and matched previous/current armory sheets at inventory and combat sizes. Run `tools/visual/gear-skins-check.mjs` and `tools/visual/attack-readability-check.mjs` with the same Node loader to verify individual slot attachment, both hands on the longer weapons, and Pixi playback using disposable browser fixtures.

The five additional Hunt and Rift bosses each lend a material ramp and a small inlay to their exclusive drop. Mossfang's twin fangs, Barkbreaker's split grain, Ashrunner's rising cinder, Cairn Colossus's stone arch and Emberveil's flame sit inside the opaque surface of the corresponding class cut. Their promoted versions retain the same marks.

## Chapter VI · Frostveil Peaks
Run `node tools/art/draw-frostveil.mjs` with Node 24 for the original two pass views and six combat atlases. It checks bounds and writes an ignored contact sheet including silhouettes and grayscale. Regenerate the inventory with `node --import tsx tools/art/build-asset-inventory.mjs`. Runa, her broken star, the village crest and the ice telegraph use the existing runtime pixel drawing systems. The regional score Seventh Star uses the existing synth and ambience scheduler.

## Chapter VII · Sunken Kingdom scenery study
Run `node tools/art/sunken-study.mjs` to draw the submerged pearl bell, palace and coral into ignored `artifacts/sunken`. These are unregistered studies, with no change to the packaged inventory. The shared integer raster was extracted from the Frostveil generator. Rebuilding chapter VI produced byte-identical tracked assets.

## Chapter VII · Sunken Kingdom integration

- `node tools/art/sunken-study.mjs --ship` produces the 384 × 416 submerged palace and 384 × 256 map. `node tools/art/draw-sunken.mjs` draws six original atlases plus an ignored pose, silhouette and value sheet. Regenerate the asset inventory after any redraw.
- The compact crab, ray, lancer and diver use shorter limbs on the native grid. A ray floats above the shared ground line. Vaelora uses a three-pronged strike, crown and fin. The Nautilus carries a spiral and pearl. Added a wave pair, tide meter, kelp, rising bubbles, coastal gear colors, Tor's diving goggles, shell horn and pearl lantern.
- Recovery evidence and gameplay checks are in [the chapter report](../reports/SUNKEN_KINGDOM.md) and [audit](VISUAL_AUDIT.md).

## Chapter VIII · The Hollow Realm

- Rebuild the broken mirror hall and travel crop with `node tools/art/hollow-scene.mjs --ship`. `node tools/art/draw-hollow.mjs` draws six original atlases and ignored review sheets. Sunken and Hollow share `pack-actors.mjs`. Rebuilding VII left its tracked images byte-identical.
- Angular shields use a sword and a star, distinct silhouettes and a timer. The bar remains active in reduced motion. A violet reflection, split tree, chipped floor and warm window frame the fight. Added Edda with a monocle and braid, a golden village sapling and regional equipment colors.
- See [the report](../reports/HOLLOW_REALM.md) and [audit](VISUAL_AUDIT.md) for reproduction and review.

## 1990s gothic presentation · 28 December 2026

The owner requested a dark, somber 90s game throughout. The shared UI palette now uses black iron, bone text, worn brass and deep crimson. Added three original, bundled CSS decorations in `apps/mobile/src/styles`. The iron tile is 64 × 48, the bronze binding uses a 36 × 36 nine-slice and the ruined abbey uses a separate 224 × 116 silhouette. All are hand-authored SVG. The Android launch background, Capacitor and HTML match the ink base. No external jobs, actor replacements, atlas edits or changes to the packaged image inventory.

`apps/mobile/src/art/twilight.ts` paints regional lighting once per scenery canvas, before actors and effects. `render/trailLight.ts` adds the red moon, flock, ironwork, votive candles and raven. Village ridge and path colors are in `art/village/forest.ts`. Light the stored village landscape before drawing lamp glows, residents and the character. Preserve the existing day, night, weather and reduced-motion behavior. No simulation, schema, balance or audio changes.

See the [visual audit](VISUAL_AUDIT.md) and [development handover](../project/DEVELOPMENT.md) for reproduction and delivery.

## Bellwarden expedition · local preview

The flooded nave, guardian, clapper, veils, halo and choristers are original native-grid drawings in `tools/art/draw-bellwarden.mjs`, made with the repository's integer rasterizer. No provider, reference import or paid job. Rebuild with `node tools/art/draw-bellwarden.mjs` and regenerate `ASSET_INVENTORY.json` with `node --import tsx tools/art/build-asset-inventory.mjs`. Runtime PNGs live in `apps/mobile/public/art/bellwarden`. The three images together decode to 1,404,800 RGBA bytes. This count excludes the hero and canvas backing stores.

`BellwardenScene.tsx` requests art on mount. `render/bellwarden.ts` crops the 432 × 134 plate about the rose window at one CSS pixel per grid point. A left-facing 104 × 104 guardian cell has its foot anchor at (56,100) and the shared pier at y=112. Columns show guard, load, release, strike, follow-through, recovery, recoil, collapse and grounded wreck. Each row represents one phase. The 32 × 40 choir hangs in two separate lanes. The hero uses the existing composed gear atlas, attack padding and clip anchors at logical scale for this inset. No changes to the Adventure actor packs or wardrobe.

The receipt supplies every damage, healing, ward, veil and wave event. The replay pauses when hidden. Reduced motion keeps the bars, labels, countdown and fallen poses. See the [audit](VISUAL_AUDIT.md) for reproduction.

## Beacon road and Clan journal

The beacon replaces the archery target at the southwest crossroads. Both the Village and the ridge use `apps/mobile/src/art/village/beacon.ts`, an original integer-grid drawing with the village stone, brass, coal and timber palette. The central bowl sits at (0,−21) and the side bowls at (±12,−15) relative to the foot. The regional plate uses a 52 × 46 grid anchored at (26,41) and displayed at 2× over the existing region’s trail. Flame count communicates progress without relying on hue or motion. No imported artwork. The journal uses the existing treasure icons with individual found and locked states.

The ignored pre-change map and updated maps were compared at phone size. Tests at 320, 360, 390, 412 and short landscape covered the new view and the finds dialog. The 320 px pass exposed a wrapped Back label. The 640 × 320 review exposed a clipped zone name and an uncovered navigation margin. Both were corrected. Phone display, gesture and human readability checks remain separate.
