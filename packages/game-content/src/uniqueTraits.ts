import type { DamageType, MechanicDef } from "@emberbound/shared-types";

type Rule<K extends MechanicDef["kind"]> = Omit<Extract<MechanicDef, { kind: K }>, "id" | "kind">;
type Trait = { description: string; mechanics: MechanicDef[] };
export const combineTraits = (first: Trait, second: Trait): Trait =>
  ({ description: first.description + " " + second.description, mechanics: [...first.mechanics, ...second.mechanics] });
const bp = (percent: number) => Math.round(percent * 100);
const ms = (seconds: number) => Math.round(seconds * 1000);
const trait = <K extends MechanicDef["kind"]>(kind: K, rule: NoInfer<Rule<K>>, description: string): Trait =>
  ({ description, mechanics: [{ ...rule, kind, id: "" } as unknown as MechanicDef] });

export const strike = (every: number, power: number, damageType: DamageType,
  condition?: "dot" | "stacks" | "flow" | "ward" | "finish" | "healthy") => {
  const conditions = {
    dot: [{ requiresTargetDot: true }, " against an enemy taking damage over time"],
    stacks: [{ requiresOwnDotStacks: 3 }, " against an enemy with at least three stacks of your damaging statuses"],
    flow: [{ requiresStatus: "flow" }, " during Flow (Mastery 10)"],
    ward: [{ requiresWard: true }, " while ward remains"],
    finish: [{ requiresTargetHpBelowBp: 3500 }, " against an enemy at or below 35% health"],
    healthy: [{ requiresHeroHpAboveBp: 8000 }, " while above 80% health"],
  } as const;
  const [requirement, text] = condition ? conditions[condition] : [{}, ""];
  return trait("nth_hit_extra_damage", { every, potencyBp: bp(power), damageType, ...requirement },
    `Every ${every} basic hits, add a ${damageType} strike for ${power}% of Attack${text}.`);
};

export const heal = (every: number, power: number, cooldown: number, threshold?: number) =>
  trait("nth_hit_heal", { every, potencyBp: bp(power), cooldownMs: ms(cooldown),
    ...(threshold ? { requiresHpBelowBp: bp(threshold) } : {}) },
    `Every ${every} basic hits, heal for ${power}% of Attack${threshold ? ` at or below ${threshold}% health` : ""}. ${cooldown}s cooldown.`);
export const haste = (every: number, power: number, duration: number) =>
  trait("nth_hit_haste", { every, statusId: "unique_haste", hasteBp: bp(power), durationMs: ms(duration) },
    `Every ${every} basic hits, gain ${power}% attack speed for ${duration}s.`);
export const guard = (power: number, cooldown: number) =>
  trait("periodic_guard", { reductionBp: bp(power), cooldownMs: ms(cooldown) },
    `Reduce one incoming basic strike by ${power}% before ward. Ready at the start of combat and ${cooldown}s after use. The last guard in equipment slot order takes precedence.`);
export const overflow = (power: number, cap: number) =>
  trait("overheal_ward", { potencyBp: bp(power), capBp: bp(cap) },
    `Store ${power}% of excess healing as ward, up to ${cap}% of maximum health.`);
export const ward = (start: number, every: number, power: number, cap: number, empty = false) =>
  trait("ward", { startBp: bp(start), every, potencyBp: bp(power), capBp: bp(cap), ...(empty ? { onlyWhenEmpty: true } : {}) },
    `Start with ${start}% maximum health as ward. Every ${every} basic attacks, add ${power}% of Attack as ward${empty ? " if ward is empty" : ""}. Shared cap of at least ${cap}% maximum health.`);
export const spend = (every: number, power: number, cost: number) =>
  trait("nth_hit_extra_damage", { every, damageType: "magic", potencyBp: bp(power), spendWardBp: bp(cost) },
    `Every ${every} basic hits, spend available ward up to ${cost}% of Attack. If you spend any, add a magic strike for ${power}% of Attack plus the ward spent.`);
export const echo = (chance: number, power: number) =>
  trait("on_hit_echo", { chanceBp: bp(chance), potencyBp: bp(power), damageType: "magic" },
    `Basic attacks have a ${chance}% chance to echo for ${power}% of Attack as magic damage.`);
export const splash = (every: number, power: number) =>
  trait("nth_attack_splash", { every, potencyBp: bp(power), damageType: "magic" },
    `Every ${every} basic attacks, hit all surviving enemies for ${power}% of Attack as magic damage.`);
export const dot = (status: "burn" | "bleed" | "poison", power: number, duration: number, stacks: number, chance: number, critical = false) =>
  trait("on_hit_dot", { statusId: status, potencyBp: bp(power), durationMs: ms(duration), maxStacks: stacks,
    tickMs: 1000, chanceBp: bp(chance), ...(critical ? { criticalOnly: true } : {}) },
    `Each ${critical ? "critical basic" : "basic"} hit has a ${chance}% chance to inflict a separate ${status} for ${power}% of Attack per second for ${duration}s, up to ${stacks} ${stacks === 1 ? "stack" : "stacks"}.`);
