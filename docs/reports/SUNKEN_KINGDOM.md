# Chapter VII · Sunken Kingdom

Clear Frostveil Peaks and choose **Push** to enter. A past victory opens the route at a safe fight boundary. A first visit has a single-stage Trail. After victory, Farm repeats the region. Skadiir's old fight, combat log and drops resolve with their recorded content. No automatic travel, retroactive payouts, schema changes or higher character caps.

## Reading the tide

- A rising wave brings one extra Shoal Ray. A falling wave uses the smaller group. The first 19 stages have both formations. Each still shares a single budget. The fight seed selects the tide on its own domain, so a reload, offline resolution or replay uses the same group. The indicator includes the enemy names for screen readers. Bestiary includes high tide habitats.
- Reef Crab, Shoal Ray and Tide Lancer guard the palace. Reef Warden guards stages 5, 10 and 15. Vaelora fights alone. At 55% health a three-second meter and moving crest warn of one magic hit at 70% power. Defeating her cancels it. Reduced motion keeps the warning and timer.
- The rare Pearl Nautilus uses the existing rare encounter roll and strength range. It closes for the first two seconds of every ten, reducing incoming damage by 20%. It never casts the queen's wave. The original 35% shell every eight seconds timed out for a Warrior and Ranger in the reserved reward tests. Those fixtures now pass with the shorter protected fraction and base armor 12.
- Tor's chapter follows Runa at the tavern. Beat stage 10, defeat the queen and find one Nautilus item. The pearl lantern by the waterfall appears after victory. Permanent discoveries still count after salvage. The seventh regional goal leaves prior pins intact.

## Balance and verification

- Levels 34–40. Relative to the same stage in Frostveil, health increases by up to 8% through stage 19 and 2% on the boss. Base DPS increases by up to 3%. Rounded down. Approved limits were 15% and 10%.
- Same tables, rates, cache and target chances as Frostveil. Milestones award 350, 700 and 1,050 Gold with their gear. The first clear grants an extra 7,500 Gold once. Harpoon and Undertow have two promotions each. Ten Mythic encounter designs per class bring the book to 272 designs per class with promotions.
- Run `node --import tsx tools/sim/sunken.mjs`. All 192 pushes cleared with level 40, Mastery 25 and six ordinary Legendary items, across four classes, four paths each and twelve seeds per path. Foreground and offline clears, XP, gold and inventory agreed. The level 34 Warrior lost on stage 20, kept 5,918 gold, 2,143 XP, 326 Mastery XP and four items, then returned to safe farming. This is a fixed sample and does not guarantee success for other builds.
- Core tests pin the 126 catalog hash, migrate a live run at a safe boundary, restore mid-warning, cancel on defeat and compare first and repeated caches. The Worker tests run both the 117 and 126 journal upgrades, reject downgrades and withhold ranking credit until entry.
- Use the dedicated QA build with `EMBERBOUND_QA_DIST` and `CHROMIUM_EXECUTABLE_PATH`. Run `node --import tsx tools/visual/sunken-check.mjs` for the manual route from a generated 126 save, autosave, reload, tide variants, the queen's warning, village and tavern. Screenshots remain in ignored `artifacts/sunken`. Regional audio uses the existing original Web Audio score system. The test observes scheduling with muted output.

See the [development log](../project/DEVELOPMENT.md) for deployment, APK status and any outstanding device checks. No human playtest or listening assessment is implied. Chapter VIII is The Hollow Realm and has separate progression, balance and economy decisions.
