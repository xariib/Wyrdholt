import type { Profile } from "../profile/types";
import type { StageReward } from "./rewards";

const DAY = 86_400_000;
const WAVE = DAY / 3;
const WEEK = 7 * DAY;
const SEASON = WEEK * 2;
// Monday, 7 December 2026 at 00:00 UTC. All later events repeat without a content update.
export const FIRST_FIELD_EVENT = 1_796_601_600_000;
export const SUPPLY_COST = 20;
export const FIELD_CHESTS = [
  { required: 3, gold: 80, scrap: 4 },
  { required: 8, gold: 180, scrap: 8 },
  { required: 16, gold: 400, scrap: 16 },
  { required: 30, gold: 900, scrap: 30 },
] as const;
const THEMES = [
  { name: "The Lantern Vigil", relic: "Lamplighter’s Seal", stat: "gold" },
  { name: "Wayfarers’ Muster", relic: "Wayfarer’s Compass", stat: "xp" },
  { name: "The Silent Convocation", relic: "Stillwater Bead", stat: "mastery" },
] as const;

type Work = "channel" | "supply" | "salvage" | "challenge" | "hunt" | "rift";
const WORK = {
  channel: { label: "Channel Mana in Adventure", icon: "staff" },
  supply: { label: "Deliver supplies to camp", icon: "boots" },
  salvage: { label: "Salvage spare equipment", icon: "gloves" },
  challenge: { label: "Enter a boss challenge", icon: "blade" },
  hunt: { label: "Track a regional hunt", icon: "bow" },
  rift: { label: "Enter the daily Rift", icon: "circlet" },
} as const;
const DAILY: readonly (readonly [Work, Work])[] = [
  ["channel", "supply"], ["salvage", "channel"], ["supply", "salvage"],
];
const EVENT: readonly (readonly [Work, Work])[] = [
  ["channel", "supply"], ["salvage", "channel"], ["supply", "challenge"], ["channel", "salvage"],
  ["rift", "supply"], ["salvage", "channel"], ["supply", "salvage"], ["channel", "hunt"],
];
const EVENT_TARGET = { channel: 4, supply: 3, salvage: 3, challenge: 1, hunt: 1, rift: 1 };
const DAILY_TARGET = { channel: 2, supply: 1, salvage: 1, challenge: 1, hunt: 1, rift: 1 };
const eventTarget = (work: Work, day: number) => EVENT_TARGET[work] + (EVENT_TARGET[work] === 1 ? 0 : Math.floor(day / 3));

export interface FieldMissionState {
  /** Highest UTC eight-hour interval seen; moving the clock back cannot reopen expired orders. */
  wave: number;
  seals: number;
  purchases: number;
  weekClaims: number;
  totalDailyClaims: number;
  openedChests: number;
  /** Counts are capped at the target. A claimed order is stored as -1. */
  orders: Record<string, number>;
  relics: number[];
  boostStages: number;
}

export type FieldCommand =
  | { type: "claimFieldMission"; id: string }
  | { type: "claimFieldChest"; week: number; index: number }
  | { type: "buyFieldOffer"; event: number; offer: "relic" | "booster"; purchases: number }
  | { type: "supplyFieldCamp"; id: string; progress: number };

export interface FieldOrder {
  id: string;
  work: Work;
  label: string;
  icon: string;
  target: number;
  progress: number;
  claimed: boolean;
  daily: boolean;
  reward: number;
  issuedAt: number;
  expiresAt: number;
}

const sinceLaunch = (ms: number) => Math.floor((ms - FIRST_FIELD_EVENT) / WAVE);
const waveStart = (wave: number) => FIRST_FIELD_EVENT + wave * WAVE;
const period = (wave: number, days: number) => Math.floor(wave / (3 * days));

