import { eventStock, styleFor } from "./stock";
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
  { name: "The Lantern Vigil", relic: "Lamplighter’s Seal", charm: "Watchfire Ember", stat: "gold" },
  { name: "Wayfarers’ Muster", relic: "Wayfarer’s Compass", charm: "Trailkeeper’s Amber", stat: "xp" },
  { name: "The Silent Convocation", relic: "Stillwater Bead", charm: "Reedward Pearl", stat: "mastery" },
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
const EVENT_TIERS = [{ multiplier: 1, reward: 12 }, { multiplier: 2, reward: 16 }, { multiplier: 4, reward: 20 }] as const;
const EVENT_MILESTONES = [72, 216, 420] as const;

export interface FieldMissionState {
  /** Highest UTC eight-hour interval seen; moving the clock back cannot reopen expired orders. */
  wave: number;
  seals: number;
  carry?: true;
  stock?: Record<string,number>;
  collection?: string[];
  wearing?: string[];
  purchases: number;
  weekClaims: number;
  totalDailyClaims: number;
  openedChests: number;
  /** Total work. -1 denotes a claimed daily order or a paid first-tier order from an older save. */
  orders: Record<string, number>;
  claimedTiers?: Record<string, number>;
  claimedMilestones?: number;
  charms?: number[];
  repeatCharm?: true;
  relics: number[];
  boostStages: number;
}

export type FieldCommand =
  | { type: "claimFieldMission"; specials?:1; id: string; tier?: number }
  | { type: "claimFieldRewards"; event: number; earned: number }
  | { type: "claimFieldChest"; week: number; index: number }
  | { type: "buyFieldOffer"; event: number; offer: string; purchases: number; quantity?: 1; price?: number }
  | { type:"wearStyle"; id:string; equip:boolean }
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
  tier: number;
  totalProgress: number;
  tiers: { target: number; reward: number; claimed: boolean; ready: boolean }[];
}

const sinceLaunch = (ms: number) => Math.floor((ms - FIRST_FIELD_EVENT) / WAVE);
const waveStart = (wave: number) => FIRST_FIELD_EVENT + wave * WAVE;
const period = (wave: number, days: number) => Math.floor(wave / (3 * days));

/** Inclusive wall-clock interval. A character can claim both orders in its
 * creation wave, even if it joins one millisecond before the next wave. */
export function availableDailyOrders(from: number, through: number) {
  if (through < from || through < FIRST_FIELD_EVENT) return 0;
  const first = Math.max(0, sinceLaunch(from));
  return (sinceLaunch(through) - first + 1) * DAILY[0]!.length;
}

export function plausibleDailyClaims(p: Profile, through: number) {
  const field = p.fieldMissions;
  if (!field) return true;
  const end = Math.min(through, waveStart(field.wave + 1) - 1);
  return field.totalDailyClaims <= availableDailyOrders(p.createdAtWallMs, end);
}

export function fieldEventAt(atMs: number) {
  if (!Number.isSafeInteger(atMs) || atMs < FIRST_FIELD_EVENT) return null;
  const event = period(sinceLaunch(atMs), 14);
  return { event, theme: THEMES[event % THEMES.length]!, eventEndsAt: FIRST_FIELD_EVENT + (event + 1) * SEASON };
}

