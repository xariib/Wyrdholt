// node --import tsx tools/visual/companions-check.mjs [local QA dist]
// Observe real Adventure frames in disposable local saves, including reduced motion.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand,
  createProfile, parseSave, PATH_DAY, serializeSave, startGearHistory, startRun,
} from "@emberbound/game-core";
import { content, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const friday=Date.UTC(2027,0,1,16);
const cases=[[320,568,"warrior","emberWolf",true],[390,844,"ranger","frostOwl",false]];
function act(p,action) {
  const input={revision:p.paths?.revision??0,classId:p.character.activeClassId,...action};
  const result=applyCommand(p,content,{type:"town",input},{contentTimeMs:p.clock.lastSettledWallMs});
  assert(result.ok,result.error);
}
function fixture(cls,id) {
  const p=createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",
    masterSeed:71,nowWallMs:friday-120*PATH_DAY});
  p.clock.lastSettledWallMs=friday;
  p.gold=42_000_000;
  setLevel(p,40);
  setMastery(p,cls,25);
  Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:10});
  startGearHistory(p,content);
  p.schema=13;
  p.paths={lastAt:friday,revision:2000,misses:1,waystones:600,wyrdsteel:340,shrine:{},
    progress:{path:{wins:500,dailies:100,tiers:1,best:0,paidDay:Math.floor(friday/PATH_DAY)-1,deeds:[]}}};
  act(p,{action:"buyPet",id});
  act(p,{action:"equipPet",id});
  const run=startRun(p,content,"greenfields","push",0);
  run.phase="fight";
  run.stageIndex=19;
  const saved=parseSave(serializeSave(p,friday));
  assert(saved.ok,saved.reason);
  return p;
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(resolve(process.argv[2]??process.env.EMBERBOUND_QA_DIST??"apps/mobile/dist"));
const out=resolve("tools/smoke/out/companions");
await mkdir(out,{recursive:true});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
    args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  for(const [width,height,cls,id,quiet] of cases){
    const p=fixture(cls,id);
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:quiet?"reduce":"no-preference"});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.clock.install({time:friday-1000});
    await page.clock.pauseAt(friday);
    await openFixtureSave(page,site.base,p,friday);
    const sprite=page.locator(`.trail-companion .trail-sprite[data-companion="${id}"]`);
    await expect(sprite).toBeVisible();
    await expect.poll(async()=>{
      await page.clock.fastForward(30);
      return page.evaluate(()=>{
        const r=window.__emberRenderer;
        return !!r?.actors.get("hero")?.tex.asset&&!!r.actors.get("e0")?.tex.asset;
      });
    }).toBe(true);
    await page.clock.fastForward(200);
    const state=await sprite.evaluate(node=>{
      const style=getComputedStyle(node);
      const rect=node.getBoundingClientRect();
      return {x:rect.x,y:rect.y,w:rect.width,h:rect.height,sheet:style.backgroundImage,anim:style.animationName};
    });
    console.log(id,state);
    assert(state.sheet.includes("art/village/familiars.png"));
    assert.equal(state.anim,quiet?"none":"trail-poses");
    assert.equal(state.w,32);
    assert.equal(state.h,32);
    assert(state.x>=0&&state.y>=0&&state.y+32<height);
    await page.screenshot({path:resolve(out,id+".png")});
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser?.close(); await site.close(); }
