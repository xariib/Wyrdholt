import { applyPendingBuild, type PreparedFight } from "../adventure/run";
import type { PreparedBossFight } from "../boss/ladder";
import type { FightSummary } from "../combat/engine";
import { applyCommand, type Command } from "../commands/commands";
import type { ContentIndex } from "../content";
import { canonicalJson } from "../hash/canonical";
import { findInstance, reservedInstanceIds } from "../items/inventory";
import { validLoadoutSlot } from "../items/loadouts";
import { mulDivRound } from "../math/fixed";
import { deriveSeed } from "../math/prng";
import { cloneProfile } from "../profile/clone";
import type { Profile } from "../profile/types";
import { executeRecord } from "../replay/replay";
import { prepareSparringFight, sparringTargets, type SparringTarget } from "./sparring";

export type TrainingBuild =
  | { kind: "current" }
  | { kind: "item"; instanceId: number }
  | { kind: "loadout"; slot: number };

export interface TrainingPlan {
  target: SparringTarget;
  builds: TrainingBuild[];
  trials: 1 | 100;
}

type TrainingFight = PreparedFight | PreparedBossFight;

interface Measurements {
  durationMs: number;
  hp100: number;
  maxHp100: number;
  enemyHp100: number;
  enemyMaxHp100: number;
  dps100: number;
}

interface TrainingSide extends Measurements {
  wins: number;
  /** Total activations across the trials, in descending order. */
  effects: { id: string; count: number }[];
  fight: TrainingFight;
}

export interface TrainingResult {
  sides: TrainingSide[];
  /** Zero-based trial shown for every side. */
  sampleIndex: number;
}

function trainingCopy(profile: Profile, content: ContentIndex, build: TrainingBuild): Profile {
  // Class reconciliation and migrations may select a replacement from the whole bag.
  if (profile.pending?.activeClassId || profile.contentVersion !== content.snapshot.contentVersion) return cloneProfile(profile);
  // Otherwise the commands and fight only read these copies. Avoid serializing a
  // veteran's entire inventory on the main thread if a worker is unavailable.
  const ids = reservedInstanceIds(profile);
  if (build?.kind === "item") ids.add(build.instanceId);
  const instances = [...ids].sort((a, b) => a - b).flatMap(id => findInstance(profile, id) ?? []);
  return cloneProfile({ ...profile, inventory: { ...profile.inventory, instances } });
}

function projectBuild(profile: Profile, content: ContentIndex, build: TrainingBuild): Profile {
  const copy = trainingCopy(profile, content, build);
  // Training starts at a fresh build boundary, even during a locked encounter.
  delete copy.uniqueEncounters;
  applyPendingBuild(copy, content);
  let command: Command;
  switch (build?.kind) {
    case "current": return copy;
    case "item": {
      const instance = findInstance(copy, build.instanceId);
      if (!instance) throw new Error("You do not own that item.");
      command = { type: "equip", instanceId: instance.id, slot: content.item(instance.baseId).slot };
      break;
    }
    case "loadout":
      if (!validLoadoutSlot(build.slot)) throw new Error("Choose a saved loadout.");
      command = { type: "loadout", action: "equip", slot: build.slot };
      break;
    default: throw new Error("Choose a training build.");
  }
  const result = applyCommand(copy, content, command, { contentTimeMs: copy.createdAtWallMs });
  if (!result.ok) throw new Error(result.error);
  if (result.queued) applyPendingBuild(copy, content);
  return copy;
}

type Trial = Measurements & { won: boolean };

function measure(summary: FightSummary): Trial {
  const { durationMs, hero, enemies, counters } = summary;
  return {
    won: summary.outcome === "victory", durationMs, hp100: hero.hp100, maxHp100: hero.maxHp100,
    enemyHp100: enemies.reduce((sum, enemy) => sum + enemy.hp100, 0),
    enemyMaxHp100: enemies.reduce((sum, enemy) => sum + enemy.maxHp100, 0),
    dps100: durationMs === 0 ? 0 : mulDivRound(counters.damageDealt100, 1000, durationMs),
  };
}

function median(rows: Trial[], key: keyof Measurements): number {
  const values = rows.map(row => row[key]).sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid]! : mulDivRound(values[mid - 1]! + values[mid]!, 1, 2);
}