export function fieldMissionBoard(profile: Pick<Profile, "fieldMissions" | "clock" | "createdAtWallMs">, atMs: number, rules: 1 | 2 = 2) {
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
    const totalProgress = stored === -1 ? target : stored;
    const paid = stored === -1 ? 1 : (saved?.claimedTiers?.[id] ?? 0);
    const levels = daily || rules === 1 ? [{ multiplier: 1, reward }] : EVENT_TIERS;
    const tiers = levels.map((level, index) => {
      const goal = target * level.multiplier;
      return { target: goal, reward: level.reward, claimed: index < paid, ready: index >= paid && totalProgress >= goal };
    });
    const tier = Math.min(paid + 1, tiers.length);
    const next = tiers[tier - 1]!;
    orders.push({ id, work, ...WORK[work], target: next.target, reward: next.reward, daily, issuedAt, expiresAt,
      tier, tiers, totalProgress, progress: Math.min(totalProgress, next.target), claimed: paid === tiers.length });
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
    openedChests: sameWeek ? saved.openedChests : 0, seals: sameEvent || saved?.carry ? saved!.seals : 0,
    ...(rules === 2 || saved?.carry ? {carry:true as const} : {}),
    ...(sameEvent && saved.stock ? {stock:{...saved.stock}} : {}),
    ...(saved?.collection ? {collection:[...saved.collection]} : {}),
    ...(saved?.wearing ? {wearing:[...saved.wearing]} : {}),
    purchases: sameEvent ? saved.purchases : 0, relics: [...(saved?.relics ?? [])], boostStages: saved?.boostStages ?? 0,
    orders: Object.fromEntries(orders.filter(o => o.totalProgress > 0).map(o => [o.id, saved!.orders[o.id]!])),
    ...(sameEvent && saved.claimedTiers ? { claimedTiers: { ...saved.claimedTiers } } : {}),
    ...(sameEvent && saved.claimedMilestones ? { claimedMilestones: saved.claimedMilestones } : {}),
    ...(sameEvent && saved.repeatCharm ? { repeatCharm: true } : {}),
    ...(saved?.charms ? { charms: [...saved.charms] } : {}),
  };
  const eventTiers = orders.filter(o => !o.daily).flatMap(o => o.tiers);
  const earnedSeals = eventTiers.reduce((sum, t) => sum + (t.claimed ? t.reward : 0), 0);
  const claimableSeals = eventTiers.reduce((sum, t) => sum + (t.ready ? t.reward : 0), 0);
  const theme = THEMES[themeId]!;
  const repeatCharm = state.repeatCharm || (state.charms?.includes(themeId) && (state.claimedMilestones ?? 0) < EVENT_MILESTONES.length);
  const rewards = [
    { name: "Smith’s Cache", detail: "120 Gold and 12 Forge Scrap", icon: "gloves" },
    { name: "Trail Tonics", detail: "10 boosted stage victories", icon: "boots" },
    { name: repeatCharm ? "Reserve Tonics" : theme.charm,
      detail: repeatCharm ? "20 boosted stage victories" : "+3% base stage " + ({ gold: "Gold", xp: "XP", mastery: "Mastery" } as const)[theme.stat] + " permanently", icon: "circlet" },
  ];
  const milestones = EVENT_MILESTONES.map((required, i) => ({ required, ...rewards[i]!,
    claimed: i < (state.claimedMilestones ?? 0), ready: i >= (state.claimedMilestones ?? 0) && earnedSeals >= required }));
  return { orders, state, wave, week, event, eventDay, themeId, theme: THEMES[themeId]!,
    earnedSeals, claimableSeals, milestones,
    relics: state.relics.map(id => THEMES[id]!), charms: (state.charms ?? []).map(id => THEMES[id]!),
    waveEnd: waveStart(wave + 1), weekEnd, eventStart, eventEnd,
    nextMissions: eventDay < 7 ? eventStart + (eventDay + 1) * DAY : undefined };
}

type Board = ReturnType<typeof fieldMissionBoard>;
function credit(board: Board, work: Work, amount: number): boolean {
  let changed = false;
  for (const order of board.orders) {
    const matches = order.work === work || (order.work === "challenge" && (work === "hunt" || work === "rift"));
    const finalTarget = order.tiers[order.tiers.length - 1]!.target;
    if (!matches || order.claimed || order.totalProgress >= finalTarget) continue;
    if (board.state.orders[order.id] === -1) (board.state.claimedTiers ??= {})[order.id] = 1;
    board.state.orders[order.id] = Math.min(finalTarget, order.totalProgress + amount);
    changed = true;
  }
  return changed;
}

export function recordFieldWork(profile: Profile, atMs: number, work: Work, amount = 1, rules: 1 | 2 = 2): void {
  if (Math.max(atMs, profile.clock.lastSettledWallMs) < FIRST_FIELD_EVENT) return;
  const board = fieldMissionBoard(profile, atMs, rules);
  if (credit(board, work, amount)) profile.fieldMissions = board.state;
}

export const FIELD_PRICES = { relic: 48, booster: 12 } as const;

function collectEventTiers(state: FieldMissionState, order: FieldOrder, count: number) {
  const rewards = order.tiers.slice(order.tier - 1, order.tier - 1 + count);
  state.seals += rewards.reduce((sum, t) => sum + t.reward, 0);
  state.orders[order.id] = order.totalProgress;
  (state.claimedTiers ??= {})[order.id] = order.tier - 1 + count;
}

