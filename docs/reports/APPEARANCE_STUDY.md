# Appearance preview and unlocks · 20.3

**960 gear IDs produced 761 distinct worn looks** on the test outfits. Every slot changed visible pixels. The collection can count exact gear finds, but offering 960 visibly different cosmetics would overstate what the current art provides.

Pending approval, preserve exact acquired IDs following the [discovery proposal](DISCOVERY_LEDGER.md). Group items sharing a look in the appearance picker and show their names within one tap. Each option should use an actual unlocked source ID. A matching look earns no other item's discovery, stats, signature progress or ownership. This keeps future changes to shared art reversible.

## What changed on the hero

Each comparison held the other five slots at their class's Common gear. Counts distinguish class and slot. Worn looks compare the full idle, attack, hit and death atlases. The pixel range measures the difference between the first idle frame with the selected piece and the same frame without that slot.

| Slot | Gear IDs | Different icons | Different worn looks | Shared groups | Changed native pixels |
|---|---:|---:|---:|---:|---:|
| Weapon | 284 | 126 | 126 | 16 | 120–1,565 |
| Head | 126 | 114 | 114 | 8 | 64–893 |
| Chest | 143 | 135 | 135 | 8 | 553–2,278 |
| Gloves | 137 | 133 | 133 | 4 | 36–167 |
| Boots | 122 | 118 | 118 | 4 | 160–412 |
| Ring | 148 | 136 | 135 | 9 | 6–18 |
| **Total** | **960** | **762** | **761** | **49** | **6–2,278** |

- Each class has 240 designs. Monk and Mage each yielded 191 looks, Ranger 190 and Warrior 189.
- 712 designs had a look to themselves. The other 248 shared 49 looks. Weapons account for 158 of the 199 additional IDs. For example, `precision_thunder_palm_wraps` shares pixels with 16 Monk Rend rewards across ordinary and promoted tiers. Non-weapon Hunt families also share looks across tiers.
- All 148 rings produced a visible change. The [hand layer](../../apps/mobile/src/art/refinedPixelArt.ts) samples a 5 × 3 setting and up to 4 × 1 pixels of band. `bulwark_oath_of_embers_warrior` and `bulwark_oath_of_embers_warrior_mythic` have different icons and identical worn pixels in this comparison. Offer a magnified hand detail or a clear item icon beside the outfit. A player comparing two identical-looking pieces should be able to check the empty slot.

## Reproduce the measurement

From the repository root with installed dependencies and a local Playwright Chromium browser, run the [study](../../tools/sim/appearance-study.mjs). Set `CHROMIUM_EXECUTABLE_PATH` to an installed Chromium-compatible browser when needed. The recorded run used Edge 159.0.4402.78.

```sh
node --import tsx tools/sim/appearance-study.mjs --groups
```

Omit `--groups` for the summary. With the flag the final 49 rows list all measured groups by exact item ID. The script pins the 0.28.0 class identity catalog and checks each [equipped appearance](../../apps/mobile/src/art/gearSkins.ts) against its item, slot, alternate class and a pinned item snapshot. All 960 resolve, yield different individual keys and leave the serialized fixtures unchanged. Opposite-class and incorrect-slot assignments resolve to empty slots.

One blank browser page uses the packaged refined art and an in-memory bundle. Playwright intercepts every request. The study checks nonempty icons and isolated worn layers, then compares fully composited RGBA bytes using the [production renderer](../../apps/mobile/src/art/gearArt.ts). Every portrait matched the corresponding combat idle atlas. Each design contributed four idle, eight attack, two hit and four death frames using the production [animation geometry](../../apps/mobile/src/art/heroAnimation.ts), for 17,280 frames. No saves, screenshots or art files are written.

These are exact pixel comparisons on a fixed outfit. A few changed pixels may be hard to see on a phone. Results exclude the loading fallback, the single-color flash, retired catalog entries and the full cross-product of possible outfits and weapon grips. They establish neither player recognition nor approval for new artwork. No device or human playtest was performed.

## Integration constraints

1. Keep preview state in the presentation layer. The [portrait component](../../apps/mobile/src/ui/components/icons.tsx) accepts a temporary appearance. An empty-slot preview can show a candidate without constructing a real item. A persistent override should apply only over compatible equipped gear. Clearing or switching class should leave unlocked IDs intact.
2. Resolve a class and slot specific choice after determining actual equipment. Use the existing [class and slot lookup](../../apps/mobile/src/art/gearSkins.ts) with snapshot items in practice. Keep the resolved look out of hero stats, reward rules, gear reservations and combat records. An empty weapon slot must preserve unarmed animation. The [combat renderer](../../apps/mobile/src/render/CombatRenderer.ts) selects projectiles and attack presentation from the visible weapon. Heavy weapons, quarterstaff and crossbow also change hand placement.
3. Include the resolved cosmetic choice in the [combat view](../../apps/mobile/src/ui/components/CombatView.tsx) refresh condition. The current view refreshes on a changed fight snapshot, on a profile replacement, or between fights on class and equipped instance ID changes. The renderer separately compares the appearance key and rebuilds textures on a change. Apply changes at a predictable boundary so a current fight keeps its presentation and a queued equip stays queued. Test previews, village portraits, class swaps, duplicate copies, training snapshots, reload and second-device restore before activation.
4. Persist stable IDs only after the save and cloud decision. Never save a pixel digest or use a digest as a permanent entitlement. A later art change can separate two currently identical designs. Confirm how older shared items map before offering those appearances.
