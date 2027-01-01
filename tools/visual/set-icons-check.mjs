// Run on a local QA build. Pass --before for matching captures from the older client.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, createInstance } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const before = process.argv.includes("--before");
const out = resolve("tools/smoke/out/set-icons", before ? "before" : "after");
await mkdir(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [], seen = new Map();

async function check(page, selector, label) {
  const tiles = page.locator(selector + " .item-icon[data-gear-skin]:visible");
  await tiles.first().waitFor();
  const results = await tiles.evaluateAll(nodes => nodes.map(node => {
    const badges = node.querySelectorAll(".set-crest");
    const badge = badges[0], rect = badge?.getBoundingClientRect();
    const card = node.closest("button")?.getBoundingClientRect();
    return { id:node.dataset.gearSkin, count:badges.length, name:badge?.getAttribute("aria-label"),
      shape:badge?.querySelector(".set-symbol")?.getAttribute("d"),
      fits:rect && rect.width >= 14 && (!card || (rect.left >= card.left && rect.right <= card.right && rect.bottom <= card.bottom + 1)) };
  }));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({path:resolve(out, label+".png"),animations:"disabled"});
  if (before) return;
  for (const tile of results) {
    const set = content.item(tile.id).gearSetId;
    assert.equal(tile.count, set ? 1 : 0, label + " " + tile.id);
    if (!set) continue;
    assert(tile.fits && tile.shape, JSON.stringify(tile));
    assert.equal(tile.name, content.gearSets.get(set).name + " set piece");
    if (seen.has(set)) assert.equal(tile.shape, seen.get(set));
    seen.set(set,tile.shape);
  }
}

try {
  for (const [cls, special, width, height] of [
    ["ranger","thornrunner",390,844], ["mage","glassfire",320,640],
    ["monk","stillbell",360,800], ["warrior","anvilwatch",412,915], ["ranger","thornrunner",740,360],
  ]) {
    const profile = createProfile(content,{name:"Briar",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:39,nowWallMs:now});
    profile.character.level = 40;
    profile.character.xp = content.levelTotals[39];
    const add = (slot, set, wear) => {
      const item = CONTENT.items.find(i => i.classId === cls && i.slot === slot && i.gearSetId === set && (set === special || i.rarity === (set ? "epic" : "common")));
      assert(item,[slot,set,cls].join("/"));
      const copy = createInstance(profile,item.id,{isNew:!wear});
      if (wear) profile.equipment[slot] = copy.id;
      return item;
    };
    add("weapon","tempo",true);
    add("chest","tempo",true);
    add("head",special,true);
    add("gloves",special,true);
    add("boots",undefined,true);
    const precision = add("weapon","precision",false);
    add("weapon","bulwark",false);
    add("weapon",undefined,false);
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1.5,hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(12000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    await openFixtureSave(page,site.base,profile,now);
    await page.getByRole("navigation").getByRole("button",{name:"Gear",exact:true}).tap();
    await page.waitForFunction(() => document.querySelector(".equipped-figure .production-portrait img")?.src.startsWith("data:image/"));
    await check(page,".compact-loadout",width+"-gear");
    await expect(page.locator(".item-icon-empty .set-crest")).toHaveCount(0);
    if (!before) {
      await expect(page.locator(".slot-card[data-slot=weapon]")).toHaveAccessibleName(/Tempo set · 2\/6/);
      await expect(page.locator(".outfit-links .set-crest")).toHaveCount(2);
    }
    await page.locator(".inventory-entry").tap();
    await check(page,".inventory-list",width+"-bag");
    if (!before) {
      const entry = page.locator(".inventory-item").filter({hasText:precision.name}).first();
      await expect(entry.locator(".inspect-trigger")).toHaveAccessibleDescription("Precision set piece");
      await entry.locator(".inspect-trigger").tap();
      await expect(entry.locator(".gear-set-track .set-crest")).toBeVisible();
    }
    await page.getByRole("button",{name:"Close inventory"}).tap();
    await page.locator(".slot-card[data-slot=weapon]").tap();
    await check(page,".slot-inventory",width+"-slot");
    await page.locator(".slot-inventory button").filter({hasText:precision.name}).first().tap();
    await check(page,".comparison-art",width+"-compare");
    await page.close();
  }
  assert.deepEqual(errors,[]);
  if (!before) assert.equal(new Set(seen.values()).size,CONTENT.gearSets.length);
  console.log("PASS",before ? "baseline" : [...seen.keys()], "Gear, inventory, slot list and comparison at five phone sizes");
} finally {
  await browser.close();
  await site.close();
}
