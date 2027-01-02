import type { ElderId } from "@emberbound/shared-types";
import { elderProject, ELDER_PROJECTS } from "../elder/research";
import { monsterProject, MONSTER_PROJECTS } from "../bestiary/research";
import { CLASS_PROJECTS, classProject, meetsClassGate, type ClassResearchId } from "./classes";
import { CHALLENGE_PROJECTS, challengeProject } from "../paths/studies";
import type { PathId } from "../paths/catalog";
import { GENERAL_PROJECTS, generalProject } from "./general";
import { applyBp, BP, mulDivRound } from "../math/fixed";

const HOUR = 3_600_000;
export const LIBRARY_SLOTS = [
  { requirement: "Clear Greenfields stage 5", zone: "greenfields", waystones: 0 },
  { requirement: "Clear Greenfields", zone: "greenfields", waystones: 25 },
  { requirement: "Clear Darkwood", zone: "darkwood", waystones: 100 },
  { requirement: "Clear Ashen Mountains", zone: "ashen_mountains", waystones: 250 },
  { requirement: "Clear Wisp Fen", zone: "wisp_fen", waystones: 500 },
] as const;

/** Multipliers in tenths, hours of active work, Dust charged once at purchase. */
export const DUST_PRICES = {
  15: { 1: 2, 8: 14, 24: 40 },
  20: { 1: 5, 8: 36, 24: 100 },
  30: { 1: 15, 8: 110, 24: 300 },
  40: { 1: 40, 8: 300, 24: 800 },
} as const;
export type DustFactor = keyof typeof DUST_PRICES;
export type DustHours = keyof (typeof DUST_PRICES)[DustFactor];

// Initial balance curve. Work is priced per level, never by admission date.
const MINUTES = [5, 10, 20, 40, 80, 150, 300, 600, 1080, 1800, 2880, 4320, 6000, 8640, 11520, 15120, 20160, 25920, 34560, 43200];
const PRICE = [1, 2, 4, 8, 16, 30, 55, 90, 150, 240, 360, 540, 760, 1030, 1380, 1850, 2400, 3200, 4150, 5400];
function project(category: "Library" | "Combat" | "Survival" | "Economy", name: string, effect: string,
  baseGold: number, maxLevel = MINUTES.length) {
  return { category, name, effect, baseGold, maxLevel };
}
export const RESEARCH = {
  speed: project("Library", "Research Speed", "+2% research speed", 40),
  cost: project("Library", "Research Cost", "−1% research Gold costs", 35),
  queue: project("Library", "Research Queue", "+1 queued project per slot", 100, 4),
  scholar: project("Library", "Scholar's Efficiency", "+2% duration for new Dust boosts", 75),
  manuscripts: project("Library", "Ancient Manuscripts", "+1% research speed for levels 6 and above", 90),
  weapon: project("Combat", "Weapon Mastery", "+0.5% attack", 25),
  haste: project("Combat", "Attack Speed", "+0.5% attack speed", 45),
  precision: project("Combat", "Critical Precision", "+0.25 percentage points of critical chance", 50),
  vitality: project("Survival", "Vitality", "+1% maximum HP", 25),
  armor: project("Survival", "Reinforced Armor", "+1% armor", 35),
  healing: project("Survival", "Healing Efficiency", "+1% healing received in combat", 40),
  adventure: project("Economy", "Adventure XP", "+1% Adventure XP", 30),
  mastery: project("Economy", "Class Mastery", "+1% Class Mastery XP", 30),
  discovery: project("Economy", "Equipment Discovery", "+0.1 percentage points of ordinary drop chance", 80),
  forge: project("Economy", "Forge Efficiency", "−1% Forge Gold costs", 60),
  ...ELDER_PROJECTS,
  ...MONSTER_PROJECTS,
  ...CLASS_PROJECTS,
  ...CHALLENGE_PROJECTS,
  ...GENERAL_PROJECTS,
} as const;
export type ResearchId = keyof typeof RESEARCH;
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];
const maxHistory = RESEARCH_IDS.reduce((sum, id) => sum + RESEARCH[id].maxLevel, 0);

