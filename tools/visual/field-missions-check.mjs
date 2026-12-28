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
const out = resolve("tools/smoke/out/season-event-board");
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
    await expect(board.getByRole("navigation", { name: "missions pages" })).toHaveCount(0);
    await board.getByLabel("Channel Mana in Adventure tier details").tap();
    await expect(board.getByRole("article", { name: "Channel Mana in Adventure" })).toContainText("Tier 3");
    await board.getByLabel("Channel Mana in Adventure tier details").tap();
    await board.getByRole("button", { name: "Claim all · 12 Seals" }).tap();
    await expect(board.getByRole("status")).toHaveText("12 Vigil Seals collected.");
    await board.getByRole("button", { name: "Market", exact: true }).tap();
    await board.getByRole("button", { name: "Buy relic · 48 Seals" }).tap();
    await expect(board.getByRole("button", { name: "Relic owned" })).toBeDisabled();
    await board.getByRole("button", { name: "Daily", exact: true }).tap();
    const claim = board.getByRole("button", { name: "Claim 30 Gold" }).first();
    const card = board.locator(".event-daily").filter({has:page.getByRole("button",{name:"Claim 30 Gold"})}).first();
    const info = await card.locator(".event-daily-main").boundingBox(), action = await claim.boundingBox();
    assert(action.height >= 44 && action.x >= info.x + info.width && action.y < info.y + info.height, "Claim must fit alongside the reward");
    await expect(card.getByRole("img", { name: /30 Gold .* left/ })).toBeVisible();
    await claim.tap();
    await board.getByRole("button", { name: "Open chest · 80 Gold + 4 Scrap" }).tap();
    await expect(board.getByLabel("Weekly chest rewards")).toHaveText(/3\/8 orders/);
    await page.screenshot({ path: resolve(out, "daily-" + width + ".png") });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.reload();
    await open();
    await board.getByRole("button", { name: "Market", exact: true }).tap();
    await expect(board.getByRole("button", { name: "Relic owned" })).toBeDisabled();
    await expect(board.getByLabel("0 Vigil Seals")).toBeVisible();
    await page.screenshot({ path: resolve(out, "market-" + width + ".png") });
    const late = structuredClone(hero);
    const lastDay = FIRST_FIELD_EVENT + 13 * 86_400_000;
    late.clock.lastSettledWallMs = lastDay;
    const lateBoard = fieldMissionBoard(late, lastDay);
    late.fieldMissions = { ...lateBoard.state, seals: 24, purchases: 3, boostStages: 30,
      orders: { e0_0_0: 9, e0_0_1: 5, e0_1_0: 4, e0_1_1: 5, e0_2_0: 4, e0_3_0: 2, e0_6_1: 1 },
      claimedTiers: { e0_0_0: 1, e0_0_1: 1, e0_1_0: 1, e0_1_1: 1, e0_2_0: 1 } };
    await openFixtureSave(page, site.base, late, lastDay);
    await open();
    await expect(board.getByRole("article")).toHaveCount(6);
    await expect(board.getByText("All missions open")).toBeVisible();
    await expect(board.getByRole("button", { name: /Claim all/ })).toBeVisible();
    await page.screenshot({ path: resolve(out, "missions-" + width + ".png") });
    await board.getByRole("button", { name: /Claim all/ }).tap();
    await expect(board.getByRole("status")).toContainText("Smith’s Cache");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("PASS: grouped missions, three tiers, collecting, delivery, weekly chest, purchasing and save reload at 320px and 390px.");
} finally {
  await browser?.close();
  await site.close();
}
