import type { RelicId } from "@emberbound/shared-types";
import { ensureWorldProgress } from "../adventure/legends";
import type { ContentIndex } from "../content";
import { beginSpecials } from "../crucible/rewards";
import { createInstance } from "../items/inventory";
import { setItemLock } from "../items/locks";
import { prepareTreasureMap } from "../items/relics";
import { RELIC_IDS, RELICS } from "../items/runestones";
import { PATH_DAY } from "../paths/paths";
import type { Profile } from "../profile/types";
import { FIRST_DAYS_SAVE_SCHEMA_VERSION } from "../rules/version";
import { COMPANION_IDS, COMPANIONS, type CompanionId } from "../village/town";

/** A permanent, one-time event. Each index is a paid chapter. Missing UTC
 * dates accrue access without paying anything or advancing the local clock. */
export interface FirstDaysState {
  days: number[];
  gear: string[];
  companion?: CompanionId;
  mapIndex?: number;
  relic?: RelicId;
  firstlight?: boolean;
}

export type FirstDaysOrder = { revision: number } & (
  | { action: "claim"; day: number; classId: string; weapon?: string }
  | { action: "firstlight"; enabled: boolean }
);

const WEAPONS: Record<string, string> = {
  warrior: "iron_vow", mage: "stormcaller", ranger: "gale_bow", monk: "thunder_palm_wraps",
};
export const FIRST_DAYS_COUNT = 14;
const number = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const failure = (error: string) => ({ ok: false as const, error });

export function firstDaysWeapons(classId: string) {
  return Object.hasOwn(WEAPONS, classId)
    ? ["", "precision_", "tempo_", "bulwark_"].map(prefix => prefix + WEAPONS[classId])
    : [];
}

export function isFirstDaysOrder(value: unknown): value is FirstDaysOrder {
  if (!object(value) || !number(value.revision)) return false;
  const keys = Object.keys(value).length;
  if (value.action === "firstlight") return keys === 3 && typeof value.enabled === "boolean";
  if (value.action !== "claim" || !number(value.day) || !value.day || value.day > FIRST_DAYS_COUNT ||
      typeof value.classId !== "string" || !Object.hasOwn(WEAPONS, value.classId)) return false;
  return value.day === 5 ? keys === 5 && typeof value.weapon === "string" && firstDaysWeapons(value.classId).includes(value.weapon)
    : keys === 4;
}

interface Gift {
  text: string;
  gold?: number;
  dust?: number;
  scrap?: number;
  item?: string;
  companion?: CompanionId;
  map?: true;
  relic?: RelicId;
  sparks?: number;
  firstlight?: true;
}

function gifts(p: Profile, weapon?: string): Gift[] {
  const cls = p.character.activeClassId;
  const s = p.firstDays;
  const paid = s?.days.length ?? 0;
  const pet = paid >= 3 ? s?.companion : COMPANION_IDS.find(id => !p.town?.companions.includes(id));
  const map = paid >= 4 ? s?.mapIndex !== undefined :
    (p.relics?.finds.length ?? 0) + Number(!!p.relics?.map) < 24;
  const relic = paid >= 10 ? s?.relic :
    (["moonstone", ...RELIC_IDS] as RelicId[]).find(id => !p.relics?.owned.includes(id));
  const complete = { text: "2,500 Gold · Collection complete", gold: 2500 };
  return [
    { text: "Epic gloves", item: s?.gear[0] ?? "venom_grips_" + cls },
    { text: "800 Gold + 14 Aether Dust", gold: 800, dust: 14 },
    pet ? { text: COMPANIONS[pet] + " · Companion", companion: pet } : complete,
    map ? { text: "Treasure Map", map: true } : complete,
    { text: "Epic weapon", item: s?.gear[1] ?? weapon ?? firstDaysWeapons(cls)[0] },
    { text: "20 Forge Scrap", scrap: 20 },
    { text: "10 Elder Sparks", sparks: 10 },
    { text: "1,200 Gold", gold: 1200 },
    { text: "14 Aether Dust", dust: 14 },
    relic ? { text: RELICS[relic].name + " · Ancient Relic", relic } : complete,
    { text: "1,800 Gold", gold: 1800 },
    { text: "Firstlight · Weapon effect", firstlight: true },
    { text: "30 Forge Scrap", scrap: 30 },
    { text: "Legendary armor", item: s?.gear[2] ?? "last_light_vest_" + cls },
  ];
}

