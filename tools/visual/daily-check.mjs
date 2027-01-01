// Dedicated QA preview with disposable local saves.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile, fieldMissionBoard, parseSave } from "@emberbound/game-core";
import { inventorySets } from "../../apps/mobile/src/ui/inventoryModel.ts";
import { deviceKey } from "../../apps/mobile/src/ui/dailyModel.ts";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("artifacts/daily");
await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const now = Date.UTC(2026,11,29,1,18);
const content = new ContentIndex(CONTENT);
const errors = [];
try {
  for (const [width,height,cls] of [[320,568,"monk"],[390,844,"ranger"],[360,640,"warrior"],[412,915,"mage"],[640,360,"monk"]]) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(20000);
    page.on("pageerror", e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p = createProfile(content,{name:"Rowan",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:888,nowWallMs:now});
    p.createdAtWallMs -= 86400000;
    p.gold=200;
    p.forgeScrap=7;
    p.stats.victories=8;
    const tempo=inventorySets(content,cls).find(s=>s.id==="tempo");
    for (const slot of ["weapon","chest","chest"]) {
      createInstance(p,tempo.pieces.find(item=>item.slot===slot).id,{isNew:true});
    }
    const board=fieldMissionBoard(p,now);
    p.fieldMissions={...board.state,weekClaims:2,totalDailyClaims:2};
    const button = name=>page.getByRole("button",{name,exact:true});
    const save = async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    const dialog=page.getByRole("dialog",{name:"Daily adventures",exact:true});
    const entry=page.getByRole("button",{name:/^Today · Daily adventures/});
    const photo=async name=>page.screenshot({path:resolve(out,width+"-"+name+".png")});
    const fit=async()=>{
      const size=await dialog.evaluate(e=>[e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]);
      assert(size[0]>=size[1]-1 && (height<500 || size[2]>=size[3]-1),JSON.stringify(size));
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await entry.waitFor();
      await expect(entry).toBeInViewport({ratio:1});
      await entry.tap();
      await expect(dialog).toBeVisible();
      await photo("Today");
      await fit();
      const missing=dialog.getByLabel("Tempo · 2 of 6 slots · Show missing pieces");
      await missing.tap();
      await expect(dialog).toContainText("Missing · Head, Gloves, Boots, Ring");
      await photo("Missing");
      await missing.tap();
      await expect(button("View new gear in Inventory · 3")).toBeVisible();
      assert.equal((await save()).inventory.instances.filter(i=>i.isNew).length,3);
      const supplies=dialog.getByLabel("Camp supplies order details");
      await supplies.tap();
      await expect(dialog).toContainText("One action counts for both");
      await supplies.tap();
      await button("Goals").tap();
      await photo("Goals");
      await fit();
      await button("Pin Victories").tap();
      await expect(dialog).toContainText("8 / 10");
      const key=deviceKey(p,"goal");
      const pins=()=>page.evaluate(k=>localStorage.getItem(k),key);
      assert.equal(await pins(),"wins/10","Single-pin storage remains compatible");
      for (const name of ["Mastery","Orders claimed"]) {
        await button("Goals").tap();
        await button("Pin "+name).tap();
      }
      const selected=await pins();
      assert.equal(selected.split("|").length,3);
      await expect(dialog.locator(".daily-pins button")).toHaveCount(3);
      await photo("Three");
      await fit();
      await button("Goals").tap();
      await expect(button("Pin Gear designs")).toBeDisabled();
      await expect(button("Pin Zones cleared")).toBeDisabled();
      await photo("Full");
      await button("Today").tap();
      await button("Close daily adventures").tap();
      await page.reload();
      await entry.waitFor();
      await expect(entry).toHaveAccessibleName(/Victories 8\/10.*Mastery.*Orders claimed/);
      await expect(page.locator(".combat-frame canvas").first()).toBeVisible();
      await photo("Pinned");
      await entry.tap();
      await expect(dialog.locator(".daily-pins button")).toHaveCount(3);
      assert.equal(await pins(),selected);
      const before=await save();
      await dialog.getByRole("button",{name:/^Practice against/}).tap();
      await expect(button("Done")).toBeVisible();
      await expect(dialog.locator("canvas").first()).toBeVisible();
      await button("Show result").tap();
      await expect(dialog).toContainText("New best");
      await photo("Practice");
      await page.keyboard.press("Escape");
      await dialog.locator(".daily-hard").tap();
      await button("Show result").tap();
      await expect(dialog).toContainText("Practice only");
      await button("Done").tap();
      await expect(button("Pay 20 Gold")).toBeVisible();
      const after=await save();
      for (const k of ["gold","forgeScrap","stats","fieldMissions","inventory","character","adventure"])
        assert.deepEqual(after[k],before[k],k);
      const twice=locator=>locator.evaluate(el=>{el.click();el.click();});
      await twice(button("Pay 20 Gold"));
      await expect(button("Claim (1)")).toBeVisible();
      assert.equal((await save()).gold,180);
      await twice(button("Claim (1)"));
      await expect(dialog.locator(".daily-pins")).toContainText("Next · 10");
      await dialog.locator(".daily-pins button").last().tap();
      assert.equal(await pins(),selected.replace("orders/3","orders/10"));
      await expect(dialog.getByRole("button",{name:"Open",exact:true})).toBeVisible();
      assert.equal((await save()).gold,210);
      await photo("Chest");
      await fit();
      await twice(dialog.getByRole("button",{name:"Open",exact:true}));
      await expect(dialog).toContainText("3/8");
      const paid=await save();
      assert.equal(paid.gold,290);
      assert.equal(paid.forgeScrap,11);
      await button("Claim").tap();
      await expect(dialog).toContainText("4/8");
      assert.equal((await save()).gold,320);
      await button("Farm / Push").tap();
      await expect(dialog).toBeHidden();
      await expect(page.getByTestId("farm-button")).toBeVisible();
      await entry.tap();
      await button("Inventory").tap();
      await expect(page.getByRole("dialog",{name:"Gear inventory",exact:true})).toBeVisible();
      await page.reload();
      await entry.tap();
      await expect(dialog).toContainText("4/8");
      await expect(dialog.locator(".daily-hard")).toBeVisible();
      await page.clock.setFixedTime(now+86400000);
      await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
      await expect(dialog.locator(".daily-hard")).toHaveCount(0);
      await expect(dialog).not.toContainText("Best ");
      await expect(dialog).toContainText("4/8");
      await button("Goals").tap();
      await button("Unpin Victories").tap();
      assert.equal((await pins()).split("|").length,2);
      await expect(button("Pin Gear designs")).toBeEnabled();
      await button("Unpin Mastery").tap();
      await button("Unpin Orders claimed").tap();
      assert.equal(await pins(),null);
      await page.keyboard.press("Escape");
      await expect(button("Pay 20 Gold")).toHaveCount(1);
      await expect(button("Choose")).toBeVisible();
      await button("View new gear in Inventory · 3").tap();
      await expect(page.getByRole("dialog",{name:"Gear inventory",exact:true})).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      console.log("PASS",width,cls,"goals, practice, shared work, claims, weekly chest, navigation, reload");
    } catch (e) {
      await photo("failure");
      console.error(errors,await page.locator("body").innerText().then(s=>s.slice(-460)));
      throw e;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
