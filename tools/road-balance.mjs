import assert from "node:assert/strict";
import * as original from "@emberbound/game-core";
import {CONTENT} from "@emberbound/game-content";
const control=new original.ContentIndex(CONTENT);
const start=Date.UTC(2027,0,2,12);
const zone=process.argv[2]??"moonveil_marsh";
function approach({ cls, branch, level, hp = level - 14 }, seed) {
  const { createProfile, applyCommand, advanceAdventure, FightCache, TALENT_TIER_LEVELS, findInstance } = original;
  const p = createProfile(control, { name: "Scout", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage",
    masterSeed: seed, nowWallMs: start });
  p.character.level = level;
  p.character.xp = 6 * Math.ceil(control.levelTotals[level - 1] / 6);
  p.character.masteryXp[cls] = p.character.xp / 3;
  function send(command) {
    const result = applyCommand(p, control, command, { contentTimeMs: start + p.clock.simulatedMs });
    assert(result.ok, result.error);
  }
  const tree = control.talentTrees.get(cls);
  const branchNodes = tree.branches[branch].nodes.slice(0, TALENT_TIER_LEVELS.filter(l => l <= level).length);
  const stat = (key, n) => tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks.slice(0, n);
  const nodes = [...branchNodes, ...stat("attack", 14), ...stat("hp", hp)];
  send({ type: "setTalents", classId: cls, talentIds: nodes.map(node => node.id) });
  const cache = new FightCache(), equip = [];
  assert(control.snapshot.config.restMs > 1000 && control.snapshot.config.completionRestMs > 1000);
  for (const zoneId of CONTENT.zones.filter(z=>!z.hidden && z.order<=control.zone(zone).order).map(z=>z.id)) {
    send({ type: "startPush", zoneId });
    let end;
    const onEvent = event => {
      if (event.type === "runEnded") end = event.result;
      if (event.type === "fightSettled") for (const id of event.itemIds) {
        const item = findInstance(p, id);
        if (item && (item.provenance?.source === "milestone" || control.item(item.baseId).roadZoneId && control.item(item.baseId).slot==="boots")) equip.push(item);
      }
    };
    while (!end) {
      const run = p.adventure.run;
      assert(p.clock.simulatedMs < 3600000 && p.adventure.activity === "push");
      if (zoneId === zone && run.stageIndex === 19 && !p.uniqueEncounters?.active) {
        assert.equal(run.phase, "rest");
        advanceAdventure(p, control, run.restMs - run.elapsedMs, { offline: false, contentTimeMs: start + p.clock.simulatedMs });
        assert.equal(run.phase, "fight");
        assert.equal(run.elapsedMs, 0);

        return p;
      }
      advanceAdventure(p, control, 1000, { offline: false, contentTimeMs: start + p.clock.simulatedMs, cache, onEvent });
      for (const item of equip) send({ type: "equip", slot: control.item(item.baseId).slot, instanceId: item.id });
      equip.length = 0;
    }
    if (end.kind !== "cleared") return end.stage;
  }
  throw Error("Missing boss checkpoint");
}


const target = control.zone(zone).stages.at(-1).levelPressure.level;
for(const level of (process.argv[3] ? process.argv.slice(3).map(Number) : [target-2,target])) for(const cls of ["warrior","mage","monk","ranger"]){
  const pace=[];
  const stages={}; let reached=0,wins=0,actualLevel=0;
  for(let seed=1;seed<=100;seed++){
    const p=approach({cls,level,branch:(seed-1)%4},seed);
    if(typeof p==="number"){stages[p]=(stages[p]??0)+1;continue;}
    reached++;actualLevel=p.character.level;
    const {summary}=original.prepareFight(p,control,p.adventure.run,{contentTimeMs:start+p.clock.simulatedMs,recordEvents:false});
    if(summary.outcome!=="victory") continue;
    wins++;
    const cache=new original.FightCache();
    let end;
    const finish=()=>{
      end=null;
      for(let ms=0;!end&&ms<1e6;ms+=1000) original.advanceAdventure(p,control,1000,{offline:false,cache,
        contentTimeMs:start+p.clock.simulatedMs,onEvent:e=>{if(e.type==="runEnded")end=e.result}});
      return end?.kind==="cleared";
    };
    if(!finish())continue;
    const before=p.character.xp;
    if(finish()) pace.push(Math.floor((p.character.xp-before)*3600000/end.runElapsedMs));
  }
  console.log(JSON.stringify({zone,cls,level,actualLevel,reached,wins,stages,farms:pace.length,xpHour:pace.sort((a,b)=>a-b)[Math.floor(pace.length/2)]}));
}
