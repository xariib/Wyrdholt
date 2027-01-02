import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { findInstance, referencedInstanceIds } from "./inventory";
import { isItemLocked } from "./locks";

/** SALVAGE-008 approved test rule; independent of combat and Forge tuning. */
export const SALVAGE_RULES_VERSION = "wyrdholt-salvage-rules/2";
const GOLD_BY_RARITY: Readonly<Record<string, number>> = Object.freeze({
  common: 5, uncommon: 15, rare: 50, epic: 100, legendary: 200, mythic: 500,
});

export function salvageGoldForRarity(rarity: string): number | undefined {
  return Object.hasOwn(GOLD_BY_RARITY, rarity) ? GOLD_BY_RARITY[rarity] : undefined;
}

export interface SalvageInput {
  instanceId: number;
  rulesVersion: string;
  expectedGold: number;
}
export interface SalvageReceipt {
  instanceId: number;
  baseId: string;
  scrap?: number;
  rulesVersion: string;
  gold: number;
}
export type SalvageResult = { ok: true; queued: false; salvage: SalvageReceipt } | { ok: false; error: string };

/** Read-only quote. The command repeats these checks against the current profile. */
export function previewSalvage(profile: Profile, content: ContentIndex, instanceId: number): SalvageResult {
  if (!Number.isSafeInteger(instanceId) || instanceId < 1) return { ok: false, error: "Invalid item copy." };
  const instance = findInstance(profile, instanceId);
  if (!instance) return { ok: false, error: "This item copy is no longer owned." };
  if (instance.ancientOrder || instance.awakened) return { ok: false, error: "Permanent Wyrdsteel gear cannot be salvaged." };
  if (instance.runes) return { ok: false, error: "Remove the Runestones from this copy first." };
  if (isItemLocked(profile, instanceId)) return { ok: false, error: "Locked copies cannot be salvaged. Unlock this copy first." };
  if (instance.tempering) return { ok: false, error: "Remove this copy’s effects before salvaging." };
  if (referencedInstanceIds(profile).has(instanceId)) return { ok: false, error: "Equipped, queued and saved-loadout copies cannot be salvaged." };
  const rarity = content.item(instance.baseId).rarity;
  const gold = salvageGoldForRarity(rarity);
  if (gold === undefined) return { ok: false, error: "This rarity has no salvage reward." };
  const sorting = rarity==="legendary" || rarity==="mythic" ? profile.library?.levels.salvageSorting ?? 0 : 0;
  const scrap = content.rarity(rarity).order + 1 + sorting;
  if (!Number.isSafeInteger((profile.forgeScrap ?? 0) + scrap)) return { ok: false, error: "Scrap balance is full." };
  return { ok: true, queued: false, salvage: { instanceId, baseId: instance.baseId, scrap, rulesVersion: SALVAGE_RULES_VERSION, gold } };
}

/** Exact monotone ownership IDs make retries safe: a consumed ID is never reused. */
export function salvageItem(profile: Profile, content: ContentIndex, input: SalvageInput): SalvageResult {
  if (!input || input.rulesVersion !== SALVAGE_RULES_VERSION || !Number.isSafeInteger(input.expectedGold)) {
    return { ok: false, error: "Salvage preview expired. Review this copy again." };
  }
  const quote = previewSalvage(profile, content, input.instanceId);
  if (!quote.ok) return quote;
  if (input.expectedGold !== quote.salvage.gold) return { ok: false, error: "Salvage reward changed. Review this copy again." };
  if (!Number.isSafeInteger(profile.gold) || profile.gold < 0 || !Number.isSafeInteger(profile.gold + quote.salvage.gold)) {
    return { ok: false, error: "Gold counter exhausted. Nothing was salvaged." };
  }
  // All checks precede the synchronous inventory/Gold mutation. No new save domain.
  profile.inventory.instances = profile.inventory.instances.filter(i => i.id !== input.instanceId);
  profile.gold += quote.salvage.gold;
  profile.forgeScrap = (profile.forgeScrap ?? 0) + quote.salvage.scrap!;
  if (profile.forge?.devItemIds) profile.forge.devItemIds = profile.forge.devItemIds.filter(id => id !== input.instanceId);
  return quote;
}
