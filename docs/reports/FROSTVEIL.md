# Chapter VI · Frostveil Peaks

The route opens after Cinder Spire. Existing clears count at a safe fight boundary. The player chooses Push. A clear starts Farm in the Peaks. Selecting Farm on a still uncleared map uses its existing first-stage Trail rule. Level 40, Mastery 25, save schema 12, Android identity and previous encounter records remain in place.

## Approved tuning and observed outcomes

- Stage levels 32–38. Elites at 5, 10 and 15. Base HP compared with the same Spire stage is +25% through 19 and +3% on 20. Base DPS is +10%. Limits were +50% and +25% respectively. The initial boss HP caused a timeout in the rare encounter suite, so its final budget is lower. The rare encounter has its own fourth-strike rhythm. It does not inherit the frost phase.
- Skadiir adds 24 armor at 60% HP through the last hit of a three-second countdown. Killing him interrupts it. Otherwise a 65% magic strike ends the phase. Attack after the thaw or bring armor penetration. The controlled physical test deals 1,000 hundredths before and after the phase, 806 during each of its three ticks.
- Spire tables, cache and target odds carry over. The first clear grants an additional 7,500 gold once. The existing zone milestone formula grants 300, 600 and 900 gold. Glacier Fang and Avalanche have a version for each class and two promoted tiers. Aurora Stag supplies ten exclusive designs per class. The book now has 256 designs per class including promotions.
- Runa tells The Seventh Place. Reach milestone 10, defeat Skadiir and discover Aurora Stag gear. The village arch shows a star after the clear. Discovery remains after salvage. The sixth zone goal respects an existing pinned fifth goal.
- Run `node --import tsx tools/sim/frostveil.mjs`. For each of 16 talent branches, 12 deterministic seeds with level 40, Mastery 25 and six ordinary Legendary items cleared all 20 stages. Branch means range from 263 to 418 seconds in ten-second steps. The offline copy matched inventory, gold, XP and clear state. A level 34, Mastery 18 Warrior lost at Skadiir and retained 2,035 XP, 314 Mastery XP, 5,418 gold and four items, then could Farm Spire. These fixtures do not establish natural pacing, hourly income or retention.

## Verification and handover

- Automated coverage includes historic 117 catalog hash, in-flight upgrade, combat replay, reload during the tell, first and repeated cache, discovery, goals, Bestiary, cloud journal and world standings. A local Worker test submits old and new markers, rejects a downgrade, and checks that opening a route gives no ranking credit until entry.
- Use the dedicated QA build with `EMBERBOUND_QA_DIST` and `CHROMIUM_EXECUTABLE_PATH`. Run `node --import tsx tools/visual/frostveil-check.mjs` for travel from a generated 117 save, relaunch after autosave, warning, village and tavern at 320, 360, 390 and 412 CSS pixels. Screenshots stay in ignored `artifacts/frostveil`. The regional audio test observes Web Audio scheduling with muted output. [Visual audit](../art/VISUAL_AUDIT.md).
- Realms 18 deployed from Site source `5f8a41719299aa82c6d7308e119d4af5886a39e2`. Only the worker bundle changed. Both guilds and leaderboard returned HTTP 200 JSON with the expected Android origin. All write tests used disposable local data.
- Use the newest [development log](../project/DEVELOPMENT.md) entry for Android status. No local emulator, physical installation, listening session or human playtest is represented by these checks. Next chapter is Sunken Kingdom. Keep new progression, balance and rewards separate for owner decisions.
