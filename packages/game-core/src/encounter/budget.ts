import type { BossFightRecord, DamageType, EnemyArchetypeDef, PartyWaveDef, SoloBossDef, SoloBossTierDef, StageDef, ZoneDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { BP, HP_SCALE, mulDivRound } from "../math/fixed";
import type { RuleEffects } from "../rules/modifiers";

export interface EnemyInit {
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
): EncounterSetup {
  const zone = content.zone(zoneId);
  const stage = zone.stages[stageIndex];
  if (!stage) throw new Error(`Zone ${zoneId} has no stage ${stageIndex}`);
  if (stage.levelPressure && characterLevel !== undefined) {
    const bonus = bossLevelDamageBonusBp(stage, characterLevel);
    effects = { ...effects, enemyDamageBp: mulDivRound(effects.enemyDamageBp, BP + bonus, BP) };
  } else if (stage.underlevelDamageBpPerLevel && characterLevel !== undefined && characterLevel < stage.level) {
    const bonus = Math.min(2, stage.level - characterLevel) * stage.underlevelDamageBpPerLevel;
    effects = { ...effects, enemyDamageBp: mulDivRound(effects.enemyDamageBp, BP + bonus, BP) };
  }
  return { zone, stage, enemies: buildWaveEnemies(content, stage, effects) };
}

export function buildWaveEnemies(content: ContentIndex, wave: PartyWaveDef, effects: RuleEffects): EnemyInit[] {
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
  return { boss, tier, enemies: [enemyInit(boss, 0, hp100, dps100)] };
}
