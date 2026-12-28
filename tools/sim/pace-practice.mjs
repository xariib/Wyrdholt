// Optional weekly comparison for pace-to-cap.mjs. No campaign time or rewards.
import assert from "node:assert/strict";
import {
  ASHEN_KING_ID, applyCommand, applyPendingBuild, chosenTalentPath, cloneProfile,
  createTraining, currentBuild, sparringTargets,
} from "@emberbound/game-core";

// Pick before seeing any outcomes. Rotate through the three toughest reached
// targets in each category by HP budget, falling back to the hardest available.
function opponent(profile, content, fork, round) {
  const targets = sparringTargets(profile, content).map(target => {
    if ("bossId" in target) {
      const { bossId, tier } = target;
      const { boss, budget } = content.soloBossTier(bossId, tier);
      return { target, hp: budget.hpBudget,
        label: boss.name + " · Tier " + tier, king: bossId === ASHEN_KING_ID };
    }
    const zone = content.zone(target.zoneId);
    const stage = zone.stages[target.stageIndex];
    return { target, hp: stage.hpBudget, boss: stage.role === "boss", group: stage.enemies.length > 1,
      label: zone.name + " · " + (stage.index + 1) + " · " + content.enemy(stage.enemies[0]).name };
  }).sort((a, b) => b.hp - a.hp);
  const candidates = targets.filter(t => fork.mechanic?.kind === "nth_attack_split" ? t.group && !t.boss
    : fork.alternative.mechanic?.kind === "nth_hit_heal" ? t.boss : t.king).slice(0, 3);
  return candidates.length ? candidates[round % candidates.length] : targets[0];
}

function metrics({ wins, dps100, durationMs, hp100, enemyHp100 }) {
  return { wins, dps100, durationMs, hp100, enemyHp100 };
}

export function practice(profile, content, now, index) {
  const copy = cloneProfile(profile);
  applyPendingBuild(copy, content);
  const original = currentBuild(copy);
  const { classId, talentIds } = original;
  const path = chosenTalentPath(content.talentTrees.get(classId), talentIds);
  // Start with the newly unlocked fork. Swap only the selected tier, retaining
  // every rank, utility, item and Rift Art from the player's next real fight.
  const forks = path.nodes.filter(n => n.alternative && talentIds.includes(n.id)).reverse();
  assert(forks.length, "Expected an unlocked fork on the simulated combat path");
  const from = forks[index % forks.length];
  const to = from.alternative;
  const { target, label } = opponent(copy, content, from, Math.floor(index / forks.length));
  const changed = talentIds.map(id => id === from.id ? to.id : id).sort();
  function command(input) {
    const result = applyCommand(copy, content, input, { contentTimeMs: now });
    assert(result.ok, result.error);
    if (result.queued) applyPendingBuild(copy, content);
  }
  command({ type: "loadout", action: "save", slot: 1 });
  command({ type: "setTalents", classId, talentIds: changed });
  command({ type: "loadout", action: "save", slot: 2 });
  const builds = [1, 2].map(slot => ({ kind: "loadout", slot }));
  const job = createTraining(copy, content, { target, builds, trials: 100 });
  for (let i = 0; i < 100; i++) job.step();
  const [a, b] = job.result().sides;
  assert.deepEqual(a.fight.record.build, original);
  assert.deepEqual(b.fight.record.build, { ...original, talentIds: changed });
  assert.equal(a.fight.record.seed, b.fight.record.seed);
  return { target: label, from: from.name, to: to.name, a: metrics(a), b: metrics(b) };
}
