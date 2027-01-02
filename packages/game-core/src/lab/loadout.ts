import { SLOT_ORDER, type ElderId, type SlotId } from "@emberbound/shared-types";
import { chosenTalentPath, plannedTalentIds, setTalents } from "../character/talents";
import type { CommandResult } from "../commands/commands";
import type { ContentIndex } from "../content";
import { ELDER_IDS } from "../elder/arms";
import { canUseItem, findInstance } from "../items/inventory";
import { applyOwnedLoadout, loadoutKey, validLoadoutSlot } from "../items/loadouts";
import type { Profile } from "../profile/types";
import { TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION } from "../rules/version";
import type { LabBuild } from "./buildLab";
import { checkRelicGear, relicGear, validRelicGear } from "../items/relicGear";

export interface LabCommand {
  type: "lab";
  action: "apply" | "save";
  build: LabBuild;
  slot?: number;
}

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9_-]{1,100}$/i.test(v);
const positive = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;

/** Only real equipment and toggles cross the command boundary. Hypothetical
 * levels, item templates, prices, balances and simulation results stay local. */
export function isLabCommand(value: unknown): value is LabCommand {
  if (!object(value) || value.type !== "lab" || !object(value.build)
    || Object.keys(value).some(k => !["type", "action", "build", "slot"].includes(k))
    || (value.action === "apply" ? value.slot !== undefined : value.action !== "save" || !validLoadoutSlot(value.slot))) return false;
  const b = value.build;
  if (!id(b.classId) || !validRelicGear(b) || Object.keys(b).some(k => !["classId", "gear", "talentIds", "riftArt", "arms", "relic", "runes"].includes(k))) return false;
  if (b.gear !== undefined && (!object(b.gear) || Object.entries(b.gear).some(([slot, item]) =>
    !SLOT_ORDER.includes(slot as SlotId) || (item !== null && !positive(item))))) return false;
  if (b.talentIds !== undefined && (!Array.isArray(b.talentIds) || b.talentIds.length > 100 || !b.talentIds.every(id))) return false;
  const art = b.riftArt;
  if (art !== undefined && art !== null && (!object(art) || Object.keys(art).length !== 2 || !id(art.id) || !positive(art.rank))) return false;
  return b.arms === undefined || (object(b.arms) && Object.entries(b.arms).every(([key, arm]) =>
    ELDER_IDS.includes(key as ElderId) && object(arm) && Object.keys(arm).length === 1 && typeof arm.enabled === "boolean"));
}

export function labSelection(copy: Profile): LabBuild {
  const cls = copy.character.activeClassId;
  const art = copy.rift?.equipped[cls];
  return {
    classId: cls,
    ...relicGear(copy),
    gear: Object.fromEntries(SLOT_ORDER.map(slot => [slot, copy.equipment[slot] ?? null])),
    talentIds: [...(copy.character.talents?.[cls] ?? [])],
    riftArt: art ? { ...art } : null,
    ...(copy.elder && { arms: Object.fromEntries(ELDER_IDS.filter(id => copy.elder!.owned[id])
      .map(id => [id, { enabled: copy.elder!.owned[id]!.enabled }])) }),
  };
}

/** Recheck at commit time, including lost copies, pending class switches and
 * class path reset rules. A preview is never proof of ownership. */
export function checkLabSelection(p: Profile, content: ContentIndex, build: LabBuild): string | undefined {
  const cls = p.character.activeClassId;
  if (build.classId !== cls || p.pending?.activeClassId) return "Your class changed. Test this build again.";
  if (!isLabCommand({ type: "lab", action: "apply", build })) return "Only owned builds can be applied.";
  for (const slot of SLOT_ORDER) {
    const id = build.gear?.[slot];
    if (typeof id !== "number") continue;
    const item = findInstance(p, id);
    const def = item && content.items.get(item.baseId);
    if (!item || !def || def.slot !== slot || !canUseItem(def, cls, item)) {
      return "A tested item is unavailable. Choose another piece and try again.";
    }
  }
  if (build.talentIds) {
    const tree = content.talentTrees.get(cls);
    if (!build.talentIds.length && tree && chosenTalentPath(tree, plannedTalentIds(p, tree))) {
      return "Reset your skill path before applying an empty skill tree.";
    }
    // setTalents also protects path changes and retired tiers. Isolate its
    // writes to temporary character and pending containers.
    const probe: Profile = { ...p, character: { ...p.character, talents: { ...p.character.talents } },
      pending: p.pending ? { ...p.pending, talents: { ...p.pending.talents } } : null };
    const result = setTalents(probe, content, cls, [...build.talentIds], false);
    if ("error" in result) return result.error;
  }
  const art = build.riftArt;
  if (art && (content.riftArts.get(art.id)?.classId !== cls || (p.rift?.ranks[art.id] ?? 0) < art.rank)) {
    return "Unlock this Rift Art rank first.";
  }
  if (Object.keys(build.arms ?? {}).some(id => !p.elder?.owned[id as ElderId])) return "Unlock the selected Elder Arms first.";
  if (build.relic!==undefined || build.runes!==undefined) {
    const outfit={...p.equipment};
    for (const slot of SLOT_ORDER) {
      const id=build.gear?.[slot];
      if (id===null) delete outfit[slot];
      if (typeof id==="number") outfit[slot]=id;
    }
    return checkRelicGear(p,content,outfit,build);
  }
}

export function playLabCommand(p: Profile, content: ContentIndex, command: LabCommand): CommandResult {
  if (!isLabCommand(command)) return { ok: false, error: "Select an owned build and a valid loadout." };
  const b = command.build;
  const error = checkLabSelection(p, content, b);
  if (error) return { ok: false, error };
  const cls = p.character.activeClassId;
  const outfit = { ...p.equipment };
  for (const slot of SLOT_ORDER) {
    const id = b.gear?.[slot];
    if (id === null) delete outfit[slot];
    else if (typeof id === "number") outfit[slot] = id;
  }
  const key = loadoutKey(cls, command.slot ?? 1);
  const art = b.riftArt === undefined ? p.rift?.equipped[cls] : b.riftArt;
  const settings = {
    ...(b.relic!==undefined && {relic:b.relic}),
    ...(b.runes!==undefined && {runes:Object.fromEntries(Object.entries(b.runes).map(([s,ids])=>[s,[...ids]]))}),
    name: p.loadoutBuilds?.[key]?.name ?? "Loadout " + (command.slot ?? 1),
    talentIds: [...(b.talentIds ?? p.character.talents?.[cls] ?? [])].sort(),
    riftArt: art ? { ...art } : null,
    ...(p.elder && { elder: ELDER_IDS.filter(id => b.arms?.[id]?.enabled ?? p.elder!.owned[id]?.enabled) }),
  };
  let queued = false;
  if (command.action === "save") {
    (p.savedLoadouts ??= {})[key] = outfit;
    (p.loadoutBuilds ??= {})[key] = settings;
  } else {
    const applied = applyOwnedLoadout(p, content, outfit, settings);
    if (!applied.ok) return applied;
    queued = applied.queued;
  }
  if (settings.talentIds.length) p.schema = Math.max(p.schema, TALENTS_AND_HUNTS_SAVE_SCHEMA_VERSION);
  return { ok: true, queued };
}