export interface LibraryWallet {
  gold: number;
  waystones: number;
  dust: number;
}
export interface LibraryProgress {
  /** Highest stage defeated, not the highest stage entered. */
  greenfieldsStage: number;
  cleared: readonly string[];
  /** A learned weapon stays researchable while disabled. */
  elderArms?: readonly ElderId[];
  surveyed?: readonly string[];
  challenges?: readonly PathId[];
  /** Only the two learned classes have a Mastery entry. */
  masteryXp?: Readonly<Record<string, number>>;
}
export interface ResearchJob {
  id: ResearchId;
  level: number;
  gold: number;
  startedAtMs: number;
  /** Work in ms × 10,000. The target is requiredMs × 10,000. */
  work: number;
  requiredMs: number;
}
export interface ResearchSlot {
  job?: ResearchJob;
  queue: ResearchId[];
  auto: boolean;
  /** Auto Research waiting for Gold. An explicit queue always has priority. */
  repeat?: ResearchId;
  paused: boolean;
  reserve: number;
  boost?: { factor: DustFactor; remainingMs: number };
}
export interface ResearchCompletion {
  id: ResearchId;
  level: number;
  slot: number;
  atMs: number;
  gold: number;
}
export interface LibraryState {
  revision: number;
  updatedAtMs: number;
  slots: ResearchSlot[];
  levels: Partial<Record<ResearchId, number>>;
  favorites: ResearchId[];
  /** Newest first. The finite level caps bound the full log to 729 entries. */
  history: ResearchCompletion[];
}
export type ResearchCommand = { revision: number } & (
  | { action: "favorite"; id: ResearchId }
  | { action: "unlock" | "pause" | "resume"; slot: number }
  | { action: "start" | "queue"; slot: number; id: ResearchId }
  | { action: "remove"; slot: number; index: number }
  | { action: "auto"; slot: number; enabled: boolean }
  | { action: "reserve"; slot: number; gold: number }
  | { action: "boost"; slot: number; factor: DustFactor; hours: DustHours }
);

function counter(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
}
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const isId = (v: unknown): v is ResearchId => typeof v === "string" && Object.hasOwn(RESEARCH, v);
const isFactor = (v: unknown): v is DustFactor => counter(v) && Object.hasOwn(DUST_PRICES, v);
const validWallet = (w: LibraryWallet) => !!w && counter(w.gold) && counter(w.waystones) && counter(w.dust);

export function isResearchCommand(value: unknown): value is ResearchCommand {
  if (!object(value) || !counter(value.revision)) return false;
  const size = Object.keys(value).length;
  if (value.action === "favorite") return size === 3 && isId(value.id);
  if (!counter(value.slot, LIBRARY_SLOTS.length - 1)) return false;
  switch (value.action) {
    case "unlock": case "pause": case "resume": return size === 3;
    case "start": case "queue": return size === 4 && isId(value.id);
    case "remove": return size === 4 && counter(value.index, RESEARCH.queue.maxLevel);
    case "auto": return size === 4 && typeof value.enabled === "boolean";
    case "reserve": return size === 4 && counter(value.gold);
    case "boost": return size === 5 && isFactor(value.factor) && counter(value.hours)
      && Object.hasOwn(DUST_PRICES[value.factor], value.hours);
    default: return false;
  }
}

export function createLibrary(nowMs: number): LibraryState {
  if (!counter(nowMs)) throw new Error("Invalid Library clock");
  return { revision: 0, updatedAtMs: nowMs, slots: [], levels: {}, favorites: [], history: [] };
}

export function canUnlockResearchSlot(progress: LibraryProgress, slot: number): boolean {
  const gate = LIBRARY_SLOTS[slot];
  return !!gate && (progress.cleared.includes(gate.zone) || (slot === 0 && progress.greenfieldsStage >= 5));
}

