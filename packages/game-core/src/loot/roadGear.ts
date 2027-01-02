import { SLOT_ORDER, type ItemInstance, type SlotId } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { createInstance } from "../items/inventory";
import { BP } from "../math/fixed";
import { deriveSeed, Prng } from "../math/prng";
import type { Profile } from "../profile/types";

function roadSet(zoneId:string) {
  return zoneId==="moonveil_marsh" ? "moonveil" : zoneId==="ironroot_pass" ? "ironroot" : undefined;
}

/** Catalog construction only. Use roadGearFor against a replay's actual catalog. */
export function roadGearId(zoneId:string,cls:string,slot:SlotId):string {
  const set = roadSet(zoneId);
  if (!set) throw new Error("Unknown regional gear source: "+zoneId);
  return set+"_"+slot+"_"+cls;
}

export function roadGearFor(content:ContentIndex,zoneId:string,cls:string,slot:SlotId) {
  const set = roadSet(zoneId);
  if (!set) return;
  const item = content.items.get(roadGearId(zoneId,cls,slot));
  if (item?.roadZoneId===zoneId && item.gearSetId===set && item.slot===slot && item.classId===cls) return item;
}

/** A separate boss bonus roll. The caller collects its ID with the ordinary
 * drops and accounts for it once at settlement. Never advance the main RNG. */
export function rollRoadGear(profile:Profile,content:ContentIndex,zoneId:string,cls:string,seed:number,
  stageIndex:number,chanceBp:number):ItemInstance|null {
  if (!roadSet(zoneId) || !Number.isSafeInteger(chanceBp) || chanceBp<=0 || chanceBp>BP ||
    !Number.isSafeInteger(profile.inventory.nextInstanceId+1)) return null;
  const rng = new Prng(deriveSeed(seed,"road-gear/1/"+zoneId+"/"+stageIndex));
  if (!rng.rollBp(chanceBp)) return null;
  const item = roadGearFor(content,zoneId,cls,SLOT_ORDER[rng.nextInt(SLOT_ORDER.length)]!);
  return item ? createInstance(profile,item.id,{isNew:true,provenance:{source:"road-gear",zoneId,stageIndex}}) : null;
}
