import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium,expect } from "playwright/test";
import { createProfile,parseSave,RUNEWORDS,RELIC_IDS,RELICS } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite,openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/rune-lab/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors=[];
try {
  const now=Date.UTC(2027,0,1);
  for(const [width,height,cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]){
    const p=createProfile(content,{name:"Rowan",masterSeed:40,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",nowWallMs:now});
    p.character.xp=content.levelTotals[39];
    p.character.level=40;
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(11000);
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const photo=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      assert(await page.locator("main.screen:visible").first().evaluate(e=>e.scrollWidth<=e.clientWidth+1),label);
    };
    const read=async()=>{
      const save=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(save.ok,save.reason);
      return save.profile;
    };
    const tap=name=>page.getByRole("button",{name,exact:typeof name==="string"}).tap();
    const menu=()=>page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Menu"}).tap();
    await openFixtureSave(page,site.base,p,now);
    try {
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Gear"}).tap();
      await tap("Build Lab");
      const lab=page.getByRole("region",{name:"Build Lab"});
      const before=await read();
      await lab.getByRole("button",{name:"Gear",exact:true}).tap();
      const who={warrior:0,monk:1,ranger:2,mage:3}[cls];
      const relic=RELIC_IDS[who*2+1];
      await page.getByLabel("Ancient Relic").selectOption(relic);
      await expect(lab).toContainText(RELICS[relic].effect);
      await lab.getByLabel("Gear set",{exact:true}).selectOption("molten");
      await tap("Try top tier");
      await tap("Awaken Weapon");
      await lab.getByLabel("Weapon sockets").tap();
      for(const row of RUNEWORDS.slice(who*3,who*3+3)){
        await lab.getByLabel("Weapon Runeword").selectOption(row.id);
        await expect(lab).toContainText(row.effect);
      }
      await lab.getByLabel("Weapon sockets").evaluate(el=>el.scrollIntoView({block:"start"}));
      await photo("runes");
      await tap("Done");
      await tap("100 fights");
      await tap("Compare builds");
      await expect(lab).toHaveAttribute("aria-busy","false",{timeout:30000});
      await expect(lab).toContainText("Preview only");
      await expect(lab.getByRole("button",{name:"Apply Build"})).toHaveCount(0);
      assert.deepEqual(await read(),before);
      await photo("results");
      await tap("Edit plan");
      await lab.getByRole("button",{name:"Gear",exact:true}).tap();
      await tap("Awaken Weapon");
      await expect(lab.getByLabel("Weapon sockets")).toContainText("1/1");
      await expect(lab.getByLabel("Weapon Runeword")).toHaveCount(0);
      await lab.getByLabel("Weapon",{exact:true}).selectOption("");
      await expect(lab.getByLabel("Weapon sockets")).toHaveCount(0);
      assert.deepEqual(await read(),before);
      console.log("PASS",cls,width);
    } catch (error) {await photo("failure");throw error;}
    finally {await page.close();}
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();await site.close();}