/** Bonuses in basis points. A caller can snapshot the combat and economy fields at fight entry. */
export function researchEffects(state: Pick<LibraryState, "levels"> & Partial<Pick<LibraryState,"slots">>) {
  const rank = (id: ResearchId) => state.levels[id] ?? 0;
  return {
    speedBp: rank("speed") * 200 + rank("twinLecterns") * 100 * Math.max(0,(state.slots?.length ?? 0)-1),
    costDiscountBp: rank("cost") * 100, queueCapacity: 1 + rank("queue"),
    boostDurationBp: rank("scholar") * 200 + rank("dustPreservation") * 300,
    manuscriptsBp: rank("manuscripts") * 100,
    attackBp: rank("weapon") * 50, attackSpeedBp: rank("haste") * 50, criticalBp: rank("precision") * 25,
    hpBp: rank("vitality") * 100, armorBp: rank("armor") * 100, healingBp: rank("healing") * 100,
    adventureXpBp: rank("adventure") * 100, masteryBp: rank("mastery") * 100,
    equipmentChanceBp: rank("discovery") * 10, forgeDiscountBp: rank("forge") * 100,
  };
}

function rate(state: LibraryState, level: number, factor = 10) {
  const effects = researchEffects(state);
  const levelBonus = level >= 6 ? effects.manuscriptsBp : (state.levels.marginalNotes ?? 0) * 300;
  return mulDivRound(BP + effects.speedBp + levelBonus, factor, 10);
}
const ELDER_HOURS = [6, 24, 72, 168, 336];
const MONSTER_HOURS = [1, 4, 12, 36, 96];
const CLASS_HOURS = [2, 8, 24, 72, 168];
const CHALLENGE_HOURS = [1, 6, 24, 72, 168];
const GENERAL_HOURS = [1, 4, 16, 48, 120];
function required(id: ResearchId, level: number): number {
  if (generalProject(id)) return GENERAL_HOURS[level - 1]! * HOUR;
  if (challengeProject(id)) return CHALLENGE_HOURS[level - 1]! * HOUR;
  if (elderProject(id)) return ELDER_HOURS[level - 1]! * HOUR;
  if (monsterProject(id)) return MONSTER_HOURS[level - 1]! * HOUR;
  if (classProject(id)) return CLASS_HOURS[level - 1]! * HOUR;
  return MINUTES[level - 1]! * 60_000;
}

export function researchUnlocked(progress: LibraryProgress, id: ResearchId) {
  const path = challengeProject(id);
  if (path) return Array.isArray(progress.challenges) && progress.challenges.includes(path);
  const cls = classProject(id);
  if (cls) return meetsClassGate(id as ClassResearchId, progress.masteryXp?.[cls]);
  const zone = monsterProject(id);
  if (zone) return Array.isArray(progress.surveyed) && progress.surveyed.includes(zone);
  const arm = elderProject(id);
  return !arm || (Array.isArray(progress.elderArms) && progress.elderArms.includes(arm));
}
const basePrice = (id: ResearchId, level: number) => RESEARCH[id].baseGold * PRICE[level - 1]!;

/** Current quote for the next unstarted level, before slot-specific Dust. */
export function researchQuote(state: LibraryState, id: ResearchId) {
  const level = (state.levels[id] ?? 0) + 1;
  if (level > RESEARCH[id].maxLevel) return null;
  const gold = applyBp(basePrice(id, level), BP - researchEffects(state).costDiscountBp);
  return { level, gold, durationMs: Math.ceil(required(id, level) * BP / rate(state, level)) };
}

/** Active-time estimate at current ranks, accounting for an expiring boost. */
export function researchProgress(state: LibraryState, slot: number) {
  const row = state.slots[slot];
  if (!row?.job) return null;
  const { work, requiredMs, level } = row.job;
  const left = requiredMs * BP - work;
  const boostedRate = rate(state, level, row.boost?.factor);
  const boostedMs = Math.min(row.boost?.remainingMs ?? 0, Math.ceil(left / boostedRate));
  const unboosted = Math.max(0, left - boostedMs * boostedRate);
  return { progressBp: Math.floor(work / requiredMs), remainingMs: boostedMs + Math.ceil(unboosted / rate(state, level)) };
}

// Auto starts are paid in ascending slot order, after ALL coincident completions.
// Each reserve is a floor for that slot's own purchase, not a second balance.
function dispatch(state: LibraryState, wallet: LibraryWallet) {
  for (const slot of state.slots) {
    if (slot.paused || slot.job) continue;
    const id = slot.queue[0] ?? slot.repeat;
    if (!id) continue;
    const quote = researchQuote(state, id);
    if (!quote || wallet.gold - slot.reserve < quote.gold) continue;
    wallet.gold -= quote.gold;
    slot.job = { id, level: quote.level, gold: quote.gold, work: 0,
      requiredMs: required(id, quote.level), startedAtMs: state.updatedAtMs };
    slot.queue.shift();
    delete slot.repeat;
  }
}

