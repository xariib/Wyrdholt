import { ContentIndex } from "@emberbound/game-core";

/** Exercise multiple encounter-only updates without changing the shipped catalog or combat. */
export function catalogChain(content: ContentIndex) {
  const elder = content.forFightVersion("emberbound-content/0.27.0-elder-root");
  const prior = elder.forFightVersion("emberbound-content/0.26.0-specializations");
  const { contentVersion, enemies, soloBosses, previousEnemyCatalog } = elder.snapshot;
  const next = new ContentIndex({
    ...elder.snapshot,
    contentVersion: "emberbound-content/0.28.0-test-only",
    soloBosses: soloBosses!.map(boss => boss.id === "ashen_king"
      ? { ...boss, kingForms: { intervalBp: 8000, damageBp: 8000, exposedBp: 11000 } } : boss),
    previousEnemyCatalog: { contentVersion, enemies, soloBosses, previousEnemyCatalog },
  });
  return { prior, elder, next };
}
