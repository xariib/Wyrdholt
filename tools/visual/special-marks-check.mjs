// Run with node --import tsx against a local QA build. Add --before for reference captures.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const before = process.argv.includes("--before");
const out = resolve("tools/smoke/out/special-marks", before ? "before" : "after");
await mkdir(out, { recursive:true });
const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 16, 11, 20);
const profile = createProfile(content,{name:"Rowan",activeClassId:"ranger",alternateClassId:"monk",masterSeed:39,nowWallMs:now});
profile.character.level = 40;
profile.character.xp = content.levelTotals[39];
const tempo = CONTENT.items.find(i => i.classId === "ranger" && i.gearSetId === "tempo" && i.slot === "gloves" && i.rarity === "epic");
const equipped = ["ashen_king_rend_ranger","unique_greenfields_ranger_lark","hunt_barkbreaker_ranger",tempo.id,"vault_ranger_boots","copper_band_ranger"];
for (const id of [...equipped,"venomstring_mythic","hunt_brambleback_sweep_ranger"]) {
  const item = content.item(id);
  const instance = createInstance(profile,item.id,{isNew:false});
  if (equipped.includes(id)) profile.equipment[item.slot] = instance.id;
}
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width,height] of [[390,844],[320,640],[360,800],[412,915],[740,360]]) {
    const page = await browser.newPage({ viewport:{width,height}, hasTouch:true, isMobile:true, deviceScaleFactor:1.5, reducedMotion:"reduce" });
    page.setDefaultTimeout(12000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const capture = async label => {
      await page.screenshot({path:resolve(out,width+"-"+label+".png"),animations:"disabled"});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    await openFixtureSave(page,site.base,profile,now);
    await page.getByRole("navigation").getByRole("button",{name:"Gear",exact:true}).tap();
    await page.waitForFunction(() => document.querySelector(".equipped-figure .production-portrait img")?.src.startsWith("data:image/"));
    await capture("equipped");
    if (!before) {
      await expect(page.locator(".slot-card .special-mark")).toHaveCount(4);
      await expect(page.locator(".slot-card .set-crest")).toHaveCount(1);
      await expect(page.locator(".slot-card[data-slot=ring] .special-mark")).toHaveCount(0);
    }
    await page.locator(".inventory-entry").tap();
    await page.locator(".inventory-list").waitFor();
    await capture("inventory");
    if (!before) {
      await page.getByRole("searchbox",{name:"Search inventory"}).fill("Wayfarer");
      await expect(page.locator('[data-base-id="vault_ranger_boots"] .inspect-trigger')).toHaveAccessibleDescription(/Briar Vault/);
      await page.getByRole("searchbox",{name:"Search inventory"}).fill("");
      for (const id of ["venomstring_mythic","ashen_king_rend_ranger","hunt_brambleback_sweep_ranger"]) {
        const row = page.locator('[data-base-id="'+id+'"]');
        await expect(row.locator(".special-mark")).toHaveCount(1);
        await expect(row.locator(".special-name")).toHaveCount(1);
      }
    }
    await page.getByRole("button",{name:"Close inventory"}).tap();
    await page.locator(".slot-card[data-slot=weapon]").tap();
    await page.locator(".slot-inventory button").filter({hasText:content.item("venomstring_mythic").name}).first().tap();
    await page.locator(".comparison-art").first().waitFor();
    if (!before) await expect(page.locator(".comparison-art .special-mark")).toHaveCount(2);
    await capture("comparison");
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log("PASS mixed special gear, set and ordinary items", before ? "reference" : "badges", "at five viewports");
} finally {
  await browser.close();
  await site.close();
}
