import { SLOT_ORDER, type ForgeConfig, type ForgeReceipt, type SlotId } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { cloneProfile } from "../profile/clone";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { eligibleForgeIds, fuse, forgeCeiling, forgeEffectKey } from "./forge";
import { canUseItem } from "./inventory";
import { forgeGoldCost } from "../library/bonuses";

export interface ForgeSelection { tier: string; mode: "step" | "target" }
export interface ForgeBatch {
  selection: ForgeSelection; key: string; gold: number; steps: ForgeReceipt[]; reason: string;
  leftovers: Record<string, number>;
  shortage?: { kind: "copies" | "gold"; slot: SlotId; rarity: string; available: number; required: number };
}
export function forgeIngredients(profile: Profile, content: ContentIndex, ids: number[], count: number) {
  if (!ids.length) return [];
  const byId = new Map(profile.inventory.instances.map(copy => [copy.id, { item: content.item(copy.baseId), boundClassId: copy.boundClassId }]));
  const effects = new Map<string, number>();
  for (const { item, boundClassId } of byId.values()) {
    const key = forgeEffectKey(item, boundClassId);
    if (key) effects.set(key, (effects.get(key) ?? 0) + 1);
  }
  const materials: number[] = [];
  let anchorEffect: string | undefined;
  // Choose a signature first so its effect is inherited when mixing ordinary materials.
  const items = ids.map(id => ({ id, ...byId.get(id)! }));
  items.sort((a, b) => Number(!!(b.item.huntId || b.item.signature)) - Number(!!(a.item.huntId || a.item.signature)) || a.id - b.id);
  for (const { id, item, boundClassId } of items) {
    const effect = forgeEffectKey(item, boundClassId);
    if (!materials.length && !item.uniqueEncounterId && (item.huntId || item.signature || item.rarity === "legendary")) anchorEffect = effect;
    if (effect && effect !== anchorEffect && effects.get(effect) === 1) continue;
    if (effect) effects.set(effect, effects.get(effect)! - 1);
    materials.push(id);
    if (materials.length === count) break;
  }
  return materials;
}

/** Whether Auto forge can actually complete one protected, affordable recipe. */
export function autoForgeReady(profile: Profile, content: ContentIndex, config: ForgeConfig, dev = false): boolean {
  const cap = forgeCeiling(profile, config, dev);
  if (cap < 1) return false;
  const available = config.rarities.slice(0, cap).filter(rarity => {
    const recipe = config.recipes[rarity];
    return recipe && forgeGoldCost(profile, recipe.gold) <= profile.gold && recipe.count <= profile.inventory.instances.length;
  });
  if (!available.length) return false;
  const eligible = new Set(eligibleForgeIds(profile, content));
  const groups = new Map<string, { slot: SlotId; rarity: string; ids: number[] }>();
  for (const copy of profile.inventory.instances) {
    if (!eligible.has(copy.id)) continue;
    const { slot, rarity } = content.item(copy.baseId);
    if (!available.includes(rarity)) continue;
    const key = slot + "/" + rarity;
    let group = groups.get(key);
    if (!group) { group = { slot, rarity, ids: [] }; groups.set(key, group); }
    group.ids.push(copy.id);
  }
  for (const { slot, rarity, ids } of groups.values()) {
    const count = config.recipes[rarity]!.count;
    if (ids.length < count) continue;
    const materials = forgeIngredients(profile, content, ids, count);
    if (materials.length === count && fuse(cloneProfile(profile), content, config, {
      transactionId: profile.forge?.nextTransactionId ?? 1, configVersion: config.version, slot, rarity, instanceIds: materials,
    }, dev).ok) return true;
  }
  return false;
}

/** Run the same fusions as individual confirmations on an isolated candidate.
 * Restart at the highest affordable tier after every newly made ingredient. */
function plan(profile: Profile, content: ContentIndex, config: ForgeConfig, selection: ForgeSelection, dev: boolean): ForgeBatch {
  const index = config.rarities.indexOf(selection.tier);
  const target = selection.mode === "target" ? index : index + 1;
  const lowest = selection.mode === "target" ? 0 : index;
  const cap = forgeCeiling(profile, config, dev);
  const steps: ForgeReceipt[] = [];
  const initialGold = profile.gold;
  let reason = "";
  let shortage: ForgeBatch["shortage"];
  if (index < 0 || target < 1 || target >= config.rarities.length) reason = "Choose a valid rarity.";
  else if (target > cap) {
    const gate = config.gates.find(g => config.rarities.indexOf(g.maxRarity) >= target);
    reason = gate ? "Unlocks after " + content.zone(gate.zoneId).name + "." : "This tier is locked.";
  } else {
    let made: boolean;
    do {
      made = false;
      shortage = undefined;
      let smallestGap = Infinity;
      for (let tier = target - 1; tier >= lowest && !made; tier--) {
        const rarity = config.rarities[tier]!, recipe = config.recipes[rarity]!;
        const gold = forgeGoldCost(profile, recipe.gold);
        for (const slot of SLOT_ORDER) {
          const ids = forgeIngredients(profile, content, eligibleForgeIds(profile, content, slot, rarity), recipe.count);
          const missing = recipe.count - ids.length;
          if (missing > 0) {
            if (missing < smallestGap) {
              smallestGap = missing;
              shortage = { kind: "copies", slot, rarity, available: ids.length, required: recipe.count };
              reason = "Need " + missing + " more eligible " + rarity + " " + slot + (missing === 1 ? " copy." : " copies.");
            }
            continue;
          }
          if (gold > profile.gold) {
            smallestGap = 0;
            shortage = { kind: "gold", slot, rarity, available: profile.gold, required: gold };
            reason = "Need " + (gold - profile.gold) + " more Gold for " + rarity + " " + slot + ".";
            continue;
          }
          const result = fuse(profile, content, config, { transactionId: profile.forge?.nextTransactionId ?? 1, configVersion: config.version, slot, rarity, instanceIds: ids }, dev);
          if (!result.ok) { shortage = undefined; reason = result.error; continue; }
          steps.push(result.forge);
          made = true;
          break;
        }
      }
    } while (made);
  }
  const leftovers: Record<string, number> = {};
  for (const copy of profile.inventory.instances) {
    const item = content.item(copy.baseId);
    if (!canUseItem(item, profile.character.activeClassId, copy) || config.rarities.indexOf(item.rarity) >= target) continue;
    const label = item.rarity + " " + item.slot;
    leftovers[label] = (leftovers[label] ?? 0) + 1;
  }
  const key = sha256Hex(canonicalJson({ selection, steps, leftovers }));
  return { selection, key, steps, leftovers, gold: initialGold - profile.gold, reason, shortage };
}
export function previewForgeBatch(profile: Profile, content: ContentIndex, config: ForgeConfig, selection: ForgeSelection, dev = false) {
  return plan(cloneProfile(profile), content, config, selection, dev);
}
export function forgeBatch(profile: Profile, content: ContentIndex, config: ForgeConfig, selection: ForgeSelection, key: string, dev = false) {
  const candidate = cloneProfile(profile);
  const quote = plan(candidate, content, config, selection, dev);
  if (!quote.steps.length || quote.key !== key) return { ok: false as const, error: "Materials or Gold changed. Review the batch again." };
  profile.gold = candidate.gold;
  profile.inventory = candidate.inventory;
  if (candidate.gearHistory) profile.gearHistory = candidate.gearHistory;
  profile.forge = candidate.forge!;
  profile.schema = candidate.schema;
  return { ok: true as const, queued: false };
}
