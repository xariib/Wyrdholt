// Real session on disposable saves. Advance through the earlier regions with authoritative fights.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, DELVES, DELVE_IDS, delveTokens, forgottenProgress, parseSave, replayDelve, serializeSave,
  startGearHistory } from "@emberbound/game-core";
import { content, newProfile, setLevel, setMastery, withMythicTempoGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now=Date.UTC(2027,0,1,16);
const cases=[[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]];
function fixture(cls,index) {
  const p=newProfile(227,cls,cls==="mage"?"monk":"mage");
  setLevel(p,40);
  setMastery(p,cls,25);
  withMythicTempoGear(p);
  Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:2});
  for(const id of DELVE_IDS) {
    const {zoneId}=DELVES[id];
    p.adventure.zones[zoneId]={unlocked:true,cleared:true,completions:3,bestStage:20,checkpoint:null};
    if(DELVE_IDS.indexOf(id)>=3){
      const key=content.uniqueRewardPool(zoneId,cls)[0];
      (p.discoveries??={})[key]={copies:1,misses:0};
    }
  }
  const lastResult={tier:1,outcome:"victory",enemyHp100:0,enemyMaxHp100:93000};
  p.ashenKing={version:1,highestClearedTier:1,attemptCount:1,active:null,lastResult};
  p.longTerm={version:1,ladders:{hunt_gloamweaver:{version:1,highestClearedTier:0,attemptCount:1,
    active:null,huntDay:0,huntCompletedDay:0,lastResult:{...lastResult,huntRewardId:1}}}};
  startGearHistory(p,content);
  p.schema=18;
  p.clock.lastSettledWallMs=now;
  p.paths={revision:50,lastAt:now,waystones:5,wyrdsteel:1,misses:3,shrine:{},
    progress:{forge:{wins:3,tiers:1,dailies:1,best:0,paidDay:0,deeds:["room0","room1","room2",cls]}},
    buried:{cleared:[10,0]}};
  for(let i=0;i<=index;i++){
    const id=DELVE_IDS[i], route=i%2;
    for(let n=0;n<(i===index?9:10);n++) {
      act(p,{action:"delve",id,route});
      finish(p);
    }
  }
  const saved=parseSave(serializeSave(p,p.clock.lastSettledWallMs));
  assert(saved.ok,saved.reason);
  return p;
}
function act(p,action) {
  const result=applyCommand(p,content,{type:"paths",input:{...action,revision:p.paths.revision}},
    {contentTimeMs:p.clock.lastSettledWallMs});
  assert(result.ok,result.error);
}
function finish(p) {
  const f=p.paths.buried.fight;
  const battle=replayDelve(content,f.record,f.route,false);
  assert.equal(battle.summary.outcome,"victory",f.id+" "+p.character.activeClassId+" "+f.route+"/"+f.record.encounter.stageIndex);
  p.clock.lastSettledWallMs+=battle.summary.durationMs;
  act(p,{action:"resolveDelve"});
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/paths/forgotten-ui/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errors=[];
try {
  if (process.argv.includes("--bestiary")) {
    for(const [width,height,cls] of cases){
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
      page.setDefaultTimeout(15000);
      page.on("pageerror",e=>errors.push(e.message));
      page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
      await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
      try {
        const p=fixture(cls,7);
        const complete=width!==320;
        if(complete){
          act(p,{action:"delve",id:"first_root",route:1});
          finish(p);
        }
        await openFixtureSave(page,site.base,p,p.clock.lastSettledWallMs);
        const button=name=>page.getByRole("button",{name,exact:true});
        const shelf=page.locator(".bestiary");
        const search=shelf.getByLabel("Search bestiary");
        const region=shelf.getByLabel("Bestiary region",{exact:true});
        const shot=async label=>{
          const shown=page.locator(".forgotten-portrait:visible");
          await shown.evaluateAll(async rows=>Promise.all(rows.flatMap(row=>[...row.querySelectorAll("img")].map(image=>image.decode()))));
          assert(await page.locator("main:visible,.creature-tile:visible,[role=dialog]:visible,.forgotten-notes:visible")
            .evaluateAll(rows=>rows.every(r=>r.clientWidth>=r.scrollWidth-1)),label+" overflow");
          await page.screenshot({path:resolve(out,width+"-records-"+label+".png"),animations:"disabled"});
        };
        await button("Menu").tap();
        await button("Encyclopedia").tap();
        await button("Bestiary").tap();
        const cards=shelf.locator(".creature-tile");
        await expect(cards).toHaveCount(complete?74:73);
        await expect(region.locator("option")).toHaveCount(19);
        await search.fill("The Architect");
        await expect(cards).toHaveCount(complete?1:0);
        await search.fill("");
        await region.selectOption("buried_forge");
        await expect(cards).toHaveCount(4);
        await expect(shelf.locator(".creature-legend")).toContainText("Rooms cleared");
        await shot("buried");
        await shelf.getByText("The Hollow Smith",{exact:true}).tap();
        const sheet=page.getByRole("dialog");
        await expect(sheet).toContainText("Quench");
        await expect(sheet).not.toContainText("Flash fire");
        await expect(sheet.getByRole("button",{name:/^Farm/})).toHaveCount(0);
        await shot("smith");
        await button("Back to Bestiary").tap();
        for(const id of DELVE_IDS) {
          await region.selectOption(id);
          await expect(cards).toHaveCount(id==="first_root"&&!complete?2:3);
          await shot(id);
        }
        await region.selectOption("");
        await search.fill("Silk Road");
        await expect(cards).toHaveCount(3);
        await shelf.getByText("The Sixth Warden",{exact:true}).tap();
        await expect(sheet).toContainText(DELVES.forgotten_watch.routes[0].tell);
        await shot("warden");
        assert.equal(await page.evaluate(()=>window.__ember.back()),true);
        await expect(sheet).toHaveCount(0);
        const saved=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
        assert(saved.ok,saved.reason);
        assert.deepEqual(saved.profile.paths,p.paths);
        console.log("Bestiary",width,cls,complete?"28 records":"boss withheld");
      } finally { await page.close(); }
    }
  } else for(const [index,id] of DELVE_IDS.entries()){
    const [width,height,cls]=cases[(index+1)%4];
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(11000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=fixture(cls,index);
    const screen=page.locator(".four-paths");
    const category=name=>page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name}).tap();
    const open=async()=>{
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Challenges"}).tap();
      await category("Paths");
    };
    const shot=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+id+"-"+label+".png")});
      if(await screen.isVisible())assert(await screen.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const save=async()=>{
      const saved=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(saved.ok,saved.reason);
      return saved.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,p.clock.lastSettledWallMs);
      await open();
      await screen.getByRole("button",{name:/^The Forgotten Paths/}).tap();
      const select=page.getByLabel("Forgotten region");
      await expect(select).toHaveValue(id);
      if(index===0){
        await select.selectOption("first_root");
        await expect(screen).toContainText("Complete either route");
        await expect(screen.getByRole("button",{name:/^Fight /})).toHaveCount(0);
        await select.selectOption(id);
      }
      const route=index%2;
      await screen.locator(".buried-map button").nth(route).tap();
      await expect(screen.locator(".buried-next")).toContainText(DELVES[id].boss);
      await expect(screen.locator(".buried-next .btn")).toBeInViewport({ratio:1});
      await shot("map");
      await screen.getByRole("button",{name:/^Fight 10/}).tap();
      const battle=screen.locator('[data-background="'+id+'"]');
      await expect(battle.locator("canvas").first()).toBeVisible();
      await page.waitForFunction(id=>window.__emberRenderer?.lastFrame?.fight?.setup?.zone?.id===id &&
        window.__emberRenderer.actors.has("e0"),id);
      await page.waitForTimeout(430);
      await shot("boss");
      const frame=await battle.boundingBox();
      assert(frame.y+frame.height<=height-56,"Feet below fold");
      if(index===0){
        await page.reload();
        await open();
        await expect(battle.locator("canvas").first()).toBeVisible();
      }
      const locked=(await save()).paths.buried.fight;
      assert.equal(locked.route,route);
      assert.equal(locked.id,id);
      const fight=replayDelve(content,locked.record,route);
      await page.clock.setFixedTime(locked.at+fight.summary.durationMs+500);
      await category("Hunts");
      await category("Paths");
      await expect(screen.locator(".buried-map")).toBeVisible();
      const won=await save();
      assert.equal(forgottenProgress(won,content,id).cleared[route],10);
      assert.equal(won.paths.wyrdsteel,p.paths.wyrdsteel);
      assert.equal(delveTokens(won).length,index+1);
      await screen.locator(".buried-story summary").tap();
      await screen.locator(".buried-story article").last().scrollIntoViewIfNeeded();
      await shot("story");
      await page.reload();
      await page.getByRole("button",{name:"Visit village"}).tap();
      await expect(page.locator(".village-map .delve-token")).toHaveCount(index+1);
      await shot("village");
      console.log(width,cls,id,"passed");
    } catch (e) {
      console.log(width,id,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