export const weave = (every: number, power: number, cooldown: number) =>
  trait("weave_heal", { every, potencyBp: bp(power), cooldownMs: ms(cooldown) },
    `Every ${every} basic hits, consume one stack of your oldest damaging status on the surviving target to heal for ${power}% of Attack. ${cooldown}s cooldown.`);
export const retort = (chance: number, power: number, cooldown: number, bleed = false) =>
  trait("on_damaged_retaliate", { chanceBp: bp(chance), potencyBp: bp(power), damageType: "physical",
    cooldownMs: ms(cooldown), appliesDots: bleed ? 1 : 0 },
    `A basic strike that damages your health has a ${chance}% chance to provoke a physical counter for ${power}% of Attack${bleed ? " that applies class Bleed" : ""}. ${cooldown}s cooldown.`);
export const armorHit = (every: number, power: number, armor: number, cap: number) =>
  trait("nth_hit_extra_damage", { every, potencyBp: bp(power), damageType: "physical", armorBonus: { potencyBp: bp(armor), attackCapBp: bp(cap) } },
    `Every ${every} basic hits, add a physical strike for ${power}% of Attack plus ${armor}% of Armor. Armor can add up to ${cap}% of Attack.`);
export const execute = (threshold: number, power: number) =>
  trait("execute", { thresholdBp: bp(threshold), bonusBp: bp(power) },
    `Direct hits deal ${power}% more damage to enemies at or below ${threshold}% health.`);
export const pierce = (power: number) =>
  trait("armor_pierce", { pierceBp: bp(power) }, `Direct hits ignore ${power}% of enemy armor.`);
export const opening = (power: number, damageType: DamageType = "physical") =>
  trait("opening_strike", { potencyBp: bp(power), damageType },
    `The first basic attack against each new target adds a ${damageType} strike for ${power}% of Attack if the target survives.`);
export const switchTarget = (power: number, duration: number) =>
  trait("new_target_haste", { hasteBp: bp(power), durationMs: ms(duration) },
    `Changing basic-attack targets grants ${power}% attack speed for ${duration}s. The first target gives no haste.`);
export const delay = (every: number, seconds: number, cooldown: number) =>
  trait("nth_hit_delay", { every, delayMs: ms(seconds), cooldownMs: ms(cooldown) },
    `Every ${every} basic hits, delay the target's next basic attack by ${seconds}s. ${cooldown}s cooldown.`);
export const critHeal = (power: number, cooldown: number) =>
  trait("critical_heal", { potencyBp: bp(power), cooldownMs: ms(cooldown) },
    `A critical basic hit heals for ${power}% of Attack. ${cooldown}s cooldown.`);
export const critDelay = (seconds: number, cooldown: number) =>
  trait("critical_delay", { delayMs: ms(seconds), cooldownMs: ms(cooldown) },
    `A critical basic hit delays the struck enemy's next basic attack by ${seconds}s. ${cooldown}s cooldown.`);
export const threshold = (health: number, power: number, mode: "ward" | "heal") =>
  trait("health_threshold", { thresholdBp: bp(health), [mode === "ward" ? "wardBp" : "healBp"]: bp(power) },
    `The first surviving enemy basic strike that crosses ${health}% health from above ${mode === "ward"
      ? `grants ${power}% of maximum health as ward` : `heals ${power}% of maximum health`}.`);
export const recover = (health: number, power: number, duration: number, cooldown: number) =>
  trait("wounded_haste", { thresholdBp: bp(health), hasteBp: bp(power), durationMs: ms(duration), cooldownMs: ms(cooldown) },
    `An enemy basic strike that wounds you at or below ${health}% health grants ${power}% attack speed for ${duration}s. ${cooldown}s cooldown.`);
export const cleanse = (every: number, cooldown: number) =>
  trait("purge_dot", { every, cooldownMs: ms(cooldown) },
    `Every ${every} basic hits, remove one hostile damaging status and its stacks. ${cooldown}s cooldown.`);
export const scatter = (every: number, power: number, damageType: DamageType, targets: 1 | 2 = 1) =>
  trait("nth_attack_split", { every, potencyBp: bp(power), damageType, targets, appliesDots: 1 },
    `Every ${every} basic attacks, strike up to ${targets} other ${targets === 1 ? "enemy" : "enemies"} for ${power}% of Attack as ${damageType} damage and apply class damage over time.`);
export const finish = (power: number, cooldown: number) =>
  trait("basic_finish", { healBp: bp(power), cooldownMs: ms(cooldown) },
    `A killing blow from a basic attack heals for ${power}% of Attack. ${cooldown}s cooldown.`);
export const burst = (status: "poison" | "bleed" | "burn", stacks: number, seconds: number) =>
  trait("stack_burst", { statusId: status, minStacks: stacks, potencyBp: bp(seconds * 100) },
    `A basic hit leaving at least ${stacks} class ${status} stacks on the target consumes that line for ${seconds} seconds of its current tick damage at once.`);

export type { Trait };
