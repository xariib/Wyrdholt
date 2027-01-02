// node --import tsx tools/sim/first-month-report.mjs artifacts/first-month/active-... 100
import { strict as assert } from "node:assert";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { CONTENT } from "@emberbound/game-content";
const [dir, expected] = process.argv.slice(2);
const runs = readdirSync(dir).filter(f=>/^(warrior|mage|monk|ranger)-\d+\.json$/.test(f))
  .map(f=>JSON.parse(readFileSync(dir+"/"+f))).sort((a,b)=>a.seed-b.seed);
assert(runs.length>0);
if(expected)assert.equal(runs.length,Number(expected));
const day=86400000, horizon=runs[0].days, end=horizon*day;
const classes=["warrior","mage","ranger","monk"];
const ids=CONTENT.zones.filter(z=>z.implemented && !z.hidden).map(z=>z.id);
const pct=(items,fraction=.5)=>{
  if(!items.length)return null;
  const s=items.slice().sort((a,b)=>a-b),i=(s.length-1)*fraction,n=Math.floor(i);
  return +((s[n]+(i-n)*(s[Math.ceil(i)]-s[n]))).toFixed(3);
};
const range=items=>[pct(items,.1),pct(items),pct(items,.9)];
const tally=items=>items.reduce((s,n)=>(s[n]=(s[n]??0)+1,s),{});
const days=(b,a)=>((b??end)-a)/day;
assert.equal(new Set(runs.map(r=>r.seed)).size,runs.length);
for(const r of runs) {
  assert.equal(r.model,runs[0].model);assert.equal(r.version,CONTENT.contentVersion);
  assert.equal(r.mode,runs[0].mode);assert.equal(r.active+r.offline+r.lost,end);
  assert.equal(r.days,horizon);assert.equal(r.daily.length,horizon);
  let prev=0;
  for(const z of Object.values(r.regions)) {
    assert(z.first>=prev && z.first<=end);
    assert(z.clear===undefined || z.clear>=z.first && z.clear<=end);
    let at=z.first;
    for(const v of Object.values(z.stages)){assert(v>=at && v<=(z.clear??end));at=v;}
    prev=z.clear??end;
  }
  for(const [i,d] of r.daily.entries()) {
    assert.equal(d.clear,Object.values(r.regions).filter(z=>z.clear<=(i+1)*day).length);
    assert.equal(d.level,Object.values(r.levels).filter(v=>v<=(i+1)*day).length);
  }
}
function summarize(group){
  const n=group.length;
  const zones={};
  for(const id of ids){
    const reached=group.flatMap(r=>r.regions[id]??[]);
    const cleared=reached.filter(z=>z.clear);
    const bosses=reached.filter(z=>z.stages[20]);
    const walls=reached.map(z=>Object.entries(z.stages).map(([stage,t])=>({
      stage:+stage,days:days(z.stages[+stage+1]??z.clear,t)
    })).sort((a,b)=>b.days-a.days)[0]);
    const most=walls.filter(w=>w.days>=3);
    const waits=bosses.map(z=>days(z.clear,z.stages[20]));
    zones[id]={entered:reached.length,clears:cleared.length,at:range(cleared.map(z=>z.clear/day)),
      level:pct(cleared.map(z=>z.level)),elapsed:range(reached.map(z=>days(z.clear,z.first))),
      boss:bosses.length,wait:range(waits),failures:pct(bosses.map(z=>z.losses[20]??0)),
      days3:tally(most.map(m=>m.stage)),days7:walls.filter(w=>w.days>=7).length};
  }
  const levels={};
  for(let i=18;i<=Math.max(...group.map(r=>r.daily.at(-1).level));i++){
    const reached=group.filter(r=>r.levels[i]!==undefined);
    if(!reached.length)continue;
    const through=reached.filter(r=>r.levels[i+1]!==undefined);
    levels[i]={reached:reached.length,at:range(reached.map(r=>r.levels[i]/day)),completed:through.length,
      elapsed:range(through.map(r=>days(r.levels[i+1],r.levels[i]))),
      days7:reached.filter(r=>days(r.levels[i+1],r.levels[i])>=7).length};
  }
  const daily=Array.from({length:horizon},(_,i)=>{
    const rows=group.map(r=>r.daily[i]);
    return {day:i+1,level:range(rows.map(d=>d.level)),zones:range(rows.map(d=>d.clear)),xp:pct(rows.map(d=>d.xp)),
      mastery:pct(rows.map(d=>d.mastery)),claims:tally(rows.map(d=>d.claims)),
      next:tally(rows.map(d=>d.next??"done"))};
  });
  const gaps=group.map(r=>{
    const a=Object.values(r.regions).flatMap(z=>[...Object.values(z.stages),...(z.clear?[z.clear]:[])]);
    return Math.max(...a.map((v,i)=>i===a.length-1 && r.regions.worldtree?.clear?0:days(a[i+1],v)));
  });
  // Keep the stage and timestamp for each stall, including a final unfinished fight.
  const longest=group.map((r,index)=>{
    const entries=Object.entries(r.regions).flatMap(([id,z])=>[
      ...Object.entries(z.stages).map(([stage,time])=>({id,stage:Number(stage),time})),
      ...(z.clear!==undefined?[{id,stage:0,time:z.clear}]:[])
    ]);
    const worst=entries.map((e,i)=>{
      const next=entries[i+1]?.time;
      const duration=next===undefined && !e.stage?0:days(next,e.time);
      return {...e,duration,unfinished:next===undefined && !!e.stage};
    }).sort((a,b)=>b.duration-a.duration)[0];
    assert.equal(worst.duration,gaps[index]);
    return {seed:r.seed,cls:r.cls,id:worst.id,stage:worst.stage,at:worst.time/day,days:worst.duration,
      unfinished:worst.unfinished,losses:r.regions[worst.id].losses[worst.stage]??0};
  }).sort((a,b)=>b.days-a.days);
  const quiet=group.map(r=>Math.max(...Object.values(r.levels).map((t,i)=>days(r.levels[i+2],t))));
  return {n,horizon,longest,version:CONTENT.contentVersion,zones,levels,daily,gaps:range(gaps),stuck72:gaps.filter(d=>d>=3).length,
    stuckWeek:gaps.filter(d=>d>=7).length,slowLevel:range(quiet),
    endLevels:tally(group.map(r=>r.daily.at(-1).level)),endClears:tally(group.map(r=>r.daily.at(-1).clear)),
    lost:group.filter(r=>r.lost).length,fights:group.reduce((n,r)=>n+r.daily.at(-1).fights,0)};
}
const result=Object.fromEntries(["all",...classes].map(c=>[c,summarize(runs.filter(r=>c==="all"||r.cls===c))]));
writeFileSync(dir+"/report.json",JSON.stringify(result,null,2));
const rows=[["class","seed","day","level","xp","mastery","regionsCleared","next","bestStage","chapters","fights"]];
for(const r of runs)for(const d of r.daily)rows.push([r.cls,r.seed,d.day,d.level,d.xp,d.mastery,d.clear,d.next??"done",d.stage,d.claims,d.fights]);
writeFileSync(dir+"/daily.csv",rows.map(a=>a.join(",")).join("\n")+"\n");
for(const [id,s] of Object.entries(result)){
  console.log(id,s.n,s.endLevels,s.endClears,"3d",s.stuck72,"7d",s.stuckWeek,"post25",s.levels[25]?.elapsed);
}
for(const [id,z] of Object.entries(result.all.zones))console.log(id,z.clears,z.at[1],z.level,z.elapsed,z.days3,z.days7);
