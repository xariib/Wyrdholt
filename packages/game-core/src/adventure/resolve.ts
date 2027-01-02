import type { ZoneDef } from "@emberbound/shared-types";
import type { Profile,ZoneProgress } from "../profile/types";
import type { ContentIndex } from "../content";

export const RESOLVE_TRAINING = 1800;

/** No clock or random draws. Only actual losses and completed runs count. */
export function resolveRank(state:ZoneProgress["resolve"]):number {
  return state ? Math.min(5,Math.floor(state.defeats/3)+Math.min(2,Math.floor(state.practice/30))) : 0;
}

export function recordSetback(z:ZoneProgress,zone:ZoneDef,stage:number) {
  if(!zone.resolve || z.cleared || ![5,10,15,20].includes(stage)) return;
  // A resumed fight may carry an older bestStage counter. Reaching the fight is authoritative.
  z.bestStage=Math.max(z.bestStage,stage);
  if(!z.resolve || z.resolve.stage<stage) z.resolve={version:1,stage,defeats:0,practice:0};
  if(z.resolve.stage===stage) z.resolve.defeats=Math.min(15,z.resolve.defeats+1);
}

export function creditPractice(profile:Profile,zone:ZoneDef){
  if(!zone.resolve) return;
  for(const id of zone.unlocks){
    const state=profile.adventure.zones[id]?.resolve;
    if(state && state.practice<RESOLVE_TRAINING) state.practice++;
  }
}

/** Initial cloud imports cannot claim training beyond the preceding region's total. */
export function feasibleResolve(p:Profile,content:ContentIndex){
  let defeats=0;
  for(const [id,z] of Object.entries(p.adventure.zones)){
    const state=z.resolve;
    if(!state)continue;
    const here=content.zones.get(id);
    const previous=content.snapshot.zones.find(q=>q.unlocks.includes(id));
    if(!here?.resolve || (!previous && id!=="greenfields") || state.practice>Math.max(0,(previous?p.adventure.zones[previous.id]?.completions??0:0)-1))return false;
    defeats+=state.defeats;
  }
  return defeats<=p.stats.defeats;
}
