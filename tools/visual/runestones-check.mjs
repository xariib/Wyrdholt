// Real Gear, Paths, Encyclopedia and local session on disposable saves only.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, availableRunes, createProfile, findInstance, mapQuest, parseSave, PATH_DAY,
  previewSalvage, replayPathBattle, serializeSave, startGearHistory,
} from "@emberbound/game-core";
import { content, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const now = Date.UTC(2027,0,1,16);
const cases = [[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]];
function apply(p, type, action) {
  const input={revision:p.paths.revision,...(type!=="paths" && {classId:p.character.activeClassId}),...action};
  const cmd=type==="equip"?{type,...action}:{type,input};
  const result=applyCommand(p,content,cmd,{contentTimeMs:p.clock.lastSettledWallMs});
  assert(result.ok,result.error);
}

// Use real route outcomes to earn each Compass target.
function completeSearch(p) {
  assert.equal(mapQuest(p)?.id,"path");
  apply(p,"paths",{action:"start",id:"path",difficulty:0,room:0,curses:[]});
  for(const choice of ["stag","oak","stream","moss","ridge","hearth","wolf"]){
    apply(p,"paths",{action:"choose",choice});
    const f=p.paths.active?.fight;
    if(f){
      p.clock.lastSettledWallMs=f.at+replayPathBattle(content,f.record,f.input,false).summary.durationMs;
      apply(p,"paths",{action:"finish"});
    }
  }
  assert.equal(mapQuest(p)?.ready,true);
}

function fixture(cls) {
  const p=createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",
    masterSeed:71,nowWallMs:now-120*PATH_DAY});
  p.clock.lastSettledWallMs=now;
  p.gold=1_000_000;
  setLevel(p,40);
  setMastery(p,cls,25);
  p.adventure.zones.greenfields.bestStage=3;
  startGearHistory(p,content);
  p.schema=13;
  p.paths={lastAt:now,revision:2000,misses:1,waystones:600,wyrdsteel:340,shrine:{},
    progress:{path:{wins:500,dailies:100,tiers:1,best:0,paidDay:Math.floor(now/PATH_DAY)-1,deeds:[]}}};
  apply(p,"ancient",{action:"weapon"});
  const id=p.ancient.last.id;
  apply(p,"ancient",{action:"awaken",id});
  apply(p,"equip",{slot:"weapon",instanceId:id});
  const save=parseSave(serializeSave(p,now));
  assert(save.ok,save.reason);
  return p;
}

function stock(p) {
  completeSearch(p);
  apply(p,"relic",{action:"claim"});
  for(const target of ["venom","shelter"]){
    apply(p,"relic",{action:"map",target});
    completeSearch(p);
    if(target==="venom")apply(p,"relic",{action:"claim"});
  }
  const save=parseSave(serializeSave(p,p.clock.lastSettledWallMs));
  assert(save.ok,save.reason);
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/paths/lore-ui/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errors=[];
try {
  for(const [width,height,cls] of cases){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(11000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p=fixture(cls);
    const nav=name=>page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name,exact:true}).tap();
    const sheet=page.getByRole("dialog",{name:"Runes and Relics",exact:true});
    const button=name=>sheet.getByRole("button",{name,exact:typeof name==="string"});
    const tap=name=>button(name).tap();
    const gear=async()=>{
      await nav("Gear");
      await page.getByRole("button",{name:"Runes & Relics"}).tap();
      await expect(sheet).toBeVisible();
    };
    const shot=async label=>{
      await page.waitForTimeout(170);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      const view=await sheet.isVisible()?sheet:page.locator("main.screen:visible").first();
      assert(await view.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const save=async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    const buy=async(name,stones,gold=0)=>{
      const before=await save();
      await tap(name);
      const confirm=button("Confirm purchase");
      await expect(confirm).toBeVisible();
      if(gold)await shot("quote");
      await confirm.evaluate(b=>{b.click(); b.click();});
      await expect(button("Runes")).toBeVisible();
      const after=await save();
      assert.equal(after.paths.waystones,before.paths.waystones-stones);
      assert.equal(after.gold,before.gold-gold);
      assert.equal(after.paths.revision,before.paths.revision+1);
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await gear();
      if(width===320)assert.equal(await sheet.locator(".lore-fjord>i").evaluate(e=>getComputedStyle(e).animationName),"none");
      await tap("Relics");
      await tap("Iron Soul");
      await shot("relics");
      await buy(/^Buy relic/,150);
      await tap("Equip Iron Soul");
      await expect(button("Remove relic")).toBeVisible();
      assert.deepEqual((await save()).relics.active,{[cls]:"ironSoul"});
      await tap("Maps");
      await buy(/^Buy Compass/,25);
      await sheet.getByLabel("Compass target").selectOption("thorns");
      await shot("target");
      await buy(/^Buy map/,15,50000);
      await expect(sheet).toContainText("Win The Wandering Path");
      await shot("map");
      await page.reload();
      await nav("Challenges");
      await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Paths"}).tap();
      await expect(page.locator(".four-paths")).toContainText("Treasure Map · Win once");
      await shot("paths");
      const funded=await save();
      stock(funded);
      await openFixtureSave(page,site.base,funded,funded.clock.lastSettledWallMs);
      await nav("Challenges");
      await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Paths"}).tap();
      await page.getByRole("button",{name:"Treasure Maps"}).tap();
      await shot("ready");
      await tap("Collect Runestone");
      await expect(sheet).toContainText("Found Shelter");
      await tap("Runes");
      for(const name of ["Venom","Thorns","Shelter"]){
        await tap(new RegExp("^"+name+", 1 free"));
        await tap("Socket "+name);
        await expect(button("Remove "+name)).toBeVisible();
      }
      await expect(sheet).toContainText("Brier Crown");
      await shot("word");
      const full=await save();
      const id=full.equipment.weapon;
      assert.deepEqual(findInstance(full,id).runes,["venom","thorns","shelter"]);
      assert.equal(previewSalvage(full,content,id).ok,false);
      await tap("Back");
      await nav("Gear");
      await expect(page.locator('.slot-card .gear-sockets[aria-label^="3/3 sockets filled"]')).toBeVisible();
      await shot("gear");
      await page.getByRole("button",{name:"Runes & Relics"}).tap();
      await tap(/^Thorns, 0 free/);
      await tap("Remove Thorns");
      await expect(button("Socket Thorns")).toBeEnabled();
      const changed=await save();
      assert.equal(availableRunes(changed,"thorns"),1);
      assert.deepEqual(findInstance(changed,id).runes,["venom","shelter"]);
      assert.deepEqual(changed.relics.words,["brierCrown"]);
      await page.reload();
      await nav("Menu");
      await page.getByRole("button",{name:/Encyclopedia/}).tap();
      await page.getByRole("button",{name:"Runewords",exact:true}).tap();
      const book=page.getByRole("region",{name:"Runeword discoveries"});
      await expect(book.locator("button")).toHaveCount(12);
      await book.getByRole("button",{name:"Brier Crown, discovered"}).tap();
      await expect(book.locator(".word-key")).toContainText("Thorns");
      await shot("learned");
      await book.getByRole("button",{name:"Woven Oath, clue"}).tap();
      await expect(book).toContainText("Repeat the promise");
      await shot("clue");
      assert.deepEqual((await save()).relics,changed.relics);
      console.log(width,cls,"passed",changed.relics.words);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