/**
 * Advance to an absolute, trusted integer timestamp. Settle before external
 * wallet changes and call again at the same timestamp after crediting Gold.
 * The frontier only visits completions and Dust expirations, never Farm ticks.
 */
export function advanceLibrary(
  state: LibraryState, wallet: LibraryWallet, nowMs: number, beforeElderCompletion?: () => void,
): string | undefined {
  if (!counter(nowMs) || nowMs < state.updatedAtMs) return "Invalid Library clock.";
  if (!validWallet(wallet)) return "Invalid Library wallet.";
  dispatch(state, wallet);
  while (state.updatedAtMs < nowMs) {
    let delta = nowMs - state.updatedAtMs;
    for (const slot of state.slots) {
      if (!slot.job || slot.paused) continue;
      const { level, requiredMs, work } = slot.job;
      const left = Math.ceil((requiredMs * BP - work) / rate(state, level, slot.boost?.factor));
      delta = Math.min(delta, left, slot.boost?.remainingMs ?? left);
    }
    if (delta <= 0) throw new Error("Invalid Library frontier");
    // Measure the entire interval with the pre-completion speed for every slot.
    for (const slot of state.slots) {
      if (!slot.job || slot.paused) continue;
      slot.job.work += delta * rate(state, slot.job.level, slot.boost?.factor);
      if (slot.boost) {
        slot.boost.remainingMs -= delta;
        if (!slot.boost.remainingMs) delete slot.boost;
      }
    }
    state.updatedAtMs += delta;
    for (const [index, slot] of state.slots.entries()) {
      const job = slot.job;
      if (!job || job.work < job.requiredMs * BP) continue;
      const { id, level, gold } = job;
      if (elderProject(id)) {
        beforeElderCompletion?.();
        state.revision++;
      } else if (monsterProject(id) || classProject(id) || challengeProject(id) || generalProject(id)) state.revision++;
      state.levels[id] = level;
      state.history.unshift({ id, level, gold, slot: index, atMs: state.updatedAtMs });
      delete slot.job;
      if (slot.auto && !slot.queue.length && level < RESEARCH[id].maxLevel) slot.repeat = id;
    }
    dispatch(state, wallet);
  }
}

function reserved(slot: ResearchSlot, id: ResearchId): number {
  return Number(slot.job?.id === id) + slot.queue.filter(queued => queued === id).length;
}

