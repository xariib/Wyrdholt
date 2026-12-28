import type { ContentSnapshot, EnemyArchetypeDef, SoloBossDef } from "@emberbound/shared-types";

/** Leave archived encounters and their original attack budgets intact. */
export function withBossPhases(source: ContentSnapshot): ContentSnapshot {
  const enemies = source.enemies.map((enemy): EnemyArchetypeDef => {
    if (enemy.id === "hollow_matron") {
      return { ...enemy, cocoon: { hatchMs: 6000, tellMs: 2000, hpBp: 400, thresholdBp: 4000 } };
    }
    if (enemy.id === "caldera_drake") {
      return { ...enemy, drakeEruption: { thresholdBp: 5000, telegraphMs: 2000, hitBp: 2500 } };
    }
    return enemy;
  });
  const soloBosses = source.soloBosses!.map((boss): SoloBossDef => boss.id === "ashen_king" ? {
    ...boss, kingForms: { intervalBp: 8000, damageBp: 8000, exposedBp: 11000 },
  } : boss);
  return { ...source, enemies, soloBosses };
}
