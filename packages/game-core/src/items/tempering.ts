import type { ItemDef, ItemInstance, Tempering } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { canUseItem, findInstance } from "./inventory";
import { WORKSHOP_SAVE_SCHEMA_VERSION } from "../rules/version";

const runeChoices: Tempering[] = ["ember","oak"];
const powered: Tempering[] = ["legend","legend_ember","legend_oak"];
export const validTempering = (value:unknown):value is Tempering =>
  value==="vitality" || runeChoices.includes(value as Tempering) || powered.includes(value as Tempering);

export function temperingOptions(item:ItemDef):Tempering[] {
  if (!item.classId || item.classVariants) return [];
  if (item.slot==="weapon" && item.rarity==="legendary" && (item.stats.attack??0)>=2) return ["vitality"];
  if (item.slot!=="chest") return [];
  return item.rarity==="legendary" ? [...runeChoices,...powered] : [...runeChoices];
}

export type TemperInput = { id:number; baseId:string; from:Tempering|null; to:Tempering|null };
export function plannedTempering(p:Profile,copy:ItemInstance) {
  const pending=p.pending?.tempering;
  return pending && Object.hasOwn(pending,copy.id) ? pending[copy.id] ?? null : copy.tempering ?? null;
}
export function temper(p:Profile, content:ContentIndex, input:TemperInput, active:boolean) {
  const copy = input && findInstance(p,input.id);
  const piece = copy && content.items.get(copy.baseId);
  if (!p.gearHistory || !copy || !piece || piece.id!==input.baseId || !canUseItem(piece,p.character.activeClassId,copy)
    || p.pending?.activeClassId || plannedTempering(p,copy)!==input.from || input.from===input.to
    || (input.to!==null && !temperingOptions(piece).includes(input.to))) {
    return {ok:false as const,error:"Gear changed. Review this copy again."};
  }
  p.schema=Math.max(p.schema,WORKSHOP_SAVE_SCHEMA_VERSION);
  const queued = active && p.equipment[piece.slot]===copy.id;
  if (queued) {
    ((p.pending??={}).tempering??={})[copy.id]=input.to;
  } else {
    if (p.pending?.tempering) delete p.pending.tempering[copy.id];
    if (input.to) copy.tempering=input.to;
    else delete copy.tempering;
  }
  return {ok:true as const,queued};
}
