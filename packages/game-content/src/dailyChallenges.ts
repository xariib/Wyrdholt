import type { ContentSnapshot, HuntDef, ItemDef, SlotId } from "@emberbound/shared-types";

import { promotedGear } from "./overhaul";
import { withMechanicId } from "./mechanicTemplate";

interface Challenger {
  id: string;
  name: string;
  sprite: string;
  source: string;
  rewardName: string;
  slot: SlotId;
  attackRateMilli: number;
  armor: number;
  damageType: "physical" | "magic";
  rotation: number;
}

const challengers: Challenger[] = [
  { id: "hunt_mossfang", name: "Mossfang", sprite: "wolf", source: "hunt_brambleback", rewardName: "Mossfang Hood", slot: "head", attackRateMilli: 1380, armor: 4, damageType: "physical", rotation: 1 },
  { id: "hunt_barkbreaker", name: "Barkbreaker", sprite: "brute", source: "hunt_gloamweaver", rewardName: "Barkbreaker Cuirass", slot: "chest", attackRateMilli: 650, armor: 22, damageType: "physical", rotation: 1 },
  { id: "hunt_ashrunner", name: "Ashrunner", sprite: "hound", source: "hunt_cindermaw", rewardName: "Ashrunner Greaves", slot: "boots", attackRateMilli: 1480, armor: 10, damageType: "magic", rotation: 1 },
  { id: "hunt_rift_cairn", name: "Cairn Colossus", sprite: "golem", source: "hunt_rift_ironroot", rewardName: "Cairn Gauntlets", slot: "gloves", attackRateMilli: 570, armor: 26, damageType: "physical", rotation: 2 },
  { id: "hunt_rift_emberveil", name: "Emberveil Seer", sprite: "imp", source: "hunt_rift_glasswing", rewardName: "Emberveil Crown", slot: "head", attackRateMilli: 1250, armor: 9, damageType: "magic", rotation: 3 },
];

export function withDailyChallenges(previous: ContentSnapshot): ContentSnapshot {
  const hunts: HuntDef[] = (previous.hunts ?? []).map(hunt => ({
    ...hunt, dailySlot: hunt.rift?.half ?? 0,
    xp: hunt.rift ? 1500 : hunt.xp * 3, mastery: hunt.rift ? 240 : hunt.mastery * 4,
    boss: { ...hunt.boss, tiers: hunt.boss.tiers.map(tier => ({ ...tier,
      hpBudget: Math.round(tier.hpBudget * 1.25), dpsBudget100: Math.round(tier.dpsBudget100 * 1.15) })) },
    ...(hunt.rift ? { rift: { ...hunt.rift, scaling: hunt.rift.scaling.map(point => ({ ...point,
      hpBudget: Math.round(point.hpBudget * 1.18), dpsBudget100: Math.round(point.dpsBudget100 * 1.12) })) } } : {}),
  }));
  const items = [...previous.items];
  for (const foe of challengers) {
    const source = hunts.find(hunt => hunt.boss.id === foe.source)!;
    const rewards: Record<string, string> = {};
    for (const [classId, sourceId] of Object.entries(source.rewards)) {
      const prior = previous.items.find(item => item.id === sourceId)!;
      const model = previous.items.find(item => item.classId === classId && item.slot === foe.slot &&
        item.rarity === prior.rarity && !item.artworkBase && !item.promotionBase && !item.huntId)!;
      const id = foe.id + "_" + classId;
      rewards[classId] = id;
      const item: ItemDef = { ...prior, id, name: foe.rewardName, huntId: foe.id, slot: foe.slot, icon: model.icon,
        artworkBase: model.id, stats: { ...model.stats, armor: (model.stats.armor ?? 0) + 2 },
        effect: { ...prior.effect!, mechanics: prior.effect!.mechanics.map((m, i) => withMechanicId(m, id + "_" + i)) } };
      items.push(item, ...promotedGear(item));
    }
    hunts.push({ ...source, dailySlot: foe.rotation, rewards,
      boss: { ...source.boss, id: foe.id, name: foe.name, sprite: foe.sprite, attackRateMilli: foe.attackRateMilli, armor: foe.armor, damageType: foe.damageType } });
  }
  return { ...previous, hunts, items };
}
