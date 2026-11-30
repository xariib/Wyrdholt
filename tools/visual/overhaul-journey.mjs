import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { chromium, expect } from 'playwright/test';
import { CONTENT } from '@emberbound/game-content';
import { ContentIndex, createProfile, createInstance, serializeSave, startRun, setItemLock, parseSave } from '@emberbound/game-core';
const out=resolve('artifacts/overhaul-phone');mkdirSync(out,{recursive:true});
const content=new ContentIndex(CONTENT);
const server=await createServer({root:resolve('apps/mobile'),logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();const base='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={};let page;
async function seed(page,profile){
      await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Disposable fixture</title>' }));
      await page.goto(`${base}/fixture`);
      await page.evaluate(async raw => {
        const db = await new Promise((ok, fail) => {
          const r = indexedDB.open('Disc', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('FileStorage', { keyPath: 'path' }).createIndex('by_folder', 'folder');
          r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
        });
        await new Promise((ok, fail) => {
          const tx = db.transaction('FileStorage', 'readwrite');
          tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves', type: 'file', content: raw, size: raw.length, ctime: 1, mtime: 1 });
          tx.oncomplete = ok; tx.onerror = () => fail(tx.error);
        });
        db.close();
      }, serializeSave(profile, profile.clock.lastSettledWallMs));
      await page.goto(base);

}
const saved=async()=>{const result=parseSave(await page.evaluate(()=>window.__ember.exportSave()));assert(result.ok,result.reason);return result.profile;};
const button=name=>page.getByRole('button',{name,exact:typeof name==='string'});
const tap=async name=>{console.log('Tap',name);await button(name).tap({timeout:8000});};
async function freshPage(){const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page=await c.newPage();page.on('pageerror',e=>console.error(e));return page;}
function fixture(scarce){
 const now=Date.now();
 const p=createProfile(content,{name:'Journey',activeClassId:'monk',alternateClassId:'mage',masterSeed:71,nowWallMs:now-(scarce?0:8*3600000)});
 p.character.level=30;p.character.xp=content.levelTotals[29];p.character.masteryXp.monk=content.masteryTotals('mastery_monk')[19];
 Object.assign(p.adventure.zones.greenfields,{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
 p.adventure.zones.darkwood.unlocked=true;
 const items=CONTENT.items.filter(i=>i.classId==='monk'&&!i.promotionBase&&!i.huntId&&!i.signature);
 const add=(id,n=1)=>Array.from({length:n},()=>createInstance(p,id,{isNew:true}).id);
 for(const slot of ['weapon','head','chest','gloves','boots','ring'])p.equipment[slot]=add(items.find(i=>i.slot===slot&&i.rarity==='legendary').id)[0];
 const common=items.find(i=>i.slot==='weapon'&&i.rarity==='common').id;
 const commons=add(common,27);setItemLock(p,commons[0],true);p.savedLoadouts={monk:{weapon:commons[1]}};
 add(items.find(i=>i.slot==='head'&&i.rarity==='common').id,3);
 add(items.find(i=>i.slot==='boots'&&i.rarity==='epic').id,110);
 add('hunt_brambleback_rend_monk');add('hunt_brambleback_sweep_monk');
 if(scarce){for(const z of ['darkwood','ashen_mountains'])Object.assign(p.adventure.zones[z],{cleared:true,unlocked:true,milestone:15,bestStage:20,completions:1});add(items.find(i=>i.rarity==='legendary'&&i.slot==='weapon').id,4);p.gold=50000;}
 else {p.gold=5000;startRun(p,content,'greenfields','farm',0);}
 return p;
}
try{
 await freshPage();await page.goto(base);await expect(page.getByRole('button').first()).toBeVisible({timeout:20000});report.fresh=await page.locator('body').innerText();await page.screenshot({path:resolve(out,'fresh.png')});await tap('Begin in Greenfields');await expect(button('Gear')).toBeVisible();assert.equal((await saved()).character.level,1);await page.context().close();
 await freshPage();const p=fixture(false);const locked=p.itemLocks.lockedInstanceIds[0];await seed(page,p);
 const cont=button('Continue');await expect(cont).toBeVisible({timeout:60000});
 await page.screenshot({path:resolve(out,'return.png')});report.return=await cont.locator('..').innerText();
 await tap('Continue');await tap('Gear');await tap('Forge');
 await page.getByLabel('Target rarity').selectOption('rare');await tap('Forge Up To Rare');
 report.forge=await page.getByRole('dialog').innerText();await tap('Confirm batch');await expect(page.getByText(/fusions saved/)).toBeVisible();
 await tap('Close Forge');await tap(/^Inventory(?: ·|$)/);
 const before=await saved();await tap(/Salvage All Matching/);report.salvage=await page.getByRole('dialog').innerText();await tap(/^Confirm salvage /);
 await expect(page.getByText(/Forge Scrap and saved/)).toBeVisible();const clean=await saved();assert(clean.forgeScrap>0);assert(clean.inventory.instances.some(i=>i.id===p.savedLoadouts.monk.weapon));assert(clean.inventory.instances.some(i=>i.id===locked));assert(clean.inventory.instances.length<before.inventory.instances.length);
 assert(clean.inventory.instances.some(i=>i.baseId==='hunt_brambleback_rend_monk'));
 const variant=content.item('hunt_brambleback_sweep_monk');await page.getByRole('searchbox').fill(variant.name);await tap('Compare '+variant.name);await tap('Equip '+variant.name);
 if(await button('Close equipment').isVisible())await tap('Close equipment');
 if(await button('Close inventory').isVisible())await tap('Close inventory');
 await tap('Character');await tap('Monk skill tree');await tap('Stat tree');await tap('Upgrade Health');await tap('Commit allocation');await tap('Close skill tree');await tap('Adventure');
 await tap('Change Zone');await page.locator('[data-zone="darkwood"]').getByRole('button',{name:'Push',exact:true}).tap();
 await page.waitForFunction(()=>JSON.parse(JSON.parse(window.__ember.exportSave()).payload).adventure.zones.darkwood.milestone>=5,null,{timeout:120000});
 const earned=await saved();await page.screenshot({path:resolve(out,'elite.png')});await page.reload();
 await page.waitForFunction(()=>window.__ember?.exportSave());const loaded=await saved();
 assert(loaded.adventure.zones.darkwood.milestone>=5);assert(loaded.character.talents.monk.includes('monk_stat_health_1'));
 assert.equal(loaded.inventory.instances.find(i=>i.id===loaded.equipment.weapon).baseId,variant.id);assert.equal(loaded.forgeScrap,clean.forgeScrap);
 report.progressed={inventoryBefore:before.inventory.instances.length,inventoryAfter:clean.inventory.instances.length,scrap:clean.forgeScrap,retained:variant.name,elite:earned.adventure.zones.darkwood.milestone,forgeTaps:3,salvageTaps:2};
 await page.context().close();await freshPage();const late=fixture(true);await seed(page,late);await tap('Gear');await tap('Forge');await page.getByLabel('Target rarity').selectOption('mythic');await tap('Forge Up To Mythic');await page.screenshot({path:resolve(out,'scarce.png')});await tap('Confirm batch');await expect(page.getByText(/fusions saved/)).toBeVisible();const after=await saved();assert.equal(after.gold,0);assert(after.inventory.instances.some(i=>content.item(i.baseId).rarity==='mythic'));report.scarce={spent:50000,receipt:after.forge.lastReceipt.outputBaseId};
 await page.context().close();await freshPage();
 const old=new ContentIndex(CONTENT.previousCatalog), oldClock=Date.now()-8*3600000;
 const legacy=createProfile(old,{name:'Veteran',activeClassId:'monk',alternateClassId:'mage',masterSeed:71,nowWallMs:oldClock});
 legacy.character.level=30;legacy.character.xp=old.levelTotals[29];legacy.character.masteryXp.monk=old.masteryTotals('mastery_monk')[19];
 startRun(legacy,old,'greenfields','push',0);await seed(page,legacy);
 await expect(button('Continue')).toBeVisible({timeout:60000});
 const awarded=await saved();assert.equal(awarded.adventure.zones.greenfields.milestone,15);assert.equal(awarded.contentVersion,CONTENT.contentVersion);
 const delivered=awarded.inventory.instances.map(i=>i.id);await page.reload();await expect(button('Adventure')).toBeVisible({timeout:60000});
 if(await button('Continue').isVisible())await tap('Continue');await tap('Adventure');
 const reopened=await saved();assert.equal(reopened.adventure.zones.greenfields.milestone,15);
 assert(delivered.every(id=>reopened.inventory.instances.some(i=>i.id===id)));
 assert(reopened.inventory.nextInstanceId-awarded.inventory.nextInstanceId<3);
 report.migration={from:old.snapshot.contentVersion,to:reopened.contentVersion,earnedThrough:15,deliveredCopies:delivered.length,reopenedBeforeDismissal:true};
 console.log('PASS',report.progressed,report.scarce,report.migration);
}catch(error){if(page && !page.isClosed()){console.log((await page.locator('body').innerText()).slice(0,3200));await page.screenshot({path:resolve(out,'failure.png')});}throw error;}
finally{writeFileSync(resolve(out,'results.json'),JSON.stringify(report,null,2));await browser.close();await server.close();}
