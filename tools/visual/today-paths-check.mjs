// Isolated QA site only, with disposable developed characters.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  applyCommand, beginSpecials, createInstance, createProfile, creditLegend, creditSpecial, crucibleOffers,
  crucibleResetAt, fieldMissionBoard, parseSave, PATH_DAY, serializeSave, submitCrucible,
} from "@emberbound/game-core";
import { content, setLevel } from "../../packages/game-core/test/helpers.ts";
import { deviceKey } from "../../apps/mobile/src/ui/dailyModel.ts";
import { inventorySets } from "../../apps/mobile/src/ui/inventoryModel.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

const week=2974, now=crucibleResetAt(week)-3600000;
const cases=[[320,568,"warrior"],[360,640,"monk"],[390,844,"ranger"],[412,915,"mage"]];
function fixture(cls) {
  const started=now-120000;
  const p=createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",
    masterSeed:888,nowWallMs:started});
  p.createdAtWallMs-=200*PATH_DAY;
  setLevel(p,32);
  p.stats.victories=1206;
  p.gold=766000;
  for (const zone of ["greenfields","darkwood","ashen_mountains","wisp_fen"]) {
    p.adventure.zones[zone]={unlocked:true,cleared:true,completions:10,bestStage:20,checkpoint:null};
  }
  const set=inventorySets(content,cls).find(s=>s.id==="tempo");
  for(const slot of ["weapon","chest"]) createInstance(p,set.pieces.find(item=>item.slot===slot).id,{isNew:true});
  beginSpecials(p,content,started);
  const board=fieldMissionBoard(p,started);
  p.fieldMissions={...board.state,weekClaims:3,totalDailyClaims:83};
  for(const order of board.orders.filter(o=>o.daily).slice(0,3)) {
    p.fieldMissions.orders[order.id]=-1;
    creditSpecial(p,content,started,"order");
  }
  p.paths.revision=1200;
  p.paths.waystones=1900;
  p.paths.wyrdsteel=72;
  p.paths.progress.path={wins:320,tiers:5,dailies:190,paidDay:Math.floor(now/PATH_DAY),best:0,deeds:[]};
  p.paths.receipt={id:"path",first:false,daily:true,wave:0,mastery:0,stones:9,dust:2,steel:1};
  const research=input=>{
    const result=applyCommand(p,content,{type:"research",input:{...input,revision:p.library?.revision??0}},{contentTimeMs:started});
    assert(result.ok,result.error);
  };
  for (const [slot,id] of ["speed","cost","weapon","mastery","haste"].entries()) {
    research({action:"unlock",slot});
    research({action:"start",slot,id});
  }
  research({action:"pause",slot:2});
  p.clock.simulatedMs=14*3600000;
  creditLegend(p,content,p.clock.simulatedMs);
  const policy=["roots","hunt","edge","feast","heart","renewal"];
  const choices=Array.from({length:8},(_,i)=>policy.find(id=>crucibleOffers(week,3*(i+1)).includes(id)));
  assert.equal(submitCrucible(p,content,{week,classId:"ranger",choices},started),undefined);
  assert.equal(p.crucible.score.completed,24);
  const valid=parseSave(serializeSave(p,started));
  assert(valid.ok,valid.reason);
  return p;
}

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site=await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out=resolve("artifacts/paths/compact-ui/screens");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errors=[];
try {
  for (const [width,height,cls] of cases) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(12000);
    page.on("pageerror",error=>errors.push(error.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const entry=page.getByRole("button",{name:/^Today · Daily adventures/});
    const nav=page.getByRole("navigation",{name:"Game navigation"});
    const dialog=page.getByRole("dialog",{name:"Daily adventures"});
    const tabs=page.getByRole("group",{name:"Challenge categories"});
    const photo=async (label,root)=>{
      await page.waitForTimeout(240);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      assert(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label+" overflow");
    };
    const button=(root,name)=>root.getByRole("button",{name,exact:typeof name==="string"});
    try {
      const p=fixture(cls);
      await page.addInitScript(key=>localStorage.setItem(key,"wins/10000|zones/6|orders/100"),deviceKey(p,"goal"));
      await openFixtureSave(page,site.base,p,now);
      await expect(entry).toHaveAccessibleName(/2 rewards ready/);
      await entry.tap();
      await expect(dialog.locator(".today-research progress")).toHaveCount(5);
      await expect(dialog.locator(".daily-pins button")).toHaveCount(3);
      await photo("today",dialog);
      await expect(dialog.locator(".daily-chest")).toBeInViewport({ratio:1});
      await expect(dialog.locator(".daily-activities")).toBeInViewport({ratio:1});
      await button(dialog,"Open Daily Chest").tap();
      await expect(dialog.locator(".rewards-receipt")).toBeVisible();
      await button(dialog,"Close daily adventures").tap();
      await expect(entry).toHaveAccessibleName(/1 rewards? ready/);
      await entry.tap();
      await button(dialog,/^Daily Path rewards · 1 of 4/).tap();
      await expect(button(tabs,"Paths")).toHaveAttribute("aria-pressed","true");
      await photo("paths",tabs);
      for(const b of await tabs.getByRole("button").all()) {
        const [width,height,fits]=await b.evaluate(el=>[el.clientWidth,el.clientHeight,el.scrollWidth<=el.clientWidth+1]);
        assert(width>=44 && height>=43 && fits,"Insufficient target or clipped text on "+await b.innerText());
      }
      await button(nav,"Adventure").tap();
      await entry.tap();
      await button(dialog,/^The Crucible · Best wave 24/).tap();
      await expect(button(tabs,"Crucible")).toHaveAttribute("aria-pressed","true");
      await photo("crucible",tabs);
      await button(nav,"Adventure").tap();
      await entry.tap();
      await dialog.locator(".daily-practice").scrollIntoViewIfNeeded();
      await photo("duel",dialog);
      await button(dialog,/^Grand Library/).tap();
      await expect(page.getByRole("region",{name:"The Grand Library"})).toBeVisible();
      console.log("PASS",width,cls);
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await site.close();
}
