import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { applyCommand, createInstance, createProfile, forgeLantern, parseSave, replayDelve, replayPathBattle } from "@emberbound/game-core";
import { content, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/paths/buried/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2027,0,1,16);
const errors = [];

// Reach each checkpoint through real commands. No directly injected route or boss wins.
function fixture(cls,route,depth) {
  const p = createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:13,nowWallMs:now});
  setLevel(p,11);
  setMastery(p,cls,7);
  Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:2});
  for (const item of content.snapshot.items.filter(x=>x.classId===cls && x.rarity==="rare" && x.minEncounterLevel<=5)) {
    p.equipment[item.slot] ??= createInstance(p,item.id,{isNew:false}).id;
  }
  let time=now;
  function act(action) {
    const result=applyCommand(p,content,{type:"paths",input:{...action,revision:p.paths?.revision??0}},{contentTimeMs:time});
    assert(result.ok,result.error);
  }
  for (const room of [0,1,2]) {
    act({action:"start",id:"forge",difficulty:0,room,curses:[]});
    const f=p.paths.active.fight;
    time+=replayPathBattle(content,f.record,f.input,false).summary.durationMs;
    act({action:"finish"});
  }
  for (let step=0;step<depth;step++) {
    act({action:"delve",route});
    time+=replayDelve(content,p.paths.buried.fight.record,route,false).summary.durationMs;
    act({action:"resolveDelve"});
  }
  p.clock.lastSettledWallMs=time;
  return {p,time};
}

try {
  for (const [width,height,cls,route] of [[320,568,"warrior",0],[360,640,"monk",1],[390,844,"ranger",0],[412,915,"mage",1]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(12000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const depth=width===390?0:9;
    const {p,time}=fixture(cls,route,depth);
    const screen=page.locator(".four-paths");
    const category=name=>page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name}).tap();
    const open=async()=>{
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Challenges"}).tap();
      await category("Paths");
    };
    const shot=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      if(await screen.isVisible())assert(await screen.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const tap=name=>screen.getByRole("button",{name}).tap();
    const save=async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,time);
      await open();
      await shot("paths");
      await tap(/The Buried Forge/);
      await tap(route===0?/Flooded Sluice/:/Charcoal Rise/);
      await expect(screen.locator(".buried-next .btn")).toBeInViewport({ratio:1});
      await shot("map");
      if(width===320)assert.equal(await page.locator(".buried-smith").evaluate(e=>getComputedStyle(e).animationName),"none");
      await tap(/^Fight /);
      await expect(screen.locator(".path-battle canvas").first()).toBeVisible();
      await page.waitForTimeout(650);
      await shot("battle");
      if(depth===9)await expect(screen).toContainText(route===0?"Quench at half HP.":"Flash fire at half HP.");
      const frame=await screen.locator(".path-battle").boundingBox();
      assert(frame.y+frame.height<=height-56,"Feet below fold");
      if(width===360) {
        await page.reload();
        await open();
        await expect(screen.locator(".path-battle canvas").first()).toBeVisible();
      }
      const locked=(await save()).paths.buried.fight;
      assert.equal(locked.route,route);
      const battle=replayDelve(content,locked.record,route);
      if(width===320 || width===412) {
        const flare=battle.events.find(e=>e.type==="status" && e.status===(route===0?"frost_mantle":"drake_eruption"));
        await page.clock.setFixedTime(time+flare.t+350);
        await category("Hunts");
        await category("Paths");
        await expect(screen.locator(".path-battle canvas").first()).toBeVisible();
        await expect(screen).toContainText(route===0?"Quench":"Flash fire");
        await shot("tell");
      }
      await page.clock.setFixedTime(time+battle.summary.durationMs+500);
      await category("Hunts");
      await category("Paths");
      await expect(screen.locator(".buried-map")).toBeVisible();
      const won=await save();
      assert.equal(won.paths.buried.cleared[route],depth+1);
      assert.equal(forgeLantern(won),depth===9);
      assert.equal(won.paths.wyrdsteel,p.paths.wyrdsteel);
      await shot("reward");
      await screen.locator(".buried-story summary").tap();
      await screen.locator(".buried-story article").last().scrollIntoViewIfNeeded();
      await shot("story");
      await page.reload();
      await page.getByRole("button",{name:"Visit village"}).tap();
      await expect(page.locator(".village-map")).toBeVisible();
      await expect(page.locator(".smith-lantern")).toHaveCount(depth===9?1:0);
      await shot("village");
      if(width===360) {
        await page.getByRole("button",{name:"Tavern"}).tap();
        await page.locator(".tavern-chapters button").first().tap();
        await expect(page.locator(".tavern-task")).toContainText("Hart Lantern");
        await shot("brann");
      }
      if(width===320) {
        await page.getByRole("button",{name:"Beacons"}).tap();
        await page.getByRole("combobox",{name:"Beacon region"}).selectOption("greenfields");
        await expect(page.locator(".beacon-letter")).toContainText("Brann");
        await shot("beacons");
      }
      console.log(width,cls,"passed",won.paths.buried.cleared);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
