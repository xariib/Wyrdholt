// Real session on disposable local fixtures. Currency is seeded here, never in the app.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import {
  ANCIENT_SETS, ancientPiece, ancientRing, ancientWeapon, applyCommand, awakenedItem, createProfile, findInstance,
  isItemLocked, parseSave, startGearHistory,
} from "@emberbound/game-core";
import { withMythicTempoGear, content, setLevel, setMastery } from "../../packages/game-core/test/helpers.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/paths/ancient-ui/screens");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2027,0,1,16);
const errors = [];

function fixture(cls, almostComplete) {
  const p = createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:71,nowWallMs:now});
  setLevel(p,40);
  setMastery(p,cls,25);
  Object.assign(p.adventure.zones.greenfields,{bestStage:20,cleared:true,completions:10});
  startGearHistory(p,content);
  p.schema=13;
  p.paths={ lastAt:now,revision:2000,misses:1,waystones:4,wyrdsteel:450,shrine:{},
    progress:{forge:{wins:1000,dailies:0,tiers:3,best:0,paidDay:-1,deeds:[]}} };
  if(almostComplete) {
    for(let i=0;i<5;i++){
      const input={action:"random",set:"crimson",classId:cls,revision:p.paths.revision};
      const result=applyCommand(p,content,{type:"ancient",input},{contentTimeMs:now});
      assert(result.ok,result.error);
    }
  }
  return p;
}