// Equal weight per measurement regardless of unit. Each term is at most 1,000.
function distance(a: number, b: number): number {
  return mulDivRound(Math.abs(a - b), 1000, Math.max(a, b, 1));
}

function sampleScore(row: Trial, side: TrainingSide, trials: number): number {
  // Prefer the majority outcome on both sides, then the closest paired medians.
  const minority = (row.won ? side.wins : trials - side.wins) * 2 < trials;
  return (minority ? 10_000 : 0) + distance(row.hp100, side.hp100) + distance(row.enemyHp100, side.enemyHp100)
    + distance(row.durationMs, side.durationMs) + distance(row.dps100, side.dps100);
}

function trialSeed(base: TrainingFight, index: number): number {
  return index === 0 ? base.record.seed : deriveSeed(base.record.seed, `training/${index}`);
}

function showTrial(content: ContentIndex, base: TrainingFight, index: number): TrainingFight {
  if (index === 0) return base;
  const seed = trialSeed(base, index);
  const key = `${base.key}/training/${index}`;
  const record = { ...base.record, seed };
  if (record.format === "emberbound-boss-fight-record/1") {
    return { ...executeRecord(content, record, { recordEvents: true }), record, key };
  }
  return { ...executeRecord(content, record, { recordEvents: true }), record, key };
}

/** Snapshot all choices up front. Each step runs one matched pair and may be the last if cancelled. */
export function createTraining(profile: Profile, content: ContentIndex, plan: TrainingPlan) {
  const { builds, trials } = plan;
  if (trials !== 1 && trials !== 100) throw new Error("Choose 1 or 100 trials.");
  if (!Array.isArray(builds) || builds.length < 1 || builds.length > 2) throw new Error("Choose one or two training builds.");
  // Match the entire target. A stage key alone would also admit an unlisted unique variant.
  const requested = canonicalJson(plan.target);
  const target = sparringTargets(profile, content).find(choice => canonicalJson(choice) === requested);
  if (!target) throw new Error("Reach this encounter to practice it.");
  const players = Array.from(builds, build => projectBuild(profile, content, build));
  const samples = players.map(() => ({ rows: [] as Trial[], effects: new Map<string, number>() }));
  let bases: TrainingFight[] = [];
  let index = 0;
  return {
    step(): void {
      if (index >= trials) throw new Error("Training is already complete.");
      // The first trial is the existing full-HP sparring fight. Subsequent pairs
      // change only its combat seed, never a run index or reward stream.
      if (index === 0) bases = players.map(player => prepareSparringFight(player, content, target));
      const seed = trialSeed(bases[0]!, index);
      for (const [i, base] of bases.entries()) {
        const summary = index === 0 ? base.summary
          : executeRecord(content, { ...base.record, seed }, { recordEvents: false, hero: base.hero }).summary;
        const { rows, effects } = samples[i]!;
        rows.push(measure(summary));
        for (const [id, count] of Object.entries(summary.counters.procs)) {
          effects.set(id, (effects.get(id) ?? 0) + count);
        }
      }
      index++;
    },
    result(): TrainingResult {
      if (index !== trials) throw new Error("Finish training to see results.");
      const sides = samples.map(({ rows, effects }, i) => ({
        wins: rows.filter(row => row.won).length,
        hp100: median(rows, "hp100"), maxHp100: median(rows, "maxHp100"),
        enemyHp100: median(rows, "enemyHp100"), enemyMaxHp100: median(rows, "enemyMaxHp100"),
        durationMs: median(rows, "durationMs"), dps100: median(rows, "dps100"),
        effects: Array.from(effects, ([id, count]) => ({ id, count }))
          .sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
        fight: bases[i]!,
      }));
      let sampleIndex = 0, bestScore = Number.MAX_SAFE_INTEGER;
      for (let j = 0; j < trials; j++) {
        const score = sides.reduce((sum, side, i) => sum + sampleScore(samples[i]!.rows[j]!, side, trials), 0);
        if (score < bestScore) { sampleIndex = j; bestScore = score; }
      }
      for (const side of sides) side.fight = showTrial(content, side.fight, sampleIndex);
      return { sides, sampleIndex };
    },
  };
}
