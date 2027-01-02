// Exercise the real Journal, inventory save and hidden routes on loopback.
// --distinctions follows the cosmetic crest before/after a clear instead of the Build Lab detour.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, challengeCrest, challengeJournal, createProfile, hiddenTrails, JOURNAL_GOLD, parseSave,
  PATH_CURSES, PATH_IDS, PATHS, pathsContentValid, replayPathBattle,
} from "@emberbound/game-core";
import { content, setLevel, setMastery, withLegendaryLadderGear } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/paths/journal-ui/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2027,0,1,16);
const errors = [];
const cases = [[320,568,"warrior","path"],[360,640,"monk","vault"],[390,844,"ranger","forge"],[412,915,"mage","stand"]];
const distinctions = process.argv.includes("--distinctions");

function act(p,action) {
  const input={revision:p.paths?.revision??0,...action};
  const result=applyCommand(p,content,{type:"paths",input},{contentTimeMs:p.clock.lastSettledWallMs});
  assert(result.ok,result.error);
}

// Fast-forward the disposable save using battle outcomes only. Do not write progress counters.
function play(p,stopAtBoss=false) {
  while(p.paths?.active){
    const r=p.paths.active;
    assert(!r.defeated,"Unexpected fixture defeat");
    if(!r.fight){
      const trail=["briar","oak","stream","moss","ford","hearth",r.hidden?"widow":"boar"];
      const choice=r.id==="path"?trail[r.step]:r.hp*2<r.maxHp?"heal":"attack";
      act(p,{action:"choose",choice});
      continue;
    }
    const {at,record,input}=r.fight;
    const battle=replayPathBattle(content,record,input,false);
    if(stopAtBoss && (r.id!=="stand" || r.step===49) && battle.setup.enemies[0].name===hiddenTrails(p,r.id).boss){
      assert(pathsContentValid(p,content,at));
      return at+battle.summary.durationMs;
    }
    p.clock.lastSettledWallMs=at+battle.summary.durationMs;
    act(p,{action:"finish"});
  }
}

async function verifyTrial(page,profile,id,width,out,read) {
  const title={path:"Trail Reading",stand:"Thorn Guard",forge:"Guardian Studies",vault:"Curse Reading"}[id];
  const nav=page.getByRole("navigation",{name:"Game navigation"});
  const visit=name=>nav.getByRole("button",{name,exact:true}).tap();
  const tap=name=>page.getByRole("button",{name,exact:typeof name==="string"}).tap();
  const shot=async label=>{
    await page.waitForTimeout(170);
    await page.screenshot({path:resolve(out,width+"-"+label+".png")});
    assert(await page.locator("main.screen:visible").first().evaluate(e=>e.scrollWidth<=e.clientWidth+1),label);
  };
  await visit("Menu");
  await tap("The Grand Library");
  await tap(/^Unlock · Free/);
  await tap("Choose project");
  await page.getByLabel("Research category").selectOption("Challenge");
  await shot("library");
  await tap(new RegExp("^"+title));
  await tap(/^Start · Slot/);
  await expect(page.getByRole("progressbar",{name:title})).toBeVisible();
  const before=await read();
  assert.equal(before.paths.progress[id].wins,profile.paths.progress[id].wins);
  await visit("Gear");
  await tap("Build Lab");
  const lab=page.getByRole("region",{name:"Build Lab"});
  await lab.getByLabel("Region",{exact:true}).selectOption("path/"+id);
  await lab.getByLabel("Challenge difficulty").selectOption("4");
  if(id==="vault"){
    await expect(lab.getByRole("button",{name:/^Hidden route/})).toBeDisabled();
    for(const name of ["Frailty","Fury","Ironhide","Swarm"]) await tap(new RegExp("^"+name));
  }
  await tap(/^Hidden route/);
  assert.equal(await lab.locator(".event-treasure").evaluate(el=>el.clientWidth),24);
  await shot("trial");
  await tap("Research");
  await page.getByLabel("Research group").selectOption("challenge");
  await page.getByLabel(title,{exact:true}).selectOption("5");
  await shot("study");
  await tap("Done");
  await tap("Compare builds");
  await expect(lab.locator("[data-background=secret_"+id+"] canvas").first()).toBeVisible();
  await shot("practice");
  await tap("Results");
  await tap("Edit plan");
  await tap("100 fights");
  await tap("Compare builds");
  await expect(lab).toHaveAttribute("aria-busy","false",{timeout:30000});
  await expect(lab).toContainText("Preview only");
  await expect(lab).toContainText("Mythic");
  assert.deepEqual(await read(),before);
  await shot("results");
}