try {
  for (const [width,height,cls,set] of [[320,568,"warrior","wayfarer"],[360,640,"monk","thornbound"],
    [390,844,"ranger","molten"],[412,915,"mage","crimson"]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?"reduce":"no-preference"});
    page.setDefaultTimeout(9000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",response=>{if(response.status()>=400 && response.url().includes("/art/"))errors.push(response.url());});
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const last=set==="crimson";
    const p=fixture(cls,last);
    const forge=page.getByRole("dialog",{name:"Forge",exact:true});
    const sheet=page.getByRole("dialog",{name:"Ancient Forge",exact:true});
    const button=name=>sheet.getByRole("button",{name,exact:typeof name==="string"});
    const nav=name=>page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name,exact:true}).tap();
    const shot=async label=>{
      await page.waitForTimeout(210);
      await page.screenshot({path:resolve(out,width+"-"+label+".png")});
      const view=await sheet.isVisible()?sheet:await forge.isVisible()?forge:page.locator(".four-paths");
      assert(await view.evaluate(e=>e.clientWidth>=e.scrollWidth-1),label+" overflow");
    };
    const save=async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    const confirm=async(price,label)=>{
      const before=await save();
      const commit=button(/^Confirm /);
      await expect(commit).toBeVisible();
      if(label)await shot(label);
      await commit.evaluate(e=>{e.click();e.click();});
      await expect(button("Continue")).toBeVisible();
      const after=await save();
      assert.equal(after.paths.wyrdsteel,before.paths.wyrdsteel-price);
      assert.equal(after.paths.revision,before.paths.revision+1);
      if(after.ancient.last)assert(isItemLocked(after,after.ancient.last.id));
      if(label==="tempering"){
        const stats=awakenedItem(content.item(after.ancient.last.baseId)).stats;
        await expect(sheet.locator(".inspect-stats")).toContainText("+"+stats.attack+" Attack");
      }
      if(label)await shot(label+"-receipt");
      await button("Continue").tap();
      return after;
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await nav("Gear");
      await page.getByRole("button",{name:"Forge",exact:true}).tap();
      await shot("bench");
      await forge.getByRole("button",{name:"Ancient Forge"}).tap();
      await expect(sheet).toBeVisible();
      if(width===320)assert.equal(await sheet.locator(".ancient-hearth>i").evaluate(e=>getComputedStyle(e).animationName),"none");
      // Test on a separate hero, including a failed quote, free toggles and reload.
      await button("Mythic").tap();
      await expect(button(/^Unlock /)).toBeDisabled();
      const hero=fixture(cls,false);
      withMythicTempoGear(hero);
      await openFixtureSave(page,site.base,hero,now);
      async function openMythic(){
        await nav("Gear");
        await page.getByRole("button",{name:"Forge",exact:true}).tap();
        await forge.getByRole("button",{name:"Ancient Forge"}).tap();
        await button("Mythic").tap();
        await expect(sheet.locator(".regalia-preview")).toBeVisible();
      }
      await openMythic();
      await expect(sheet.locator(".ancient-orders")).toBeInViewport({ratio:1});
      await shot("mythic");
      await button(/^Unlock /).tap();
      const unlocked=await confirm(40,"regalia");
      assert.equal(unlocked.ancient.regalia[cls],true);
      await button(/^Disable /).tap();
      await expect(button("Continue")).toBeVisible();
      const paused=await save();
      assert.equal(paused.paths.wyrdsteel,unlocked.paths.wyrdsteel);
      assert.equal(paused.ancient.regalia[cls],false);
      await openFixtureSave(page,site.base,paused,now);
      await openMythic();
      await button(/^Enable /).tap();
      await expect(button("Continue")).toBeVisible();
      assert.equal((await save()).ancient.regalia[cls],true);
      await openFixtureSave(page,site.base,p,now);
      await nav("Gear");
      await page.getByRole("button",{name:"Forge",exact:true}).tap();
      await forge.getByRole("button",{name:"Ancient Forge"}).tap();
      for(const id of ANCIENT_SETS){
        await sheet.getByLabel("Set",{exact:true}).selectOption(id);
        await expect(sheet.locator(".ancient-slots button")).toHaveCount(6);
      }
      await sheet.getByLabel("Set",{exact:true}).selectOption(set);
      await expect(sheet.locator(".ancient-orders")).toBeInViewport({ratio:1});
      await shot("sets");
      if(!last){
        await button(/^Head ·/).tap();
        await button(/^Choose /).tap();
        await button("Cancel").tap();
        assert.deepEqual((await save()).paths,p.paths);
        await button(/^Choose /).tap();
        const piece=await confirm(25,"piece");
        assert.equal(piece.ancient.last.baseId,ancientPiece(set,"head",cls));
        await expect(button(/^Choose /)).toBeDisabled();
      }
      await button(last?/^Final piece /:/^Random /).tap();
      await expect(sheet.locator(".ancient-pool li")).toHaveCount(last?1:5);
      const rolled=await confirm(10,"random");
      const paid=rolled.inventory.instances.filter(i=>i.ancientOrder);
      assert.equal(paid.length,last?6:2);
      assert.equal(new Set(paid.map(i=>i.baseId)).size,paid.length);
      if(last)await expect(button(/^Random /)).toBeDisabled();
      await button("Weapon").tap();
      await shot("weapon");
      await button(/^Forge weapon /).tap();
      const weapon=await confirm(60);
      assert.equal(weapon.ancient.last.baseId,ancientWeapon(cls));
      await button("Ring").tap();
      await button(/^Forge ring /).tap();
      const ring=await confirm(80);
      assert.equal(ring.ancient.last.baseId,ancientRing(cls));
      await button("Awaken").tap();
      await sheet.getByLabel("Copy to awaken").selectOption(String(weapon.ancient.last.id));
      await expect(sheet.locator(".ancient-delta")).toContainText("Socket capacity");
      await expect(sheet.locator(".inspect-stats")).toBeHidden();
      await shot("awaken");
      await button(/^Awaken 100/).tap();
      const improved=await confirm(100,"tempering");
      assert.equal(findInstance(improved,weapon.ancient.last.id).awakened,true);
      await button("Aurora").tap();
      await button(/^Unlock Aurora /).tap();
      const glow=await confirm(40,"aurora");
      assert.equal(glow.ancient.aurora,true);
      await button("Disable Aurora").tap();
      await button("Continue").tap();
      const settled=await save();
      assert.equal(settled.ancient.aurora,false);
      assert.equal(settled.paths.wyrdsteel,glow.paths.wyrdsteel);
      await page.reload();
      await nav("Challenges");
      await page.getByRole("group",{name:"Challenge categories"}).getByRole("button",{name:"Paths"}).tap();
      await shot("paths");
      await page.locator(".four-paths").getByRole("button",{name:"Ancient Forge"}).tap();
      await button("Aurora").tap();
      await expect(button("Enable Aurora")).toBeVisible();
      assert.deepEqual((await save()).ancient,settled.ancient);
      await button("Back").tap();
      await expect(sheet).toHaveCount(0);
      await nav("Gear");
      await page.getByRole("button",{name:"Build Lab",exact:true}).tap();
      const lab=page.getByRole("region",{name:"Build Lab"});
      const tap=label=>lab.getByRole("button",{name:label,exact:true}).tap();
      await tap("Gear");
      await lab.getByLabel("Weapon",{exact:true}).selectOption(ancientWeapon(cls));
      const awakened=lab.getByRole("button",{name:"Awaken Weapon",exact:true});
      await expect(awakened).toHaveAttribute("aria-pressed","true");
      await lab.getByLabel("Gear set",{exact:true}).selectOption("molten");
      await tap("Try top tier");
      await expect(awakened).toHaveAttribute("aria-pressed","false");
      await awakened.tap();
      await expect(awakened).toHaveAttribute("aria-pressed","true");
      await page.screenshot({path:resolve(out,width+"-lab.png")});
      await tap("Done");
      await tap("100 fights");
      await tap("Compare builds");
      await expect(lab).toHaveAttribute("aria-busy","false",{timeout:30000});
      await expect(lab).toContainText("Preview only");
      await expect(lab.getByRole("button",{name:"Apply Build"})).toHaveCount(0);
      assert.deepEqual((await save()).ancient,settled.ancient);
      assert.deepEqual((await save()).inventory,settled.inventory);
      console.log(width,cls,"passed",settled.ancient.spent);
    } catch (e) {
      console.log(width,errors,(await page.locator("body").innerText()).slice(-900));
      await page.screenshot({path:resolve(out,"error.png")});
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