// Goals use permanent achievements only. Pre-event achievements count too.
function tasks(p: Profile): [string, number, number][] {
  const paths = p.paths?.progress;
  const wins = p.stats.victories;
  const levels = Object.values(p.library?.levels ?? {}).reduce((sum, n) => sum + n, 0);
  return [
    ["Win three Adventure battles.", wins, 3],
    ["Clear Greenfields stage 5 and open your free Grand Library slot.", p.library?.slots.length ?? 0, 1],
    ["Defeat a guardian on the Wandering Path.", paths?.path?.wins ?? 0, 1],
    ["Win the Wandering Path twice. Its two final trails both count.", paths?.path?.wins ?? 0, 2],
    ["Win 25 Adventure battles. Choose a weapon for your active class.", wins, 25],
    ["Finish one level of research in the Grand Library.", levels, 1],
    ["Collect three daily rewards in the Four Paths. Different Paths on the same day count.",
      Object.values(paths ?? {}).reduce((total, entry) => total + entry.dailies, 0), 3],
    ["Hold the Last Stand through wave 5.", paths?.stand?.best ?? 0, 5],
    ["Win 50 Adventure battles. Farm wins count.", wins, 50],
    ["Finish any workshop in the Forgotten Forge.", paths?.forge?.wins ?? 0, 1],
    ["Complete three research levels across any projects.", levels, 3],
    ["Clear Greenfields stage 15.", p.adventure.zones.greenfields?.cleared ? 15 :
      Math.max(0, (p.adventure.zones.greenfields?.bestStage ?? 0) - 1), 15],
    ["Win the Cursed Vault. No curses required.", paths?.vault?.wins ?? 0, 1],
    ["Defeat the Elder Root and clear Greenfields.", Number(!!p.adventure.zones.greenfields?.cleared), 1],
  ];
}

/** Keep the Adventure badge cheap. No gear lookup or reward creation per tick. */
export function firstDaysReady(p: Profile, now: number) {
  const days=p.firstDays?.days;
  if (!days) return p.stats.victories>=3;
  if (days.length>=FIRST_DAYS_COUNT || Math.floor(now/PATH_DAY)<days[0]!+days.length) return false;
  const [,count,target]=tasks(p)[days.length]!;
  return count>=target;
}

export function firstDays(p: Profile, now: number, weapon?: string) {
  const days = p.firstDays?.days ?? [];
  const available = Math.floor(now / PATH_DAY);
  const rewards = gifts(p, weapon);
  return tasks(p).map(([goal, count, target], index) => {
    const opens = (days[0] ?? available) + index;
    return {
      day: index + 1, goal, current: Math.min(count, target), target, gift: rewards[index]!,
      collected: index < days.length, opensAt: opens * PATH_DAY,
      ready: index === days.length && available >= opens && count >= target,
    };
  });
}