export function fieldMissionBoard(profile: Pick<Profile, "fieldMissions" | "clock" | "createdAtWallMs">, atMs: number) {
  const saved = profile.fieldMissions;
  const wave = Math.max(saved?.wave ?? 0, sinceLaunch(Math.max(atMs, profile.clock.lastSettledWallMs)));
  const week = period(wave, 7), event = period(wave, 14), eventDay = period(wave, 1) % 14;
  const themeId = event % THEMES.length;
  const sameWeek = saved && period(saved.wave, 7) === week;
  const sameEvent = saved && period(saved.wave, 14) === event;
  const weekEnd = FIRST_FIELD_EVENT + (week + 1) * WEEK;
  const eventStart = FIRST_FIELD_EVENT + event * SEASON;
  const eventEnd = eventStart + SEASON;
  const orders: FieldOrder[] = [];
  function add(id: string, work: Work, target: number, reward: number, daily: boolean, issuedAt: number, expiresAt: number) {
    const stored = saved?.orders[id] ?? 0;
    orders.push({ id, work, ...WORK[work], target, reward, daily, issuedAt, expiresAt,
      progress: stored === -1 ? target : stored, claimed: stored === -1 });
  }
  const firstWave = Math.max(week * 21, wave - 2, sinceLaunch(profile.createdAtWallMs));
  for (let w = wave; w >= firstWave; w--) {
    DAILY[w % DAILY.length]!.forEach((work, i) => add(`d${w}_${i}`, work, DAILY_TARGET[work], 30, true, waveStart(w), Math.min(weekEnd, waveStart(w + 3))));
  }
  for (let day = 0; day <= Math.min(eventDay, 7); day++) {
    EVENT[(day + themeId) % EVENT.length]!.forEach((work, i) => add(`e${event}_${day}_${i}`, work,
      eventTarget(work, day), 12, false, eventStart + day * DAY, eventEnd));
  }
  const state: FieldMissionState = {
    wave, weekClaims: sameWeek ? saved.weekClaims : 0, totalDailyClaims: saved?.totalDailyClaims ?? 0,
    openedChests: sameWeek ? saved.openedChests : 0, seals: sameEvent ? saved.seals : 0,
    purchases: sameEvent ? saved.purchases : 0, relics: [...(saved?.relics ?? [])], boostStages: saved?.boostStages ?? 0,
    orders: Object.fromEntries(orders.filter(o => o.claimed || o.progress > 0).map(o => [o.id, o.claimed ? -1 : o.progress])),
  };
  return { orders, state, wave, week, event, eventDay, themeId, theme: THEMES[themeId]!,
    relics: state.relics.map(id => THEMES[id]!), waveEnd: waveStart(wave + 1), weekEnd, eventStart, eventEnd,
    nextMissions: eventDay < 7 ? eventStart + (eventDay + 1) * DAY : undefined };
}

type Board = ReturnType<typeof fieldMissionBoard>;
function credit(board: Board, work: Work, amount: number): boolean {
  let changed = false;
  for (const order of board.orders) {
    const matches = order.work === work || (order.work === "challenge" && (work === "hunt" || work === "rift"));
    if (!matches || order.claimed || order.progress >= order.target) continue;
    board.state.orders[order.id] = Math.min(order.target, order.progress + amount);
    changed = true;
  }
  return changed;
}

export function recordFieldWork(profile: Profile, atMs: number, work: Work, amount = 1): void {
  if (Math.max(atMs, profile.clock.lastSettledWallMs) < FIRST_FIELD_EVENT) return;
  const board = fieldMissionBoard(profile, atMs);
  if (credit(board, work, amount)) profile.fieldMissions = board.state;
}

export const FIELD_PRICES = { relic: 48, booster: 12 } as const;

