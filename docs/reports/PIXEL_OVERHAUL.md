# Wyrdholt 21.0 A–E

One client delivery on top of `e6dbe85`, including chapter VI. All additions are local presentation code and packaged art. No changes to the combat log, rewards, profile schema, server, updater policy or Android identity.

| Part | Player-visible change | Review focus |
| --- | --- | --- |
| A | Matched scenes with the same class, loadout, pose and camera. Start with Warrior versus Matron in Darkwood, then compare the same Warrior against Skadiir. | Check the silhouettes at 390 × 844 before zooming. Repeat the timed Darkwood loadout on four widths. |
| B | Face highlights on the idle and extended keys. Warrior has a lined cloak and shoulder plate, Monk a trailing double sash, Ranger a quiver, Mage a forked stole. Workwear stays simple. Higher tiers add seams, clasps, enamel, runes and occasional glints. | Check helmet coverage and hand clearance. Test the folded garment on defeat. First-paint portraits come from the same bare lineup as combat. |
| C | Enemy weight, pounces and casting stances. Ten families of impact marks and debris, boss and rare trims, a seal breaking once per volley across 16 finishers. An original 128-pixel Skadiir with a jointed axe swing, crown, jewels, layered mail and collapse. | The existing attack, hit and death events drive the effects. Preserve tell timing and health label positions. Other enemies keep their original illustrations with motion and impact changes. |
| D | Six palette-specific trail overlays with shafts of light, lanterns, fungi, marsh lights, stone beacons and foreground details. Travellers stop along village paths. Progress adds more residents and forge sparks. | Check clear space under the combatants and between destinations. Weather, chapter and night affect the scene. The overlay is cached per layout. Reduced motion stops drifting sparks, glints and walking. |
| E | Eight carved navigation and social emblems, bronze borders, equipped gear frames, rarity corners and a compact return receipt with staggered Gold, XP and Mastery XP totals. | Keep every existing action. No featured comparison row on Welcome back. Open All rewards for detail and check Continue at 320 × 568. |

## Reproduce

Use the repository toolchain, local Chromium and Playwright's matching FFmpeg. Use disposable profiles only. Run browser suites serially on a busy machine. Keep generated evidence under ignored paths.

```powershell
node tools/art/draw-frostveil.mjs
node --import tsx tools/art/build-hero-portraits.mjs
node --import tsx tools/art/build-asset-inventory.mjs
npm run check:art
$env:EMBERBOUND_QA_DIST = Join-Path (Get-Location) 'artifacts/art21/dist'
npm run build -w @emberbound/mobile -- --mode qa --outDir $env:EMBERBOUND_QA_DIST
node --import tsx tools/visual/realm-art-check.mjs $env:EMBERBOUND_QA_DIST artifacts/art21/review
node --import tsx tools/visual/art-benchmark.mjs artifacts/art21/after $env:EMBERBOUND_QA_DIST
node --import tsx tools/visual/art-audit-gallery.mjs artifacts/art21/gallery
foreach ($case in 'gear-skins','enemy-art','attack-readability','welcome-back','village','collection','frostveil','app-updates') {
  node --import tsx "tools/visual/$case-check.mjs"
  if ($LASTEXITCODE) { throw $case }
}
```

For the baseline, build the earlier main commit separately and supply that QA directory to the two comparison scripts. Change the output paths to `artifacts/art21/scene-base` and `artifacts/art21/before`. The real-time lighting may vary with local time. No raw saves, screenshots or recordings belong in source control.

## Findings and corrections

- An early Warrior layer crossed the axe arm. Draw it behind the body and fold it on defeat. Portrait retouching uses source-atop so the outline and clothing masks stay intact.
- The initial Skadiir swing left one pixel beside the axe. Reserve two pixels on all four atlas edges. Align collapsed Frostveil poses to the ground and give the hovering light a crystal trail.
- The older gallery treated every path choice as a unique 10-pixel skill. It now resolves the real shared mechanic or branch key, covers alternatives and Hunts, checks native 10- and 12-pixel sizes, rejects unknown pigments and missing icons, and requires distinct contours between distinct glyphs.
- Type checking, simulation purity and all 2,275 tests in 108 files passed. The asset validator checked 212 approved assets and 1,024 named gear designs. The gallery covered 304 skill choices, 65 distinct skill glyphs and 25 Mastery techniques.
- Phone-sized Chromium evidence and hosted Android installation are separate from physical Android testing and human playtesting. Neither physical performance nor player retention is established by these checks.

See the [development log](../project/DEVELOPMENT.md) for the final test and Android handover.

## Matched browser results

At 320 × 568, 360 × 640, 390 × 844 and 412 × 915 the timed Warrior fixture had the same target health in both builds at 1,500 ms and 340 ms intervals. The new counter includes environment textures that the old counter omitted. Use the 32 MiB budget to assess the new measurement. The six consecutive region and outfit previews peaked at 18,515,464 counted bytes in Wisp Fen. This is a texture estimate, separate from total device memory.

The final outfit run covered 101 looks, 1,919 frames and queued equip plus reload across all four classes. The enemy run covered 33 variants, 495 frames and 972 native-size compositions including collapse, fast-forward and renderer disposal. Node, Bun, Chromium and WebKit agreed on simulation parity. The production web build passed the Chrome/WebView 97 compatibility check.
