import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium,expect } from "playwright/test";
import { applyCommand, beginSpecials, createProfile, fieldMissionBoard, FIRST_FIELD_EVENT, parseSave, settleLibrary } from "@emberbound/game-core";
import { content } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite,openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/codex/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors=[];
try {
  const events=10, now=FIRST_FIELD_EVENT+events*14*86400000+8*3600000;
  const then=now-6*3600000;
  for(const [width,height,cls] of [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]]){
    const p=createProfile(content,{name:"Rowan",masterSeed:40,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",nowWallMs:then});
    p.createdAtWallMs=FIRST_FIELD_EVENT;
    p.adventure.zones.greenfields.bestStage=6;
    p.gold=60000;
    beginSpecials(p,content,then);
    p.special.eventSparks=p.elderSparks=events*24;
    p.special.priorEvents=Array.from({length:events},(_,event)=>({event,points:750}));
    p.fieldMissions={...fieldMissionBoard(p,then).state,totalDailyClaims:75*events};
    const run=(type,input)=>{
      const result=applyCommand(p,content,{type,input},{contentTimeMs:then});
      assert(result.ok,result.error);
    };
    ["worldtree","treasure","starfall"].forEach((id,revision)=>run("elder",{id,revision,action:"unlock"}));
    run("research",{action:"unlock",slot:0,revision:0});
    run("research",{action:"start",slot:0,revision:1,id:"ancientKnowledge"});
    settleLibrary(p,now);
    assert.equal(p.library.levels.ancientKnowledge,1);
    p.clock.lastSettledWallMs=now;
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
      await page.getByLabel("Research category").selectOption("Elder Arms");
      await photo("research");
      await page.getByLabel("Research Arm").selectOption("guardian");
      await tap(/^Living Rampart/);
      await expect(page.getByRole("button",{name:/^Locked/})).toBeDisabled();
      await photo("locked");
      await tap("Back");
      await page.getByLabel("Research Arm").selectOption("starfall");
      await tap(/^Cosmic Echo/);
      await tap(/^Start · Slot/);
      await expect(page.getByRole("progressbar",{name:"Cosmic Echo"})).toBeVisible();
      await photo("started");
      const before=await read();
      assert.equal(before.library.slots[0].job.id,"cosmicEcho");
      assert.equal(before.schema,17);
      await menu();
      await tap("Elder Arms");
      await tap(/^Synergy Codex/);
      const codex=page.getByRole("region",{name:"Synergy Codex"});
      await expect(codex).toContainText("×1.6875 XP");
      const action=await codex.getByRole("button",{name:"Try in Build Lab"}).boundingBox();
      const nav=await page.getByRole("navigation",{name:"Game navigation"}).boundingBox();
      assert(action&&nav&&action.y+action.height<=nav.y);
      await photo("codex");
      const tabs=codex.getByRole("group",{name:"Combination details"});
      for(const button of await tabs.getByRole("button").all()) {
        const rect=await button.boundingBox();
        assert(rect.height>=44 && rect.y+rect.height<=nav.y+1,"Details within one tap, above navigation");
      }
      await tabs.getByRole("button",{name:"How it works"}).tap();
      await expect(codex).toContainText("Rare currencies never multiply");
      await tabs.getByRole("button",{name:/Harvest Stacks/}).tap();
      await expect(codex).not.toContainText("Rare currencies never multiply");
      await tap("Try level 1 in Build Lab");
      await tap("Research");
      await page.getByLabel("Research group").selectOption("worldtree");
      await expect(page.getByLabel("Harvest Stacks",{exact:true})).toHaveValue("1");
      await photo("plan");
      await tap("Done");
      await tap("100 fights");
      await tap("Compare builds");
      const lab=page.getByRole("region",{name:"Build Lab"});
      await expect(lab).toHaveAttribute("aria-busy","false",{timeout:30000});
      await expect(lab.getByRole("button",{name:"Apply Build"})).toHaveCount(0);
      await expect(lab).toContainText("Preview only");
      assert.deepEqual(await read(),before);
      await menu();
      await tap("Elder Arms");
      await tap(/^Synergy Codex/);
      await tap("Clue 2");
      await expect(codex).toContainText("Hunt at Dusk");
      await photo("clue");
      console.log("PASS",cls,width);
    } catch (error) {await photo("failure");throw error;}
    finally {await page.close();}
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();await site.close();}
