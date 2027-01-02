import { huntWeekAt } from "../boss/progress";
import type { ContentIndex } from "../content";
import { applyBp } from "../math/fixed";
import { deriveSeed } from "../math/prng";
import { preparePathBattle, type PathBattleInput, type PreparedPathFight } from "../paths/battle";
import { ReplayMismatchError } from "../replay/replay";
import {
  contender, CRUCIBLE_ARMS, CRUCIBLE_BOONS, CRUCIBLE_CLASSES, CRUCIBLE_CONTENT, CRUCIBLE_RULES,
  CRUCIBLE_WAVES, crucibleOffers, readyArms, type CrucibleArm, type CrucibleBoon, type CrucibleClass,
} from "./catalog";

export {
  CRUCIBLE_ARMS, CRUCIBLE_BOONS, CRUCIBLE_CLASSES, CRUCIBLE_CONTENT, CRUCIBLE_RULES, CRUCIBLE_WAVES,
  CRUCIBLE_LEVEL, CRUCIBLE_MASTERY, crucibleOffers, type CrucibleArm, type CrucibleBoon, type CrucibleClass,
} from "./catalog";
export { huntWeekAt as crucibleWeekAt, huntResetAt as crucibleResetAt } from "../boss/progress";

/** The complete set of client inputs. A retry always begins at wave one. */
export interface CrucibleSubmission {
  week: number;
  classId: CrucibleClass;
  choices: readonly CrucibleBoon[];
}
export interface CrucibleScore {
  completed: number;
  enemyHp100: number;
  durationMs: number;
}
export interface CrucibleBest {
  rulesVersion: string;
  contentVersion: string;
  submission: CrucibleSubmission;
  score: CrucibleScore;
}
export interface CrucibleWave {
  wave: number;
  startMs: number;
  durationMs: number;
  arms: CrucibleArm[];
  input: PathBattleInput;
  hpLeft100: number;
  maxHp100: number;
  afterRecovery100: number;
}
export interface CrucibleRun extends CrucibleBest {
  seed: number;
  status: "choice" | "defeat" | "victory";
  offers: CrucibleBoon[];
  waves: CrucibleWave[];
}

export function isCrucibleSubmission(value: unknown): value is CrucibleSubmission {
  const v = value as CrucibleSubmission;
  return !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 3
    && Object.hasOwn(v, "week") && Object.hasOwn(v, "classId") && Object.hasOwn(v, "choices")
    && Number.isSafeInteger(v.week) && v.week >= 0 && v.week <= 0xffffffff && CRUCIBLE_CLASSES.includes(v.classId)
    && Array.isArray(v.choices) && v.choices.length <= Math.floor(CRUCIBLE_WAVES / 3)
    && [...v.choices].every(id => typeof id === "string" && Object.hasOwn(CRUCIBLE_BOONS, id));
}

function parseSubmission(value: unknown): CrucibleSubmission {
  if (!isCrucibleSubmission(value)) throw new ReplayMismatchError("Invalid Crucible submission");
  return { classId: value.classId, week: value.week, choices: [...value.choices] };
}

function encounter(wave: number) {
  const role = wave % 10 === 0 ? "boss" : wave % 5 === 0 ? "elite" : "normal";
  const difficulty = wave <= 20 ? 0 : wave <= 40 ? 1 : 2;
  const stage = difficulty === 0 ? 5 + Math.floor((wave - 1) * 3 / 4)
    : difficulty === 1 ? 10 + Math.floor((wave - 20) / 2)
      : 6 + Math.floor((wave - 41) * 4 / 3);
  return { role, difficulty, stage } as const;
}

