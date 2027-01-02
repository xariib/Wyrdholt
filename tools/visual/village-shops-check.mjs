// node --import tsx tools/visual/village-shops-check.mjs [local QA dist]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, fieldMissionBoard, parseSave } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = Date.UTC(2026, 11, 16, 19);
const content = new ContentIndex(CONTENT);
const out = resolve("tools/smoke/out/village-shops");
await mkdir(out, { recursive: true });
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use a local QA build");
const site = await adventureTestSite(resolve(process.argv[2] ?? process.env.EMBERBOUND_QA_DIST ?? "apps/mobile/dist"));
const errors = [];
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [width, height] of [[320,568], [360,640], [390,844], [412,915]]) {
    const reduced = width === 320;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: reduced ? "reduce" : "no-preference" });
    page.setDefaultTimeout(10_000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--sat", "24px");
      document.documentElement.style.setProperty("--sab", "16px");
    }));
    const profile = createProfile(content, { activeClassId: width === 360 ? "mage" : "monk",
      alternateClassId: "warrior", masterSeed: 17, name: "Scout", nowWallMs: now });
    profile.fieldMissions = { ...fieldMissionBoard(profile, now).state, seals: 160, collection: ["familiar_4"] };
    await openFixtureSave(page, site.base, profile, now);
    const button = name => page.getByRole("button", { name, exact: true });
    const enter = place => page.locator(`[data-place="${place}"]`).tap();
    const back = () => page.locator(".village-title .sheet-back").tap();
    const stall = page.locator(".village-stall");
    const shot = async label => {
      await page.screenshot({ path: resolve(out, width + "-" + label + ".png") });
      assert(await page.evaluate(() => [...document.querySelectorAll(".village-room,.village-stall,.spirit-roster")]
        .every(el => el.scrollWidth <= el.clientWidth + 1)), "horizontal overflow in " + label);
      if (await stall.count()) {
        const bounds = await stall.locator("button").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()));
        assert(bounds.every(b => b.width >= 44 && b.height >= 44), "small targets in " + label);
        const nav = await page.locator(".nav-adventure").evaluate(node => node.getBoundingClientRect().top);
        assert(bounds.every(b => b.bottom <= nav), "clipped controls in " + label);
      }
    };
    const save = async () => {
      const current = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(current.ok, current.reason);
      return current.profile;
    };
    await button("Visit village").tap();
    await enter("alchemy");
    await shot("tonic");
    await button("Buy tonic · 12 Seals").tap();
    await expect(stall.locator(".still-counts")).toContainText("10 boosted wins left");
    await expect(stall.locator(".still-counts")).toContainText("148 Seals");
    await back();
    await enter("sanctuary");
    const spirits = page.locator(".spirit-roster button");
    await expect(spirits).toHaveCount(7);
    await shot("sanctuary");
    for (let i = 0; i < 7; i++) {
      await spirits.nth(i).tap();
      await expect(stall.locator(".village-still .lantern-sprite")).toHaveAttribute("data-spirit", "familiar_" + i);
      if (width === 390) await shot("spirit-" + i);
    }
    await spirits.first().tap();
    await button("Visit Market").tap();
    await page.getByRole("group", { name: "Market sections" }).getByRole("button", { name: "Collection", exact: true }).tap();
    const offer = page.locator(".market-row").filter({ hasText: "Lamplight Lantern spirit" });
    page.once("dialog", dialog => dialog.accept());
    await offer.getByRole("button", { name: "140 Seals" }).tap();
    await expect(offer.getByRole("button", { name: "Owned" })).toBeVisible();
    await back();
    await spirits.first().tap();
    await button("Bring Wick along").tap();
    await expect(button("Let Wick rest")).toBeVisible();
    await back();
    await expect(page.locator(".village-pet .lantern-sprite")).toHaveAttribute("data-spirit", "familiar_0");
    await shot("map");
    await page.reload();
    const companion = page.locator(".trail-companion .lantern-sprite");
    await expect(companion).toHaveAttribute("data-spirit", "familiar_0");
    const saved = await save();
    assert.deepEqual(saved.fieldMissions.wearing, ["familiar_0"]);
    assert.equal(saved.fieldMissions.boostStages, 10);
    assert.equal(saved.fieldMissions.seals, 8);
    assert.deepEqual(saved.character, profile.character);
    await button("Visit village").tap();
    await enter("alchemy");
    await expect(button("Buy tonic · 12 Seals")).toBeDisabled();
    await back();
    await enter("sanctuary");
    await button("Let Wick rest").tap();
    await expect(button("Bring Wick along")).toBeVisible();
    await spirits.nth(4).tap();
    await button("Bring Cinder along").tap();
    await expect(button("Let Cinder rest")).toBeVisible();
    await page.locator(".nav-adventure").tap();
    await expect(companion).toHaveAttribute("data-spirit", "familiar_4");
    assert.equal(await companion.evaluate(node => node.getAnimations({ subtree: true }).length > 0), !reduced);
    await page.getByTestId("farm-button").tap();
    await page.waitForFunction(() => window.__emberRenderer?.heroVitals());
    if (width === 390) await page.waitForSelector(".trail-companion[data-reaction]", { timeout: 15_000 });
    await shot("trail");
    console.log("PASS", width, "tonic, Market, seven spirits, equip/reload, rest, switch, Adventure");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await site.close();
}
