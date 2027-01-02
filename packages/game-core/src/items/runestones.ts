import type { BuildSnapshot, ItemInstance, MechanicDef, RelicId, RuneId } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { socketCapacity } from "./awakening";
export type { RelicId, RuneId } from "@emberbound/shared-types";

export const RELICS = {
  bloodfang: { name: "Bloodfang", effect: "Every third hit heals 3% of attack at or below 70% HP." },
  thornheart: { name: "Thornheart", effect: "Return 30% of attack after taking strike damage, once per 2s." },
  stormglass: { name: "Stormglass", effect: "Every fourth attack hits all enemies for 22% of attack, or 33% each against a group." },
  ashenHourglass: { name: "Ashen Hourglass", effect: "Every fifth hit delays the next enemy attack by 450ms, once per 3s." },
  moonstone: { name: "Moonstone", effect: "Start with 4% HP as ward. Every fourth attack adds 2% of attack, up to 6% HP." },
  ironSoul: { name: "Iron Soul", effect: "+5% maximum HP and +10% armor." },
  executionersEye: { name: "Executioner's Eye", effect: "+20% direct damage against foes at or below 30% HP." },
  phoenixFeather: { name: "Phoenix Feather", effect: "Survive one lethal strike per fight at up to 1 HP. Survival effects share this use." },
} as const satisfies Record<RelicId, { name:string; effect:string }>;
export const RELIC_IDS = Object.keys(RELICS) as RelicId[];

export const RUNES = {
  thorns: { name: "Thorns", effect: "Return 5% of attack on taking strike damage, once per 1.5s." },
  venom: { name: "Venom", effect: "Hits poison for 1% of attack each second for 3s. Up to 3 stacks." },
  embers: { name: "Embers", effect: "Critical hits burn for 5% of attack each second for 3s." },
  shelter: { name: "Shelter", effect: "+2% armor." },
  precision: { name: "Precision", effect: "+0.75 percentage points of critical chance." },
  hunger: { name: "Hunger", effect: "Every fifth hit heals 1% of attack." },
  echoes: { name: "Echoes", effect: "Every sixth hit deals 12% of attack as extra magic damage." },
  unity: { name: "Unity", effect: "+1.5% maximum HP." },
} as const satisfies Record<RuneId, { name:string; effect:string }>;
export const RUNE_IDS = Object.keys(RUNES) as RuneId[];

function word(id:string, name:string, runes:readonly [RuneId,RuneId,RuneId], hint:string, effect:string) {
  return { id, name, runes, hint, effect };
}

/** A recipe is an unordered set, never a sequence. Each named word fires once
 * per trigger even when multiple equipped copies spell it. Rune power stacks. */
