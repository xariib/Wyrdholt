import { describe, expect, it } from "vitest";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { withIronrootBastion, withMoonveilRegalia } from "../../game-content/src/roadGear";
import {
  ArraySink, ContentIndex, NULL_SINK, buildEncounter, collectionForge, collectionSource,
  combineRuleEffects, createInstance, currentBuild, equippedInstances, resolveHeroStats, simulateFight,
} from "../src";
import { canDiscoverItem } from "../src/items/inventory";
import { eligibleItems, rollLoot } from "../src/loot/loot";
import { roadGearFor, roadGearId, rollRoadGear } from "../src/loot/roadGear";
import { content, newProfile, setLevel, setMastery } from "./helpers";

const previous = content.forFightVersion("emberbound-content/0.34.0-ancient-forge");
const first = new ContentIndex(withMoonveilRegalia(previous.snapshot));
const both = new ContentIndex(withIronrootBastion(first.snapshot));
const classes = ["warrior","mage","ranger","monk"];
const regions = [["moonveil_marsh","moonveil"],["ironroot_pass","ironroot"]] as const;
const profile = (cls:string) => newProfile(419,cls,cls==="mage" ? "monk" : "mage");

describe("regional sets",()=>{
  it("adds only the selected source without changing previous random pools",()=>{
    expect(previous.gearSets.size).toBe(11);
    expect(first.items.size).toBe(previous.items.size+24);
    expect(both.items.size).toBe(previous.items.size+48);
    expect(first.gearSets.has("ironroot")).toBe(false);
    expect(()=>withMoonveilRegalia(first.snapshot)).toThrow("Duplicate set");
    for (const cls of classes) {
      expect(roadGearFor(first,"ironroot_pass",cls,"head")).toBeUndefined();
      for (const next of [first,both]) {
        expect(eligibleItems(next,"epic",40,cls,40)).toEqual(eligibleItems(previous,"epic",40,cls,40));
        const a = profile(cls), b = profile(cls);
        const table = previous.zone("ashen_mountains").bossLootTableId;
        for (let seed=1;seed<=100;seed++) {
          const roll = (p:typeof a,c:ContentIndex) => rollLoot(p,c,table,20,seed,{source:"stage"},10000,cls,40,10000);
          expect(roll(a,next)?.baseId).toBe(roll(b,previous)?.baseId);
        }
      }
    }
  });

  it("fails closed outside the right catalog and preserves independent deterministic rolls",()=>{
    const empty = profile("mage"), state = structuredClone(empty);
    for(const [zone] of regions) {
      expect(rollRoadGear(empty,previous,zone,"mage",1,19,10000)).toBeNull();
      for (const bp of [-1,0,1.5,10001]) expect(rollRoadGear(empty,both,zone,"mage",1,19,bp)).toBeNull();
    }
    expect(rollRoadGear(empty,both,"greenfields","mage",1,19,10000)).toBeNull();
    expect(empty).toEqual(state);
    for (const [zone] of regions) for (const cls of classes) {
      const a=profile(cls), b=profile(cls);
      const ids=new Set<string>();
      for(let seed=1;seed<=1000;seed++) {
        const x=rollRoadGear(a,both,zone,cls,seed,19,1000);
        const y=rollRoadGear(b,both,zone,cls,seed,19,1000);
        expect(x?.baseId).toBe(y?.baseId);
        if (x) ids.add(x.baseId);
      }
      expect(ids).toEqual(new Set(SLOT_ORDER.map(slot=>roadGearId(zone,cls,slot))));
      expect(a).toEqual(b);
      expect(a.inventory.instances.length).toBeGreaterThan(60);
      expect(a.inventory.instances.length).toBeLessThan(140);
    }
  });

  for (const [zone,set] of regions) for (const cls of classes)
    it(zone+" "+cls+" unlocks traits at 2, bonuses at 4 and 6, and the final talent once",()=>{
      const p=profile(cls), rules=both.gearSets.get(set)!;
      setLevel(p,20); setMastery(p,cls,12);
      const stats = () => {
        const build=currentBuild(p);
        return resolveHeroStats(both,build,equippedInstances(p,build));
      };
      const traits:string[]=[];
      for(const [i,slot] of SLOT_ORDER.entries()) {
        const def=roadGearFor(both,zone,cls,slot)!;
        expect(def).toMatchObject({classId:cls,gearSetId:set,rarity:"epic",slot,roadZoneId:zone});
        expect(canDiscoverItem(def,cls,40)).toBe(false);
        expect(collectionForge(both,def,p)).toBeUndefined();
        expect(collectionSource(both,def).label).toBe(def.tags[0]);
        p.equipment[slot]=createInstance(p,def.id,{isNew:false}).id;
        traits.push(def.effect!.name);
        const effects=stats().activeEffects.filter(e=>e.source==="item").map(e=>e.name);
        expect(effects).toEqual([...(i>=1 ? traits : []),...(i>=3 ? [rules.four.name] : []),
          ...(i===5 ? [rules.six.name,rules.complete.name] : [])]);
      }
      const effects=combineRuleEffects(both,[]);
      const enemies=buildEncounter(both,"ashen_mountains",19,effects).enemies;
      const base={hero:stats(),startHp100:null,effects,enemies,config:both.snapshot.config};
      const triggered=new Set<string>();
      for(let seed=1;seed<=100;seed++) {
        const input={...base,seed};
        const summary=simulateFight(input,NULL_SINK);
        for (const id of Object.keys(summary.counters.procs)) triggered.add(id);
        if (seed===1) {
          const recorded=simulateFight(input,new ArraySink());
          expect({...recorded,eventCount:0}).toEqual({...summary,eventCount:0});
        }
      }
      expect(triggered.has(set+"_full")).toBe(true);
    });
});
