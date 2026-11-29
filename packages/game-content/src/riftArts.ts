import type { MechanicDef, RiftArtDef } from "@emberbound/shared-types";

function art(classId: string, key: string, name: string, description: string,
  mechanic: (id: string, rank: number) => MechanicDef): RiftArtDef {
  const id = classId + "_rift_" + key;
  return { classId, id, name, description, ranks: [6, 9, 15].map((cost, i) => ({ cost, mechanic: mechanic(id, i + 1) })) };
}

export const RIFT_ARTS = [
  art("warrior", "riposte", "Iron Riposte", "After taking a hit to health, retaliate for 45/65/85% attack. 3s cooldown.",
    (id, r) => ({ id, kind: "on_damaged_retaliate", chanceBp: 10_000, potencyBp: 2_500 + 2_000 * r, damageType: "physical", cooldownMs: 3_000, appliesDots: 0 })),
  art("warrior", "breaker", "Siegebreaker", "Every fourth hit strikes the target again for 50/75/100% attack.",
    (id, r) => ({ id, kind: "nth_hit_extra_damage", every: 4, potencyBp: 2_500 + 2_500 * r, damageType: "physical" })),
  art("monk", "breath", "Stillwater Breath", "Every fourth hit heals for 35/55/75% attack. 2s cooldown.",
    (id, r) => ({ id, kind: "nth_hit_heal", every: 4, potencyBp: 1_500 + 2_000 * r, cooldownMs: 2_000 })),
  art("monk", "cadence", "Quickening Form", "Every fourth hit grants 12/18/24% attack speed for 3s.",
    (id, r) => ({ id, kind: "nth_hit_haste", every: 4, statusId: id, hasteBp: 600 + 600 * r, durationMs: 3_000 })),
  art("mage", "brand", "Starfire Brand", "30% of hits apply a 4s burn, up to two stacks. Each stack deals 10/16/22% attack per second.",
    (id, r) => ({ id, kind: "on_hit_dot", statusId: id, chanceBp: 3_000, maxStacks: 2, tickMs: 1_000, durationMs: 4_000, potencyBp: 400 + 600 * r })),
  art("mage", "nova", "Prism Nova", "Every fourth attack hits all living enemies for 35/55/75% attack as magic.",
    (id, r) => ({ id, kind: "nth_attack_splash", every: 4, potencyBp: 1_500 + 2_000 * r, damageType: "magic" })),
  art("ranger", "quarry", "Marked Quarry", "Direct hits deal 20/32/44% more damage to targets below 40% health.",
    (id, r) => ({ id, kind: "execute", thresholdBp: 4_000, bonusBp: 800 + 1_200 * r })),
  art("ranger", "volley", "Crosswind Volley", "Every third attack hits up to two other enemies for 45/65/85% attack and applies on-hit poisons.",
    (id, r) => ({ id, kind: "nth_attack_split", every: 3, targets: 2, potencyBp: 2_500 + 2_000 * r, damageType: "physical", appliesDots: 1 })),
];