export const RUNEWORDS = [
  word("brierCrown", "Brier Crown", ["thorns","venom","shelter"], "Guard a poisoned hedge behind a shield.",
    "Every fourth hit on a poisoned or burning target adds 25% of attack as magic damage."),
  word("cinderVeil", "Cinder Veil", ["embers","shelter","unity"], "Keep the last coal safe beneath a shared cloak.",
    "Start with 2% HP as ward. Every fourth strike adds 1.5% of attack, up to 5% HP."),
  word("duskFeast", "Dusk Feast", ["venom","hunger","unity"], "Share a meal beneath the serpent's fang.",
    "At or below half HP, heal 2% of attack per living enemy on every third hit, up to three foes."),
  word("strikingGlass", "Striking Glass", ["precision","echoes","shelter"], "A guarded mirror repeats a perfect shot.",
    "Critical hits delay the next enemy attack by 380ms, once per 4s."),
  word("rootsong", "Rootsong", ["thorns","unity","hunger"], "A hungry bramble binds its roots together.",
    "The first strike that drops you to 35% HP or lower restores 8% maximum HP if you survive."),
  word("twinFangs", "Twin Fangs", ["venom","precision","echoes"], "The serpent repeats a flawless bite.",
    "Every third hit against a foe carrying three of your damage stacks adds 30% of attack as physical damage."),
  word("wildfire", "Wildfire", ["embers","venom","echoes"], "A serpent's flame leaps from pine to pine.",
    "Every fifth attack strikes the pack for 22% of attack each, or 10% against a lone target."),
  word("winterKeep", "Winter Keep", ["shelter","precision","unity"], "Stand together behind a shield and aim true.",
    "Every fourth hit adds 15% of attack plus 25% of armor as physical damage, capped at 35% of attack."),
  word("blackSun", "Black Sun", ["embers","precision","hunger"], "The starving sun takes aim through a spark.",
    "Critical hits heal 3% of attack, once per 2s."),
  word("warmHearth", "Warm Hearth", ["embers","hunger","shelter"], "Feed the flame under a sheltered roof.",
    "The first strike that drops you to 50% HP or lower grants a 7% HP ward if you survive."),
  word("graveToll", "Grave Toll", ["echoes","hunger","thorns"], "A hungry bell rings again in the briars.",
    "Every fourth hit adds 40% of attack as magic damage against targets at or below half HP."),
  word("wovenOath", "Woven Oath", ["unity","echoes","precision"], "Repeat the promise together, word for word.",
    "Every fifth hit grants 10% attack speed for 2s."),
] as const;

export const isRune = (v: unknown): v is RuneId => typeof v === "string" && Object.hasOwn(RUNES, v);
export const isRelic = (v: unknown): v is RelicId => typeof v === "string" && Object.hasOwn(RELICS, v);
export const validRunes = (v: unknown, capacity = 3): v is RuneId[] =>
  Array.isArray(v) && v.length <= capacity && new Set(v).size === v.length && [...v].every(isRune);

export function runeword(runes?: readonly RuneId[]) {
  if (runes?.length !== 3) return;
  return RUNEWORDS.find(w => w.runes.every(id => runes.includes(id)));
}

export function validSocketBuild(content: ContentIndex, build: BuildSnapshot, items: readonly ItemInstance[]) {
  if (build.relic !== undefined && !isRelic(build.relic)) return false;
  const counts: Partial<Record<RuneId,number>> = {};
  for (const item of items) {
    if (item.runes === undefined) continue;
    const def = content.items.get(item.baseId);
    if (!def || !validRunes(item.runes, socketCapacity(def,item)) || !item.runes.length) return false;
    for (const id of item.runes) {
      counts[id] = (counts[id] ?? 0) + 1;
      if (counts[id]! > 3) return false;
    }
  }
  return true;
}

/** All added effects use basic attack counters, guaranteed triggers, or flat
 * stats. Secondary hits cannot create another basic attack or roll for loot. */
