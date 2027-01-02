import type { CombatEvent, PartyMemberSnapshot } from "@emberbound/shared-types";
import { resolveHeroStats } from "../character/stats";
import { talentsForBuild } from "../character/talents";
import { ArraySink, simulateFight, type FightSummary } from "../combat/engine";
import type { ContentIndex } from "../content";
import type { EnemyInit } from "../encounter/budget";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { HP_SCALE, mulDivFloor, mulDivRound } from "../math/fixed";
import { combineRuleEffects } from "../rules/modifiers";
import { ReplayMismatchError } from "./replay";
import { validResearchRanks } from "../library/bonuses";
import { validShrine } from "../paths/shrine";
import { validSocketBuild } from "../items/runestones";

export type BellwardenPhase = 1 | 2 | 3;

/** The format pins encounter tuning and scoring independently of the Adventure save. */
export interface BellwardenRecord {
  format: "emberbound-bellwarden/1";
  contentHash: string;
  phase: BellwardenPhase;
  seed: number;
  member: PartyMemberSnapshot;
}

export interface BellwardenFight {
  record: BellwardenRecord;
  events: CombatEvent[];
  summary: FightSummary;
  progress: number;
  hash: string;
}

function formation(phase: BellwardenPhase, level: number): EnemyInit[] {
  // Match the level curve, never the player's gear, path or class. A stronger
  // loadout at the same level always faces exactly the same enemy budget.
  const steps = level - 1;
  const health = (165 + 36 * steps + 5 * steps * steps) * HP_SCALE;
  const power = (15 + 2 * steps) * HP_SCALE + 4 * steps * steps;
  const bossIndex = phase === 1 ? 2 : 0;
  const boss: EnemyInit = {
    id: `e${bossIndex}`, index: bossIndex, archetypeId: "bellwarden", name: "The Bellwarden",
    sprite: "bellwarden", maxHp100: health, hitDamage100: power, attackRateMilli: 625,
    armor: 4 + Math.floor(steps / 2), damageType: "physical",
  };
  if (phase === 1) {
    // Both choristers attack from the outset. Cleave reaches the guardian
    // before focused attacks can, and their strikes can trigger retaliation.
    const addHp = mulDivFloor(health, 1, 5);
    const choir = [0, 1].map((index): EnemyInit => ({
      id: `e${index}`, index, archetypeId: "drowned_choir", name: "Drowned Choir",
      sprite: "drowned_choir", maxHp100: addHp, hitDamage100: mulDivRound(power, 2, 5),
      attackRateMilli: 850, armor: 0, damageType: "magic",
    }));
    return [...choir, { ...boss, maxHp100: health - 2 * addHp, hitDamage100: mulDivRound(power, 4, 5) }];
  }
  if (phase === 2) {
    // Periodic damage bypasses both wards. Direct damage always gets through
    // in part, even for builds that only deal a single damage type.
    return [{
      ...boss, maxHp100: mulDivRound(health, 4, 5),
      mirrorGuard: { periodMs: 2500, first: "physical", reductionBp: 5000 },
    }];
  }
  return [{
    ...boss, damageType: "magic", hitDamage100: mulDivRound(power, 4, 5),
    behavior: { kind: "knell", every: 2, ticks: 3, tickMs: 800, tickBp: 2000 },
    tidalSurge: { thresholdBp: 5000, telegraphMs: 2000, hitBp: 25000 },
  }];
}

export function replayBellwarden(content: ContentIndex, record: BellwardenRecord): BellwardenFight {
  const { phase, seed, member: { build, itemInstances } } = record;
  if (record.format !== "emberbound-bellwarden/1" || content.socialHash !== record.contentHash ||
      ![1, 2, 3].includes(phase) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new ReplayMismatchError("Invalid Bellwarden encounter or catalog");
  }
  if (build.seasonRelicAttackBp !== undefined || !Number.isInteger(build.characterLevel) || !validSocketBuild(content,build,itemInstances) ||
      (build.research !== undefined && !validResearchRanks(build.research, build)) ||
      (build.shrine !== undefined && !validShrine(build.shrine)) ||
      build.characterLevel < 1 || build.characterLevel > content.levelTotals.length ||
      (build.talentIds && talentsForBuild(content, build).length !== build.talentIds.length)) {
    throw new ReplayMismatchError("Invalid Bellwarden build");
  }
  const hero = resolveHeroStats(content, build, new Map(itemInstances.map(item => [item.id, item])));
  const sink = new ArraySink();
  const summary = simulateFight({
    hero, startHp100: null, seed, enemies: formation(phase, hero.level),
    effects: combineRuleEffects(content, []), config: content.snapshot.config,
  }, sink);
  // Count actual HP removed from the whole formation. No overkill, status
  // ticks beyond death or attempted hits against a ward can inflate credit.
  const total = summary.enemies.reduce((n, enemy) => n + enemy.maxHp100, 0);
  const left = summary.enemies.reduce((n, enemy) => n + enemy.hp100, 0);
  const progress = left === total ? 0 : Math.max(1, mulDivFloor(total - left, 100, total));
  const result = { record, events: sink.events, summary, progress };
  return { ...result, hash: sha256Hex(canonicalJson(result)) };
}

/** Call with an authority-owned partySnapshot and a server-generated uint32. */
export function runBellwarden(
  content: ContentIndex, member: PartyMemberSnapshot, phase: BellwardenPhase, seed: number,
): BellwardenFight {
  return replayBellwarden(content, {
    format: "emberbound-bellwarden/1", contentHash: content.socialHash, member, phase, seed,
  });
}
