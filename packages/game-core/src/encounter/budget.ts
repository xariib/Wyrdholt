import type { BossFightRecord, DamageType, EnemyArchetypeDef, PartyWaveDef, SoloBossDef, SoloBossTierDef, StageDef, UniqueEnemyBehavior, ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { BP, HP_SCALE, mulDivRound } from "../math/fixed";
import { deriveSeed, Prng } from "../math/prng";
import type { RuleEffects } from "../rules/modifiers";
import { ASHEN_KING_ID } from "../boss/progress";

export interface EnemyInit {
  cocoon?: EnemyArchetypeDef["cocoon"];
  drakeEruption?: EnemyArchetypeDef["drakeEruption"];
  mirrorGuard?: EnemyArchetypeDef["mirrorGuard"];
  tidalSurge?: EnemyArchetypeDef["tidalSurge"];
  frostMantle?: EnemyArchetypeDef["frostMantle"];
  kingForms?: SoloBossDef["kingForms"];
  behavior?: UniqueEnemyBehavior;
  rootHeal?: EnemyArchetypeDef["rootHeal"];
  id: string;
  index: number;
  archetypeId: string;
  name: string;
  maxHp100: number;
  /** Raw damage per hit, x100. */
  hitDamage100: number;
  attackRateMilli: number;
  armor: number;
  damageType: DamageType;
  sprite: string;
}

export interface EncounterSetup {
  zone: ZoneDef;
  stage: StageDef;
  enemies: EnemyInit[];
}

export interface BossEncounterSetup {
  boss: SoloBossDef;
  tier: number;
  enemies: [EnemyInit, ...EnemyInit[]];
}

// Keep the encounter and replay rule selectors together. Other zones and
// unique substitutions reuse the same archetypes without the boss phases.
export function adventureBossPhase(content: ContentIndex, zoneId: string, stageIndex: number) {
  if (zoneId === "hollow_realm" || zoneId === "worldtree") {
    const stage = content.zones.get(zoneId)?.stages[stageIndex];
    const [elite, boss] = zoneId === "worldtree" ? ["gallows_knight","aldren"] : ["veil_knight","orren"];
    const lead = stage?.role === "elite" ? elite : stage?.role === "boss" ? boss : undefined;
    if (lead && stage?.enemies[0] === lead) {
      const mirrorGuard = content.enemy(lead).mirrorGuard;
      if (mirrorGuard) return { mirrorGuard };
    }
    return;
  }
  if (zoneId !== "darkwood" && zoneId !== "ashen_mountains" && zoneId !== "frostveil_peaks" && zoneId !== "sunken_kingdom") return;
  const stage = content.zones.get(zoneId)?.stages[stageIndex];
  if (stage?.role !== "boss") return;
  if (zoneId === "sunken_kingdom" && stage.enemies[0] === "vaelora") {
    const tidalSurge = content.enemy("vaelora").tidalSurge;
    if (tidalSurge) return { tidalSurge };
  }
  if (zoneId === "frostveil_peaks" && stage.enemies[0] === "skadiir") {
    const frostMantle = content.enemy("skadiir").frostMantle;
    if (frostMantle) return { frostMantle };
  }
  if (zoneId === "darkwood" && stage.enemies.join("/") === "hollow_matron/matron_brood/matron_brood") {
    const cocoon = content.enemy("hollow_matron").cocoon;
    if (cocoon) return { cocoon };
  }
  if (zoneId === "ashen_mountains" && stage.enemies[0] === "caldera_drake") {
    const drakeEruption = content.enemy("caldera_drake").drakeEruption;
    if (drakeEruption) return { drakeEruption };
  }
}

export function kingForms(content: ContentIndex, bossId: string, tier: number): SoloBossDef["kingForms"] {
  if (bossId === ASHEN_KING_ID && tier >= 1 && tier <= 5) return content.soloBosses.get(bossId)?.kingForms;
  return undefined;
}

function enemyInit(
  archetype: Omit<EnemyArchetypeDef, "hpWeight" | "damageWeight">,
  index: number,
  hp100: number,
  dps100: number,
): EnemyInit {
  return {
    id: `e${index}`,
    index,
    archetypeId: archetype.id,
    name: archetype.name,
    maxHp100: Math.max(HP_SCALE, hp100),
    hitDamage100: Math.max(1, mulDivRound(dps100, 1000, archetype.attackRateMilli)),
    attackRateMilli: archetype.attackRateMilli,
    armor: archetype.armor,
    damageType: archetype.damageType,
    sprite: archetype.sprite,
  };
}

/** Shared by combat, replays and the stage heading. No draw from combat or loot. */
export function stageFormation(stage: StageDef, seed: number): string[] {
  return stage.floodEnemies && (deriveSeed(seed, "formation/tide") & 1) ? stage.floodEnemies : stage.enemies;
}

/**
 * Build an encounter from its stage budget. Members SHARE the stage HP and
 * damage budgets by archetype weight — three enemies are not three
 * full-strength copies. Count changes the combat problem (more attack
 * events, more value for multi-target effects), not the total budget.
 */
export function buildEncounter(
  content: ContentIndex,
  zoneId: string,
  stageIndex: number,
  effects: RuleEffects,
  characterLevel?: number,
  uniqueId?: string,
  seed = 0,
  classId?: string,
  watchfire?: boolean,
  resolveRank = 0,
  resolveTraining = false,
): EncounterSetup {
  const zone = content.zone(zoneId);
  const base = zone.stages[stageIndex];
  const stage = base?.floodEnemies ? { ...base, enemies: stageFormation(base, seed) } : base;
  if (!stage) throw new Error(`Zone ${zoneId} has no stage ${stageIndex}`);
  const fire=watchfire && zone.watchfires?.find(w=>w.stage===stageIndex+1);
  if (fire && characterLevel !== undefined) {
    const missing=Math.max(0,fire.level-characterLevel-(resolveTraining?2:0));
    if(fire.hpPressureBp) effects={...effects,enemyHpBp:mulDivRound(effects.enemyHpBp,BP+missing*fire.hpPressureBp,BP)};
    const bonus = missing*fire.pressureBp;
    effects = { ...effects, enemyDamageBp: mulDivRound(effects.enemyDamageBp,BP+bonus,BP) };
  } else if (stage.levelPressure && characterLevel !== undefined) {
    const bonus = bossLevelDamageBonusBp(stage, characterLevel);
    effects = { ...effects, enemyDamageBp: mulDivRound(effects.enemyDamageBp, BP + bonus, BP) };
  } else if (stage.underlevelDamageBpPerLevel && characterLevel !== undefined && characterLevel < stage.level) {
    const bonus = Math.min(2, stage.level - characterLevel) * stage.underlevelDamageBpPerLevel;
    effects = { ...effects, enemyDamageBp: mulDivRound(effects.enemyDamageBp, BP + bonus, BP) };
  }
  // Scale direct hits before armor. Never weaken a Unique Encounter borrowing the budget.
  const guard = stage.role === "boss" && !uniqueId && classId ? zone.bossGuardBp?.[classId] : undefined;
  if (guard) effects = { ...effects, enemyDamageBp: mulDivRound(effects.enemyDamageBp, BP - guard, BP) };
  if(resolveRank && zone.resolve && !uniqueId && stage.role!=="normal"){
    effects={...effects, enemyDamageBp:mulDivRound(effects.enemyDamageBp,BP-600*resolveRank,BP),
      enemyHpBp:mulDivRound(effects.enemyHpBp,BP-300*resolveRank,BP)};
  }
  const normal = buildWaveEnemies(content, stage, effects);
  if (fire && stage.role==="elite" && normal[0]) {
    const lead=normal[0];
    lead.name=["Ashbound ","Ironbound ","Flamebound "][Math.floor(stageIndex/5)]+lead.name;
    if(stageIndex===4) lead.attackRateMilli=mulDivRound(lead.attackRateMilli,115,100);
    if(stageIndex===9) lead.armor+=5;
    if(stageIndex===14) lead.maxHp100=mulDivRound(lead.maxHp100,120,100);
  }
  if (uniqueId === undefined) {
    // Only the authored Adventure pair channels. A unique encounter borrows
    // the stage budget but has its own single opponent and behavior.
    const heal = content.rootHeal(zone.id, stage.index);
    if (heal && normal[1]) normal[1].rootHeal = heal;
    const phase = adventureBossPhase(content, zone.id, stage.index);
    if (phase && normal[0]) Object.assign(normal[0], phase);
    return { zone, stage, enemies: normal };
  }
  const hunt = zone.uniqueEncounter;
  if (!hunt || hunt.id !== uniqueId || stage.role !== "boss") throw new Error("Unique encounter does not match the zone boss");

  // The hero attacks in slot order. Adds that survive the lead boss keep damaging
  // the hero; a defeated lead boss contributes nothing during the cleanup.
  // Weight each member's DPS by the fraction of total HP consumed before its death.
  const totalHp = normal.reduce((sum, enemy) => sum + enemy.maxHp100, 0);
  let clearedHp = 0, averageDps100 = 0, armorHp = 0;
  for (const enemy of normal) {
    clearedHp += enemy.maxHp100;
    armorHp += enemy.armor * enemy.maxHp100;
    const dps100 = mulDivRound(enemy.hitDamage100, enemy.attackRateMilli, 1_000);
    averageDps100 += mulDivRound(dps100, clearedHp, totalHp);
  }
  const lead = normal[0]!;
  const range = content.snapshot.config.uniqueEncounters?.strengthBp;
  // Use a separate stream so a strength roll does not change hit or loot randomness.
  const strength = range && range.min + new Prng(deriveSeed(seed, "unique/strength")).nextInt(range.max - range.min + 1);
  const unique = enemyInit({ ...lead, id: hunt.id, name: hunt.name, sprite: hunt.sprite,
    armor: mulDivRound(armorHp, 1, totalHp) }, 0,
    mulDivRound(totalHp, strength ?? hunt.hpBp, BP), mulDivRound(averageDps100, strength ?? hunt.damageBp, BP));
  return { zone, stage, enemies: [{ ...unique, behavior: hunt.behavior }] };
}

export function buildWaveEnemies(content: Pick<ContentIndex, "enemy">, wave: PartyWaveDef, effects: RuleEffects): EnemyInit[] {
  const archetypes = wave.enemies.map((id) => content.enemy(id));
  let hpWeights = 0;
  let damageWeights = 0;
  for (const a of archetypes) {
    hpWeights += a.hpWeight;
    damageWeights += a.damageWeight;
  }
  const hpBudget100 = mulDivRound(wave.hpBudget * HP_SCALE, effects.enemyHpBp, BP);
  const dpsBudget100 = mulDivRound(wave.dpsBudget100, effects.enemyDamageBp, BP);
  return archetypes.map((a, index) => {
    const hp100 = mulDivRound(hpBudget100, a.hpWeight, hpWeights);
    const dps100 = mulDivRound(dpsBudget100, a.damageWeight, damageWeights);
    return enemyInit(a, index, hp100, dps100);
  });
}

export function bossLevelDamageBonusBp(tier: SoloBossTierDef, level: number): number {
  const pressure = tier.levelPressure;
  return pressure ? Math.max(0, pressure.level - level) * pressure.damageBpPerLevel : 0;
}

export function buildBossEncounter(
  content: ContentIndex,
  { bossId, tier }: BossFightRecord["encounter"],
  effects: RuleEffects,
  characterLevel: number,
): BossEncounterSetup {
  const { boss, budget: base } = content.soloBossTier(bossId, tier);
  let budget = base;
  const scale = content.hunts.get(bossId)?.rift?.scaling;
  if (scale) {
    const upper = scale.findIndex(point => point.level >= characterLevel);
    if (upper <= 0) budget = (upper < 0 ? scale.at(-1) : scale[0])!;
    else {
      const lo = scale[upper - 1]!, hi = scale[upper]!;
      const interpolate = (a: number, b: number) => a + mulDivRound(b - a, characterLevel - lo.level, hi.level - lo.level);
      budget = { hpBudget: interpolate(lo.hpBudget, hi.hpBudget), dpsBudget100: interpolate(lo.dpsBudget100, hi.dpsBudget100) };
    }
  }
  const hp100 = mulDivRound(budget.hpBudget * HP_SCALE, effects.enemyHpBp, BP);
  const damageBp = mulDivRound(effects.enemyDamageBp, BP + bossLevelDamageBonusBp(budget, characterLevel), BP);
  const dps100 = mulDivRound(budget.dpsBudget100, damageBp, BP);
  if (boss.endless && tier > boss.tiers.length) {
    const form = (tier - boss.tiers.length) % 3;
    if (form === 0) return { boss, tier, enemies: [enemyInit({ ...boss, armor: boss.armor + 12 }, 0, hp100, dps100)] };
    if (form === 1) return { boss, tier, enemies: [enemyInit({ ...boss, attackRateMilli: boss.attackRateMilli * 2 }, 0, hp100, dps100)] };
    if (form === 2) return { boss, tier, enemies: [enemyInit(boss, 0, Math.ceil(hp100 * .7), Math.ceil(dps100 * .6)),
      enemyInit(content.enemy("cinder_imp"), 1, Math.ceil(hp100 * .3), Math.ceil(dps100 * .4))] };
  }
  const enemy = enemyInit(boss, 0, hp100, dps100);
  const forms = kingForms(content, bossId, tier);
  if (forms) enemy.kingForms = forms;
  return { boss, tier, enemies: [enemy] };
}