/** Rebuild the attempt from scratch. No event log allocations during verification. */
function simulate(content: ContentIndex, submission: CrucibleSubmission, recordWave?: number) {
  const { week, classId, choices } = submission;
  const catalog = content.forFightVersion(CRUCIBLE_CONTENT);
  if (catalog.snapshot.contentVersion !== CRUCIBLE_CONTENT) throw new ReplayMismatchError("Missing Crucible content");
  const seed = deriveSeed(week, CRUCIBLE_RULES);
  const profile = contender(catalog, classId, seed);
  const score: CrucibleScore = { completed: 0, enemyHp100: 0, durationMs: 0 };
  const result: CrucibleRun = {
    rulesVersion: CRUCIBLE_RULES, contentVersion: CRUCIBLE_CONTENT,
    submission, score, seed, status: "victory", offers: [], waves: [],
  };
  const spent = { eclipse: 0, guardian: 0, blood: 0 };
  const ranks = { edge: 0, hunt: 0, roots: 0, heart: 0, renewal: 0, feast: 0 };
  let baseHp100 = 0, hp100: number | null = null, picked = 0;
  let recorded: PreparedPathFight | undefined;
  for (let wave = 1; wave <= CRUCIBLE_WAVES; wave++) {
    const arms = readyArms(score.durationMs, spent);
    const stage = encounter(wave);
    const attackBp = ranks.edge * CRUCIBLE_BOONS.edge.attackBp
      + (stage.role === "normal" ? 0 : ranks.hunt * CRUCIBLE_BOONS.hunt.eliteAttackBp)
      + (arms.includes("eclipse") ? CRUCIBLE_ARMS.eclipse.attackBp : 0);
    const armorBp = ranks.roots * CRUCIBLE_BOONS.roots.armorBp
      + (arms.includes("guardian") ? CRUCIBLE_ARMS.guardian.armorBp : 0);
    const fight = preparePathBattle(profile, catalog, {
      ...stage, hp100, attackBp, armorBp, vitalityBp: ranks.heart * CRUCIBLE_BOONS.heart.vitalityBp,
      seed: deriveSeed(seed, "wave/" + wave),
    }, wave === recordWave);
    if (wave === recordWave) recorded = fight;
    const { hero, summary } = fight;
    if (wave === 1) baseHp100 = hero.maxHp100;
    const round = {
      wave, startMs: score.durationMs, durationMs: summary.durationMs, arms,
      input: fight.pathInput, hpLeft100: summary.hero.hp100, maxHp100: hero.maxHp100,
      afterRecovery100: summary.hero.hp100,
    };
    result.waves.push(round);
    score.durationMs += summary.durationMs;
    if (summary.outcome !== "victory") {
      result.status = "defeat";
      score.enemyHp100 = summary.enemies.reduce((hp, enemy) => hp + enemy.hp100, 0);
      break;
    }
    score.completed = wave;
    if (wave === CRUCIBLE_WAVES) break;
    const recoveryBp = 100 + ranks.renewal * CRUCIBLE_BOONS.renewal.recoveryBp;
    const drain = arms.includes("blood") ? applyBp(summary.counters.damageDealt100, CRUCIBLE_ARMS.blood.drainBp) : 0;
    hp100 = Math.min(hero.maxHp100, summary.hero.hp100 + applyBp(hero.maxHp100, recoveryBp) + drain);
    round.afterRecovery100 = hp100;
    if (wave % 3 !== 0) continue;
    const offers = crucibleOffers(week, wave);
    const boon = choices[picked];
    if (!boon) {
      result.status = "choice";
      result.offers = offers;
      break;
    }
    if (!offers.includes(boon)) throw new ReplayMismatchError("Unavailable Crucible boon");
    picked++;
    ranks[boon]++;
    if (boon === "heart") hp100 += applyBp(baseHp100, CRUCIBLE_BOONS.heart.vitalityBp);
    if (boon === "feast") hp100 = Math.min(hero.maxHp100, hp100 + applyBp(hero.maxHp100, CRUCIBLE_BOONS.feast.healBp));
  }
  if (picked !== choices.length) throw new ReplayMismatchError("Choices beyond the last victory");
  return { result, recorded };
}

/** Offline preview or historical replay. An incomplete transcript stops at its next decision. */
export function replayCrucible(content: ContentIndex, submission: CrucibleSubmission) {
  return simulate(content, parseSubmission(submission)).result;
}

/** Return the actual Path fight and event log for a reachable one-based wave. */
export function prepareCrucibleWave(content: ContentIndex, submission: CrucibleSubmission, wave: number) {
  if (!Number.isInteger(wave) || wave < 1 || wave > CRUCIBLE_WAVES) throw new ReplayMismatchError("Invalid wave");
  const { recorded } = simulate(content, parseSubmission(submission), wave);
  if (!recorded) throw new ReplayMismatchError("Unreached wave");
  return recorded;
}

/** Server boundary. Only trusted server time can select the active week. */
export function verifyCrucible(content: ContentIndex, nowMs: number, input: unknown): CrucibleBest {
  const submission = parseSubmission(input);
  if (!Number.isSafeInteger(nowMs) || nowMs < 0 || submission.week !== huntWeekAt(nowMs)) {
    throw new ReplayMismatchError("Wrong Crucible week");
  }
  const { result } = simulate(content, submission);
  if (result.status === "choice") throw new ReplayMismatchError("Incomplete Crucible attempt");
  const { score, rulesVersion, contentVersion } = result;
  return { score, rulesVersion, contentVersion, submission };
}

/** Equal scores share a place. A full clearance always has zero enemy HP. */
export function compareCrucibleScores(a: CrucibleScore, b: CrucibleScore): number {
  return b.completed - a.completed || a.enemyHp100 - b.enemyHp100 || a.durationMs - b.durationMs;
}

export const CRUCIBLE_MILESTONES = [[5, 1], [10, 1], [15, 2], [20, 2], [25, 2]] as const;
// Pins are worn on this week's board. Derive them from the verified best so
// old results qualify without another payout, migration or client-owned flag.
export const CRUCIBLE_PINS = [
  { wave: 30, name: "Kiln Hammer" },
  { wave: 35, name: "Ember Wings" },
  { wave: 40, name: "Silver Helm" },
  { wave: 45, name: "Verdant Stag" },
  { wave: 50, name: "Cinder Crown" },
] as const;

export function cruciblePin(completed: number) {
  return CRUCIBLE_PINS.filter(pin => completed >= pin.wave).at(-1);
}

export function crucibleSparksFor(score: CrucibleScore) {
  return CRUCIBLE_MILESTONES.reduce((sum, [stage, amount]) => sum + (score.completed >= stage ? amount : 0), 0);
}

/** Commit the returned best and currency delta together in one server transaction.
 * The previous best is server-owned. Never accept a score or amount from a client. */
export function recordCrucibleBest(
  content: ContentIndex, nowMs: number, previous: CrucibleBest | undefined, input: unknown,
) {
  const best = verifyCrucible(content, nowMs, input);
  if (previous && previous.submission.week > best.submission.week) throw new ReplayMismatchError("Clock rollback");
  const prior = previous?.submission.week === best.submission.week ? previous : undefined;
  if (prior && compareCrucibleScores(best.score, prior.score) >= 0) {
    return { best: prior, improved: false, sparks: 0 };
  }
  return { best, improved: true, sparks: crucibleSparksFor(best.score) - (prior ? crucibleSparksFor(prior.score) : 0) };
}
