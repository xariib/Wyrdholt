// node --import tsx tools/visual/adventure-milestones.mjs [QA dist directory]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, activeBossAttempt, advanceAdventure, applyCommand, cloneProfile,
  createProfile, parseSave, riftUnlocked,
} from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = Date.UTC(2026, 11, 16, 19);
const content = new ContentIndex(CONTENT);
const out = resolve("tools/smoke/out/adventure-milestones");
await mkdir(out, { recursive: true });

// Locate the settlement in the actual simulation. Let the app play the final
// two seconds and publish its own rewards, events and navigation.
function fixture(level, masterSeed, match, farm = false) {
  const hero = createProfile(content, {
    name: "Willow", activeClassId: "monk", alternateClassId: "mage", masterSeed, nowWallMs: now,
  });
  hero.character.level = level;
  hero.character.xp = content.levelTotals[level - 1];
  const options = { offline: false, contentTimeMs: now };
  assert(applyCommand(hero, content, { type: farm ? "startFarm" : "startPush", zoneId: "greenfields" }, options).ok);
  const probe = cloneProfile(hero);
  let at;
  advanceAdventure(probe, content, 600_000, {
    ...options,
    onEvent(event) {
      if (event.type === "fightSettled" && event.outcome === "victory" && match(event)) at ??= probe.clock.simulatedMs;
    },
  });
  assert(at > 2_000, "Missing milestone in the simulation");
  advanceAdventure(hero, content, at - 2_000, options);
  return hero;
}

const scenarios = [
  ["level", 320, 568, fixture(1, 3, e => e.levelsGained > 0, true), /Level up!.*Train in Character/],
  ["gear", 360, 640, fixture(1, 15, e => e.itemIds.length > 0), /First gear.*Reedweave Wraps.*Compare gear/],
  ["rift", 390, 844, fixture(5, 1, e => e.stageIndex === 4), /Rifts unlocked.*View first Rift/],
  ["clear", 412, 915, fixture(12, 1, e => e.role === "boss"), /Greenfields cleared!.*Darkwood unlocked/],
  ["farm-elite", 320, 568, fixture(12, 1, e => e.mode === "farm" && e.stageIndex === 4)],
  ["farm-boss", 360, 640, fixture(12, 1, e => e.mode === "farm" && e.role === "boss")],
];

const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
const errors = [];
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  for (const [name, width, height, hero, label] of scenarios) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: width === 320 ? "reduce" : "no-preference" });
    page.on("pageerror", e => errors.push(e.message));
    const read = async () => {
      const save = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(save.ok, save.reason);
      return save.profile;
    };
    const shot = suffix => page.screenshot({ path: resolve(out, name + suffix + ".png") });
    const button = name => page.getByRole("button", { name, exact: true });
    await page.clock.install({ time: now - 1_000 });
    await page.clock.pauseAt(now);
    await openFixtureSave(page, site.base, hero, now);
    await page.locator(".combat-host canvas").first().waitFor();
    await page.clock.fastForward(1_000);
    const before = await read();
    assert.equal(before.stats.victories, hero.stats.victories);
    await page.clock.fastForward(1_100);
    const after = await read();
    assert.equal(after.stats.victories, hero.stats.victories + 1);
    const milestone = page.locator(".first-moment button");
    if (label) {
      await expect(milestone).toContainText(label);
      await expect(milestone).toBeInViewport({ ratio: 1 });
      await shot("");
      const { iconFits, titleFits } = await milestone.evaluate(button => {
        const icon = button.firstElementChild;
        const title = button.querySelector("strong");
        return {
          iconFits: Math.max(icon.offsetHeight ?? icon.clientHeight, icon.offsetWidth ?? icon.clientWidth) <= button.clientHeight,
          titleFits: title.scrollWidth <= title.clientWidth && title.scrollHeight <= title.clientHeight,
        };
      });
      assert(iconFits, `${name} icon exceeds its button`);
      assert(titleFits, `${name} title clipped`);
      await milestone.tap();
    }
    if (name === "level") {
      assert.equal(after.character.level, 2);
      await button("Monk stat tree").tap();
      await expect(button("Upgrade Attack")).toBeEnabled();
    } else if (name === "gear") {
      assert.equal(before.stats.itemsFound, 0);
      const copy = after.inventory.instances[0];
      await button("Equip " + content.item(copy.baseId).name).tap();
      const worn = await read();
      assert.equal(worn.pending?.equipment?.weapon ?? worn.equipment.weapon, copy.id);
    } else if (name === "rift") {
      assert(!riftUnlocked(before) && riftUnlocked(after));
      await expect(button("Rifts")).toHaveAttribute("aria-pressed", "true");
      await expect(button("Enter Rift Hunt")).toBeEnabled();
      await expect(page.getByRole("group", { name: "Victory reward" })).toContainText("Rift Shards");
      assert(!activeBossAttempt(await read()), "Viewing the unlock should not enter the Rift");
    } else {
      const { zones, run } = after.adventure;
      assert(zones.greenfields.cleared && zones.darkwood.unlocked);
      assert.equal(run.mode, "farm");
      assert.equal(run.zoneId, "greenfields");
      assert.equal(zones.darkwood.bestStage, 0);
      if (name === "clear") {
        assert(!before.adventure.zones.darkwood.unlocked);
        assert.equal((await read()).adventure.run.zoneId, "greenfields");
        await page.getByRole("button", { name: /Push.*Darkwood/ }).tap();
        const entered = (await read()).adventure.run;
        assert.equal(entered.mode, "push");
        assert.equal(entered.zoneId, "darkwood");
      } else {
        assert(before.adventure.zones.greenfields.cleared);
        await page.clock.fastForward(100);
        await expect(page.getByText(/Rifts unlocked|Greenfields cleared|Darkwood unlocked/)).toHaveCount(0);
      }
    }
    await shot("-after");
    await page.close();
    console.log("PASS", width, name);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await site.close();
}
