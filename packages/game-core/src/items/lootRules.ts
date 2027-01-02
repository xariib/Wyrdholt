import { SLOT_ORDER } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { cloneProfile } from "../profile/clone";
import type { Profile } from "../profile/types";
import { forgeIngredients } from "./bulkForge";
import { previewBulkSalvage, salvageItems } from "./bulkSalvage";
import { forgeCeiling, fuse } from "./forge";
import { forgeGoldCost } from "../library/bonuses";
import { canUseItem, findInstance, reservedInstanceIds } from "./inventory";

export type LootAction = "keep" | "salvage" | "merge";

export function setLootRule(profile: Profile, content: ContentIndex, rarity: string, action: LootAction) {
  const config = content.snapshot.forgeConfig;
  if (!config?.rarities.includes(rarity) || !["keep", "merge", "salvage"].includes(action) ||
      (action === "merge" && !config.recipes[rarity])) return { ok: false as const, error: "Choose an available loot rule." };
  if (action === "keep") {
    if (profile.lootRules) {
      delete profile.lootRules[rarity];
      if (!Object.keys(profile.lootRules).length) delete profile.lootRules;
    }
  } else if (profile.lootRules?.[rarity]?.action !== action) {
    (profile.lootRules ??= {})[rarity] = { action, firstId: profile.inventory.nextInstanceId };
  }
  return { ok: true as const, queued: false };
}

// Automatic handling only uses ordinary drops. Crafted pieces and named rewards
// stay in the bag, including the output of each automatic fusion.
function processRules(profile: Profile, content: ContentIndex, incoming?: number[], lootClass = profile.character.activeClassId) {
  const report = { salvaged: [] as number[], materials: [] as number[], outputs: [] as string[], earned: 0, spent: 0, scrap: 0 };
  const rules = profile.lootRules, config = content.snapshot.forgeConfig;
  if (!rules || !config) return report;
  const fresh = new Set(incoming);
  const slots = new Set(incoming?.flatMap(id => {
    const copy = findInstance(profile, id);
    if (!copy) return [];
    const item = content.item(copy.baseId);
    return [item.rarity + "/" + item.slot];
  }));
  const reserved = reservedInstanceIds(profile);
  for (const id of profile.itemLocks?.lockedInstanceIds ?? []) reserved.add(id);
  const materials = new Map<string, number[]>();
  const salvageIds: number[] = [];
  for (const copy of profile.inventory.instances) {
    const source = copy.provenance?.source;
    if ((source && source !== "stage" && source !== "cache") || reserved.has(copy.id)) continue;
    const item = content.item(copy.baseId), rule = rules[item.rarity];
    if (!rule || item.pathId || item.dungeonId || item.uniqueEncounterId || item.signature || item.huntId || !canUseItem(item, lootClass, copy)) continue;
    if (incoming && copy.id < rule.firstId) continue;
    if (rule.action === "salvage") {
      if (!incoming || fresh.has(copy.id)) salvageIds.push(copy.id);
    } else if (lootClass === profile.character.activeClassId) {
      const key = item.rarity + "/" + item.slot;
      if (incoming && !slots.has(key)) continue;
      const group = materials.get(key);
      if (group) group.push(copy.id);
      else materials.set(key, [copy.id]);
    }
  }
  if (salvageIds.length) {
    const quote = previewBulkSalvage(profile, content, salvageIds);
    if (quote.ok && salvageItems(profile, content, { ...quote.bulkSalvage, expectedGold: quote.bulkSalvage.gold }).ok) {
      report.salvaged = salvageIds;
      report.earned = quote.bulkSalvage.gold;
      report.scrap = quote.bulkSalvage.scrap ?? 0;
    }
  }
  const cap = forgeCeiling(profile, config);
  for (const rarity of config.rarities.slice(0, Math.max(0, cap))) {
    const recipe = config.recipes[rarity];
    if (!recipe) continue;
    const gold = forgeGoldCost(profile, recipe.gold);
    for (const slot of SLOT_ORDER) {
      let ids = materials.get(rarity + "/" + slot) ?? [];
      while (ids.length >= recipe.count && profile.gold >= gold) {
        const batch = forgeIngredients(profile, content, ids, recipe.count);
        if (batch.length !== recipe.count) break;
        const result = fuse(profile, content, config, { transactionId: profile.forge?.nextTransactionId ?? 1,
          configVersion: config.version, slot, rarity, instanceIds: batch });
        if (!result.ok) break;
        report.materials.push(...batch);
        report.outputs.push(result.forge.outputBaseId);
        report.spent += result.forge.gold;
        const consumed = new Set(batch);
        ids = ids.filter(id => !consumed.has(id));
      }
    }
  }
  return report;
}

export function handleLootDrop(profile: Profile, content: ContentIndex, id: number, lootClass: string) {
  const copy = findInstance(profile, id);
  if (!copy || !profile.lootRules?.[content.item(copy.baseId).rarity]) return;
  const report = processRules(profile, content, [id], lootClass);
  if (report.salvaged.length || report.outputs.length) return { type: "lootHandled" as const,
    salvaged: report.salvaged.length, merges: report.outputs.length, scrap: report.scrap };
}

function cleanupCandidate(profile: Profile, content: ContentIndex) {
  const candidate = cloneProfile(profile);
  const report = processRules(candidate, content);
  const key = sha256Hex(canonicalJson(report));
  const quote = { key, salvaged: report.salvaged.length, materials: report.materials.length, merges: report.outputs.length,
    earned: report.earned, spent: report.spent, scrap: report.scrap };
  return { candidate, quote };
}
export function previewLootCleanup(profile: Profile, content: ContentIndex) {
  return cleanupCandidate(profile, content).quote;
}
export function applyLootCleanup(profile: Profile, content: ContentIndex, key: string) {
  const { candidate, quote } = cleanupCandidate(profile, content);
  if (quote.key !== key || !(quote.salvaged || quote.merges)) return { ok: false as const, error: "Inventory changed. Preview cleanup again." };
  profile.inventory = candidate.inventory;
  if (candidate.gearHistory) profile.gearHistory = candidate.gearHistory;
  profile.gold = candidate.gold;
  profile.schema = candidate.schema;
  if (candidate.forge) profile.forge = candidate.forge;
  if (candidate.forgeScrap !== undefined) profile.forgeScrap = candidate.forgeScrap;
  return { ok: true as const, queued: false };
}
