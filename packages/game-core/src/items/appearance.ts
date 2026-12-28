import type { SlotId } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { canUseItem } from "./inventory";
import { WORKSHOP_SAVE_SCHEMA_VERSION } from "../rules/version";

export type AppearanceInput = { classId: string; slot: SlotId; from: string|null; to:string|null };

export function canWearDesign(p:Profile,content:ContentIndex,cls:string,slot:string,id:string) {
  const item=content.items.get(id);
  return !!item && !!p.gearHistory?.includes(id) && item.slot===slot && canUseItem(item,cls)
    && (cls===p.character.activeClassId || cls===p.character.alternateClassId)
    && !(item.uniqueEncounterId && !item.uniqueZoneId);
}

export function changeAppearance(p:Profile,content:ContentIndex,input:AppearanceInput) {
  const {classId,slot,from,to}=input;
  const previous=p.outfits?.[classId]?.[slot] ?? null;
  if (classId!==p.character.activeClassId || previous!==from || from===to ||
      !canWearDesign(p,content,classId,slot,to??from??"")) {
    return {ok:false as const,error:"Check your current class and unlocked designs."};
  }
  p.schema=Math.max(p.schema,WORKSHOP_SAVE_SCHEMA_VERSION);
  const outfits = p.outfits ??= {};
  const outfit = outfits[classId] ??= {};
  if (to) outfit[slot]=to;
  else {
    delete outfit[slot];
    if (!Object.keys(outfit).length) delete outfits[classId];
    if (!Object.keys(outfits).length) delete p.outfits;
  }
  return {ok:true as const,queued:false};
}
