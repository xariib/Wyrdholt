import { SLOT_ORDER, type ItemDef, type ForgeConfig, type ForgeInput, type ForgeReceipt, type ForgeState } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { canonicalJson } from "../hash/canonical";
import { deriveSeed, Prng } from "../math/prng";
import { canDiscoverItem, canUseItem, createInstance, findInstance, reservedInstanceIds } from "./inventory";
import { isItemLocked, ITEM_LOCK_SAVE_SCHEMA_VERSION } from "./locks";
import { activeBossAttempt } from "../boss/progress";
import { forgeGoldCost } from "../library/bonuses";

const effectKeys = new WeakMap<ItemDef, string>();
export function forgeEffectKey(item: ItemDef, boundClassId?: string): string | undefined {
  if (!item.effect) return undefined;
  let key = effectKeys.get(item);
  if (!key) {
    key = canonicalJson([item.classId ?? "", item.effect.mechanics]);
    effectKeys.set(item, key);
  }
  return boundClassId ? key + "/" + boundClassId : key;
}

export const FORGE_RULES_VERSION = "wyrdholt-forge-rules/1";
export function forgeCeiling(profile: Profile, config: ForgeConfig, allowDev = false): number {
  if (allowDev && profile.forge?.devUnlocked) return config.rarities.length - 1;
  return config.gates.reduce((cap, gate) => profile.adventure.zones[gate.zoneId]?.cleared ? Math.max(cap, config.rarities.indexOf(gate.maxRarity)) : cap, -1);
}
export function forgeState(profile: Profile): ForgeState {
  profile.schema = Math.max(profile.schema, profile.itemLocks ? ITEM_LOCK_SAVE_SCHEMA_VERSION : 2);
  return profile.forge ??= { version: 1, nextTransactionId: 1 };
}
export function eligibleForgeIds(profile: Profile, content: ContentIndex, slot?: string, rarity?: string): number[] {
  const reserved = reservedInstanceIds(profile);
  const locked = new Set(profile.itemLocks?.lockedInstanceIds ?? []);
  return profile.inventory.instances.filter(copy => {
    if (reserved.has(copy.id) || locked.has(copy.id)) return false;
    const item = content.item(copy.baseId);
    return (!slot || item.slot === slot) && (!rarity || item.rarity === rarity)
      && canUseItem(item, profile.character.activeClassId, copy);
  }).map(copy => copy.id);
}
/** Signature gear takes precedence, then the oldest Legendary sets the Mythic identity. */
export function promotedResult(profile: Profile, content: ContentIndex, ids: number[], outputRarity: string): ItemDef | undefined {
  const materials = [...ids].sort((a, b) => a - b).flatMap(id => {
    const copy = findInstance(profile, id);
    if (!copy) return [];
    const definition = content.item(copy.baseId);
    return definition.uniqueEncounterId ? [] : [definition];
  });
  const anchor = materials.find(i => i.huntId || i.signature) ?? materials.find(i => i.rarity === "legendary");
  const result = anchor && content.items.get((anchor.promotionBase ?? anchor.id) + "_" + outputRarity);
  return result?.uniqueEncounterId ? undefined : result;
}

