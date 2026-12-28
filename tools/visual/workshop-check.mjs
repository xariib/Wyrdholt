// Dedicated loopback QA build and disposable saves only.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, createInstance, parseSave, isItemLocked } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const out = resolve("tools/smoke/out/workshop");
await mkdir(out,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const now = Date.UTC(2026,11,28), content = new ContentIndex(CONTENT);
const errors = [];
try {
  for (const [width,height,cls] of [[320,568,"monk"],[360,640,"ranger"],[390,844,"warrior"],[412,915,"mage"]]) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(10000);
    page.on("pageerror", e=>errors.push(e.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
    const p = createProfile(content,{name:"Briar",activeClassId:cls,alternateClassId:cls==="mage"?"monk":"mage",masterSeed:888,nowWallMs:now});
    p.gold=200;
    p.forgeScrap=7;
    Object.assign(p.adventure.zones.greenfields,{cleared:true,completions:1,bestStage:20,milestone:15});
    const material=content.hunts.get("hunt_brambleback").rewards[cls], output="tempo_ember_seal_"+cls;
    for(let i=0;i<2;i++)createInstance(p,material,{isNew:false});
    const button = name=>page.getByRole("button",{name,exact:true});
    const save = async()=>{
      const parsed=parseSave(await page.evaluate(()=>window.__ember.exportSave()));
      assert(parsed.ok,parsed.reason);
      return parsed.profile;
    };
    try {
      await openFixtureSave(page,site.base,p,now);
      await page.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:/^Gear/}).tap();
      await button("Forge").tap();
      await expect(button("Recipes")).toBeInViewport({ratio:1});
      await button("Close Forge").tap();
      await page.context().setOffline(true);
      await button("Forge").tap();
      await button("Recipes").tap();
      const panel=page.getByRole("dialog",{name:"Brambleback recipe"});
      await expect(panel).toContainText("Briar Tempo Band");
      await page.screenshot({path:resolve(out,width+"-recipe.png")});
      const before=await save();
      await panel.getByRole("combobox").selectOption("1");
      await button("Review recipe").tap();
      await expect(panel).toContainText("Spend #1 · Keep #2");
      await button("Back").tap();
      assert.deepEqual(await save(),before);
      await button("Review recipe").tap();
      await page.screenshot({path:resolve(out,width+"-pay.png")});
      await expect(button("Craft and lock")).toBeInViewport({ratio:1});
      assert(await panel.evaluate(el=>el.clientWidth>=el.scrollWidth-1));
      await button("Craft and lock").evaluate(b=>{b.click();b.click()});
      await expect(button("Compare copy #3")).toBeVisible();
      await button("Compare copy #3").tap();
      await expect(panel).toHaveCount(0);
      await page.context().setOffline(false);
      await page.reload();
      await button("Menu").waitFor();
      const after=await save();
      assert.deepEqual(after.inventory.instances.map(i=>[i.id,i.baseId]),[[2,material],[3,output]]);
      assert.deepEqual(after.gearHistory,[material,output].sort());
      assert(isItemLocked(after,3));
      assert.equal(after.gold,120);
      assert.equal(after.forgeScrap,4);
      const legendary = slot=>CONTENT.items.find(i=>i.classId===cls && i.rarity==="legendary" && i.slot===slot &&
        !i.promotionBase && !i.gearSetId && !i.uniqueEncounterId && !i.huntId && !i.signature);
      const chest=legendary("chest"), weapon=legendary("weapon");
      const q=structuredClone(p);
      const style=content.uniqueRewardPool("darkwood",cls).map(id=>content.item(id)).find(i=>i.slot==="chest");
      q.discoveries={[style.id]:{copies:1,misses:0}};
      q.character.level=40;
      q.character.xp=content.levelTotals[39];
      q.character.masteryXp[cls]=content.masteryTotals(content.classDef(cls).masteryTrackId)[19];
      for (const piece of [chest,chest,weapon]) {
        q.equipment[piece.slot]=createInstance(q,piece.id,{isNew:false}).id;
      }
      q.savedLoadouts={[cls]:{...q.equipment}};
      const fitting=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
      fitting.setDefaultTimeout(7500);
      fitting.on("pageerror",err=>errors.push(err.message));
      try {
        await fitting.route(/^https?:/,r=>new URL(r.request().url()).origin===site.base?r.continue():r.abort());
        await openFixtureSave(fitting,site.base,q,now);
        const tap=name=>fitting.getByRole("button",{name,exact:typeof name==="string"}).tap();
        await fitting.getByRole("navigation",{name:"Game navigation"}).getByRole("button",{name:/^Gear/}).tap();
        await tap(/^Inventory ·/);
        await tap("Manage copies of "+chest.name);
        await tap("Modify copy #3");
        await tap(/^Ember/);
        await tap("Apply to copy #3");
        await expect(fitting.getByRole("checkbox",{name:"Select for salvage copy #3"})).toBeDisabled();
        await tap("Modify copy #4");
        await tap(/^Oak/);
        await tap(/^Quickened/);
        const mod=fitting.getByRole("dialog",{name:"Modify gear"});
        await expect(mod).toContainText("1 saved build uses this copy");
        await fitting.screenshot({path:resolve(out,width+"-runes.png")});
        await expect(mod.getByRole("button",{name:"Apply to copy #4"})).toBeInViewport({ratio:1});
        await tap("Apply to copy #4");
        await tap("Back to inventory list");
        await tap("Manage copies of "+weapon.name);
        await tap("Modify copy #5");
        await tap(/^Vitality/);
        await tap("Apply to copy #5");
        await expect(mod).toHaveCount(0);
        await fitting.reload();
        await fitting.getByRole("button",{name:"Menu",exact:true}).waitFor();
        const restored=parseSave(await fitting.evaluate(()=>window.__ember.exportSave()));
        assert(restored.ok);
        assert.deepEqual(restored.profile.inventory.instances.slice(-3).map(i=>i.tempering),["ember","legend_oak","vitality"]);
        assert.equal(restored.profile.savedLoadouts[cls].chest,4);
        const statsBefore=restored.profile.inventory;
        const openLook=async()=>{
          await tap("Menu");
          await tap("Encyclopedia");
          await fitting.getByRole("group",{name:"Encyclopedia categories"}).getByRole("button",{name:"Gear",exact:true}).tap();
          const book=fitting.locator(".gear-book");
          await book.getByLabel("Collection status").selectOption("past");
          await book.getByRole("searchbox").fill(style.name);
          await book.locator(".book-card").tap();
          await tap("Try on");
        };
        await openLook();
        await expect(fitting.getByRole("button",{name:"Use this look"})).toBeInViewport({ratio:1});
        await tap("Use this look");
        await fitting.getByText("Look saved.",{exact:true}).waitFor();
        await fitting.screenshot({path:resolve(out,width+"-appearance.png")});
        await fitting.reload();
        await openLook();
        const styled=parseSave(await fitting.evaluate(()=>window.__ember.exportSave()));
        assert(styled.ok);
        assert.equal(styled.profile.outfits[cls].chest,style.id);
        assert(!styled.profile.inventory.instances.some(i=>i.baseId===style.id));
        assert.deepEqual(styled.profile.inventory,statsBefore);
        await tap("Equipment");
        await expect(fitting.getByRole("button",{name:"Equipment",exact:true})).toHaveAttribute("aria-pressed","true");
        await tap("Restore equipment look");
        await fitting.getByText("Equipment look restored.",{exact:true}).waitFor();
        const reset=parseSave(await fitting.evaluate(()=>window.__ember.exportSave()));
        assert(reset.ok);
        assert(!reset.profile.outfits);
        assert.deepEqual(reset.profile.inventory,statsBefore);
      } catch(e) { await fitting.screenshot({path:resolve(out,width+"-modify-error.png")});throw e; }
      finally {await fitting.close();}
      console.log("PASS",cls,width,"cancel, exact IDs, double tap, locked reward, runes, enchant, power, appearance and restore");
    } catch(e) { await page.screenshot({path:resolve(out,width+"-error.png")});throw e; }
    finally {await page.close();}
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); await site.close(); }
