import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { journeyRate, createProfile, createInstance, startRun } from "@emberbound/game-core";
import { content, setLevel, withLegendaryLadderGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const zone=process.argv[2]??"darkwood";
const defeat=process.argv.includes("--defeat");
const training=process.argv.includes("--training");
const out=resolve(training?"artifacts/training":defeat?"artifacts/resolve":"artifacts/long-road",zone);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const now=Date.UTC(2027,0,2,12);
const errors=[];
try {
  for(const [width,height,cls] of [[320,568,"warrior"],[360,640,"mage"],[390,844,"ranger"],[412,915,"monk"]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=withLegendaryLadderGear(createProfile(content,{name:"Rowan",masterSeed:35,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",nowWallMs:now}));
    setLevel(p,training ? 27 : defeat ? 25 : content.zone(zone).watchfires ? 32 : 25);
    for (const i of content.items.values()) if (i.roadZoneId===zone && i.classId===cls) {
      p.equipment[i.slot]=createInstance(p,i.id,{isNew:false}).id;
    }
    for (const {id} of content.snapshot.zones.filter(z=>!z.hidden && z.order<content.zone(zone).order)) Object.assign(p.adventure.zones[id],{cleared:true,unlocked:true,bestStage:20,completions:1});
    p.adventure.zones[zone].unlocked=true;
    const crossing=content.zone(zone).crossingRewards;
    if(crossing)Object.assign(p.adventure.zones[zone],{cleared:true,bestStage:20,completions:2,milestone:15});
    const run=startRun(p,content,zone,crossing?"farm":"push",0);
    run.stageIndex=19;
    if(content.zone(zone).watchfires) Object.assign(p.adventure.zones[zone],{bestStage:19,milestone:15});
    if(training) {
      run.stageIndex=4;
      p.stats.defeats=9;
      p.stats.fights=36029;
      p.adventure.zones.cinder_spire.completions=1801;
      Object.assign(p.adventure.zones[zone],{bestStage:5,milestone:undefined,resolve:{version:1,stage:5,defeats:9,practice:1800}});
    }
    if(defeat) {
      p.stats.defeats=2;
      p.stats.fights=2;
      Object.assign(p.adventure.zones[zone],{bestStage:20,resolve:{version:1,stage:20,defeats:2,practice:0}});
      await openFixtureSave(page,site.base,p,now,"paused");
      await page.locator("main.screen:visible").first().waitFor({state:"attached"});
      await page.clock.resume();
      const summary=page.locator("summary").filter({hasText:"Resolve 1/5"});
      try {
        await expect(summary).toBeVisible({timeout:20000});
        await page.screenshot({path:resolve(out,width+"-closed.png")});
        await summary.click();
        await expect(page.getByText(/6% enemy damage/)).toBeVisible();
        const dialog=page.getByRole("dialog").filter({has:summary});
        assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      } finally { await page.screenshot({path:resolve(out,width+".png")}); }
      await page.close();
      console.log("PASS defeat",width);
      continue;
    }
    await openFixtureSave(page,site.base,p,now);
    if(!content.zone(zone).watchfires) await expect(page.getByText(/Journey ·/)).toContainText(journeyRate(content.zone(zone),p.character.level,cls)/100+"% stage");

    const guard=content.zone(zone).bossGuardBp?.[cls];
    if(guard && !content.zone(zone).watchfires)await expect(page.getByText("Class guard · −"+guard/100+"%")).toBeVisible();
    if(crossing)await expect(page.getByText(/2\/3 clears/)).toBeVisible();
    await page.locator(".combat-host canvas").first().waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({path:resolve(out,width+".png")});
    assert(await page.locator("main.screen:visible").first().evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    if(content.zone(zone).watchfires) {
      await page.getByRole("button",{name:/Watchfires/}).click({timeout:5000});
      const panel=page.getByRole("dialog",{name:"Watchfires"});
      await expect(panel).toBeVisible();
      if(training){
        await expect(panel.getByText("Ready · Lv 27")).toBeVisible();
        await expect(panel.getByText(/Resolve 5/)).toBeVisible();
        await expect(panel.getByText(/DMG .* HP/).first()).toBeVisible();
        assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      }
      if(guard)await expect(panel.getByText("Class guard · −"+guard/100+"%")).toBeVisible();
      await expect(panel.getByText(/Journey ·/)).toContainText(journeyRate(content.zone(zone),p.character.level,cls)/100+"% stage");
      await page.waitForTimeout(380);
      await page.screenshot({path:resolve(out,width+"-fires.png")});
      await panel.getByRole("button",{name:"Back to Adventure"}).click();
      await expect(panel).toBeHidden();
    }
    await page.close();
    console.log("PASS",width);
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close();await site.close(); }
