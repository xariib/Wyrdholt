import { deriveSeed, Prng } from "../math/prng";
import { fieldEventAt } from "./fieldMissions";

// A parallel six-event calendar. Order themes and their rewards stay on the
// existing three-event calendar. There is no second payout or combat roll.
export const WORLD_EVENTS = [
  { id:"bloodMoon", name:"Blood Moon", title:"Bloodbound", sign:"Blood-red rain" },
  { id:"greatHunt", name:"The Great Hunt", title:"Hartsworn", sign:"Windblown copper leaves" },
  { id:"winterArrival", name:"Winter's Arrival", title:"Rimeborn", sign:"Frost and falling snow" },
  { id:"fallingStars", name:"The Falling Stars", title:"Starstruck", sign:"A shower of comets" },
  { id:"festival", name:"Festival of Lanterns", title:"Lantern Keeper", sign:"Drifting sky lanterns" },
  { id:"awakening", name:"The Awakening", title:"Bloomheart", sign:"Spring petals" },
] as const;
export type WorldEvent = typeof WORLD_EVENTS[number];

export function worldEventAt(atMs:number) {
  const field=fieldEventAt(atMs);
  return field ? WORLD_EVENTS[field.event % WORLD_EVENTS.length] : undefined;
}

/** Start-of-encounter presentation only. A late frame or restoring a fight
 * across midnight cannot change a creature or its weather mid-attack. */
export function battleSeason(now:number,elapsedMs:number) {
  return worldEventAt(Math.max(0,now-elapsedMs));
}

export function seasonalFoe(event:WorldEvent,seed:number,stageIndex:number,index:number) {
  if(index!==0)return false;
  return stageIndex%5===4 || new Prng(deriveSeed(seed,"season/1/"+event.id)).nextInt(5)===0;
}
