import { SLOT_ORDER } from "@emberbound/shared-types";
import { ELDER_IDS,pinElder } from "../elder/arms";
import { isFightActive } from "../adventure/run";
import { selectedTalents } from "../character/talents";
import type { CommandResult } from "../commands/commands";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { canUseItem, findInstance } from "./inventory";
import { applyRelicGear, checkRelicGear, relicGear } from "./relicGear";

export const LOADOUT_SLOTS = [1, 2, 3] as const;
export const validLoadoutSlot = (slot: unknown): slot is number => LOADOUT_SLOTS.some(value => value === slot);
export const validLoadoutName = (name: unknown): name is string =>
  typeof name === "string" && name.length >= 1 && name.length <= 24 && name === name.trim() && !/[\u0000-\u001f\u007f]/.test(name);

/** Slot one retains the key used by equipment-only saves. */
export const loadoutKey = (classId: string, slot: number) => slot === 1 ? classId : classId + "/" + slot;

export function changeLoadout(profile: Profile, content: ContentIndex, action: "save" | "equip" | "forget", slot = 1, name?: string): CommandResult {
  const cls = profile.character.activeClassId;
  const key = loadoutKey(cls, slot);
  if (!validLoadoutSlot(slot) || (name !== undefined && !validLoadoutName(name))) return { ok: false, error: "Choose a loadout and a name of 1–24 characters." };
  if (profile.pending?.activeClassId) return { ok: false, error: "Wait for the class switch to finish." };
  const settings = profile.loadoutBuilds?.[key];
  if (action === "save") {
    const art = profile.rift?.equipped[cls];
    (profile.savedLoadouts ??= {})[key] = { ...profile.equipment };
    (profile.loadoutBuilds ??= {})[key] = {
      ...relicGear(profile),
      ...(profile.elder && {elder:ELDER_IDS.filter(id=>profile.elder?.owned[id]?.enabled)}),
      name: name ?? settings?.name ?? `Loadout ${slot}`,
      talentIds: [...(profile.character.talents?.[cls] ?? [])],
      riftArt: art ? { ...art } : null,
    };
    return { ok: true, queued: false };
  }
  const outfit = profile.savedLoadouts?.[key];
  if (!outfit) return { ok: false, error: "Save a loadout first." };
  if (action === "forget") {
    delete profile.savedLoadouts![key];
    if (profile.loadoutBuilds) delete profile.loadoutBuilds[key];
    return { ok: true, queued: false };
  }
  if (action !== "equip") return { ok: false, error: "Choose a loadout action." };
  return applyOwnedLoadout(profile, content, outfit, settings);
}

export function applyOwnedLoadout(
  profile: Profile, content: ContentIndex, outfit: Profile["equipment"],
  settings?: NonNullable<Profile["loadoutBuilds"]>[string],
): CommandResult {
  const cls = profile.character.activeClassId;
  for (const [equipmentSlot, id] of Object.entries(outfit)) {
    const copy = findInstance(profile, id);
    const item = copy && content.items.get(copy.baseId);
    if (!item || item.slot !== equipmentSlot || !canUseItem(item, cls, copy)) return { ok: false, error: "The saved equipment is unavailable." };
  }
  const ids = settings?.talentIds;
  if (ids && selectedTalents(content.talentTrees.get(cls), profile.character.level, ids, profile.character.huntTalentClasses?.includes(cls)).length !== ids.length) {
    return { ok: false, error: "These saved skills are unavailable at this level." };
  }
  const art = settings?.riftArt;
  if (art && (content.riftArts.get(art.id)?.classId !== cls || (profile.rift?.ranks[art.id] ?? 0) < art.rank)) {
    return { ok: false, error: "The saved Rift Art is unavailable." };
  }
  if (settings && (settings.runes!==undefined || settings.relic!==undefined)) {
    const error=checkRelicGear(profile,content,outfit,settings);
    if (error) return {ok:false,error};
    applyRelicGear(profile,outfit,settings);
  }
  if (settings?.elder && profile.elder) {
    pinElder(profile);
    for(const id of ELDER_IDS){
      const level=profile.elder.owned[id];
      if(!level || level.enabled===settings.elder.includes(id))continue;
      level.enabled=!level.enabled;
      level.startMs=profile.clock.simulatedMs;
      profile.elder.revision++;
    }
  }
  const queued = isFightActive(profile);
  const changeSkills = ids && (ids.length || profile.character.talents?.[cls] || profile.pending?.talents?.[cls]);
  if (queued) {
    const pending = profile.pending ??= {};
    pending.equipment = Object.fromEntries(SLOT_ORDER.map(s => [s, outfit[s] ?? null]));
    if (changeSkills) (pending.talents ??= {})[cls] = [...ids];
    if (settings && profile.rift) (pending.riftArts ??= {})[cls] = art ? { ...art } : null;
  } else {
    profile.equipment = { ...outfit };
    if (profile.pending?.equipment) delete profile.pending.equipment;
    if (changeSkills) {
      (profile.character.talents ??= {})[cls] = [...ids];
      if (profile.pending?.talents) delete profile.pending.talents[cls];
    }
    if (settings && profile.rift) {
      if (art) profile.rift.equipped[cls] = { ...art };
      else delete profile.rift.equipped[cls];
      if (profile.pending?.riftArts) delete profile.pending.riftArts[cls];
    }
  }
  return { ok: true, queued };
}
