# Daily adventures and player goals

## What the player sees

- Adventure → Today opens a single sheet. The sky still offers challenges. A pin adds the selected icon and progress to Today. The small counter counts ready order claims and the next available weekly chest.
- Tap the scenic card for a full-health practice fight. Show result reveals the result early. Training uses the current build with queued changes on a copy. Real farming continues. A win opens a second optional practice condition for the day. Each version shows its fastest winning time. Both are free and neither awards loot or consumes attempts.
- The daily opponent is chosen from the last ten reached stages in the sparring list, using the UTC day modulo the available count. The first visit holds that stage until the next UTC day for that character and class. Reopening checks that the opponent is still accessible. The existing Endurance and Onslaught conditions alternate daily. An early player with one reached stage can see the same enemy again.
- Orders use the existing field board. Two arrive every eight hours. Each expires after 24 hours or at weekly reset, whichever comes first. Matching work advances every eligible order. Tap a row for each deadline. Claim pays one order at a time, earliest ready expiry first. Pay 20 Gold is a real camp delivery. Inventory opens the full list and still requires the player to choose and confirm salvage. Farm / Push returns to Adventure without starting either. Channel Mana becomes available during a normal fight.
- Tap Weekly chest to view the reset and all four rewards. Opening a chest uses the same week and index as Seasons → Daily. The two screens share progress, claims and payments. No second grant, streak or login requirement.
- Goals shows milestones for victories, cleared zones, active class Mastery, gear history and lifetime daily claims. The current catalog has 29 milestones. Expand a track to inspect thresholds. A pin stores the exact threshold until the player chooses Next, another goal or Unpin. Completed milestones are derived from the character, including offline gains. The final threshold has no Next action.

## Data boundaries

Only the existing mission and chest commands change the save. The field controller guards against repeated submissions, and game-core rejects stale delivery progress, duplicate claims and incorrect chest indices. Practice uses `prepareSparringFight` and the existing renderer. No new combat math, items, currencies, server commands or save fields.

A local pin and today's practice record are display preferences per creation time, hero seed and class. The record stores only the encounter key, UTC day, condition and two winning times. These preferences stay on that device. Storage failure leaves the sheet usable and reports the limitation. Changing devices restores underlying progress from the hero, without restoring a pin or personal practice record. No reward depends on this data.

## Reproduction

- Run `npm test -- apps/mobile/test/daily.test.ts` for pin persistence semantics, invalid storage, UTC changes, reached targets, deterministic practice, input immutability, shared work, repeated commands and weekly rollover.
- A difficulty probe used seeds 1–24 for each starter class, Greenfields stage 1, no gear changes, full health and the same three calls to `prepareSparringFight` per seed (standard, Endurance, Onslaught). Standard won 96 of 96. Each hard condition won 0 of 96. This led to the ordinary first duel and an optional harder rematch. The sample concerns starting builds only.
- Build with `npm run build -w @emberbound/mobile -- --mode qa --outDir ../../artifacts/daily/latest`. Set `EMBERBOUND_QA_DIST` to the absolute output and `CHROMIUM_EXECUTABLE_PATH` to a test Chromium binary. Run `node --import tsx tools/visual/daily-check.mjs` on a disposable loopback test site. It blocks other origins. Screenshots are written under ignored `artifacts/daily`. Test saves use controlled counts and fixed clocks. See [the development log](../project/DEVELOPMENT.md) for release evidence.
