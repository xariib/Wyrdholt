import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { createProfile, startRun } from "@emberbound/game-core";
import { content, setLevel, withLegendaryLadderGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/ashen-road");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const now=Date.UTC(2027,0,2,12);
const errors=[];
try {
  for(const [width,height,cls] of [[320,568,"warrior"],[360,640,"mage"],[390,844,"ranger"],[412,915,"monk"]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=withLegendaryLadderGear(createProfile(content,{name:"Rowan",masterSeed:35,activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",nowWallMs:now}));
    setLevel(p,23);
    for (const id of ["greenfields","darkwood"]) Object.assign(p.adventure.zones[id],{cleared:true,unlocked:true,bestStage:20,completions:1});
    p.adventure.zones.ashen_mountains.unlocked=true;
    const run=startRun(p,content,"ashen_mountains","push",0);
    run.stageIndex=19;
    await openFixtureSave(page,site.base,p,now);
    await expect(page.getByText(/Road bonus/)).toContainText("×3 XP");
    await expect(page.getByText(/Boss \+30%/)).toBeVisible();
    await page.locator(".combat-host canvas").first().waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({path:resolve(out,width+".png")});
    assert(await page.locator("main.screen:visible").first().evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await page.close();
    console.log("PASS",width);
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close();await site.close(); }
