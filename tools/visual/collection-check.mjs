// Run with a separate --mode qa build. Only loopback and disposable saves.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { canUseItem, ContentIndex, createInstance, createProfile, parseSave, targetsFor } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, "Use a loopback preview");
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("tools/smoke/out/collection");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, cls] of [[320,568,"monk"],[360,640,"warrior"],[390,844,"ranger"],[412,915,"mage"]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: width === 320 ? "reduce" : "no-preference" });
    page.setDefaultTimeout(6000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--sat", "24px");
      document.documentElement.style.setProperty("--sab", "16px");
    }));
    const alternate = cls === "mage" ? "monk" : "mage";
    const p = createProfile(content, { activeClassId: cls, alternateClassId: alternate, masterSeed: 88,
      name: "Winterlight", nowWallMs: now });
    const [past, target] = targetsFor(content, "wisp_fen", cls);
    p.discoveries = { [past.id]: { copies: 1, misses: 0 }, [target.id]: { copies: 0, misses: 6 } };
    p.schema = 9;
    p.uniqueEncounters = { rollIndex: 2, eligibleMs: 37555, active: null, lastResult: null };
    const item = CONTENT.items.find(i => i.classId === cls && i.rarity === "uncommon" && !i.promotionBase);
    const first = createInstance(p, item.id, { isNew: false });
    if (width === 390) p.equipment[item.slot] = first.id;
    createInstance(p, item.id, { isNew: false });
    await openFixtureSave(page, site.base, p, now);
    const button = name => page.getByRole("button", { name, exact:true });
    const book = page.locator(".gear-book");
    const pin = scope => scope.locator(".book-pin");
    const dialog = page.getByRole("dialog");
    const saved = async () => {
      const result = parseSave(await page.evaluate(() => window.__ember.exportSave()));
      assert(result.ok, result.reason);
      return result.profile;
    };
    const shot = async name => {
      const overflow = await page.locator("main:visible, .gear-book:visible, [role=dialog]:visible, .book-card:visible").evaluateAll(nodes =>
        nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => [el.className,el.scrollWidth,el.clientWidth]));
      assert.deepEqual(overflow, [], name);
      await page.screenshot({path:resolve(out,width+"-"+name+".png"),animations:"disabled"});
    };
    try {
      await button("Menu").tap();
      await button("Encyclopedia").tap();
      await page.getByRole("group",{name:"Encyclopedia categories"}).getByRole("button",{name:"Gear",exact:true}).tap();
      const designs = CONTENT.items.filter(i => canUseItem(i, cls) && (!i.uniqueEncounterId || i.uniqueZoneId)).length;
      assert(designs >= 305);
      await expect(book.locator(".book-totals")).toContainText(`2/${designs} found · 1 owned`);
      await expect(book.locator(".book-card")).toHaveCount(4);
      await shot("index");
      await book.getByLabel("Collection status").selectOption("past");
      await expect(book.locator(".book-card")).toContainText(past.name);
      await book.getByLabel("Collection status").selectOption("owned");
      await expect(book.locator(".book-card")).toContainText("Owned ×2");
      await book.locator(".book-card").tap();
      await expect(dialog).toContainText("2 owned");
      await shot("ordinary");
      const preview = page.getByRole("dialog",{ name:"Appearance preview" });
      const look = preview.locator(".book-hero");
      const previewBefore = await saved();
      await button("Try on").tap();
      await expect(look).toHaveAttribute("data-appearance",new RegExp(item.id));
      await expect.poll(() => look.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
      await shot("try-on");
      await preview.getByRole("button",{name:width === 390 ? "Without item" : "Current"}).tap();
      await expect(look).not.toHaveAttribute("data-appearance",new RegExp(item.id));
      await preview.getByRole("button",{name:"With item"}).tap();
      await expect(look).toHaveAttribute("data-appearance",new RegExp(item.id));
      await preview.getByRole("button",{name:"Done"}).tap();
      await expect(preview).toHaveCount(0);
      assert.deepEqual(await saved(), previewBefore);
      await button("Open Forge").tap();
      await expect(page.getByRole("dialog",{name:"Forge",exact:true})
        .getByRole("group",{name:"Spare equipment"})).toBeVisible();
      for (let i=0;i<2;i++) assert.equal(await page.evaluate(() => window.__ember.back()),true);
      await book.getByLabel("Collection status").selectOption("missing");
      await book.locator(".book-filters summary").tap();
      await book.getByLabel("Gear source").selectOption("signature");
      await book.getByLabel("Gear region").selectOption("wisp_fen");
      await shot("filters");
      await book.locator(".book-filters summary").tap();
      await expect(book.locator(".book-card")).toHaveCount(1);
      await expect(book.locator(".book-card")).toContainText(target.name);
      await book.locator(".book-card").tap();
      await expect(dialog).toContainText("Guaranteed within 2 eligible rolls");
      await dialog.getByRole("button",{name:"Track for "+content.classDef(cls).name}).tap();
      assert.deepEqual((await saved()).targets,p.targets);
      await shot("signature");
      await button("Try on").tap();
      await expect(look).toHaveAttribute("data-appearance",new RegExp(target.id));
      await shot("weapon-preview");
      assert.equal(await page.evaluate(() => window.__ember.back()),true);
      await expect(preview).toHaveCount(0);
      await button("Select reward target").tap();
      await expect(page.getByRole("dialog",{name:target.name,exact:true})).toContainText("Selected target");
      await button("Back").tap();
      await expect(pin(book)).toContainText("≤2 rolls");
      await shot("tracked");
      await book.getByLabel("Gear class").selectOption(alternate);
      await expect(pin(book)).toHaveCount(0);
      await book.locator(".book-card").first().tap();
      await button("Try on").tap();
      await expect(look).toHaveAttribute("data-appearance",new RegExp(alternate+"/"));
      await preview.getByRole("button",{name:"Base outfit"}).tap();
      await expect(look).not.toHaveAttribute("data-appearance",new RegExp(alternate+"/"));
      await preview.getByRole("button",{name:"Done"}).tap();
      assert.deepEqual((await saved()).equipment,p.equipment);
      await page.reload();
      await button("Menu").tap();
      const tracked = pin(page.locator(".menu-screen"));
      await expect(tracked).toContainText(target.name);
      await shot("menu");
      const after = await saved();
      assert.equal(after.targets["wisp_fen/"+cls],target.id);
      assert.deepEqual(after.discoveries,p.discoveries);
      assert.deepEqual(after.inventory,p.inventory);
      assert.equal(after.gold,p.gold);
      await tracked.getByRole("button",{name:"Where to find"}).tap();
      await expect(dialog).toContainText("Selected target");
      await button("View Wisp Fen").tap();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole("searchbox",{name:"Search regions"})).toHaveValue("Wisp Fen");
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Menu"}).tap();
      await tracked.getByRole("button",{name:"Where to find"}).tap();
      await button("Stop tracking").tap();
      await expect(tracked).toHaveCount(0);
      assert.deepEqual((await saved()).targets,after.targets);
      await expect(dialog).toHaveCount(0);
      await button("Encyclopedia").tap();
      await page.getByRole("group",{name:"Encyclopedia categories"}).getByRole("button",{name:"Gear",exact:true}).tap();
      const unique = content.item(content.uniqueRewardPool("darkwood", cls)[0]);
      await book.getByRole("searchbox").fill(unique.name);
      await book.locator(".book-card").tap();
      const hunt = dialog.getByRole("group", { name: "Unique hunt" });
      await expect(hunt).toContainText("1 in 10 per win");
      await expect(hunt).toContainText("0/10 found");
      await expect(dialog).toContainText("Look locked");
      assert.deepEqual((await saved()).gearHistory,[past.id,item.id].sort());
      await expect(dialog.getByRole("progressbar", { name: "Combat credit for next appearance roll" }))
        .toHaveAttribute("aria-valuetext", "23 seconds of winning combat left");
      await expect(dialog).toContainText("Region locked");
      await shot("unique-hunt");
      await dialog.getByText("How encounters work").tap();
      await expect(dialog.getByText(/Time carries across regions/)).toBeVisible();
      await button("Track for "+content.classDef(cls).name).tap();
      await button("Back").tap();
      await expect(pin(book)).toContainText("0/10 found · 1 in 10 per win");
      assert.deepEqual((await saved()).uniqueEncounters,p.uniqueEncounters);
      assert.deepEqual((await saved()).targets,after.targets);
      console.log("PASS",width,cls,"found, owned, missing, try-on, Forge, target, tracker, class switch, reload");
    } catch (e) {
      await page.screenshot({path:resolve(out,width+"-error.png")});
      console.error(errors);
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