export function playFirstDays(p: Profile, content: ContentIndex, order: FirstDaysOrder, now: number) {
  if (!isFirstDaysOrder(order)) return failure("Invalid campaign order.");
  if (!number(now) || now < Math.max(p.createdAtWallMs, p.paths?.lastAt ?? 0)) return failure("Check the device clock.");
  if (order.revision !== (p.paths?.revision ?? 0) || !number(order.revision + 1)) return failure("Review this reward again.");
  if (order.action === "firstlight") {
    if (p.firstDays?.firstlight === undefined || p.firstDays.firstlight === order.enabled)
      return failure("Check your Firstlight setting.");
    p.firstDays.firstlight = order.enabled;
  } else {
    if (p.pending?.activeClassId || order.classId !== p.character.activeClassId) return failure("Check your active class.");
    const row = firstDays(p, now, order.weapon)[order.day - 1]!;
    if (!row.ready) return failure("This chapter is not ready.");
    const g = row.gift;
    if (![p.gold + (g.gold ?? 0), (p.aetherDust ?? 0) + (g.dust ?? 0), (p.forgeScrap ?? 0) + (g.scrap ?? 0),
      (p.elderSparks ?? 0) + (g.sparks ?? 0)].every(number)) return failure("Wallet full.");
    if (g.item && (!content.items.has(g.item) || !number(p.stats.itemsFound + 1) || !number(p.inventory.nextInstanceId + 1)))
      return failure("The reward could not be added.");
    ensureWorldProgress(p, content);
    const state: FirstDaysState = p.firstDays ??= { days: [], gear: [] };
    if (g.item) {
      const copy = createInstance(p, g.item, { isNew: true });
      setItemLock(p, copy.id, true);
      state.gear.push(g.item);
      p.stats.itemsFound++;
    }
    if (g.companion) {
      p.town ??= { levels: {}, companions: [] };
      p.town.companions.push(g.companion);
      state.companion = g.companion;
    }
    if (g.map || g.relic) {
      p.relics ??= { owned: [], active: {}, finds: [], words: [], history: [] };
      if (g.relic) {
        p.relics.owned.push(g.relic);
        state.relic = g.relic;
      } else {
        // Never replace a purchased map. Its claim opens the queued free map.
        state.mapIndex = p.relics.finds.length + Number(!!p.relics.map);
        if (!p.relics.map) prepareTreasureMap(p, p.relics);
      }
    }
    if (g.sparks) {
      beginSpecials(p, content, now);
      p.elderSparks = (p.elderSparks ?? 0) + g.sparks;
    }
    if (g.firstlight) state.firstlight = true;
    if (g.dust) p.aetherDust = (p.aetherDust ?? 0) + g.dust;
    if (g.scrap) p.forgeScrap = (p.forgeScrap ?? 0) + g.scrap;
    p.gold += g.gold ?? 0;
    state.days.push(Math.floor(now / PATH_DAY));
    p.schema = Math.max(p.schema, FIRST_DAYS_SAVE_SCHEMA_VERSION);
  }
  p.paths!.lastAt = now;
  p.paths!.revision = order.revision + 1;
  return { ok: true as const, queued: false };
}

/** Called after the paths, gear history, town, library and relics have been checked. */
export function firstDaysProblem(p: Profile) {
  const s = p.firstDays;
  if (s === undefined) return p.schema === FIRST_DAYS_SAVE_SCHEMA_VERSION;
  if (p.schema < FIRST_DAYS_SAVE_SCHEMA_VERSION || !object(s) || !p.paths || !p.gearHistory ||
      !Array.isArray(s.days) || !s.days.length || s.days.length > FIRST_DAYS_COUNT || !Array.isArray(s.gear) ||
      Object.keys(s).some(key => !["days", "gear", "mapIndex", "companion", "relic", "firstlight"].includes(key))) return true;
  const n = s.days.length;
  const start = s.days[0]!;
  const goals = tasks(p);
  if (start < Math.floor(p.createdAtWallMs / PATH_DAY) ||
      s.days.some((day, i) => !number(day) || day < start + i || (i > 0 && day < s.days[i - 1]!) ||
        day > Math.floor(p.paths!.lastAt / PATH_DAY) || goals[i]![1] < goals[i]![2])) return true;
  const pair = [p.character.activeClassId, p.character.alternateClassId];
  if (s.gear.length !== 1 + Number(n >= 5) + Number(n >= 14) ||
      s.gear.some((id, i) => !p.gearHistory!.includes(id) || !pair.some(cls => i === 1 ?
        firstDaysWeapons(cls).includes(id) : id === (i === 0 ? "venom_grips_" : "last_light_vest_") + cls))) return true;
  const maps = (p.relics?.finds.length ?? 0) + Number(!!p.relics?.map);
  return (n < 3 ? s.companion !== undefined : s.companion === undefined
      ? p.town?.companions.length !== COMPANION_IDS.length : !p.town?.companions.includes(s.companion)) ||
    (n < 4 ? s.mapIndex !== undefined : s.mapIndex === undefined ? maps !== 24 :
      !number(s.mapIndex) || s.mapIndex >= 24 || s.mapIndex > maps || (s.mapIndex === maps && !p.relics?.map)) ||
    (n >= 7 && !p.special) ||
    (n < 10 ? s.relic !== undefined : s.relic === undefined ? p.relics?.owned.length !== RELIC_IDS.length : !p.relics?.owned.includes(s.relic)) ||
    (n < 12 ? s.firstlight !== undefined : typeof s.firstlight !== "boolean");
}
