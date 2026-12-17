import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";

const out = resolve("tools/smoke/out/first-steps");
await mkdir(out, { recursive: true });
const site = await preview({ root: resolve("apps/mobile"), configFile: false, preview: { host: "127.0.0.1", port: 0 } });
const base = "http://127.0.0.1:" + site.httpServer.address().port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [hero, width, height] of [["Monk", 320, 568], ["Ranger", 360, 640], ["Mage", 390, 844], ["Warrior", 412, 915]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    page.on("pageerror", e => errors.push(e.message));
    const shot = name => page.screenshot({ path: resolve(out, hero + "-" + name + ".png") });
    const button = name => page.getByRole("button", { name, exact: true });
    const read = () => page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload));
    const at = Date.now();
    await page.clock.install({ time: at });
    await page.clock.pauseAt(at + 1000);
    await page.goto(base);
    await expect(button("Begin in Greenfields")).toBeInViewport({ ratio: 1 });
    await page.locator(".class-option").filter({ hasText: hero }).tap();
    await shot("create");
    await button("Begin in Greenfields").tap();
    await page.locator(".combat-host canvas").first().waitFor();
    const loss = page.getByRole("dialog", { name: /Defeated|Out of time/ });
    await page.clock.fastForward(1000);
    await shot("push");
    for (let second = 1; second < 90 && !await loss.count(); second++) await page.clock.fastForward(1000);
    await expect(loss).toBeVisible();
    const before = await read();
    assert.equal(before.character.activeClassId, hero.toLowerCase());
    assert.equal(before.adventure.activity, "farm");
    assert(before.character.xp > 0);
    await expect(loss.locator(".kept-rewards")).toContainText("XP");
    const stage = await loss.locator(".journal-heading .muted").innerText();
    await shot("defeat");
    const train = loss.getByRole("button", { name: /^Spend .*stat point|^Learn a skill/ });
    await expect(train).toBeInViewport({ ratio: 1 });
    await expect(button("Retry Greenfields")).toBeInViewport({ ratio: 1 });
    const learn = await train.innerText() === "Learn a skill";
    await train.tap();
    const tree = learn ? "skill tree" : "stat tree";
    const training = page.getByRole("dialog", { name: hero + " " + tree });
    await training.getByRole("button", { name: learn ? /^Choose .* · 1 skill point$/ : "Upgrade Attack" }).tap();
    await training.getByRole("button", { name: "Save changes" }).tap();
    await expect(training.getByRole("status")).toHaveText("Build saved.");
    await button("Close " + tree).tap();
    await expect(loss).toBeVisible();
    await button("Retry Greenfields").tap();
    await expect(loss).toHaveCount(0);
    assert.equal((await read()).adventure.activity, "push");
    await page.reload();
    await page.locator(".combat-host canvas").first().waitFor();
    const after = await read();
    assert(after.character.xp >= before.character.xp && after.gold >= before.gold);
    const id = after.character.activeClassId;
    assert.equal((after.pending?.talents?.[id] ?? after.character.talents[id]).length, 1);
    console.log("PASS", hero, width, stage, "training, retry and reload");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
