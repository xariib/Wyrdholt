import {expect, it} from "vitest";
import {CONTENT} from "@emberbound/game-content";
import {ArraySink,buildEncounter,combineRuleEffects,simulateFight,cloneProfile, currentBuild, grantDelivery, heroStatsFor, isItemLocked, parseSave, prepareFight, selectedTalents, serializeSave,
  simulateOffline, startRun, talentPoints, upgradeClassGearIfSafe, vaultRoll, type Profile} from "@emberbound/game-core";
import {content,newProfile,run,setLevel} from "./helpers";

function reload(p:Profile) {
  const x=parseSave(serializeSave(p,0));
  if(!x.ok) throw Error(x.reason);
  return x.profile;
}
for(const cls of ["mage","warrior","monk","ranger"]) {
  const tree=content.talentTrees.get(cls)!;
  const alt=cls==="mage"?"monk":"mage";
  const fresh=(level=40)=>{
    const p=newProfile(72,cls,alt);
    setLevel(p,level);
    p.schema=7;
    p.character.huntTalentClasses=[cls];
    return p;
  };
  const spend=(p:Profile,talentIds:string[])=>run(p,{type:"setTalents",classId:cls,talentIds});
  it(cls+" keeps one path across saved builds, pending changes, offline settlement and reload",()=>{
    const [a,b]=tree.branches;
    expect(tree.branches).toHaveLength(4);
    const ids=(path:typeof a)=>[...path!.nodes,path!.hunt![0]!].map(n=>n.id).sort();
    const p=fresh();
    expect(spend(p,ids(b)).ok).toBe(true);
    expect(run(p,{type:"loadout",action:"save",slot:2}).ok).toBe(true);
    expect(spend(p,[]).ok).toBe(true);
    expect(spend(p,[a!.nodes[0]!.id,b!.nodes[0]!.id]).ok).toBe(false);
    expect(spend(p,[a!.nodes[0]!.id,a!.nodes[2]!.id]).ok).toBe(false);
    expect(spend(p,ids(a)).ok).toBe(true);
    const before=cloneProfile(p);
    for(const branch of tree.branches.slice(1)) {
      expect(spend(p,ids(branch)).ok).toBe(false);
      expect(spend(p,[...ids(a),branch.nodes[0]!.id]).ok).toBe(false);
      expect(p).toEqual(before);
    }
    const state=startRun(p,content,"greenfields","trail",0);
    const opt={contentTimeMs:0,recordEvents:true};
    const fight=prepareFight(p,content,state,opt);
    run(p,{type:"advance",ms:1});
    expect(run(p,{type:"loadout",action:"equip",slot:2})).toMatchObject({ok:true,queued:true});
    const saved=reload(p);
    expect(prepareFight(saved,content,saved.adventure.run!,opt).record).toEqual(fight.record);
    simulateOffline(saved,content,fight.summary.durationMs-1,0);
    const resolved=reload(saved);
    expect(currentBuild(resolved).talentIds).toEqual(ids(b));
    const clean=cloneProfile(resolved);
    clean.character.talents={[cls]:ids(b)};
    expect(heroStatsFor(resolved,content)).toEqual(heroStatsFor(clean,content));
    const start=(x:Profile)=>prepareFight(x,content,x.adventure.run!,opt).events;
    expect(start(resolved)).toEqual(start(clean));
    const idle=cloneProfile(before);
    for(const classId of [alt,cls]) expect(run(idle,{type:"setActiveClass",classId}).ok).toBe(true);
    expect(currentBuild(reload(idle)).talentIds).toEqual(ids(a));
    for(let i=0;i<2;i++) expect(spend(idle,[]).ok).toBe(true);
    expect(talentPoints(40,true)).toBe(15);
    const stat=tree.statTracks![0]!.ranks[0]!.id;
    expect(spend(idle,[stat,...ids(a)]).ok).toBe(true);
    expect(run(idle,{type:"setTalents",classId:cls,resetPath:true,talentIds:ids(b)}).ok).toBe(false);
    expect(run(idle,{type:"setTalents",classId:cls,resetPath:true,talentIds:[stat]}).ok).toBe(true);
    expect(spend(idle,[stat,...ids(b)]).ok).toBe(true);
  });
  for (const branch of tree.branches) it(branch.name+" resolves all fork and Hunt choices without gear",()=>{
    expect(branch.nodes).toHaveLength(14);
    expect(branch.nodes.flatMap((n,i)=>n.alternative?[i+1]:[])).toEqual([4,8,12]);
    for(let bits=0;bits<16;bits++) {
      const p=fresh();
      const ids=branch.nodes.map((n,i)=>n.alternative && (bits & (1<<Math.floor(i/4)))?n.alternative.id:n.id);
      ids.push(branch.hunt![bits>>3]!.id);
      expect(spend(p,ids).ok).toBe(true);
      expect(selectedTalents(tree,40,ids,false)).toEqual([]);
      expect(spend(p,[...ids,branch.hunt![1-(bits>>3)]!.id]).ok).toBe(false);
      const hero=heroStatsFor(reload(p),content);
      expect(hero.mechanics.filter(m=>m.kind==="path_release").length).toBeLessThanOrEqual(1);
      const state=startRun(p,content,"darkwood","trail",0);
      const fight=prepareFight(p,content,state,{contentTimeMs:0,recordEvents:false});
      expect(fight.summary.durationMs).toBeGreaterThan(0);
    }
  });
  it(cls+" migrates old skill IDs once without selecting missing tiers",()=>{
    const old=CONTENT.previousChallengeCatalog!;
    for(const level of [2,5,8,16,23,30,32,36,40]) {
      const p=fresh(level);
      const count=[2,8,16,30,32,36,40].filter(n=>n<=level).length;
      const ids=tree.branches[0]!.legacy!.slice(0,count).sort();
      const second=content.talentTrees.get(alt)!.branches[1]!.nodes[0]!.id;
      p.character.talents={[cls]:ids,[alt]:[second]};
      run(p,{type:"loadout",action:"save"});
      p.contentVersion=old.contentVersion;
      const q=reload(p);
      upgradeClassGearIfSafe(q,content);
      const again=reload(q);
      upgradeClassGearIfSafe(again,content);
      expect(again.character.talents).toEqual(p.character.talents);
      expect(again.loadoutBuilds).toEqual(p.loadoutBuilds);
      expect(talentPoints(level,true)-ids.length).toBeGreaterThanOrEqual(1);
      expect(currentBuild(again).talentIds).toEqual(ids);
    }
  });
}

