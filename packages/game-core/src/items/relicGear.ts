import { SLOT_ORDER, type BuildSnapshot, type ItemInstance, type RelicId, type RuneId, type SlotId } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { findInstance } from "./inventory";
import { socketCapacity } from "./awakening";
import { isRelic, RUNE_IDS, runeword, validRunes } from "./runestones";

export interface RelicGear {
  relic?: RelicId | null;
  runes?: Partial<Record<SlotId, RuneId[]>>;
}

export function validRelicGear(gear:RelicGear) {
  if (gear.relic !== undefined && gear.relic !== null && !isRelic(gear.relic)) return false;
  return gear.runes === undefined || (gear.runes !== null && typeof gear.runes === "object" && !Array.isArray(gear.runes)
    && Object.entries(gear.runes).every(([slot,ids])=>SLOT_ORDER.includes(slot as SlotId) && validRunes(ids)));
}

/** Copies in the saved outfit retain socket intent even if the player later
 * moves stones elsewhere. Recheck availability before any actual equip. */
export function relicGear(p:Profile, outfit=p.equipment):RelicGear {
  if (!p.relics) return {};
  const runes: NonNullable<RelicGear["runes"]> = {};
  for (const slot of SLOT_ORDER) {
    const id=outfit[slot];
    if (id!==undefined) runes[slot]=[...findInstance(p,id)?.runes??[]];
  }
  return { relic:p.relics.active[p.character.activeClassId]??null, runes };
}

export function pinRelicGear(p:Profile) {
  const run=p.adventure.run;
  if (run?.phase==="fight") run.relicGear ??= relicGear(p);
}

export function restoreRelicGear(pin:RelicGear, build:BuildSnapshot, gear:Map<number,ItemInstance>) {
  if (pin.relic) build.relic=pin.relic;
  else delete build.relic;
  for (const slot of SLOT_ORDER) {
    const copy=gear.get(build.equipment[slot]??0);
    if (!copy) continue;
    const runes=pin.runes?.[slot];
    const restored={...copy};
    if (runes?.length) restored.runes=[...runes];
    else delete restored.runes;
    gear.set(copy.id,restored);
  }
}

function enough(p:Profile, runes:RuneId[]) {
  return RUNE_IDS.every(id=>runes.filter(r=>r===id).length <= (p.relics?.finds.filter(r=>r===id).length??0));
}

export function validWornRelics(p:Profile, build:BuildSnapshot, items:ItemInstance[]) {
  if (build.relic!==undefined && (!isRelic(build.relic) || !p.relics?.owned.includes(build.relic))) return false;
  if (!items.some(copy=>copy.runes!==undefined)) return true;
  return items.every(copy=>copy.runes===undefined ||
    (validRunes(copy.runes,copy.awakened?3:2) && !!copy.runes.length)) && enough(p,items.flatMap(copy=>copy.runes??[]));
}

export function validRelicPin(p:Profile, content?:ContentIndex) {
  const run=p.adventure?.run;
  if (run?.relicGear===undefined) return true;
  const gear=run.relicGear;
  return run.phase==="fight" && !!gear && gear.relic!==undefined && !!gear.runes
    && validSavedRelics(p,p.equipment,gear,content)
    && SLOT_ORDER.every(slot=>(p.equipment[slot]!==undefined)===(gear.runes?.[slot]!==undefined));
}

export function validSavedRelics(p:Profile, outfit:Profile["equipment"], gear:RelicGear, content?:ContentIndex) {
  if (gear.relic===undefined && gear.runes===undefined) return true;
  if (!p.relics || !validRelicGear(gear) || (gear.relic && !p.relics.owned.includes(gear.relic))) return false;
  const all:RuneId[]=[];
  for (const slot of SLOT_ORDER) {
    const ids=gear.runes?.[slot];
    if (!ids) continue;
    const copy=findInstance(p,outfit[slot]??0);
    if (!copy || ids.length>(copy.awakened?3:2)) return false;
    if (content) {
      const item=content.items.get(copy.baseId);
      if (!item || item.slot!==slot || ids.length>socketCapacity(item,copy)) return false;
    }
    all.push(...ids);
  }
  return enough(p,all);
}

export function checkRelicGear(p:Profile, content:ContentIndex, outfit:Profile["equipment"], gear:RelicGear) {
  if (!validSavedRelics(p,outfit,gear,content)) return "Choose owned relics, stones and available sockets.";
  if (!gear.runes) return;
  const planned = new Map<number,RuneId[]>();
  for (const slot of SLOT_ORDER) {
    const ids=gear.runes[slot];
    if (ids) planned.set(outfit[slot]!,ids);
  }
  const total=p.inventory.instances.flatMap(copy=>planned.get(copy.id)??copy.runes??[]);
  if (!enough(p,total)) return "Remove the required stones from other gear first.";
}

/** Only after validating the entire outfit. Never take stones off other gear. */
export function applyRelicGear(p:Profile, outfit:Profile["equipment"], gear:RelicGear) {
  if (!p.relics || (gear.relic===undefined && gear.runes===undefined)) return;
  const cls=p.character.activeClassId;
  let changed=false;
  if (gear.relic!==undefined && (p.relics.active[cls]??null)!==gear.relic) {
    pinRelicGear(p);
    if (gear.relic) p.relics.active[cls]=gear.relic;
    else delete p.relics.active[cls];
    changed=true;
  }
  for (const slot of SLOT_ORDER) {
    const ids=gear.runes?.[slot];
    if (!ids) continue;
    const copy=findInstance(p,outfit[slot]!)!;
    if (ids.join() === (copy.runes??[]).join()) continue;
    pinRelicGear(p);
    if (ids.length) copy.runes=[...ids];
    else delete copy.runes;
    const word=runeword(ids);
    if (word && !p.relics.words.includes(word.id)) p.relics.words.push(word.id);
    changed=true;
  }
  if (changed) p.paths!.revision++;
}
