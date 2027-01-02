// node --import tsx tools/sim/worldtree-loadouts.mjs [--controls] [--json]
// Deterministic paired comparisons. No player saves, balance overrides or disk writes.
import assert from "node:assert/strict";
import * as core from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { validResearchRanks } from "../../packages/game-core/src/library/bonuses.ts";
import {
  content, newProfile, setLevel, setMastery, withLegendaryLadderGear, withMythicTempoGear,
} from "../../packages/game-core/test/helpers.ts";
import { playerFor } from "../fixtures/veteran.mjs";

const classes = ["warrior","mage","ranger","monk"];
const { ANCIENT_SETS, RELIC_IDS, RUNEWORDS, ELDER_IDS, RESEARCH, RESEARCH_IDS } = core;
const request = { mode:"hundred", zoneId:"worldtree", stageIndex:19, seed:82517, atMs:0 };
const bySlot = fn => Object.fromEntries(SLOT_ORDER.map((slot,i)=>[slot,fn(slot,i)]));
const awakened = bySlot(()=>true);
const wordsA = ["brierCrown","cinderVeil","strikingGlass","twinFangs","rootsong","graveToll"];
const wordsB = RUNEWORDS.map(w=>w.id).filter(id=>!wordsA.includes(id));
const stones = ids => bySlot((_,i)=>[...RUNEWORDS.find(w=>w.id===ids[i]).runes]);
const books = [stones(wordsA),stones(wordsB)];
assert.equal(new Set(books.flatMap(book=>Object.values(book).map(r=>core.runeword(r).id))).size,12);

// The complete class-specific Lab selection. Lab checks are the source of truth
// for Mastery, socket capacity, rune limits and the ownership of Elder studies.
function research(cls, arms=false) {
  return Object.fromEntries(RESEARCH_IDS
    .filter(id=>core.elderProject(id) ? arms : validResearchRanks({[id]:1})
      && (!core.classProject(id) || core.classProject(id)===cls))
    .map(id=>[id,RESEARCH[id].maxLevel]));
}

function outfit(cls,main,extra=main) {
  return bySlot(slot=>{
    if (extra==="signature") {
      if (slot==="weapon") return core.ancientWeapon(cls);
      if (slot==="ring") return core.ancientRing(cls);
    }
    const side = extra!=="signature" && (slot==="head" || slot==="weapon");
    return core.ancientPiece(side ? extra : main,slot,cls);
  });
}

function account(cls) {
  const p = newProfile(991,cls,cls==="mage" ? "warrior" : "mage");
  setLevel(p,40); setMastery(p,cls,25);
  withLegendaryLadderGear(p);
  return p;
}

function veteran(cls) {
  const p = playerFor(core,content,cls,991,{level:40,rank:25,rarity:"legendary",branch:0});
  p.clock.simulatedMs = 100000;
  p.paths = {shrine:Object.fromEntries(Object.entries(core.SHRINE).map(([id,line])=>[id,line[3]]))};
  p.ashenKing = {highestClearedTier:5};
  p.longTerm = {ladders:{["trial_"+cls]:{highestClearedTier:1}}};
  withMythicTempoGear(p);
  return p;
}

// Same two boundaries as ascension-study. Different cooldowns drift after the first activation.
function armLevels(now,simultaneous) {
  const owned = Object.fromEntries(ELDER_IDS.map(id=>[id,
    {power:0,secondary:0,cooldown:0,ascension:5,enabled:true,startMs:now}]));
  for (const id of ELDER_IDS) for (const branch of ["power","secondary","cooldown"]) {
    while (core.nextElderCost(id,branch,owned)!==null) owned[id][branch]++;
  }
  if (simultaneous) for (const id of ELDER_IDS)
    owned[id].startMs = now+100-core.elderClock(id,owned).periodMs;
  return {order:ELDER_IDS.slice(),owned,revision:11,...(!process.argv.includes("--legacy") && {tempered:true})};
}