it("reserves IDs and delivers independent class-bound Vault rewards",()=>{
  const p=newProfile();
  const draws=Array.from({length:40000},(_,i)=>vaultRoll("monk",i));
  for (const id of ["vault_monk_ring","vault_monk_boots"]) {
    expect(draws.filter(d=>d===id).length/40000).toBeCloseTo(.075,2);
    const before=p.inventory.nextInstanceId;
    expect(grantDelivery(p,content,{id,itemId:id})).toBe(true);
    expect(isItemLocked(reload(p),before)).toBe(true);
    expect(content.item(id).gearSetId).toBeUndefined();
  }
  p.inventory.nextInstanceId=Number.MAX_SAFE_INTEGER;
  expect(grantDelivery(p,content,{id:"full",itemId:"vault_monk_ring"})).toBe(false);
});

it("spends each unit of ward once in slot order, and never procs on dead targets",()=>{
  const p=newProfile(9,"mage","monk");
  const hero=heroStatsFor(p,content);
  hero.maxHp100=100000;
  hero.attack100=10000;
  hero.mechanics=[{id:"supply",kind:"ward",startBp:300,capBp:300,potencyBp:0,every:1},
    ...["unique_greenfields_mage_husk","vault_mage_ring"].map(id=>{
      const m=content.item(id).effect!.mechanics[0]!;
      if(m.kind!=="nth_hit_extra_damage")throw Error("unexpected spender");
      return {...m,every:1};
    })];
  hero.mechanicSources=["class","item","item"];
  const effects=combineRuleEffects(content,[]);
  const fight=(hp:number)=>{
    const sink=new ArraySink();
    const enemy=buildEncounter(content,"darkwood",0,effects).enemies[0]!;
    return simulateFight({hero,effects,enemies:[{...enemy,maxHp100:hp}],startHp100:null,seed:1,config:content.snapshot.config},sink).counters.procs;
  };
  expect(fight(1).unique_greenfields_mage_husk_1).toBeUndefined();
  const events=fight(100000);
  expect(events.unique_greenfields_mage_husk_1).toBe(1);
  expect(events.vault_mage_ring).toBeUndefined();
  hero.mechanics=[hero.mechanics[0]!,hero.mechanics[2]!,hero.mechanics[1]!];
  expect(fight(100000)).toMatchObject({vault_mage_ring:1,unique_greenfields_mage_husk_1:1});
});
