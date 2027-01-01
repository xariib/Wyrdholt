# The Bellwarden journal

Open **Clan** before login to preview the arena and inspect all three phase tips under **How to play**. A clan of one can finish every phase. Login links a character to that world. Adventure stays playable without it.

The guest screen sends an anonymous `GET /v1/events` to the selected world. Only an explicit `expeditionVersion: 1` enables the preview. Changing worlds discards the previous answer. An older response or an unreachable server leaves the login and directory available. After login, `GET /v1/social` remains authoritative for participation.

## The ferryman’s family

**Clan → Journal → Phases** holds the original three pages. **Keepsakes** tells the story of the two empty boats through eight illustrations. Tap a locked keepsake to see the remaining goal, or a found one to reread it. After three phase credits the journal opens on Keepsakes. It shows the latest discovery and the next goal together.

The optional `expedition.completedPhases` field sums the three existing lifetime phase award counters in the version 1 authority journal. It includes a phase once if the character helped finish it, however many times they fought. Contributions in any phase or clan count. A pending reward, a repeated claim, leaving the clan, a new voyage or time offline cannot erase a discovery. A world without this field keeps the original three pages.

| Phases helped | Keepsake |
| ---: | --- |
| 4 | Ferry compass |
| 6 | Singer’s bead |
| 9 | Bottle of mist |
| 12 | Cedar chest |
| 16 | Broken seal |
| 21 | Rigging knife |
| 27 | Bellsmith’s hammer |
| 36 | Porch light |

These are illustrated memories in the journal. Nothing enters inventory, changes a fight, grants extra Gold or requires a new save field. The artwork reuses eight 24 px cells from the bundled `art/events/vigil-treasures.png` sheet through `Treasure`. Its source is `tools/art/draw-event-treasures.py`. The captions and story are original to this journal.

## Checks

Run `node node_modules/vitest/vitest.mjs run apps/server/test/expeditions.test.ts` with Node 24. After the QA build run `node --import tsx tools/smoke/expedition-check.mjs`. The latter opens a disposable local browser and an isolated in-memory SQLite world. It earns four phase credits through actual fights and checks the first discovery before claiming Gold. It substitutes responses only to exercise an older server and preview the completed shelf. The 36-credit preview is a layout fixture.

The browser check covers 320×568, 360×640, 390×844, 412×915 and 640×320. It checks keyboard focus, Back, reduced motion, control bounds and the first story’s visibility. Human review of text, icon size and TalkBack on a physical phone remains open.
