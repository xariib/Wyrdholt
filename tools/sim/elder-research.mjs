// node --import tsx tools/sim/elder-research.mjs
// A paired class stress test, not a projection of actual player inventory.
import { strict as assert } from "node:assert";
import { runBuildLab, ELDER_IDS, ELDER_PROJECTS, createLibrary, researchQuote } from "@emberbound/game-core";
import { content,newProfile,setLevel,setMastery,withLegendaryLadderGear } from "../../packages/game-core/test/helpers.ts";

const projects=Object.keys(ELDER_PROJECTS);
const library=createLibrary(0);
const freeAt=Array(5).fill(0);
let gold=0;
const completions=[];
for (const project of projects) {
  const slot=freeAt.indexOf(Math.min(...freeAt));
  for(let i=0;i<ELDER_PROJECTS[project].maxLevel;i++) {
    const {durationMs,gold:cost}=researchQuote(library,project);
    gold+=cost;
    freeAt[slot]+=durationMs;
    completions.push(freeAt[slot]);
    library.levels[project]=i+1;
  }
}
const day=86400000;
console.log({gold,slotDays:freeAt.reduce((a,b)=>a+b)/day,daysWithFiveSlots:Math.max(...freeAt)/day});
console.table([1,7,30,90,180,365,730,1825].map(days=>({days,levels:completions.filter(ms=>ms<=days*day).length})));

const rows=[];
for(const gear of ["full","weapon, chest and head"]) {
  for(const cls of ["monk","warrior","ranger","mage"]){
    const p=withLegendaryLadderGear(newProfile(123,cls,cls==="mage"?"warrior":"mage"));
    if(gear!=="full") for(const slot of ["ring","boots","gloves"]) delete p.equipment[slot];
    setMastery(p,cls,25);
    setLevel(p,40);
    p.elder={revision:10,order:[...ELDER_IDS],owned:Object.fromEntries(ELDER_IDS.map(id=>[id,
      {enabled:true,startMs:0,power:0,secondary:0,cooldown:0}]))};
    for(const level of [0,1,5]){
      let wins=0,dps100=0,ms=0;
      const research=Object.fromEntries(projects.map(id=>[id,level]));
      for(let seed=1;seed<=100;seed++){
        p.clock.simulatedMs=seed*117817;
        const before=JSON.stringify(p);
        const sim=runBuildLab(p,content,{mode:"fight",zoneId:"worldtree",stageIndex:19,
          atMs:p.clock.simulatedMs,seed,build:{research}});
        assert.equal(JSON.stringify(p),before);
        wins+=sim.stats.wins;
        dps100+=sim.stats.dps100;
        ms+=sim.stats.combatMs;
      }
      rows.push({gear,cls,level,wins,dps:Math.round(dps100/10000),seconds:(ms/100000).toFixed(2)});
    }
  }
}
console.table(rows);
