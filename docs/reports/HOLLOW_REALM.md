# Chapter VIII · The Hollow Realm

Defeat Vaelora in Sunken Kingdom, then choose **Push** on the new route. A previous victory opens it at a safe boundary. Ongoing fights retain their recorded content, including the 129 Sunken Kingdom catalog. Travel stays manual. The level 40 and Mastery 25 caps, schema 12, Android identity and prior payouts are unchanged.

## The first binding

- Shardling, Glass Fox and Mirror Echo form groups of up to three. Every group shares one stage budget. The Veil Knight fights alone at 5, with one Echo at 10 and with two at 15. Orren, the First Binder, fights alone at 20.
- A sword marks physical protection and a star marks magic protection. The Knight starts physical at 15%, Orren magic at 18%. The protected type switches every six seconds before strikes at the boundary. Only matching direct hits against the shield holder are reduced. Damage over time and the other enemies are unaffected. The timer stays visible with reduced motion.
- Rare Vesper Moth delays the hero's next attack by 200 ms every fifth hit. It has no mirror protection. Its class pool has ten Mythic designs. Glass Thorn and Split Light are the two regional signatures for each class with two promotions each. The book now lists 288 designs per class including promotions.
- Edda's story at the tavern follows Tor. Pass stage 10, defeat Orren and discover a Vesper Moth item. The discovery counts after salvage. A golden sapling grows near the waterfall after victory. The regional score uses the existing music preference and playback lifecycle.

## Approved bounds and recovery

Stages run from level 36 to 40. Relative to VII, base HP rises by up to 6% through stage 19 and 1% at 20. Base DPS rises by up to 2%. Both round down and remain under the approved 10% limits. The protection cap was 20%. VII rates, drop chances and cache carry forward. The milestone formula awards 400, 800 and 1,200 Gold with gear. The first clear grants an extra 7,500 Gold once. Farm repeats after victory.

- `node --import tsx tools/sim/hollow.mjs` exercises all four classes and four talent paths, twelve seeds each (4001–4012), level 40, Mastery 25 and six ordinary Legendary items. All 192 pushes cleared. Foreground and offline results agreed. A level 34 Warrior failed on stage 20, retained 6,342 Gold, 2,210 XP, 334 Mastery XP and four items and could resume farming VII. These are fixed fixtures.
- A separate 24 h Farm simulation per class with seed 4001 and the first path completed 216 Warrior, 269 Ranger, 280 Monk and 293 Mage runs. Every save parsed with its region and gold intact.
- `npm test -- hollow.test realms-worker` checks migration, replay, physical and magic boundaries, save and offline parity after switching, the first clear, discovery and Realms journal compatibility. Unlocking alone gives no ranking credit.
- On a disposable QA build set `EMBERBOUND_QA_DIST` and `CHROMIUM_EXECUTABLE_PATH`. Run `node --import tsx tools/visual/hollow-check.mjs` for manual entry from a generated 129 save, persistence, groups, guard changes, village and tavern. See the [art audit](../art/VISUAL_AUDIT.md) and [development log](../project/DEVELOPMENT.md) for results, deployment and outstanding device checks. The audio check observes scheduling with browser output muted.

Next campaign chapter is IX Worldtree. Its progression, balance and rewards need separate decisions.