// Rotate over ten clock offsets, using every decile midpoint once per arm.
// The millisecond term prevents coincident openings. These clocks have already
// cycled, so existing buffs can carry in under normal combat rules.
function staggered(now,phase) {
  const state = armLevels(now,false);
  for (const [i,id] of ELDER_IDS.entries()) {
    const period = core.elderClock(id,state.owned).periodMs;
    const next = period*(2*((phase+i)%10)+1)/20+i;
    assert(Number.isSafeInteger(next) && next>0 && next<period);
    state.owned[id].startMs = now-2*period+next;
    assert(state.owned[id].startMs>=0);
  }
  return state;
}

function advanced(cls,runes,arms) {
  const art = [...content.riftArts.values()].find(a=>a.classId===cls);
  return {research:research(cls,arms),awakened,runes,relic:"stormglass",riftArt:{id:art.id,rank:art.ranks.length}};
}

const rows = [];
let initialSeed;
function test(p,group,choice,build) {
  const prior = core.canonicalJson(p);
  const {stats:s,snapshot,effects} = core.runBuildLab(p,content,{...request,build});
  assert.equal(core.canonicalJson(p),prior,"Build Lab mutated a source profile");
  assert.equal(s.fights,100);
  assert.equal(s.wins+s.defeats+s.timeouts,100);
  initialSeed ??= snapshot.seed;
  assert.equal(snapshot.seed,initialSeed,"unpaired first fight");
  assert.equal(snapshot.encounter.zoneId,"worldtree");
  assert.equal(snapshot.encounter.stageIndex,19);
  assert.equal(snapshot.startHp100,null);
  assert.equal(snapshot.itemInstances.length,6);
  if (build.relic) assert(effects.some(e=>e.name===core.RELICS[build.relic].name));
  const {hero,summary:a}=core.executeRecord(content,snapshot,{recordEvents:false});
  if (build.runes) {
    // A Mage also has a class ability called Wildfire. Compare mechanics, not labels.
    for (const word of Object.values(build.runes).map(core.runeword))
      assert.equal(hero.mechanics.filter(m=>m.id==="word_"+word.id).length,1);
    assert(snapshot.itemInstances.every(item=>item.awakened && item.runes.length===3));
    assert(snapshot.build.promoted && snapshot.build.artifactAttackBp===900);
    assert.equal(snapshot.build.talentIds.length,54);
    assert.equal(snapshot.build.riftArt.rank,3);
  }
  if (p.elder) {
    assert.equal(snapshot.build.elder.length,10);
    if (group==="stagger") assert.equal(new Set(snapshot.build.elder.map(a=>a.nextMs)).size,10);
    for(const arm of snapshot.build.elder) {
      assert.equal(arm.ascension,5);
      assert.deepEqual(arm.study,[5,5,5]);
      if (group==="stagger") assert(!arm.fresh && arm.nextMs<arm.periodMs);
      else assert.equal(arm.nextMs,group==="burst" ? 100 : arm.periodMs);
      if (group==="burst") assert(s.procs["elder_"+arm.id]>=100);
    }
  } else assert.equal(s.elderDamage100,0);
  // Compare replay of the exact first snapshot with and without event logging.
  const b=core.executeRecord(content,snapshot,{recordEvents:true}).summary;
  assert.deepEqual({...a,eventCount:0},{...b,eventCount:0});
  // Aldren can release this spell at most once. A warning canceled by a kill
  // does not increment the proc counter. Keep defeats separate from a fast kill.
  const releases = s.procs.last_root ?? 0;
  assert(releases>=0 && releases<=s.fights);
  rows.push({
    cls:p.character.activeClassId, group, choice, wins:s.wins, defeats:s.defeats, timeouts:s.timeouts,
    meanCombatMs:Math.round(s.combatMs/s.fights), hpBp:s.meanHpBp, dps:Math.round(s.dps100/100), releases,
    elderBp:s.damageDealt100 ? Math.round(10000*s.elderDamage100/s.damageDealt100) : 0,
    ...(group==="crimson+thornbound" && {lastLightProcs:s.procs.ancient_crimson_four ?? 0}),
    damageTaken:Math.round(s.damageTaken100/100/s.fights), healing:Math.round(s.healing100/100/s.fights),
    absorbed:Math.round(s.absorbed100/100/s.fights),
  });
}

