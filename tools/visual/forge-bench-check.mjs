// Local browser only. Pass --before with an earlier QA build for reference images.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, createInstance, parseSave, setItemLock } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const before = process.argv.includes("--before");
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("tools/smoke/out/forge-bench", before ? "before" : "after");
await mkdir(out, { recursive:true });
const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height] of [[320,568],[360,640],[390,844],[412,915],[740,360]]) {
    const profile = createProfile(content,{name:"Willow",activeClassId:"warrior",alternateClassId:"mage",masterSeed:39,nowWallMs:now});
    profile.gold = 809;
    profile.adventure.zones.greenfields.cleared = true;
    const add = id => createInstance(profile,id,{isNew:false}).id;
    const lock = add("wayfarer_blade");
    setItemLock(profile,lock,true);
    const worn = profile.equipment.weapon = add("wayfarer_blade");
    const spares = Array.from({length:5},()=>add("wayfarer_blade"));
    for (const slot of ["head","chest","gloves","boots","ring"]) {
      const item = CONTENT.items.find(t => t.classId === "warrior" && t.slot === slot && t.rarity === (slot === "gloves" ? "epic" : "uncommon"));
      for (let i=0; i < (slot === "boots" ? 6 : 3); i++) add(item.id);
    }
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:"reduce",locale:"en-US"});
    page.setDefaultTimeout(9000);
    page.on("pageerror", e=>errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    await openFixtureSave(page,site.base,profile,now);
    await page.getByRole("navigation").getByRole("button",{name:"Gear",exact:true}).tap();
    await page.getByRole("button",{name:"Forge",exact:true}).tap();
    const sheet = page.getByRole("dialog",{name:"Forge",exact:true});
    const button = name => sheet.getByRole("button",{name,exact:true});
    const save = async () => {
      const p = parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(p.ok);
      return p.profile;
    };
    const shot = async label => {
      await page.screenshot({path:resolve(out,width+"-"+label+".png"),animations:"disabled"});
      assert(await sheet.evaluate(node => node.scrollWidth <= node.clientWidth+1), label+" overflows");
    };
    await expect(button("Add Wayfarer Blade")).toHaveAccessibleDescription(/5 spare/);
    await shot("bench");
    if (before) { await page.close(); continue; }
    // The worn and locked blades stay out of both the count and the recipe bar.
    const blade = button("Add Wayfarer Blade");
    const ring = button("Add Warrior's Amber Ring");
    await expect(blade).toHaveAccessibleDescription(/5 spare · 5 eligible .*5 required for Uncommon .*100 Gold/);
    await expect(ring).toHaveAccessibleDescription(/3 eligible .*5 required for Rare · Need 2 more · 300 Gold/);
    await expect(ring.locator(".forge-stack-status")).toContainText("3 / 5");
    await expect(ring.locator(".forge-price .coin")).toBeVisible();
    for (const [row,expected] of [[blade,1],[ring,.6]]) {
      const ratio = await row.locator(".forge-meter").evaluate(bar =>
        bar.firstElementChild.getBoundingClientRect().width / bar.clientWidth);
      assert(Math.abs(ratio-expected)<.02, "Meter must reflect eligible copies");
    }
    await ring.tap();
    await expect(sheet.locator(".forge-hint")).toHaveText("Need 2 more Uncommon Ring copies.");
    await button("Back to Forge").tap();
    const review = button("Review 5 × Wayfarer Blade for 100 Gold");
    await expect(review).toBeInViewport();
    await review.tap();
    await expect(sheet.getByTestId("forge-confirmation")).toBeVisible();
    await shot("review");
    assert.equal((await save()).gold,profile.gold);
    await button("Change materials").tap();
    await expect(sheet.getByLabel("Selected materials")).toHaveText("5 / 5");
    await shot("manual");
    await button("Back to Forge").tap();
    await review.tap();
    await sheet.locator(".forge-consumed summary").tap();
    assert.deepEqual(await sheet.locator(".forge-materials .faint").allTextContents(), spares.map(id=>"#"+id));
    await sheet.getByTestId("forge-submit").tap();
    await expect(sheet.getByTestId("forge-result")).toBeVisible();
    const paid = await save();
    assert.equal(paid.gold,profile.gold-100);
    assert.deepEqual(paid.forge.lastReceipt.consumedIds,spares);
    for (const id of [worn,lock]) assert(paid.inventory.instances.some(i=>i.id===id));
    await button("Forge again").tap();
    await button("Auto forge").tap();
    await sheet.getByLabel("Auto forge recipe").selectOption("step/uncommon");
    await expect(button("Confirm batch")).toBeVisible();
    await shot("batch");
    await button("Back to Forge").tap();
    assert.equal((await save()).gold,paid.gold);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",before ? "Forge reference" : "Forge direct review, cancel, edit, protected copies, receipt and Auto forge", "at five phone sizes");
} finally {
  await browser.close();
  await site.close();
}
