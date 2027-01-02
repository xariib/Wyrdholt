import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { createProfile, PATH_IDS, PATHS, parseSave } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/challenge-guide");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const now = Date.UTC(2027,0,2,16);
const errors = [];
try {
  for (const [width,height,cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]) {
    const p = createProfile(content,{name:"Rowan",masterSeed:22,nowWallMs:now,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage"});
    p.gold = 1234567;
    if (width !== 320) Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:1});
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message));
    page.on("response", r => { if(r.status()>=400 && r.url().includes("/art/")) errors.push(r.url()); });
    await page.route(/^https?:/,r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
    const shot = async label => {
      await page.waitForTimeout(100);
      await page.screenshot({timeout:20000,path:resolve(out,width+"-"+label+".png")});
      assert(await page.locator("main.screen:visible, .sheet:visible, .challenge-sections button, .currency-list summary").evaluateAll(
        items=>items.every(e=>e.scrollWidth<=e.clientWidth+1)),label+" overflow");
    };
    const nav = page.getByRole("navigation",{name:"Game navigation"});
    const category = name => page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name,exact:true}).tap();
    const sheet = page.getByRole("dialog");
    const back = () => sheet.getByRole("button",{name:"Back",exact:true}).tap();
    const read = async () => {
      const save = parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(save.ok,save.reason);
      return save.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await nav.getByRole("button",{name:"Gear"}).tap();
      await expect(page.getByText(/Build Lab/)).toHaveCount(0);
      await nav.getByRole("button",{name:"Challenges"}).tap();
      const before = await read();
      for (const name of ["Paths","Solo boss","Hunts","Rifts","Trials","Seasons","Crucible"]) {
        await category(name);
        await shot(name);
        await page.locator(".challenge-help:visible").tap();
        await expect(sheet).toContainText("How to play");
        await expect(sheet).toContainText("Rewards");
        await shot(name+"-guide");
        await back();
        await category("Wallet");
        await expect(sheet).toHaveAccessibleName("Wallet");
        await expect(sheet.locator("summary")).toHaveCount(8);
        await expect(sheet).toContainText("1,234,567");
        if(name==="Paths") {
          await shot("wallet");
          for (const [i,currency] of ["Gold","Forge Scrap","Rift Shards","Vigil Seals","Waystones","Wyrdsteel","Aether Dust","Elder Sparks"].entries()) {
            const row = sheet.locator("details").nth(i);
            await expect(row.locator("strong")).toHaveText(currency);
            await row.locator("summary").tap();
            await expect(row.locator("p")).toBeVisible();
            await expect(row.locator("p")).toBeInViewport({ratio:0.98});
            if(i===5 || i===7) await shot(currency);
            await row.locator("summary").tap();
          }
        }
        await back();
      }
      await category("Paths");
      if(width!==320) for(const id of PATH_IDS) {
        await page.locator(".path-gate").filter({hasText:PATHS[id].name}).tap();
        await shot(id);
        await page.locator(".challenge-help").tap();
        await expect(sheet).toHaveAccessibleName(PATHS[id].name);
        await back();
        await page.getByRole("button",{name:"All paths"}).tap();
      }
      assert.deepEqual(await read(),before);
      console.log(width,cls,"passed");
    } catch (e) { await page.screenshot({path:resolve(out,width+"-error.png")}); throw e; }
    finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