export type ForgeResult = { ok: true; queued: false; forge: ForgeReceipt; repeated: boolean; lostEffects?: string[] } | { ok: false; error: string };
export function fuse(profile: Profile, content: ContentIndex, config: ForgeConfig, input: ForgeInput, allowDev = false, authoritySeed?: number): ForgeResult {
  const fail = (error: string): ForgeResult => ({ ok: false, error });
  if (!Number.isSafeInteger(input.transactionId) || input.transactionId < 1 || !Array.isArray(input.instanceIds) || input.instanceIds.some(id => !Number.isSafeInteger(id) || id < 1)) return fail("Invalid Forge input.");
  const ids = [...input.instanceIds].sort((a, b) => a - b);
  const mode = input.mode ?? "configured";
  const inputKey = canonicalJson({ transactionId: input.transactionId, configVersion: input.configVersion,
    slot: input.slot, rarity: input.rarity, mode, instanceIds: ids });
  const next = profile.forge?.nextTransactionId ?? 1;
  if (input.transactionId < next) {
    const last = profile.forge?.lastReceipt;
    return last?.transactionId === input.transactionId && last.inputKey === inputKey ? { ok: true, queued: false, forge: last, repeated: true } : fail("This Forge action is already settled or stale.");
  }
  if (input.transactionId !== next || input.configVersion !== config.version) return fail("Forge preview expired. Review the recipe again.");
  if (!["configured", "normal", "critical"].includes(mode) || (mode !== "configured" && !allowDev)) return fail("Forced outcomes are DEV-only.");
  if (!SLOT_ORDER.includes(input.slot)) return fail("Invalid equipment slot.");
  const recipe = config.recipes[input.rarity];
  const index = config.rarities.indexOf(input.rarity), cap = forgeCeiling(profile, config, allowDev);
  if (!recipe || index < 0 || index >= config.rarities.length - 1) return fail("This rarity has no fusion recipe.");
  if (cap < index + 1) return fail("Clear more Adventure content to unlock this Forge tier.");
  if (ids.length !== recipe.count || new Set(ids).size !== ids.length || ids.some(id => !Number.isSafeInteger(id))) return fail(`Select exactly ${recipe.count} different item copies.`);
  const reserved = reservedInstanceIds(profile);
  for (const id of ids) {
    const instance = findInstance(profile, id);
    if (!instance) return fail("A selected item is no longer owned.");
    if (isItemLocked(profile, id)) return fail("A selected item copy is locked. Unlock it in Gear before using it in Forge.");
    if (reserved.has(id)) return fail("Equipped, queued and saved-loadout items cannot be consumed.");
    const item = content.item(instance.baseId);
    if (item.uniqueEncounterId && !canUseItem(item, profile.character.activeClassId, instance)) return fail("Encounter materials must belong to your active class.");
    if (item.slot !== input.slot || item.rarity !== input.rarity) return fail("All materials must share the selected slot and rarity.");
  }
  if (!Number.isSafeInteger(recipe.gold) || recipe.gold < 0) return fail("Invalid Forge price.");
  const gold = forgeGoldCost(profile, recipe.gold);
  if (profile.gold < gold) return fail("Not enough Gold.");
  // A preview reserves no items. Keep its random draw fixed until a fusion actually commits.
  const seed = authoritySeed ?? deriveSeed(profile.masterSeed, `${FORGE_RULES_VERSION}|${config.version}|draw|${input.transactionId}`);
  const rng = new Prng(seed);
  const rolled = rng.rollBp(recipe.criticalBp);
  const critical = index < 3 && (mode === "critical" || (mode === "configured" && rolled)) && index + 2 <= Math.min(cap, config.rarities.length - 1);
  const outputRarity = config.rarities[index + (critical ? 2 : 1)]!;
  const pool = content.snapshot.items
    .filter(i => i.slot === input.slot && i.rarity === outputRarity && canDiscoverItem(i, profile.character.activeClassId, profile.character.level))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const promotion = promotedResult(profile, content, ids, outputRarity);
  if (!promotion && !pool.length) return fail("No valid output exists for this recipe.");
  const output = promotion ?? pool[rng.nextInt(pool.length)]!;
  const selectedIds = new Set(ids);
  const consumedEffects = new Map<string, string>();
  for (const id of ids) {
    const copy = findInstance(profile, id)!;
    const item = content.item(copy.baseId), key = forgeEffectKey(item, copy.boundClassId);
    if (key) consumedEffects.set(key, item.effect!.name);
  }
  consumedEffects.delete(forgeEffectKey(output) ?? "");
  if (consumedEffects.size) {
    for (const copy of profile.inventory.instances) {
      if (selectedIds.has(copy.id)) continue;
      const item = content.item(copy.baseId);
      consumedEffects.delete(forgeEffectKey(item, copy.boundClassId) ?? "");
    }
    if (consumedEffects.size && input.consumeLastEffects !== true) return fail("Keep one copy of " + [...consumedEffects.values()].join(", ") + ".");
  }
  const active = activeBossAttempt(profile);
  const requiredIds = active && content.hunts.has(active.record.encounter.bossId) ? 2 : 1;
  if (!Number.isSafeInteger(profile.inventory.nextInstanceId + requiredIds) || !Number.isSafeInteger(next + 1)) return fail("Inventory counter exhausted.");
  // All validation and random resolution precede this synchronous atomic mutation.
  profile.inventory.instances = profile.inventory.instances.filter(i => !selectedIds.has(i.id));
  profile.gold -= gold;
  const item = createInstance(profile, output.id, { isNew: true, provenance: { source: "forge-v1" } });
  const state = forgeState(profile);
  const receipt: ForgeReceipt = { transactionId: next, inputKey, rulesVersion: FORGE_RULES_VERSION, configVersion: config.version, slot: input.slot, rarity: input.rarity, consumedIds: ids, count: recipe.count, gold, seed, draws: rng.draws, critical, outputRarity, outputBaseId: item.baseId, outputInstanceId: item.id, mode };
  state.nextTransactionId++; state.lastReceipt = receipt;
  if (state.devItemIds) state.devItemIds = state.devItemIds.filter(id => !selectedIds.has(id));
  return { ok: true, queued: false, forge: receipt, repeated: false,
    ...(consumedEffects.size ? { lostEffects: [...new Set(consumedEffects.values())] } : {}) };
}
