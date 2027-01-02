import { roadGearFor } from "./roadGear";
import type { ItemDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { createInstance } from "../items/inventory";
import { deriveSeed, Prng } from "../math/prng";

const catalogs = new WeakMap<ContentIndex, Map<string, ItemDef[]>>();
export function targetsFor(content: ContentIndex, source: string, classId: string) {
  let groups = catalogs.get(content);
  if (!groups) {
    groups = new Map();
    for (const item of content.snapshot.items) {
      if (item.promotionBase || !item.signature) continue;
      const key = item.signature.source + "/" + item.classId;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(item);
    }
    catalogs.set(content, groups);
  }
  return groups.get(source + "/" + classId) ?? [];
}
export function selectedTarget(profile: Profile, content: ContentIndex, source: string, classId: string) {
  const choices = targetsFor(content, source, classId);
  return choices.find(i => i.id === profile.targets?.[source + "/" + classId]) ?? choices[0];
}
export function targetOdds(rule: NonNullable<ItemDef["signature"]>, misses: number, copies = 0) {
  const remaining = Math.max(1, (copies ? rule.repeatHardAt ?? rule.hardAt : rule.hardAt) - misses);
  const chanceBp = remaining === 1 ? 10000 : Math.min(10000, (copies ? rule.repeatBaseBp ?? rule.baseBp : rule.baseBp) + Math.max(0, misses + 1 - rule.softAfter) * rule.riseBp);
  return { chanceBp, remaining };
}
export function awardTarget(profile: Profile, item: ItemDef, seed: number) {
  if (!Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) return;
  const collection = profile.discoveries ??= {};
  const history = collection[item.id] ??= { misses: 0, copies: 0 };
  const odds = targetOdds(item.signature!, history.misses, history.copies);
  if (!new Prng(deriveSeed(seed, item.id)).rollBp(odds.chanceBp)) { history.misses++; return; }
  return grantSignature(profile, item);
}

export function firstZoneSignature(profile: Profile, content: ContentIndex, source: string, classId: string) {
  const preferred = selectedTarget(profile, content, source, classId);
  if (preferred && !profile.discoveries?.[preferred.id]?.copies) return preferred;
  return targetsFor(content, source, classId).find(item => !profile.discoveries?.[item.id]?.copies);
}

export function grantSignature(profile: Profile, item: ItemDef) {
  if (!Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) return;
  const collection = profile.discoveries ??= {};
  const history = collection[item.id] ??= { misses: 0, copies: 0 };
  history.misses = 0;
  history.copies++;
  return createInstance(profile, item.id, { isNew: true, provenance: { source: item.signature!.source } }).id;
}

export function zoneMilestoneGold(order: number, stage: number) { return order * stage * 10; }

export function milestoneGear(content: ContentIndex, order: number, stage: number, classId: string) {
  const zone = content.snapshot.zones.find(z=>z.order===order);
  const rarity = ["uncommon", "rare", "epic", "legendary"][Math.min(3, (zone?.rewardOrder ?? order) - 1)];
  const slot = stage === 5 ? "weapon" : stage === 10 ? "chest" : "ring";
  return (zone && roadGearFor(content,zone.id,classId,slot)) ?? content.snapshot.items.find(i => !i.roadZoneId && i.classId === classId && i.rarity === rarity && i.slot === slot && !i.ancient && !i.pathId && !i.dungeonId && !i.uniqueEncounterId && !i.huntId && !i.signature && !i.promotionBase);
}
