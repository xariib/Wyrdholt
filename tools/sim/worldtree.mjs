// Controlled campaign runs with ordinary gear, no special drops, party buffs or new design required.
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import { playerFor, start } from "../fixtures/veteran.mjs";

const content = new core.ContentIndex(CONTENT);
const id = "worldtree";
const tests = Number(process.argv.slice(2).find(arg => arg !== "--farm") ?? 12);
assert(Number.isInteger(tests) && tests > 0);
const opts = { contentTimeMs:start, recordEvents:true, offline:false };
for (const stage of content.zone(id).stages) {
  const prior = content.zone("hollow_realm").stages[stage.index];
  assert(stage.hpBudget * 100 <= prior.hpBudget * 110 && stage.dpsBudget100 * 100 <= prior.dpsBudget100 * 110);
}

// A weaker character reaches Aldren but loses. All previous stage rewards survive.
{
  const p = playerFor(core,content,"warrior",4001,{level:34,rank:18,rarity:"legendary"});
  for (const zone of ["wisp_fen","cinder_spire","frostveil_peaks","sunken_kingdom","hollow_realm"])
    Object.assign(p.adventure.zones[zone],{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
  p.adventure.zones[id].unlocked = true;
  assert(core.applyCommand(p,content,{type:"startPush",zoneId:id},opts).ok);
  let result, before;
  for (let seconds=0; seconds<3600 && !result; seconds++) {
    if (!before && p.adventure.run?.stageIndex === 19) before = core.cloneProfile(p);
    core.advanceGame(p,content,1000,{...opts,onEvent:e=>{if(e.type==="runEnded") result=e.result;}});
  }
  assert.equal(result?.kind,"defeat");
  assert.equal(result.stage,20);
  assert(before && before.gold > 0 && result.totals.items > 0);
  assert.equal(p.gold,before.gold);
  assert.equal(p.character.xp,before.character.xp);
  assert.deepEqual(p.character.masteryXp,before.character.masteryXp);
  assert.deepEqual(p.inventory,before.inventory);
  assert(!p.adventure.zones[id].cleared);
  assert(core.applyCommand(p,content,{type:"startFarm",zoneId:"hollow_realm"},opts).ok);
  assert.equal(p.adventure.run.mode,"farm");
  console.log("Defeat retained", result.totals, "and permitted safe farming");
}
for (const cls of ["warrior","monk","mage","ranger"]) {
  const victories = [];
  for (let branch = 0; branch < 4; branch++) {
    let clears = 0, reached = 0, total = 0;
    for (let seed = 0; seed < tests; seed++) {
      const p = playerFor(core,content,cls,4001+seed,{level:40,rank:25,rarity:"legendary",branch});
      for (const zone of ["wisp_fen","cinder_spire","frostveil_peaks","sunken_kingdom","hollow_realm"])
        Object.assign(p.adventure.zones[zone], { unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15 });
      p.adventure.zones[id].unlocked = true;
      const result = core.applyCommand(p,content,{ type:"startPush",zoneId:id },opts);
      assert(result.ok,result.error);
      const copy = core.cloneProfile(p);
      const events = [];
      const record = e => { if (e.type === "runEnded") events.push(e.result); };
      let elapsed = 0;
      while (!events.length && elapsed < 3600000) {
        core.advanceGame(p,content,10000,{...opts,onEvent:record});
        elapsed += 10000;
      }
      assert(events.length);
      core.advanceGame(copy,content,elapsed,{...opts,offline:true,recordEvents:false});
      assert.equal(copy.adventure.zones[id].cleared,p.adventure.zones[id].cleared);
      assert.equal(copy.gold,p.gold);
      assert.equal(copy.character.xp,p.character.xp);
      assert.deepEqual(copy.character.masteryXp,p.character.masteryXp);
      assert.deepEqual(copy.inventory,p.inventory);
      reached += p.adventure.zones[id].bestStage;
      if (p.adventure.zones[id].cleared) { clears++; total += elapsed; }
    }
    victories.push(clears);
    console.log(cls,branch,clears+"/"+tests,"mean stage", (reached/tests).toFixed(1), "clear seconds (10s steps)",clears ? Math.round(total/clears/1000) : "-");
  }
  if (victories.some(count => count !== tests)) process.exitCode = 1;
}

// Long settlement is optional so a focused push run stays quick.
if (process.argv.includes("--farm")) {
  for (const cls of ["warrior","ranger","monk","mage"]) {
    const p = playerFor(core,content,cls,4001,{level:40,rank:25,rarity:"legendary"});
    for (const zone of content.snapshot.zones.filter(z=>!z.hidden)) {
      Object.assign(p.adventure.zones[zone.id],{unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
    }
    const day = 86_400_000;
    assert.equal(core.startRun(p,content,id,"farm",0).mode,"farm");
    const result = core.simulateOffline(p,content,day,start);
    const saved = core.parseSave(core.serializeSave(p,start+day));
    assert(saved.ok,saved.reason);
    assert.equal(saved.profile.adventure.zoneId,id);
    assert.equal(saved.profile.gold,p.gold);
    assert(p.adventure.zones[id].completions > 1);
    console.log(cls,p.adventure.zones[id].completions-1,"clears",p.gold,"gold",result.uniqueResults?.length,"rare results");
  }
}