for (const cls of classes) {
  const p = account(cls);
  const full = research(cls);
  const six = ["weapon","haste","precision","vitality","armor","healing"];
  const ranks = ids=>Object.fromEntries(ids.map(id=>[id,full[id]]));
  if (process.argv.includes("--controls")) {
    // Revisit the two distinct failure modes without stacking permanent boosts.
    const branch = playerFor(core,content,cls,991,{level:40,rank:25,rarity:"legendary",branch:0});
    for (const [main,extra] of [["molten","molten"],["crimson","thornbound"]]) {
      const gear = outfit(cls,main,extra);
      const run = (label,patch)=>test(p,main===extra ? main : main+"+"+extra,label,{gear,...patch});
      run("unchanged",{});
      run("attack",{research:ranks(six.slice(0,3))});
      run("survival",{research:ranks(six.slice(3))});
      run("six",{research:ranks(six)});
      run("awakened",{awakened});
      run("talents",{talentIds:branch.character.talents[cls]});
    }
    continue;
  }
  test(p,"ladder","legendary",{});
  test(p,"ladder","six studies",{research:ranks(six)});
  test(p,"ladder","six plus class",{research:ranks([...six,...Object.keys(full).filter(id=>core.classProject(id))])});
  test(p,"ladder","all studies",{research:full});
  for (const relic of [null,...RELIC_IDS])
    test(p,"relic",relic??"none",{awakened:{head:true},relic});
  for (const main of ANCIENT_SETS) for (const extra of [...ANCIENT_SETS,"signature"]) {
    const gear = outfit(cls,main,extra);
    const choice = main===extra ? main : main+"+"+extra;
    test(p,"plain",choice,{gear});
    test(p,"research",choice,{gear,research:full});
  }
  withMythicTempoGear(p);
  test(p,"ladder","mythic",{});
  test(p,"ladder","mythic studies",{research:full});
  for (const relic of [null,"bloodfang","moonstone"])
    test(p,"mythicRelic",relic??"none",{awakened:{head:true},relic});
  for (const group of ["noArms","fresh","burst"]) {
    const v = veteran(cls);
    if (group!=="noArms") v.elder = armLevels(v.clock.simulatedMs,group==="burst");
    for (const [i,runes] of books.entries()) {
      const base = advanced(cls,runes,!!v.elder);
      const testSet = (label,gear)=>test(v,group,label+"/"+(i===0?"A":"B"),{...base,...(gear&&{gear})});
      testSet("tempo");
      for (const set of ANCIENT_SETS) testSet(set,outfit(cls,set));
      testSet("crimson+signature",outfit(cls,"crimson","signature"));
      testSet("wayfarer+thornbound",outfit(cls,"wayfarer","thornbound"));
    }
  }
  for (let phase=0;phase<10;phase++) {
    const v = veteran(cls);
    v.elder = staggered(v.clock.simulatedMs,phase);
    test(v,"stagger","tempo/A/"+phase,advanced(cls,books[0],true));
  }
  console.error(cls+" complete ("+rows.length*100+" trials so far)");
}
const meta = {
  catalog:content.hash, contentVersion:content.snapshot.contentVersion,
  stage:"Worldtree 20", seed:request.seed, firstFight:initialSeed,
  trials:rows.length*100, pairedSets:rows.length, research:Object.keys(research("warrior")).length,
  withArms:Object.keys(research("warrior",true)).length, wordsA, wordsB,
};
if(process.argv.includes("--json")) console.log(JSON.stringify({meta,rows},null,2));
else {
  console.log(meta);
  console.table(rows);
}
