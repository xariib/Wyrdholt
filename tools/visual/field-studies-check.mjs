import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium,expect } from "playwright/test";
import { applyCommand,createProfile,parseSave,CLASS_RESEARCH,RESEARCH } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite,openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/field-studies/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors=[];
try {
  const now=Date.UTC(2027,0,1);
  for(const [width,height,cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]){
    const p=createProfile(content,{name:"Rowan",masterSeed:40,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",nowWallMs:now});
    p.gold=65000;
    Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:1});
    p.stats.fights=20;
    const unlock=applyCommand(p,content,{type:"research",input:{action:"unlock",slot:0,revision:0}},{contentTimeMs:now});
    assert(unlock.ok,unlock.error);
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
      await menu();
      await tap("The Grand Library");
      await tap("Choose project");
      await page.getByLabel("Research category").selectOption("Class");
      const lines=CLASS_RESEARCH[cls];
      await photo("class");
      await tap(new RegExp("^"+RESEARCH[lines[1]].name));
      await expect(page.getByRole("button",{name:/^Locked/})).toBeDisabled();
      await photo("locked");
      await tap("Back");
      await tap(new RegExp("^"+RESEARCH[lines[0]].name));
      await photo("project");
      await tap(/^Start · Slot/);
      await expect(page.getByRole("progressbar",{name:RESEARCH[lines[0]].name})).toBeVisible();
      const before=await read();
      assert.equal(before.library.slots[0].job.id,lines[0]);
      assert.equal(before.schema,20);
      await tap(/^Choose project|^Add project/);
      await page.getByLabel("Research category").selectOption("Economy");
      await tap(/^Village Trade/);
      await expect(page.getByRole("button",{name:/^Queue · Slot/})).toBeEnabled();
      await photo("village-trade");
      await tap("Back");
      await page.getByLabel("Research category").selectOption("Monster");
      await photo("monster");
      await tap(/^Root Anatomy/);
      await expect(page.getByRole("button",{name:/^Queue · Slot/})).toBeEnabled();
      await photo("region");
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Gear"}).tap();
      await tap("Build Lab");
      await tap("Research");
      await page.getByLabel("Research group").selectOption("class");
      await page.getByLabel(RESEARCH[lines[0]].name,{exact:true}).selectOption("2");
      await photo("plan");
      await page.getByLabel("Research group").selectOption("monster");
      await page.getByLabel("Root Anatomy",{exact:true}).selectOption("3");
      await page.getByLabel("Research group").selectOption("general");
      await page.getByLabel("Ward Weaving",{exact:true}).selectOption("3");
      await photo("general");
      console.log("PASS",cls,width);
    } catch (error) {await photo("failure");throw error;}
    finally {await page.close();}
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();await site.close();}
