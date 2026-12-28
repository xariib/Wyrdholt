# Worldtree · IX

The ninth and final campaign chapter follows The Hollow Realm. Catalog `emberbound-content/0.32.0-worldtree` has hash `015131a647e6ffcfc7693270b086dd33bb234e65702a8765e6f726ebf0f18cd9`. Save schema 12, level 40, Mastery 25, old fight catalogs and the Android identity remain unchanged.

## Approved campaign rules

- An earlier Orren clear unlocks Worldtree at the next safe upgrade boundary. Select Push to travel. Unlocking alone grants no clear, ranking credit or reward. Winning the last stage starts Farm here.
- Twenty stages at levels 38–40 share HP and DPS across the formation. Thorn Rats rush, Wake Crows use magic and Briar Squires wear armor. Relative to the matching VIII stage, HP increases by up to 5% through stage 19 and 1% at the boss. Base DPS increases by up to 2%. Both round down, within the separate 10% limits.
- Gallows Knights on stages 5, 10 and 15 start with 15% physical protection. Aldren starts with 18% magic protection. The shield switches type before hits at each six-second boundary. It affects matching direct hits on the holder. At half HP Aldren permanently loses the shield. The Last Root gives three seconds of warning before one magic hit at 70% power. Defeating him cancels the cast.
- VIII drop chances, cache, rates and milestone formula continue. First victory pays 7,500 extra Gold once. Class signatures Heartwood and Briarfall favor one target and groups respectively, with two promotions each. The rare Golden Hare takes 18% less damage for the first 1.5 seconds of every ten. Each class has ten Mythic finds from the Hare and 304 book designs overall.
- Visit Ylva at the tavern. Beat stage ten, free her father, then discover a Golden Hare item. Prior discoveries count even after salvage. The golden sapling beside the falls flowers after victory. The chapter uses an original low bell score on the existing music controls.

## Repeatable checks

- `node --import tsx tools/sim/worldtree.mjs` ran all four classes and four talent paths with seeds 4001–4012, level 40, Mastery 25 and six ordinary Legendary items. All 192 pushes cleared, with matching foreground and offline outcomes. A level 34 Warrior failed on stage 20, kept 6,754 Gold, 2,275 XP, 342 Mastery XP and four items, then could Farm VIII.
- Add `--farm` for separate 24-hour offline runs. Runs with seed 4001 on the first path completed 207 Warrior, 265 Ranger, 271 Monk and 285 Mage runs. Every save parsed with its region and Gold intact. These fixtures do not establish player win rates.
- `npm test -- worldtree.test realms-worker` checks legacy upgrades, manual entry, formation budgets, reward sources, first versus repeat payout, guard timing, cancellation, replays, saving during Last Root, offline settlement and authority compatibility.
- For the disposable browser check, point `EMBERBOUND_QA_DIST` at a mobile QA build and set `CHROMIUM_EXECUTABLE_PATH`. Run `node --import tsx tools/visual/worldtree-check.mjs`. Inspect the screenshots under ignored `artifacts/worldtree`. See [visual review](../art/VISUAL_AUDIT.md) and [handover](../project/DEVELOPMENT.md) for scope and device limits.
