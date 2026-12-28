// node --import tsx tools/visual/village-tavern-check.mjs [QA dist directory]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT, VILLAGE_CHAPTERS } from "@emberbound/game-content";
import {
  ContentIndex, createProfile, parseSave, UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION,
  validateProfile, villageVisit,
} from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new ContentIndex(CONTENT);
const out = resolve("tools/smoke/out/village-tavern");
await mkdir(out, { recursive: true });

function player(level, returned, now) {
  const p = createProfile(content, {
    name: "Willow", activeClassId: "monk", alternateClassId: "mage", masterSeed: 17, nowWallMs: now,
  });
  if (level) {
    p.character.level = 40;
    p.character.xp = content.levelTotals[39];
  }
  for (const [i, chapter] of VILLAGE_CHAPTERS.entries()) {
    if (i < level) Object.assign(p.adventure.zones[chapter.zoneId], {
      unlocked: true, cleared: true, completions: returned ? 3 : 1, milestone: 15, bestStage: 20,
    });
    else if (i === level) p.adventure.zones[chapter.zoneId].unlocked = true;
  }
  if (returned) {
    p.schema = UNIQUE_PREPARATION_SAVE_SCHEMA_VERSION;
    p.uniqueEncounters = { rollIndex: 1, eligibleMs: 0, active: null, lastResult: null };
    const lastResult = { tier: 1, outcome: "victory", enemyHp100: 0, enemyMaxHp100: 10000 };
    const progress = { version: 1, highestClearedTier: 0, attemptCount: 1, active: null, lastResult };
    p.ashenKing = { ...progress, highestClearedTier: 1 };
    p.inventory.nextInstanceId = 3;
    p.longTerm = { version: 1, ladders: { hunt_gloamweaver: {
      ...progress, huntDay: 20800, huntCompletedDay: 20800, lastResult: { ...lastResult, huntRewardId: 1 },
    } } };
    const item = content.snapshot.items.find(i => i.uniqueEncounterId === "bell_keeper" && i.classId === "monk");
    p.discoveries = { [item.id]: { copies: 1, misses: 0 } };
  }
  assert.equal(validateProfile(p), null);
  return p;
}

const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
const errors = [], layouts = [];
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  for (const [width, height, level, returned] of [[320,568,0,false],[320,568,5,true],[360,640,2,false],
    [390,844,3,false],[412,915,5,true]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: width === 320 ? "reduce" : "no-preference" });
    page.on("pageerror", e => errors.push(e.message));
    // Alternate adjacent UTC days for Nessa's rotating request.
    const now = Date.UTC(2026, 11, width === 390 ? 17 : 16, 19);
    const p = player(level, returned, now);
    await openFixtureSave(page, site.base, p, now);
    const read = async () => {
      const save = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(save.ok, save.reason);
      const { clock, ...rest } = save.profile;
      return rest;
    };
    const shot = suffix => page.screenshot({ path: resolve(out, width + "-" + suffix + ".png") });
    const button = name => page.getByRole("button", { name, exact: true });
    await button("Visit village").waitFor();
    await page.addStyleTag({ content: ":root { --sat: 12px; --sab: 12px; }" });
    await page.evaluate(() => document.fonts.ready);
    await button("Visit village").tap();
    await expect(page.locator(".village-map")).toHaveAttribute("data-level", String(level));
    await button("Tavern").tap();
    const before = await read();
    const chapters = page.locator(".tavern-chapters button");
    const story = page.locator(".tavern-text");
    const actions = page.locator(".tavern-actions");
    await expect(chapters).toHaveCount(5);
    for (const [i, chapter] of VILLAGE_CHAPTERS.entries()) {
      const visit = villageVisit(p, content, chapter.zoneId);
      const tab = chapters.nth(i);
      if (!visit.available) {
        await expect(tab).toBeDisabled();
        continue;
      }
      await tab.tap();
      await expect(tab).toHaveAttribute("aria-pressed", "true");
      await expect(story).toContainText(chapter.opening);
      await expect(page.locator(".tavern-token")).toHaveAttribute("aria-label", chapter.keepsake);
      await page.locator(".tavern-scene img").evaluate(img => img.decode());
      if (chapter.zoneId === "darkwood" && !returned) {
        await expect(page.locator(".tavern-task")).toContainText(width === 390 ? "Hunt today" : "Next reset");
      }
      await shot(level ? chapter.name : "newcomer");
      await button("Skip").tap();
      if (visit.cleared) await expect(story).toContainText(chapter.change);
      await button("Replay").tap();
      const pages = [chapter.opening, ...(visit.discovered ? [chapter.discovery] : []),
        ...(visit.cleared ? [chapter.aftermath, chapter.request] : []),
        ...(visit.complete ? [chapter.homecoming] : [])];
      for (const [n, text] of pages.entries()) {
        if (n) await button("Next").tap();
        await expect(story).toContainText(text);
        const layout = await actions.evaluate(node => {
          const nav = document.querySelector(".nav").getBoundingClientRect();
          const box = node.getBoundingClientRect();
          const area = document.querySelector(".village-room");
          return {
            clipped: area.scrollWidth - area.clientWidth,
            scroll: area.scrollTop, overlap: Math.ceil(box.bottom - nav.top),
            targets: [...document.querySelectorAll(".tavern button")].every(b => b.clientWidth >= 42 && b.clientHeight >= 42),
          };
        });
        if (layout.clipped || layout.scroll || layout.overlap > 0 || !layout.targets) {
          layouts.push({ width, npc: chapter.name, n, ...layout });
        }
      }
      if (visit.complete) await expect(page.locator(".tavern-task")).toContainText("Quest complete");
    }
    if (returned) {
      await shot("homecoming");
      await page.addStyleTag({ content: ".tavern-scene { filter: grayscale(1) }" });
      await shot("grey");
      await page.addStyleTag({ content: ".tavern-guest { filter: brightness(0) }" });
      await shot("silhouette");
    }
    assert.deepEqual(await read(), before, "A story changed the saved character");
    if (level === 2 || level === 3) {
      await chapters.nth(level - 1).tap();
      await button("Skip").tap();
      await button(level === 2 ? "Daily Hunts" : "Ashen King").tap();
      await expect(button(level === 2 ? "Hunts" : "Solo boss")).toHaveAttribute("aria-pressed", "true");
    } else {
      await actions.getByRole("button", { name: "Adventure", exact: true }).tap();
      await expect(button("Visit village")).toBeVisible();
    }
    await page.close();
    console.log("PASS", width, level, returned ? "return" : "first visit");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(layouts.slice(0, 3), [], "Check portrait layout");
} finally {
  await browser?.close();
  await site.close();
}
