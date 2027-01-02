// node --import tsx tools/visual/crucible-check.mjs [qa-dist]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, CRUCIBLE_BOONS, createProfile, crucibleOffers, crucibleResetAt, parseSave, verifyCrucible,
} from "@emberbound/game-core";
import { content, setLevel, withLegacyStarterGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Local QA only");
const site = await adventureTestSite(resolve(process.argv[2] ?? process.env.EMBERBOUND_QA_DIST ?? "apps/mobile/dist"));
const out = resolve("artifacts/crucible/screens");
await mkdir(out, { recursive: true });
const week = 2974, now = crucibleResetAt(week) - 15_000;
const errors = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    page.setDefaultTimeout(10000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const p = withLegacyStarterGear(createProfile(content, {
      name: "Fjord", activeClassId: "monk", alternateClassId: "mage", masterSeed: 918, nowWallMs: now,
    }));
    setLevel(p, 12);
    Object.assign(p.adventure.zones.greenfields, { bestStage: 20, cleared: true, completions: 1 });
    assert(applyCommand(p, content, { type: "startFarm", zoneId: "greenfields" }, { contentTimeMs: now }).ok);
    const tabs = page.getByRole("group", { name: "Challenge categories" });
    const screen = page.getByRole("region", { name: "The Crucible" });
    const tap = name => screen.getByRole("button", { name, exact: true }).tap();
    const open = async () => {
      await page.getByRole("navigation", { name: "Game navigation" }).getByRole("button", { name: "Challenges" }).tap();
      await tabs.getByRole("button", { name: "Crucible" }).tap();
      await expect(screen).toBeVisible();
    };
    const shot = async name => {
      await page.waitForTimeout(170);
      await page.screenshot({ path: resolve(out, width + "-" + name + ".png") });
      for (const el of [tabs, screen]) assert(await el.evaluate(e => e.scrollWidth <= e.clientWidth + 1), name);
    };
    const save = async () => {
      const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(saved.ok, saved.reason);
      return saved.profile;
    };
    const play = async (classId, policy, count) => {
      const name = content.classDef(classId).name;
      await tap(name);
      await tap("Enter as " + name + " · Free");
      const choices = [];
      for (let n = 0; n <= count; n++) {
        if (n === 3) {
          await expect(screen.locator("canvas").first()).toBeVisible();
          await page.waitForTimeout(650);
          await shot("boss-" + classId);
        }
        await tap("Resolve waves");
        if (n === count) break;
        const offers = crucibleOffers(week, 3 * (n + 1));
        const buttons = screen.locator(".crucible-boon");
        await expect(buttons).toHaveCount(3);
        assert.deepEqual((await buttons.allTextContents()).map((text, i) =>
          text.startsWith(CRUCIBLE_BOONS[offers[i]].name)), [true, true, true]);
        const chosen = policy.find(id => offers.includes(id));
        choices.push(chosen);
        await buttons.nth(offers.indexOf(chosen)).tap();
      }
      await expect(screen.getByRole("status")).toContainText("Weekly best");
      const best = verifyCrucible(content, now, { week, classId, choices });
      assert.deepEqual((await save()).crucible, best);
      return best.score;
    };
    try {
      await openFixtureSave(page, site.base, p, now);
      await open();
      const pins = screen.locator(".crucible-pins");
      await expect(pins.locator("summary span")).toHaveCount(5);
      await expect(pins.locator("[data-earned=true]")).toHaveCount(0);
      await shot("start");
      const trophy = screen.getByRole("img", { name: /Keeper of the Flame/ });
      await expect(trophy).toHaveCount(0);
      assert(await screen.locator(".crucible-trail").evaluate(e =>
        e.getBoundingClientRect().bottom <= document.querySelector(".nav").getBoundingClientRect().top));
      await tap("Mage");
      await tap("Enter as Mage · Free");
      await expect(screen.locator("canvas").first()).toBeVisible();
      await page.waitForTimeout(700);
      await shot("fight");
      await tap("Stop");
      await tap("Resume");
      await tap("Resolve waves");
      await shot("choice");
      await tap("Stop");
      await tap("End without score");
      assert.equal((await save()).crucible, undefined);
      if (width === 320) {
        const low = await play("ranger", ["roots", "hunt", "edge", "feast", "heart", "renewal"], 8);
        assert.equal(low.completed, 24);
        assert.equal((await save()).elderSparks, 6);
        await expect(trophy).toHaveCount(0);
        await shot("defeat");
        await tap("Change class");
        const policy = ["edge", "renewal", "heart", "hunt", "roots", "feast"];
        const won = await play("warrior", policy, 16);
        assert.equal(won.completed, 50);
        await expect(trophy).toHaveAccessibleName("Keeper of the Flame · 1 weekly clear");
        await expect(pins.locator("[data-earned=true]")).toHaveCount(5);
        await expect(pins.locator("[data-lit=true]")).toHaveAccessibleName("Cinder Crown");
        await shot("victory");
        await page.reload();
        await open();
        await expect(trophy).toBeVisible();
        await expect(pins.locator("summary")).toHaveAccessibleName("Weekly pins · Wearing Cinder Crown");
        await expect(pins.locator("[data-lit=true]")).toHaveCount(0);
        await shot("best");
        await pins.locator("summary").tap();
        await expect(pins).toContainText("Wave 45 · Verdant Stag");
        await pins.locator("ol").scrollIntoViewIfNeeded();
        await shot("pins");
        await pins.locator("summary").tap();
        assert.deepEqual(await play("warrior", policy, 16), won);
        await expect(pins.locator("[data-lit=true]")).toHaveCount(0);
        const kept = await save();
        assert.equal(kept.character.activeClassId, "monk");
        assert.deepEqual(kept.equipment, p.equipment);
        assert.equal(kept.elderSparks, 8);
        assert.equal(kept.special.fullClears, 1);
        assert(kept.clock.simulatedMs > 0);
        await tap("Try again");
        await page.clock.setFixedTime(crucibleResetAt(week));
        await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
        await tap("Return to The Crucible");
        await expect(screen).toContainText("Weekly trial · 50 waves");
        await expect(pins.locator("[data-earned=true]")).toHaveCount(0);
        await expect(trophy).toHaveAccessibleName("Keeper of the Flame · 1 weekly clear");
      }
      console.log(width, "Crucible passed");
    } catch (error) {
      console.log(errors, (await page.locator("body").innerText()).slice(-950));
      await page.screenshot({ path: resolve(out, "failure.png") });
      throw error;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
