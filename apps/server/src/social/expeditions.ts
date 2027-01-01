import {
  partySnapshot, replayBellwarden, runBellwarden,
  type BellwardenPhase, type BellwardenRecord, type ContentIndex,
} from "@emberbound/game-core";
import type { AuthorityProfile } from "../authority/profiles";
import type { Guild } from "./state";

export const EXPEDITION_RECOVERY_MS = 4 * 60 * 60 * 1000;
const PHASES = [1, 2, 3] as const;
// This table also determines the amount on a retried v1 claim.
const GOLD = { 1: 10, 2: 15, 3: 25 } as const;

interface Target {
  cycle: number;
  phase: BellwardenPhase;
}

interface Trail extends Target {
  goal?: number;
  progress: number;
  contributions: Record<string, number>;
  totals: Record<string, number>;
}

interface Attempt extends Target {
  guildId: string;
  serial: number;
  atMs: number;
  progress: number;
  record: BellwardenRecord;
  hash: string;
}

interface Reward extends Target {
  id: string;
  guildName: string;
  gold: number;
}

interface Journal {
  last?: Attempt;
  issued: Record<BellwardenPhase, number>;
  rewards: Reward[];
}

export interface Expeditions {
  version: 1;
  trails: Record<string, Trail>;
  journals: Record<string, Journal>;
}

const start = (cycle: number): Trail => ({ cycle, phase: 1, progress: 0, contributions: {}, totals: {} });
const empty = (): Journal => ({ issued: { 1: 0, 2: 0, 3: 0 }, rewards: [] });
const ready = ({ last }: Journal) => last ? last.atMs + EXPEDITION_RECOVERY_MS : 0;
export const expeditionGoal = (memberCount: number) => Math.min(440, 140 + 60 * (memberCount - 1));
const error = (error: string) => ({ ok: false as const, error });

function replay(content: ContentIndex, { record, hash, ...receipt }: Attempt) {
  // An archived catalog may no longer be replayable. Never block a new
  // expedition, other social actions or outstanding claims on the old film.
  if (record.contentHash !== content.socialHash) return;
  const fight = replayBellwarden(content, record);
  if (fight.hash === hash) return { ...receipt, fight };
}

export function expeditionView(content: ContentIndex, book: Expeditions | undefined, guild: Guild | undefined, id: string, nowMs: number) {
  if (book && book.version !== 1) return;
  const journal = book?.journals[id] ?? empty();
  const trail = guild && (book?.trails[guild.id] ?? start(1));
  return {
    version: 1 as const, nowMs, readyAtMs: ready(journal), serial: (journal.last?.serial ?? 0) + 1,
    current: guild && trail && {
      guildId: guild.id, cycle: trail.cycle, phase: trail.phase, progress: trail.progress,
      goal: trail.goal ?? expeditionGoal(guild.members.length), mine: trail.contributions[id] ?? 0, totalMine: trail.totals[id] ?? 0,
      gold: GOLD[trail.phase],
    },
    rewards: journal.rewards,
    pages: PHASES.filter(p => journal.issued[p] > 0),
    completedPhases: PHASES.reduce((sum, p) => sum + journal.issued[p], 0),
    earnedGold: PHASES.reduce((sum, p) => sum + journal.issued[p] * GOLD[p], 0),
    last: journal.last && replay(content, journal.last),
  };
}

function completePhase(book: Expeditions, guild: Guild, trail: Trail) {
  const { phase, cycle } = trail;
  // Use contributors, including former members, even when the last
  // contribution immediately starts the next cycle.
  for (const id of Object.keys(trail.contributions)) {
    const journal = book.journals[id]!;
    const ordinal = ++journal.issued[phase];
    journal.rewards.push({
      id: `${id}/${phase}/${ordinal}`, guildName: guild.name, cycle, phase, gold: GOLD[phase],
    });
  }
  if (phase === 3) book.trails[guild.id] = start(cycle + 1);
  else {
    trail.phase = phase === 1 ? 2 : 3;
    trail.progress = 0;
    trail.contributions = {};
    delete trail.goal;
  }
}

export function contribute(content: ContentIndex, book: Expeditions, guild: Guild | undefined,
  actor: AuthorityProfile, input: Record<string, unknown>, atMs: number) {
  const id = actor.profileId;
  const journal = book.journals[id] ??= empty();
  const last = journal.last;
  // Check retries before membership, phase, time or snapshot revision.
  if (last && last.serial === input.serial && input.guildId === last.guildId
    && input.cycle === last.cycle && input.phase === last.phase) {
    const receipt = replay(content, last);
    return receipt ? { ok: true as const, retry: true, receipt } : error("Attempt recorded. Refresh your expedition.");
  }
  if (!guild || input.guildId !== guild.id || !guild.members.includes(id)) return error("Refresh your clan.");
  const trail = book.trails[guild.id] ??= start(1);
  const { cycle, phase } = trail;
  const serial = (last?.serial ?? 0) + 1;
  if (input.serial !== serial || input.cycle !== cycle || input.phase !== phase) return error("Expedition changed. Refresh.");
  if (!Number.isSafeInteger(atMs) || atMs < ready(journal)) return error("Rest before your next expedition.");
  const snapshot = partySnapshot(content, id, actor.revision, actor.profile);
  const fight = runBellwarden(content, snapshot, phase, crypto.getRandomValues(new Uint32Array(1))[0]!);
  trail.goal ??= expeditionGoal(guild.members.length);
  const progress = Math.min(fight.progress, trail.goal - trail.progress);
  if (!Number.isSafeInteger(progress) || progress < 1) return error("No expedition progress.");
  trail.progress += progress;
  trail.contributions[id] = (trail.contributions[id] ?? 0) + progress;
  trail.totals[id] = (trail.totals[id] ?? 0) + progress;
  const receipt = { guildId: guild.id, cycle, phase, serial, atMs, progress };
  journal.last = { ...receipt, record: fight.record, hash: fight.hash };
  if (trail.progress === trail.goal) completePhase(book, guild, trail);
  return { ok: true as const, retry: false, receipt: { ...receipt, fight } };
}

export function claimExpedition(book: Expeditions, id: string, key: unknown) {
  const journal = book.journals[id];
  if (journal && typeof key === "string") {
    // Ordinals are contiguous per character and phase. A valid ordinal missing
    // from the pending list has already been paid, even across clan changes.
    const ordinal = Number(key.split("/")[2]);
    for (const phase of PHASES) {
      if (!Number.isSafeInteger(ordinal) || ordinal < 1 || ordinal > journal.issued[phase]
        || key !== `${id}/${phase}/${ordinal}`) continue;
      const index = journal.rewards.findIndex(r => r.id === key);
      if (index >= 0) journal.rewards.splice(index, 1);
      return { ok: true as const, retry: index < 0, gold: GOLD[phase] };
    }
  }
  return error("Unknown expedition reward.");
}