export function resolveRunestones(relic: RelicId | undefined, sockets: readonly RuneId[][],
  add: (name:string, mechanic?: MechanicDef) => void) {
  let hpBp = 0, armorBp = 0, criticalBp = 0;
  if (relic) {
    const id = "relic_" + relic;
    let effect: MechanicDef | undefined;
    switch (relic) {
      case "bloodfang": effect = {kind:"nth_hit_heal",id,every:3,potencyBp:300,cooldownMs:0,requiresHpBelowBp:7000}; break;
      case "thornheart": effect = {kind:"on_damaged_retaliate",id,chanceBp:10000,potencyBp:3000,
        damageType:"physical",cooldownMs:2000,appliesDots:0}; break;
      case "stormglass": effect = {kind:"nth_attack_splash",id,every:4,potencyBp:2200,packBp:3300,damageType:"magic"}; break;
      case "ashenHourglass": effect = {kind:"nth_hit_delay",id,every:5,delayMs:450,cooldownMs:3000}; break;
      case "moonstone": effect = {kind:"ward",id,startBp:400,every:4,potencyBp:200,capBp:600}; break;
      case "ironSoul": hpBp += 500; armorBp += 1000; break;
      case "executionersEye": effect = {kind:"execute",id,thresholdBp:3000,bonusBp:2000}; break;
      case "phoenixFeather": effect = {kind:"survive_strike",id,thresholdBp:0}; break;
    }
    add(RELICS[relic].name,effect);
  }
  for (const rune of RUNE_IDS) {
    const count = sockets.filter(s => s.includes(rune)).length;
    if (!count) continue;
    const id = "rune_" + rune;
    let effect: MechanicDef | undefined;
    switch (rune) {
      case "thorns": effect = {kind:"on_damaged_retaliate",id,chanceBp:10000,potencyBp:500*count,
        damageType:"physical",cooldownMs:1500,appliesDots:0}; break;
      case "venom": effect = {kind:"on_hit_dot",id,statusId:id,chanceBp:10000,maxStacks:3,
        tickMs:1000,durationMs:3000,potencyBp:100*count}; break;
      case "embers": effect = {kind:"on_hit_dot",id,statusId:id,chanceBp:10000,maxStacks:1,
        tickMs:1000,durationMs:3000,potencyBp:500*count,criticalOnly:true}; break;
      case "shelter": armorBp += 200*count; break;
      case "precision": criticalBp += 75*count; break;
      case "hunger": effect = {kind:"nth_hit_heal",id,every:5,potencyBp:100*count,cooldownMs:0}; break;
      case "echoes": effect = {kind:"nth_hit_extra_damage",id,every:6,potencyBp:1200*count,damageType:"magic"}; break;
      case "unity": hpBp += 150*count; break;
    }
    add(RUNES[rune].name + (count > 1 ? " ×" + count : ""),effect);
  }
  const found = new Set(sockets.map(runeword));
  for (const w of RUNEWORDS) {
    if (!found.has(w)) continue;
    const id = "word_" + w.id;
    let effect: MechanicDef;
    switch (w.id) {
      case "brierCrown": effect = {kind:"nth_hit_extra_damage",id,every:4,potencyBp:2500,damageType:"magic",requiresTargetDot:true}; break;
      case "cinderVeil": effect = {kind:"ward",id,startBp:200,every:4,potencyBp:150,capBp:500}; break;
      case "duskFeast": effect = {kind:"nth_hit_heal",id,every:3,potencyBp:200,requiresHpBelowBp:5000,perLivingEnemy:true,cooldownMs:0}; break;
      case "strikingGlass": effect = {kind:"critical_delay",id,delayMs:380,cooldownMs:4000}; break;
      case "rootsong": effect = {kind:"health_threshold",id,thresholdBp:3500,healBp:800}; break;
      case "twinFangs": effect = {kind:"nth_hit_extra_damage",id,every:3,potencyBp:3000,damageType:"physical",requiresOwnDotStacks:3}; break;
      case "wildfire": effect = {kind:"nth_attack_splash",id,every:5,potencyBp:1000,packBp:2200,damageType:"magic"}; break;
      case "winterKeep": effect = {kind:"nth_hit_extra_damage",id,every:4,potencyBp:1500,damageType:"physical",
        armorBonus:{potencyBp:2500,attackCapBp:2000}}; break;
      case "blackSun": effect = {kind:"critical_heal",id,potencyBp:300,cooldownMs:2000}; break;
      case "warmHearth": effect = {kind:"health_threshold",id,thresholdBp:5000,wardBp:700}; break;
      case "graveToll": effect = {kind:"nth_hit_extra_damage",id,every:4,potencyBp:4000,damageType:"magic",requiresTargetHpBelowBp:5000}; break;
      case "wovenOath": effect = {kind:"nth_hit_haste",id,every:5,statusId:id,hasteBp:1000,durationMs:2000}; break;
      default: throw Error("Unknown Runeword");
    }
    add(w.name,effect);
  }
  return { hpBp, armorBp, criticalBp };
}