export function fieldCommand(profile: Profile, command: FieldCommand, atMs: number): string | undefined {
  if (!Number.isSafeInteger(atMs) || Math.max(atMs, profile.clock.lastSettledWallMs) < FIRST_FIELD_EVENT) return "The mission board is closed.";
  const board = fieldMissionBoard(profile, atMs);
  const { state } = board;
  switch (command.type) {
    case "supplyFieldCamp": {
      const order = board.orders.find(o => o.id === command.id && o.work === "supply");
      if (!order || order.claimed || order.progress !== command.progress || order.progress >= order.target) return "This delivery order has changed.";
      if (profile.gold < SUPPLY_COST) return "You need more Gold for supplies.";
      profile.gold -= SUPPLY_COST;
      credit(board, "supply", 1);
      break;
    }
    case "claimFieldMission": {
      const order = board.orders.find(o => o.id === command.id);
      if (!order || order.claimed || order.progress !== order.target) return "This mission is unavailable to claim.";
      if (order.daily) {
        profile.gold = Math.min(Number.MAX_SAFE_INTEGER, profile.gold + order.reward);
        state.weekClaims++;
        state.totalDailyClaims++;
      } else state.seals += order.reward;
      state.orders[order.id] = -1;
      break;
    }
    case "claimFieldChest": {
      const chest = FIELD_CHESTS[command.index];
      if (command.week !== board.week || command.index !== state.openedChests || !chest || state.weekClaims < chest.required) return "This weekly chest is unavailable.";
      profile.gold = Math.min(Number.MAX_SAFE_INTEGER, profile.gold + chest.gold);
      profile.forgeScrap = Math.min(Number.MAX_SAFE_INTEGER, (profile.forgeScrap ?? 0) + chest.scrap);
      state.openedChests++;
      break;
    }
    case "buyFieldOffer": {
      if (command.offer !== "relic" && command.offer !== "booster") return "Choose a season offer.";
      const cost = FIELD_PRICES[command.offer];
      if (!cost || command.event !== board.event || command.purchases !== state.purchases || state.seals < cost) return "This season offer is unavailable.";
      if (command.offer === "relic") {
        if (state.relics.includes(board.themeId)) return "You already own this relic.";
        state.relics.push(board.themeId);
      } else {
        if (state.boostStages > Number.MAX_SAFE_INTEGER - 10) return "Your tonic supply is full.";
        state.boostStages += 10;
      }
      state.seals -= cost;
      state.purchases++;
      break;
    }
  }
  profile.fieldMissions = state;
}

/** Apply only to the base Adventure stage payout. Caches and milestone Gold keep their own rates. */
export function applyFieldReward(profile: Profile, reward: StageReward): void {
  const state = profile.fieldMissions;
  if (!state) return;
  for (const stat of ["xp", "mastery", "gold"] as const) {
    const relic = THEMES.findIndex(theme => theme.stat === stat);
    const percent = (state.relics.includes(relic) ? 10 : 0) + (state.boostStages && stat !== "gold" ? 50 : 0);
    if (percent && reward[stat]) reward[stat] += Math.max(1, Math.floor(reward[stat] * percent / 100));
  }
  if (state.boostStages) state.boostStages--;
}

export function validFieldState(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as FieldMissionState;
  const count = (n: unknown, max = Number.MAX_SAFE_INTEGER) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (!count(v.wave, Math.floor((Number.MAX_SAFE_INTEGER - FIRST_FIELD_EVENT - SEASON) / WAVE))
    || !count(v.totalDailyClaims, (v.wave + 1) * 2) || !count(v.weekClaims, 42) || v.totalDailyClaims < v.weekClaims
    || !count(v.seals, 16 * 12) || !count(v.purchases, 16) || !count(v.openedChests, FIELD_CHESTS.length)
    || (v.openedChests > 0 && v.weekClaims < FIELD_CHESTS[v.openedChests - 1]!.required)
    || !count(v.boostStages) || !Array.isArray(v.relics) || v.relics.length > THEMES.length
    || new Set(v.relics).size !== v.relics.length || !v.relics.every(id => count(id, THEMES.length - 1))
    || !v.orders || typeof v.orders !== "object" || Array.isArray(v.orders) || Object.keys(v.orders).length > 22) return false;
  return Object.entries(v.orders).every(([id, n]) => {
    if (!Number.isSafeInteger(n) || n < -1) return false;
    const daily = /^d(\d+)_(0|1)$/.exec(id);
    if (daily) {
      const wave = Number(daily[1]);
      return wave <= v.wave && wave >= Math.max(0, v.wave - 2, period(v.wave, 7) * 21)
        && n <= DAILY_TARGET[DAILY[wave % DAILY.length]![Number(daily[2])]!];
    }
    const event = /^e(\d+)_([0-7])_(0|1)$/.exec(id);
    if (!event || Number(event[1]) !== period(v.wave, 14)) return false;
    const day = Number(event[2]);
    const work = EVENT[(day + Number(event[1]) % THEMES.length) % EVENT.length]![Number(event[3])]!;
    return day <= period(v.wave, 1) % 14 && n <= eventTarget(work, day);
  });
}