function change(state: LibraryState, wallet: LibraryWallet, progress: LibraryProgress, c: ResearchCommand) {
  if ("id" in c && !researchUnlocked(progress, c.id)) {
    if (challengeProject(c.id) === "stand") return "Survive wave 5 of the Last Stand first.";
    if (challengeProject(c.id)) return "Win this Challenge first.";
    if (classProject(c.id)) return "Learn this class and reach the required Mastery rank first.";
    if (monsterProject(c.id)) return "Win an Adventure stage in this region first.";
    return "Unlock this Elder Arm before studying it.";
  }
  if (c.action === "unlock") {
    if (c.slot !== state.slots.length || !canUnlockResearchSlot(progress, c.slot)) return "Research slot locked.";
    const price = LIBRARY_SLOTS[c.slot]!.waystones;
    if (wallet.waystones < price) return "Not enough Waystones.";
    wallet.waystones -= price;
    state.slots.push({ queue: [], auto: false, paused: false, reserve: 0 });
    return;
  }
  if (c.action === "favorite") {
    if (!state.slots.length) return "The Grand Library is locked.";
    const index = state.favorites.indexOf(c.id);
    if (index >= 0) state.favorites.splice(index, 1);
    else state.favorites.push(c.id);
    return;
  }
  const slot = state.slots[c.slot];
  if (!slot) return "Research slot locked.";
  switch (c.action) {
    case "start": case "queue": {
      if (state.slots.some(row => row !== slot && (reserved(row, c.id) || row.repeat === c.id))) {
        return "Another slot is studying this project.";
      }
      const quote = researchQuote(state, c.id);
      if (!quote || quote.level + reserved(slot, c.id) > RESEARCH[c.id].maxLevel) return "No more levels available.";
      if (c.action === "start") {
        if (slot.job || slot.queue.length || slot.paused) return "Slot already in use.";
        if (wallet.gold - slot.reserve < quote.gold) return "Not enough Gold above this slot's reserve.";
      } else if (slot.queue.length >= researchEffects(state).queueCapacity) return "Research queue full.";
      slot.queue.push(c.id);
      delete slot.repeat;
      return;
    }
    case "remove":
      if (c.index >= slot.queue.length) return "No queued project here.";
      slot.queue.splice(c.index, 1);
      break;
    case "pause":
      if (slot.paused || (!slot.job && !slot.queue.length && !slot.repeat)) return "No active research.";
      slot.paused = true;
      return;
    case "resume":
      if (!slot.paused) return "Research is not paused.";
      slot.paused = false;
      return;
    case "reserve":
      slot.reserve = c.gold;
      return;
    case "auto":
      slot.auto = c.enabled;
      if (!c.enabled) delete slot.repeat;
      break;
    case "boost": {
      if (slot.boost) return "A boost is already active.";
      if (slot.paused || !slot.job) return "Start research first.";
      const price = DUST_PRICES[c.factor][c.hours];
      if (wallet.dust < price) return "Not enough Aether Dust.";
      wallet.dust -= price;
      slot.boost = { factor: c.factor, remainingMs: applyBp(c.hours * HOUR, BP + researchEffects(state).boostDurationBp) };
      return;
    }
  }
  if (!slot.job && !slot.queue.length && !slot.repeat) slot.paused = false;
}

/** All-or-nothing. Failed actions leave wallet, clock, history and revision untouched. */
export function researchCommand(
  state: LibraryState, wallet: LibraryWallet, progress: LibraryProgress, command: ResearchCommand, nowMs: number,
  beforeElderCompletion?: () => void,
): string | undefined {
  if (!isResearchCommand(command) || command.revision !== state.revision || !counter(state.revision + 1)) {
    return "Invalid or stale Library action.";
  }
  if (!validWallet(wallet)) return "Invalid Library wallet.";
  // Only mutable children are detached. Existing history entries are immutable.
  const next: LibraryState = {
    ...state, levels: { ...state.levels }, history: [...state.history], favorites: [...state.favorites],
    slots: state.slots.map(slot => ({
      ...slot, queue: [...slot.queue], ...(slot.job && { job: { ...slot.job } }), ...(slot.boost && { boost: { ...slot.boost } }),
    })),
  };
  const funds = { ...wallet };
  const error = advanceLibrary(next, funds, nowMs) ?? change(next, funds, progress, command);
  if (error) return error;
  dispatch(next, funds);
  // The caller must see the old levels before the successful transaction commits.
  if (next.history.length > state.history.length &&
      next.history.slice(0, next.history.length - state.history.length).some(entry => elderProject(entry.id))) {
    beforeElderCompletion?.();
  }
  next.revision++;
  Object.assign(state, next);
  Object.assign(wallet, funds);
}

function ids(value: unknown, limit: number): value is ResearchId[] {
  return Array.isArray(value) && value.length <= limit && [...value].every(isId);
}

function validPayment(state: LibraryState, id: ResearchId, level: number, gold: number): boolean {
  if (!counter(level, RESEARCH[id].maxLevel) || !level || !counter(gold)) return false;
  for (let discount = 0; discount <= (state.levels.cost ?? 0); discount++) {
    if (gold === applyBp(basePrice(id, level), BP - discount * 100)) return true;
  }
  return false;
}

/** Necessary timing bound for first cloud enrollment, after validLibrary.
 * The scheduler carries no excess work from one job into the next. Slots and
 * speed ranks never decrease. Applying today's best speed and uninterrupted
 * ×4 Dust to the entire past is therefore at least as fast as any legal queue,
 * including offline work, pauses and simultaneous finishes on other slots.
 * Retain these historical minima if a later release makes projects slower. */
