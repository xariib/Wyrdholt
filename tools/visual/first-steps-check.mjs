import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";

const out = resolve("tools/smoke/out/first-steps");
await mkdir(out, { recursive: true });
const outDir = resolve(process.argv[2] ?? "apps/mobile/dist");
const site = await preview({ root: resolve("apps/mobile"), configFile: false, build: { outDir },
  preview: { host: "127.0.0.1", port: 0 } });
const base = "http://127.0.0.1:" + site.httpServer.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
let sawPreviousLimit = false;
try {
  // The first three retries reach a new stage without a level or Mastery rank change.
  for (const [hero, width, height, seed, gear] of [
    ["Monk", 320, 568, 2], ["Ranger", 360, 640, 1], ["Mage", 390, 844, 19], ["Warrior", 412, 915, 1],
    ["Monk", 320, 568, 15, "Reedweave Wraps"],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    page.on("pageerror", e => errors.push(e.message));
    const shot = name => page.screenshot({ path: resolve(out, hero + (gear ? "-gear" : "") + "-" + name + ".png") });
    const button = name => page.getByRole("button", { name, exact: true });
    const read = () => page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload));
    const at = Date.UTC(2026, 11, 16, 19);
    await page.clock.install({ time: at });
    await page.clock.pauseAt(at + 1000);
    await page.goto(base);
    await expect(button("Begin in Greenfields")).toBeInViewport({ ratio: 1 });
    await page.locator(".class-option").filter({ hasText: hero }).tap();
    await shot("create");
    // Pin only the character seed draw in this disposable page.
    await page.evaluate(seed => {
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = values => {
        if (!(values instanceof Uint32Array) || values.length !== 1) return random(values);
        delete crypto.getRandomValues;
        return values.fill(seed);
      };
    }, seed);
    await button("Begin in Greenfields").tap();
    await page.locator(".combat-host canvas").first().waitFor();
    const loss = page.getByRole("dialog", { name: /Defeated|Out of time/ });
    await page.clock.fastForward(1000);
    await shot("push");
    for (let ms = 1000; ms < 90_000 && !await loss.count(); ms += 3000) await page.clock.fastForward(3000);
    await expect(loss).toBeVisible();
    const before = await read();
    assert.equal(before.masterSeed, seed);
    assert.equal(before.character.activeClassId, hero.toLowerCase());
    assert.equal(before.adventure.activity, "farm");
    assert(before.character.xp > 0);
    const rewards = loss.locator(".kept-rewards");
    await expect(rewards).toContainText(/XP.*Mastery.*gold/i);
    await expect(rewards).toBeInViewport({ ratio: 1 });
    const stage = before.adventure.zones.greenfields.bestStage;
    await shot("defeat");
    const train = loss.getByRole("button", { name: /^Spend .*stat point/ });
    await expect(train).toBeInViewport({ ratio: 1 });
    await expect(button("Retry Greenfields")).toBeInViewport({ ratio: 1 });
    if (gear) {
      const compare = button("Compare " + gear);
      await expect(compare).toBeInViewport({ ratio: 1 });
      await compare.tap();
      await button("Equip " + gear).tap();
      await button("Retry Greenfields").tap();
      await expect(page.locator(".adventure-screen")).toBeVisible();
      const equipped = await read();
      assert.equal(equipped.adventure.activity, "push");
      assert.equal(Object.keys(equipped.equipment).length, 1);
      console.log("PASS", hero, width, "first drop, compare, equip and retry");
      await page.close();
      continue;
    }
    await train.tap();
    const training = page.getByRole("dialog", { name: hero + " stat tree" });
    await training.getByRole("button", { name: "Upgrade Attack" }).tap();
    await training.getByRole("button", { name: "Save changes" }).tap();
    await expect(training.getByRole("status")).toHaveText("Build saved.");
    await button("Close stat tree").tap();
    await expect(loss).toBeVisible();
    const change = loss.getByText("Attack 0 → 1").filter({ visible: true }).first();
    await expect(change).toBeInViewport({ ratio: 1 });
    await expect(button("Retry Greenfields")).toBeInViewport({ ratio: 1 });
    await shot("trained");
    await button("Retry Greenfields").tap();
    await expect(loss).toHaveCount(0);
    assert.equal((await read()).adventure.activity, "push");
    // Let the debounced retry save finish before reloading in the first fight.
    await page.clock.fastForward(2000);
    await page.evaluate(() => navigator.locks.request("wyrdholt-save/Directory.Data/saves", () => {}));
    await page.reload();
    await page.locator(".combat-host canvas").first().waitFor();
    const after = await read();
    assert.equal(after.adventure.activity, "push");
    assert(after.character.xp >= before.character.xp && after.gold >= before.gold);
    const id = after.character.activeClassId;
    assert.deepEqual(after.pending?.talents?.[id] ?? after.character.talents[id], [id + "_stat_attack_1"]);
    for (let ms = 0; ms < 180_000 && !await loss.count(); ms += 2000) {
      await page.clock.fastForward(2000);
      if (!sawPreviousLimit && await page.getByText("Past stage " + stage).first().isVisible()) {
        sawPreviousLimit = true;
        await shot("past-stage");
      }
    }
    await expect(loss).toBeVisible();
    const retry = await read();
    assert.equal(retry.adventure.activity, "farm");
    const reached = retry.adventure.zones.greenfields.bestStage;
    assert(reached > stage);
    await expect(loss.getByText(`Stage ${stage} → ${reached}`).first()).toBeInViewport({ ratio: 1 });
    await expect(change).toBeInViewport({ ratio: 1 });
    await expect(rewards).toBeInViewport({ ratio: 1 });
    await expect(button("Retry Greenfields")).toBeInViewport({ ratio: 1 });
    await expect(loss).not.toContainText("Same build");
    await shot("retry");
    console.log("PASS", hero, width, "Attack, retry, reload and stage", stage, "→", reached);
    if (hero === "Warrior") {
      // Same elite and build. The remaining time after the defeat goes to Farm,
      // so the final profile is no longer the fight build.
      await button("Retry Greenfields").tap();
      await expect(loss).toHaveCount(0);
      await page.clock.fastForward(300_000);
      await page.clock.runFor(50); // runOfflineCatchUp yields to a zero-delay timer.
      const offline = page.getByRole("dialog", { name: "Offline rewards" });
      await expect(offline).toBeVisible({ timeout: 15_000 });
      const hp = (await offline.innerText()).match(/Enemy HP ([\d.]+)% → ([\d.]+)%/);
      assert(hp && Number(hp[1]) > Number(hp[2]), "Expected less HP remaining against the same elite");
      await expect(offline).toContainText("Same build");
      const settled = await read();
      assert.equal(settled.adventure.activity, "farm");
      assert(settled.character.level > retry.character.level);
      await shot("offline");
      await button("Continue").tap();
      await expect(offline).toHaveCount(0);
      for (let i = 0; i < 20; i++) await page.clock.fastForward(3000);
      await expect(loss).toHaveCount(0);
      assert.equal((await read()).adventure.activity, "farm");
      console.log("PASS", hero, "offline rematch, comparable HP and safe Farm");
    }
    await page.close();
  }
  assert(sawPreviousLimit, "Missing feedback when passing the previous defeat stage");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
