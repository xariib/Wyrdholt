import { chromium, webkit } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const out = process.argv[2] ?? "tools/smoke/out/forge";
mkdirSync(out, { recursive: true });
const url = process.env.FORGE_UI_URL ?? "http://127.0.0.1:4173/";
const engines = (process.env.FORGE_UI_ENGINES ?? "chromium,webkit").split(",");
assert(engines.length && engines.every(name => ["chromium", "webkit"].includes(name)));
const profile = page => page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload));
const allIds = p => [...Object.values(p.inventory.groups).flatMap(g => g[0]), ...p.inventory.full.map(i => i.id)];
const report = [];

for (const engine of [chromium, webkit].filter(e => engines.includes(e.name()))) {
  const browser = await engine.launch(engine === chromium && process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {});
  try {
    for (const [width, height] of [[360, 640], [390, 844], [412, 915], [480, 854]]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: "en-US" });
      const errors = [];
      page.on("pageerror", e => errors.push(String(e)));
      const shot = state => page.screenshot({ path: `${out}/${engine.name()}-${width}-${state}.png`, animations: "disabled" });
      await page.goto(url);
      await page.locator("button.class-option").filter({ hasText: "Warrior" }).click();
      await page.getByRole("button", { name: "Begin in Greenfields", exact: true }).click();
      await page.locator(".header").waitFor();
      const openForge = () => page.getByRole("button", { name: "Forge", exact: true }).click();
      await page.getByRole("button", { name: /^Gear/ }).last().click();
      await openForge();
      const sheet = page.getByRole("dialog", { name: "Forge", exact: true });
      const button = name => sheet.getByRole("button", { name, exact: true });
      const dev = sheet.locator(".forge-dev");
      const chooseRarity = async rarity => {
        await button("Filter equipment").click();
        await sheet.getByLabel("Forge rarity").selectOption(rarity);
        await button("Filter equipment").click();
      };
      const review = sheet.getByTestId("forge-review");
      await sheet.getByText("Clear Greenfields to unlock this tier.").waitFor();
      assert.equal(await review.count(), 0);
      assert.equal(await sheet.getByLabel("Forge rarity").count(), 0);
      await shot("locked");
      await dev.locator("summary").click();
      await button("Unlock Forge for testing").click();
      await button("Grant 5 Common Weapon").click();
      await button("Add Wayfarer Blade").click();
      await button("Fill with Wayfarer Blade").click();
      assert(await review.isDisabled());
      await button("Grant 50,000 Gold").click();
      await dev.getByLabel("Forge DEV outcome").selectOption("normal");
      await button("Edit materials").click();
      await sheet.getByRole("button", { name: /^Remove Wayfarer Blade #/ }).last().click();
      await button("Back to Forge").click();
      assert.equal(await sheet.getByLabel("Selected materials").innerText(), "4 / 5");
      await button("Add Wayfarer Blade").click();
      await review.click();
      await shot("confirm");
      await page.evaluate(() => window.__ember.back());
      await sheet.getByTestId("forge-confirmation").waitFor({ state: "hidden" });
      await review.click();
      await page.evaluate(() => { window.dispatchEvent(new Event("pagehide")); window.dispatchEvent(new Event("pageshow")); });
      assert.equal((await profile(page)).forge.nextTransactionId, 1);
      await sheet.getByTestId("forge-submit").evaluate(b => { b.click(); b.click(); });
      await sheet.getByTestId("forge-result").waitFor();
      const normal = await profile(page), receipt = normal.forge.lastReceipt;
      assert.equal(receipt.outputRarity, "uncommon");
      assert.equal(normal.forge.nextTransactionId, 2);
      assert.equal(allIds(normal).filter(id => id === receipt.outputInstanceId).length, 1);
      assert(receipt.consumedIds.every(id => !allIds(normal).includes(id)));
      assert.equal(receipt.gold, 100);
      await shot("normal");
      await page.reload();
      await page.locator(".header").waitFor();
      const resume = page.getByRole("button", { name: "Continue", exact: true });
      if (await resume.count()) await resume.click();
      const restored = await profile(page);
      assert.deepEqual(restored.forge.lastReceipt, receipt);
      assert.equal(allIds(restored).filter(id => id === receipt.outputInstanceId).length, 1);

      await page.getByRole("button", { name: /^Gear/ }).last().click();
      await openForge();
      await chooseRarity("rare");
      await dev.locator("summary").click();
      await button("Grant 6 Rare Weapon").click();
      await dev.getByLabel("Forge DEV outcome").selectOption("critical");
      for (let picks = 0; picks < 6 && !await review.count(); picks++) {
        const fill = sheet.getByRole("button", { name: /^Fill with / });
        if (await fill.count()) await fill.click();
        else await sheet.locator(".forge-pick:enabled").first().click();
      }
      assert.equal(await sheet.getByLabel("Selected materials").innerText(), "6 / 6");
      await review.click();
      await sheet.getByTestId("forge-submit").click();
      const result = sheet.getByTestId("forge-result");
      await result.waitFor();
      const critical = await profile(page), criticalReceipt = critical.forge.lastReceipt;
      assert(criticalReceipt.critical);
      assert.equal(criticalReceipt.outputRarity, "legendary");
      const outputName = await result.locator(".inspect-name").textContent();
      await shot("critical");
      await button("Compare result").click();
      await page.getByRole("button", { name: `Equip ${outputName}`, exact: true }).click();
      const equip = await profile(page), iid = criticalReceipt.outputInstanceId;
      assert(equip.equipment.weapon === iid || equip.pending?.equipment?.weapon === iid);

      let large = null;
      if (width === 390) {
        await openForge();
        await chooseRarity("common");
        await dev.locator("summary").click();
        const start = Date.now();
        for (let i = 0; i < 3; i++) await button("Grant 2,000 test copies").click();
        await sheet.getByText("×6,000", { exact: true }).waitFor();
        large = { items: allIds(await profile(page)).length, grantAndRenderMs: Date.now() - start, rows: await sheet.locator(".forge-pick").count() };
        assert.equal(large.rows, 1);
        const tile = button("Add Wayfarer Blade");
        if (engine === chromium) {
          // The compact rack can fit without scrolling at full height. Exercise pan on an overflowing sheet.
          await page.setViewportSize({ width, height: 480 });
          await sheet.evaluate(e => { e.scrollTop = 0; });
          assert(await sheet.evaluate(e => e.scrollHeight > e.clientHeight + 96));
          await tile.scrollIntoViewIfNeeded();
          const box = await tile.boundingBox(), cdp = await page.context().newCDPSession(page);
          const beforeScroll = await sheet.evaluate(e => e.scrollTop);
          const x = box.x + 20;
          let y = box.y + 35;
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          for (let i = 0; i < 8; i++) { y -= 12; await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] }); }
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await page.waitForTimeout(150);
          assert.equal(await sheet.getByLabel("Selected materials").count(), 0);
          large.touchScrolled = await sheet.evaluate(e => e.scrollTop) > beforeScroll;
          assert(large.touchScrolled);
          await page.setViewportSize({ width, height });
        }
        await tile.click();
        await sheet.locator(".forge-piece strong").first().evaluate(e => e.textContent = "Very Long Named Equipment For Narrow Phone Layout Validation ".repeat(4));
        assert(await sheet.evaluate(e => e.scrollWidth <= e.clientWidth));
        await shot("large-long-name");
        await button("Back to Forge").click();
        await chooseRarity("mythic");
        await sheet.getByText("Mythic is the highest Forge rarity.", { exact: true }).waitFor();
        assert.equal(await review.count(), 0);
        await button("Auto forge").click();
        assert.equal(await sheet.getByLabel("Auto forge recipe").inputValue(), "target/mythic");
      }
      assert.deepEqual(errors, []);
      report.push({ engine: engine.name(), width, height, normal: true, critical: true, reload: true, doubleTap: true, back: true, backgroundConfirmation: true, equip: true, large });
      await page.close();
    }
  } finally { await browser.close(); }
}
writeFileSync(`${out}/report.json`, JSON.stringify({ pass: true, selected: engines, notRun: ["chromium", "webkit"].filter(e => !engines.includes(e)), report }, null, 2));
console.log("PASS Forge UI, persistence and mobile checks", report);