async function checkCrests(sheet, profile, id, select, shot, save, cleared = false) {
  const before = await save();
  const tab = name => sheet.getByRole("group",{name:"Journal sections"}).getByRole("button",{name});
  await tab(/^Crests /).tap();
  await expect(sheet.getByRole("button",{name:/^Claim /})).toHaveCount(0);
  for (const key of cleared ? [id] : PATH_IDS) {
    await select(key);
    const crest = challengeCrest(profile,key);
    const grid = sheet.getByRole("group",{name:PATHS[key].name+" distinctions"});
    await expect(grid.getByRole("heading")).toHaveText(crest.name);
    await expect(grid).toContainText("Level "+crest.level+"/7");
    const icon = await grid.locator(".journal-crest").evaluate(async el=>{
      const style=getComputedStyle(el), image=new Image();
      image.src = style.backgroundImage.match(/url\("([^"]+)"\)/)[1];
      await image.decode();
      return [image.naturalWidth,image.naturalHeight,style.backgroundPosition,style.imageRendering];
    });
    assert.deepEqual(icon,[192,96,(-48*crest.level)+"px "+(-48*PATH_IDS.indexOf(key))+"px","pixelated"]);
    const marks = grid.getByRole("button");
    await expect(marks).toHaveCount(7);
    assert(await marks.evaluateAll(items=>items.every(b=> {
      const r=b.getBoundingClientRect();
      return r.width>=44 && r.height>=44 && r.top>=0 && r.bottom<=innerHeight+1 && b.scrollWidth<=b.clientWidth+1;
    })),key+" mark targets");
    for (const [i,mark] of crest.distinctions.entries()) {
      await expect(marks.nth(i)).toHaveAccessibleName(mark.name+", "+mark.current+" of "+mark.target+(mark.earned?", earned":", in progress"));
      await expect(marks.nth(i)).toHaveAttribute("data-earned",String(mark.earned));
    }
    if (key===id) {
      const hidden = crest.distinctions.findIndex(d=>d.hint.includes(hiddenTrails(profile,key).boss));
      assert.equal(crest.distinctions[hidden].earned,cleared);
      await marks.nth(hidden).tap();
      await expect(sheet.locator(".journal-note")).toContainText(crest.distinctions[hidden].hint);
      await expect(sheet.locator(".journal-note")).toContainText("Cosmetic only");
      await expect(sheet.locator(".journal-note")).toBeInViewport({ratio:1});
      await shot(cleared?"crest-earned":"crest");
    }
  }
  await select(id);
  await tab(/^Gold goals/).tap();
  assert.deepEqual(await save(),before,"Crest inspection must not write a claim or save state");
}

function fixture(cls,id) {
  const p=withLegendaryLadderGear(createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:9228,nowWallMs:now}));
  p.gold=100000;
  setLevel(p,40);
  setMastery(p,cls,25);
  Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:10});
  for(const room of id==="forge"?[0,1,2]:[0]){
    act(p,{action:"start",id,room,difficulty:0,curses:id==="vault"?PATH_CURSES.slice(0,3):[]});
    play(p);
  }
  assert(hiddenTrails(p,id).unlocked);
  return p;
}

