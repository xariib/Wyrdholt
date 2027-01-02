import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, createProfile, fieldMissionBoard, parseSave, deriveSeed, crucibleWeekAt, crucibleOffers } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../../tools/fixtures/browser-save.mjs";
assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/event-rewards/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2026,11,29,1,18);
const content = new ContentIndex(CONTENT);
const errors = [];
try {
  for (const [width,height,cls] of [[320,568,"monk"],[390,844,"ranger"],[360,640,"warrior"],[412,915,"mage"]]) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(20000);
    page.on("pageerror", e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const day=Math.floor(now/86400000);
    let seed=1;
    while(!["dust","stones","sparks"].every((key,i)=>deriveSeed(seed,"dailyChest/1/"+day+"/"+key)%100<[50,20,10][i]))seed++;
    const p = createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:seed,nowWallMs:now});
    p.createdAtWallMs -= 86400000;
    p.gold=200;
    p.forgeScrap=7;
    p.stats.victories=8;
    const yesterday = width===320 ? 2 : 0;
    if (yesterday) {
      p.clock.lastSettledWallMs = p.createdAtWallMs;
      const previous = fieldMissionBoard(p,p.createdAtWallMs);
      p.fieldMissions = previous.state;
      for (const o of previous.orders.filter(o=>o.daily)) {
        p.fieldMissions.orders[o.id]=o.target;
        assert(applyCommand(p,content,{type:"claimFieldMission",specials:1,id:o.id},{contentTimeMs:p.createdAtWallMs}).ok);
      }
      p.clock.lastSettledWallMs = now;
    }
    const board=fieldMissionBoard(p,now);
    p.fieldMissions={...board.state};
    const claimed = new Map([[320,2],[360,1],[390,0],[412,5]]).get(width);
    const collect = Math.max(0, 3-claimed);
    for (const [i,o] of board.orders.filter(o=>o.daily).slice(0,5).entries()) {
      p.fieldMissions.orders[o.id]=o.target;
      if (i<claimed) assert(applyCommand(p,content,{type:"claimFieldMission",specials:1,id:o.id},{contentTimeMs:now}).ok);
    }
    if(width!==390) {
      Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:1});
      assert(applyCommand(p,content,{type:"research",input:{action:"unlock",slot:0,revision:0}},{contentTimeMs:now}).ok);
      assert(applyCommand(p,content,{type:"research",input:{action:"start",slot:0,revision:p.library.revision,id:"manuscripts"}},{contentTimeMs:now}).ok);
      const week=crucibleWeekAt(now);
      const choices=Array.from({ length:16 },(_,i)=>["edge","renewal","heart","hunt","roots","feast"].find(k=>crucibleOffers(week,3*(i+1)).includes(k)));
      const result=applyCommand(p,content,{type:"submitCrucible",input:{classId:cls,week,choices}},{contentTimeMs:now});
      assert(result.ok,result.error);
    }
    const dialog=page.getByRole("dialog",{name:"Daily adventures",exact:true});
    const entry=page.getByRole("button",{name:/^Today · Daily adventures/});
    const photo=async name=>{
      await page.waitForTimeout(360);
      await page.screenshot({path:resolve(out,width+"-"+name+".png")});
      const size=await dialog.evaluate(e=>[e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]);
      console.log(width,name,size);
      assert(size[0]>=size[1]-1);
    };
    const save = async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await entry.tap();
      await expect(dialog).toBeVisible();
      const bundle=dialog.locator(".rewards-bundle");
      if (collect) {
        await expect(bundle).toContainText("Also claims "+collect+" order");
        await expect(bundle).toContainText(30*collect+" Gold");
        await expect(bundle).toContainText(10*collect+" pts");
        if (yesterday) await expect(bundle.getByRole("img",{name:"Elder Sparks"})).toBeVisible();
      } else await expect(bundle).toHaveCount(0);
      await photo("ready");
      await dialog.locator(".rewards-event summary").tap();
      await photo("milestones");
      await dialog.locator(".rewards-event summary").tap();
      await dialog.locator(".rewards-chest summary").tap();
      await photo("odds");
      await dialog.locator(".rewards-chest summary").tap();
      const open=dialog.getByRole("button",{name:"Open Daily Chest"});
      await open.evaluate(e=>{e.click();e.click()});
      await expect(open).toHaveCount(0);
      if (collect) await expect(bundle).toContainText("Collected "+collect+" order");
      await expect(dialog.locator(".rewards-receipt span")).toHaveCount(5);
      await page.waitForTimeout(560);
      await photo("receipt");
      const latest=await save();
      assert.equal(latest.gold,p.gold+100+collect*30);
      assert.equal(latest.fieldMissions.totalDailyClaims,yesterday+claimed+collect);
      assert.equal(latest.fieldMissions.weekClaims,yesterday+claimed+collect);
      assert.equal(latest.forgeScrap,p.forgeScrap+2);
      assert.equal(latest.aetherDust,4);
      assert.equal(latest.paths.waystones,2);
      assert.equal(latest.elderSparks,(p.elderSparks??0)+2+(yesterday?2:0));
      await page.reload();
      await entry.tap();
      await expect(dialog.locator(".rewards-receipt span")).toHaveCount(5);
      await expect(open).toHaveCount(0);
      await page.clock.setFixedTime(now+86400000);
      await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
      await expect(dialog.locator(".rewards-chest")).toContainText("0/3 orders");
      await expect(dialog.locator(".rewards-event")).toContainText(yesterday+claimed+collect===5?"50/150 pts":"30/50 pts");
      await page.close();
    }catch(error){console.error(errors);await page.screenshot({path:resolve(out,"error.png")});throw error}
  }
}finally{await browser.close();await site.close()}