export function feasibleLibraryHistory(state: LibraryState, createdAt: number) {
  const slots = state.slots.map(() => createdAt);
  const projects = new Map<ResearchId, number>();
  const readyAt = (slot: number, id: ResearchId) => Math.max(slots[slot]!, projects.get(id) ?? createdAt);
  for (let i = state.history.length - 1; i >= 0; i--) {
    const { slot, id, level, atMs } = state.history[i]!;
    const minimumMs = Math.ceil(required(id, level) * BP / rate(state, level, 40));
    if (atMs - readyAt(slot, id) < minimumMs) return false;
    slots[slot] = atMs;
    projects.set(id, atMs);
  }
  // validLibrary already bounds each active job's work since its start time.
  return state.slots.every(({ job }, index) => !job || job.startedAtMs >= readyAt(index, job.id));
}

/** Structural and bookkeeping checks for persisted state. The server still
 * replays actions to verify that timing, funds and unlocks were earned. */
export function validLibrary(value: unknown, progress?: LibraryProgress, throughMs = Number.MAX_SAFE_INTEGER): value is LibraryState {
  if (!object(value)) return false;
  const state = value as unknown as LibraryState;
  const { levels, history, favorites, slots, updatedAtMs: now } = state;
  if (!counter(state.revision) || !counter(now, throughMs) || !object(levels)
    || !Array.isArray(slots) || slots.length > LIBRARY_SLOTS.length || slots.length > state.revision
    || !ids(favorites, RESEARCH_IDS.length) || new Set(favorites).size !== favorites.length
    || (progress && favorites.some(id => !researchUnlocked(progress, id)))
    || !Array.isArray(history) || history.length > maxHistory
    || (!slots.length && (state.revision || favorites.length))) return false;
  for (const [id, level] of Object.entries(levels)) {
    if (!isId(id) || (progress && !researchUnlocked(progress, id)) || !counter(level, RESEARCH[id].maxLevel) || !level) return false;
  }

  // Every completed level has exactly one entry. Read backward from current ranks.
  const remaining = { ...levels };
  let latest = now;
  for (const entry of history) {
    if (!object(entry) || !isId(entry.id) || !counter(entry.atMs, latest) || !counter(entry.slot, slots.length - 1)
      || entry.level !== remaining[entry.id] || !validPayment(state, entry.id, entry.level, entry.gold)) return false;
    remaining[entry.id] = entry.level - 1;
    latest = entry.atMs;
  }
  if (Object.values(remaining).some(n => n !== 0)) return false;

  const used = new Set<ResearchId>();
  const effects = researchEffects(state);
  for (const [index, slot] of slots.entries()) {
    if (!object(slot) || (progress && !canUnlockResearchSlot(progress, index))
      || typeof slot.paused !== "boolean" || typeof slot.auto !== "boolean"
      || !counter(slot.reserve) || !ids(slot.queue, effects.queueCapacity)) return false;
    const { job, boost, repeat, queue } = slot;
    if (slot.paused && !job && !queue.length && !repeat) return false;
    if (boost !== undefined && (!object(boost) || !isFactor(boost.factor) || !boost.remainingMs
      || !counter(boost.remainingMs, applyBp(24 * HOUR, BP + effects.boostDurationBp)))) return false;
    if (repeat !== undefined && (!isId(repeat) || !slot.auto || job || queue.length)) return false;
    if (job !== undefined && (!object(job) || !isId(job.id) || job.level !== (levels[job.id] ?? 0) + 1
      || !validPayment(state, job.id, job.level, job.gold) || !counter(job.startedAtMs, now)
      || job.requiredMs !== required(job.id, job.level) || !counter(job.work, job.requiredMs * BP - 1)
      || Math.ceil(job.work / rate(state, job.level, 40)) > now - job.startedAtMs)) return false;
    const pending = new Set(queue);
    if (job) pending.add(job.id);
    if (repeat) pending.add(repeat);
    for (const id of pending) {
      if ((progress && !researchUnlocked(progress, id)) || used.has(id) || (levels[id] ?? 0) + reserved(slot, id) + Number(repeat === id) > RESEARCH[id].maxLevel) return false;
      used.add(id);
    }
  }
  return true;
}