import { grantDust } from "../library/profile";
export function fieldCommand(profile: Profile, command: FieldCommand, atMs: number, rules: 1 | 2 = 2): string | undefined {
  if (!Number.isSafeInteger(atMs) || Math.max(atMs, profile.clock.lastSettledWallMs) < FIRST_FIELD_EVENT) return "The mission board is closed.";
  const board = fieldMissionBoard(profile, atMs, rules);
  const { state } = board;
  switch (command.type) {
    case "supplyFieldCamp": {
      const order = board.orders.find(o => o.id === command.id && o.work === "supply");
      if (!order || order.claimed || order.totalProgress !== command.progress || order.totalProgress >= order.tiers[order.tiers.length - 1]!.target) return "This delivery order has changed.";
      if (profile.gold < SUPPLY_COST) return "You need more Gold for supplies.";
      profile.gold -= SUPPLY_COST;
      credit(board, "supply", 1);
      break;
    }
    case "claimFieldMission": {
      const order = board.orders.find(o => o.id === command.id);
      if (!order || order.claimed || order.progress !== order.target || (command.tier ?? 1) !== order.tier) return "This mission is unavailable to claim.";
      if (order.daily) {
        profile.gold = Math.min(Number.MAX_SAFE_INTEGER, profile.gold + order.reward);
        state.weekClaims++;
        state.totalDailyClaims++;
        state.orders[order.id] = -1;
      } else if (rules === 1) {
        state.seals += order.reward;
        state.orders[order.id] = -1;
      } else collectEventTiers(state, order, 1);
      break;
    }
    case "claimFieldRewards": {
      if (rules === 1 || command.event !== board.event || command.earned !== board.earnedSeals
        || (!board.claimableSeals && !board.milestones.some(m => m.ready))) return "There are no event rewards to collect.";
      for (const order of board.orders.filter(o => !o.daily)) {
        const ready = order.tiers.filter(t => t.ready).length;
        if (ready) collectEventTiers(state, order, ready);
      }
      const earned = board.earnedSeals + board.claimableSeals;
      for (let i = state.claimedMilestones ?? 0; i < EVENT_MILESTONES.length && earned >= EVENT_MILESTONES[i]!; i++) {
        if (i === 0) {
          profile.gold = Math.min(Number.MAX_SAFE_INTEGER, profile.gold + 120);
          profile.forgeScrap = Math.min(Number.MAX_SAFE_INTEGER, (profile.forgeScrap ?? 0) + 12);
        } else if (i === 1 || state.charms?.includes(board.themeId)) {
          state.boostStages = Math.min(Number.MAX_SAFE_INTEGER, state.boostStages + (i === 1 ? 10 : 20));
          if (i === 2) state.repeatCharm = true;
        } else (state.charms ??= []).push(board.themeId);
        state.claimedMilestones = i + 1;
      }
      break;
    }
    case "claimFieldChest": {
      const chest = FIELD_CHESTS[command.index];
      if (command.week !== board.week || command.index !== state.openedChests || !chest || state.weekClaims < chest.required) return "This weekly chest is unavailable.";
      profile.gold = Math.min(Number.MAX_SAFE_INTEGER, profile.gold + chest.gold);
      profile.forgeScrap = Math.min(Number.MAX_SAFE_INTEGER, (profile.forgeScrap ?? 0) + chest.scrap);
      state.openedChests++;
      grantDust(profile,"weekly");
      break;
    }
    case "wearStyle": {
      const offer = styleFor(command.id);
      if (!offer || !state.collection?.includes(command.id)) return "Appearance unavailable.";
      state.wearing = (state.wearing ?? []).filter(id=>styleFor(id)?.style !== offer.style);
      if (command.equip) {
        state.wearing.push(command.id);
        if(offer.style==="familiar" && profile.town) delete profile.town.active;
      }
      break;
    }
    case "buyFieldOffer": {
      if (command.quantity!==undefined && command.quantity!==1) return "Choose one offer.";
      if (command.offer !== "relic" && command.offer !== "booster") {
        const offer = eventStock(board.event).find(o=>o.id===command.offer);
        if (!offer || rules===1 || command.event!==board.event || command.purchases!==state.purchases) return "Stock changed.";
        const bought = state.stock?.[offer.id] ?? 0;
        const cost = offer.costs[bought];
        if (!cost || cost!==command.price || cost>state.seals || state.collection?.includes(offer.id)) return "Offer unavailable.";
        const gold = profile.gold + (offer.gold ?? 0), scrap = (profile.forgeScrap ?? 0) + (offer.scrap ?? 0);
        if (![gold,scrap].every(Number.isSafeInteger)) return "Supply limit reached.";
        if (offer.gold) profile.gold = gold;
        if (offer.scrap) profile.forgeScrap = scrap;
        if (offer.style) (state.collection ??= []).push(offer.id);
        (state.stock ??= {})[offer.id] = bought + 1;
        state.seals -= cost;
        state.purchases++;
        break;
      }
      const cost = FIELD_PRICES[command.offer];
      if (!cost || (command.price !== undefined && command.price !== cost) || command.event !== board.event || command.purchases !== state.purchases || state.seals < cost) return "This season offer is unavailable.";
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
    const percent = (state.relics.includes(relic) ? 10 : 0) + (state.charms?.includes(relic) ? 3 : 0)
      + (state.boostStages && stat !== "gold" ? 50 : 0);
    if (percent && reward[stat]) reward[stat] += Math.max(1, Math.floor(reward[stat] * percent / 100));
  }
  if (state.boostStages) state.boostStages--;
}

export function validFieldState(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as FieldMissionState;
  const count = (n: unknown, max = Number.MAX_SAFE_INTEGER) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= max;
  const collected = (ids: unknown) => Array.isArray(ids) && ids.length <= THEMES.length
    && new Set(ids).size === ids.length && ids.every(id => count(id, THEMES.length - 1));
  const maxSeals = EVENT.length * 2 * EVENT_TIERS.reduce((sum, t) => sum + t.reward, 0);
  if (v.carry !== undefined && v.carry !== true) return false;
  for (const list of [v.collection,v.wearing]) {
    if (list !== undefined && (!Array.isArray(list) || list.length !== new Set(list).size || !list.every(id=>styleFor(id)))) return false;
  }
  if (v.wearing && (v.wearing.some(id=>!v.collection?.includes(id)) || new Set(v.wearing.map(id=>styleFor(id)?.style)).size !== v.wearing.length)) return false;
  if (!count(v.wave,  Math.floor((Number.MAX_SAFE_INTEGER - FIRST_FIELD_EVENT - SEASON) / WAVE))
    || !count(v.totalDailyClaims, (v.wave + 1) * 2) || !count(v.weekClaims, 42) || v.totalDailyClaims < v.weekClaims
    || !count(v.seals, maxSeals * (v.carry ? 1 + period(v.wave,14) : 1)) || !count(v.purchases, Math.floor(maxSeals * (1+period(v.wave,14)) / FIELD_PRICES.booster)) || !count(v.openedChests, FIELD_CHESTS.length)
    || (v.openedChests > 0 && v.weekClaims < FIELD_CHESTS[v.openedChests - 1]!.required)
    || !count(v.boostStages) || !collected(v.relics) || (v.charms !== undefined && !collected(v.charms))
    || (v.claimedMilestones !== undefined && !count(v.claimedMilestones, EVENT_MILESTONES.length))
    || (v.repeatCharm !== undefined && (v.repeatCharm !== true || v.claimedMilestones !== EVENT_MILESTONES.length))
    || !v.orders || typeof v.orders !== "object" || Array.isArray(v.orders) || Object.keys(v.orders).length > 22) return false;
  if (v.claimedTiers !== undefined && (!v.claimedTiers || typeof v.claimedTiers !== "object" || Array.isArray(v.claimedTiers)
    || !Object.keys(v.claimedTiers).every(id => id.startsWith("e") && Object.hasOwn(v.orders, id)))) return false;
  if (v.stock !== undefined && (!v.stock || typeof v.stock!=="object" || Array.isArray(v.stock) ||
    !Object.entries(v.stock).every(([key,n])=>{
      const offer = eventStock(period(v.wave,14)).find(o=>o.id===key);
      return !!offer && count(n,offer.costs.length) && n>0 && (!offer.style || v.collection?.includes(key));
    }) || Object.values(v.stock).reduce((a,b)=>a+b,0)>v.purchases)) return false;
  let earned = 0;
  const validOrders = Object.entries(v.orders).every(([id, n]) => {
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
    const goal = eventTarget(work, day);
    const paid = v.claimedTiers?.[id];
    if (paid !== undefined && (!count(paid, EVENT_TIERS.length) || paid === 0 || n < goal * EVENT_TIERS[paid - 1]!.multiplier)) return false;
    earned += n === -1 ? EVENT_TIERS[0].reward : EVENT_TIERS.slice(0, paid ?? 0).reduce((sum, t) => sum + t.reward, 0);
    return day <= period(v.wave, 1) % 14 && n <= goal * EVENT_TIERS[EVENT_TIERS.length - 1]!.multiplier;
  });
  return validOrders && (!v.claimedMilestones || earned >= EVENT_MILESTONES[v.claimedMilestones - 1]!)
    && (v.claimedMilestones !== EVENT_MILESTONES.length || !!v.charms?.includes(period(v.wave, 14) % THEMES.length));
}