try {
  for(const [width,height,cls,id] of cases){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(11000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=fixture(cls,id);
    const screen=page.locator(".four-paths");
    const sheet=page.getByRole("dialog",{name:"Challenge Journal"});
    const category=name=>page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name}).tap();
    const open=async()=>{
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:"Challenges"}).tap();
      await category("Paths");
      await expect(screen).toBeVisible();
    };
    const shot=async label=>{
      await page.waitForTimeout(210);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      const view=await sheet.isVisible()?sheet:screen;
      assert(await view.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const tap=name=>screen.getByRole("button",{name}).first().tap();
    const save=async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,p.clock.lastSettledWallMs);
      await open();
      await shot("paths");
      await tap(/^Challenge Journal/);
      const select=key=>sheet.getByRole("button",{name:new RegExp("^"+PATHS[key].name)}).tap();
      await expect(sheet).toBeVisible();
      if(width===320)assert.equal(await sheet.locator(".journal-book>i").evaluate(e=>getComputedStyle(e).animationName),"none");
      for(const path of PATH_IDS){
        await select(path);
        const grid=sheet.locator(".journal-grid button");
        await expect(grid).toHaveCount(12);
        await grid.nth(4).tap();
        await expect(sheet.locator(".journal-note")).toContainText("Clear Mythic");
        await expect(sheet.locator(".journal-note")).toContainText("5 Waystones");
        await grid.nth(7).tap();
        await expect(sheet.locator(".journal-note")).toContainText(challengeJournal(p,path)[7].name);
      }
      await select(id);
      const due=challengeJournal(p,id).filter(g=>g.earned && !g.claimed).length*JOURNAL_GOLD;
      const claim=sheet.getByRole("button",{name:/^Claim /});
      if(distinctions) await checkCrests(sheet,p,id,select,shot,save);
      await expect(claim).toBeInViewport({ratio:1});
      await shot("journal");
      await claim.evaluate(b=>{b.click();b.click();});
      await expect(sheet.getByRole("status")).toContainText("Collected");
      await shot("paid");
      const paid=await save();
      assert.equal(paid.gold,p.gold+due);
      assert.equal(paid.paths.revision,p.paths.revision+1);
      await page.reload();
      await open();
      await tap(PATHS[id].name);
      await tap(/^Challenge Journal/);
      await expect(claim).toHaveCount(0);
      await sheet.getByRole("button",{name:"Back"}).tap();
      await screen.locator(".hidden-trail").tap();
      if(id==="vault"){
        await expect(screen.getByRole("button",{name:/at least 4/})).toBeDisabled();
        for(const label of ["Frailty","Silence","Fury","Ironhide"])await tap(label);
      }
      await expect(screen.getByRole("button",{name:/^Enter hidden route/})).toBeInViewport({ratio:1});
      await shot("route");
      await tap(/^Enter hidden route/);
      await expect(screen.locator("header strong")).toHaveText(hiddenTrails(p,id).name);
      if(id==="path"){
        await expect(screen.locator(".wandering-map").getByRole("img",{name:/^Needle Widow/})).toBeVisible();
        await shot("map");
      }
      const active=await save();
      assert(active.paths.active.hidden);
      const end=play(active,true);
      assert(end);
      await openFixtureSave(page,site.base,active,active.clock.lastSettledWallMs);
      await open();
      const fight=screen.locator("[data-background=secret_"+id+"]");
      await expect(fight.locator("canvas").first()).toBeVisible();
      await page.waitForFunction(key=>window.__emberRenderer?.actors.get("e0")?.variant===key,"secret_"+id);
      await expect(screen).not.toContainText("Retry save");
      await shot("guardian");
      const frame=await fight.boundingBox();
      assert(frame.y+frame.height<=height-56,"Feet below fold");
      await page.clock.setFixedTime(end+50);
      await category("Hunts");
      await category("Paths");
      await expect(screen.locator(".paths-receipt")).toContainText("+100 Gold");
      await shot("clear");
      const won=await save();
      assert.equal(won.paths.progress[id].hidden,true);
      assert.equal(won.paths.receipt.daily,false);
      assert.equal(won.paths.receipt.stones,5);
      assert.equal(won.gold,p.gold+due+100);
      if(distinctions){
        await tap(/^Challenge Journal/);
        assert(challengeCrest(won,id).level>challengeCrest(p,id).level);
        await checkCrests(sheet,won,id,select,shot,save,true);
      }else await verifyTrial(page,won,id,width,out,save);
      console.log(width,cls,id,"passed",due);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
