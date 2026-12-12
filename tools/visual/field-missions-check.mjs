import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, fieldMissionBoard, FIRST_FIELD_EVENT } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = FIRST_FIELD_EVENT + 25 * 3_600_000;
const content = new ContentIndex(CONTENT);
const hero = createProfile(content, { activeClassId: "monk", alternateClassId: "warrior", name: "Camp Keeper", masterSeed: 93, nowWallMs: FIRST_FIELD_EVENT });
hero.clock.lastSettledWallMs = now;
hero.gold = 200;
hero.fieldMissions = { ...fieldMissionBoard(hero, now).state, weekClaims: 2, totalDailyClaims: 2, seals: 36,
  orders: { e0_0_0: -1, e0_1_0: -1, e0_1_1: -1, e0_0_1: 2, d1_0: -1, d1_1: -1 } };
const out = resolve("tools/smoke/out/field-missions");
mkdirSync(out, { recursive: true });
const site = await adventureTestSite(process.argv[2] ?? "dist");
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const open = async () => {
      await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Challenges" }).tap();
      await page.getByRole("group", { name: "Challenge categories" }).getByRole("button", { name: "Seasons" }).tap();
    };
    await openFixtureSave(page, site.base, hero, now);
    await open();
    const board = page.getByRole("region", { name: "Season mission board" });
    await expect(board.getByRole("heading", { name: "The Lantern Vigil" })).toBeVisible();
    await board.getByRole("button", { name: "Deliver · 20 Gold" }).tap();
    await board.getByRole("button", { name: "Claim 12 Seals" }).tap();
    await board.getByRole("button", { name: "Market", exact: true }).tap();
    await board.getByRole("button", { name: "Buy relic · 48 Seals" }).tap();
    await expect(board.getByRole("button", { name: "Relic owned" })).toBeDisabled();
    await board.getByRole("button", { name: "Daily", exact: true }).tap();
    await board.getByRole("button", { name: "Claim 30 Gold" }).first().tap();
    await board.getByRole("button", { name: "Open chest · 80 Gold + 4 Scrap" }).tap();
    await expect(board.getByRole("button", { name: "Chest 3/8" })).toBeVisible();
    await page.screenshot({ path: resolve(out, "daily-" + width + ".png") });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.reload();
    await open();
    await board.getByRole("button", { name: "Market", exact: true }).tap();
    await expect(board.getByRole("button", { name: "Relic owned" })).toBeDisabled();
    await expect(board).toContainText("0 Seals");
    await page.screenshot({ path: resolve(out, "market-" + width + ".png") });
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: supply, mission claims, weekly chest, relic purchase and reload at 320px and 390px.");
} finally {
  await browser?.close();
  await site.close();
}
