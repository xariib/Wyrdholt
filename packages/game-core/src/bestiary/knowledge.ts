import type { FightRecord } from "@emberbound/shared-types";
import type { PreparedFight } from "../adventure/run";
import type { ContentIndex } from "../content";
import { ensureWorldProgress } from "../adventure/legends";
import { deriveSeed, Prng } from "../math/prng";
import type { Profile } from "../profile/types";
import { BESTIARY_SAVE_SCHEMA_VERSION } from "../rules/version";
import { MONSTER_IDS, monsterRank, monsterResearchId } from "./research";

const ORDINARY = [1, 10, 50, 250, 1000, 5000] as const;
const BOSS = [1, 3, 10, 25, 50, 100] as const;

export const VARIANTS = {
  ancient: { name: "Ancient", chanceBp: 200 },
  corrupted: { name: "Corrupted", chanceBp: 100 },
  ethereal: { name: "Ethereal", chanceBp: 50 },
  gilded: { name: "Gilded", chanceBp: 25 },
  albino: { name: "Albino", chanceBp: 10 },
} as const;
export type MonsterVariant = keyof typeof VARIANTS;
const variants = Object.keys(VARIANTS) as MonsterVariant[];
const chance = variants.reduce((total, key) => total + VARIANTS[key].chanceBp, 0);
const chanceMilli = (bp: number, rank: number) => bp * (10 + rank);

/** Chance per actor, in thousandths of one percent. */
export function variantChanceMilli(id: MonsterVariant, rank = 0): number {
  return chanceMilli(VARIANTS[id].chanceBp, rank);
}

interface Entry {
  defeats: number;
  variants?: Partial<Record<MonsterVariant, number>>;
}
export interface BestiaryState {
  entries: Record<string, Entry>;
  /** Regions with a settled stage victory or a verified prior clear. */
  surveyed: string[];
  /** A hundredth of a Gold. A small stage always contributes. */
  goldRemainder: number;
}

export function knowledge(p: Profile, id: string, boss = false) {
  const entries = p.bestiary?.entries;
  const entry = entries && Object.hasOwn(entries, id) ? entries[id] : undefined;
  const defeats = entry?.defeats ?? 0;
  const thresholds = boss ? BOSS : ORDINARY;
  const rank = thresholds.filter(n => n <= defeats).length;
  return { defeats, rank, thresholds, next: thresholds[rank] ?? null, variants: { ...entry?.variants } };
}

/** The variant gate and species roll are separate. A research upgrade can add
 * new sightings, but never changes the identity of an existing variant. */
export function variantFor(seed: number, index: number, rank = 0): MonsterVariant | undefined {
  const stream = new Prng(deriveSeed(seed, "bestiary/variant/" + index));
  if (stream.nextInt(100000) >= chanceMilli(chance, rank)) return;
  let pick = stream.nextInt(chance);
  for (const id of variants) {
    pick -= VARIANTS[id].chanceBp;
    if (pick < 0) return id;
  }
}

/** Call with the immutable Adventure record, never with the player's current ranks. */
export function encounterVariant(record: FightRecord, index: number): MonsterVariant | undefined {
  const { zoneId, uniqueId } = record.encounter;
  if (uniqueId || !monsterResearchId(zoneId)) return;
  return variantFor(record.seed, index, monsterRank(zoneId, record.build.research));
}

function credit(book: BestiaryState, id: string, count: number, variant?: MonsterVariant) {
  const item: Entry = book.entries[id] ??= { defeats: 0 };
  item.defeats += count;
  if (variant) {
    const seen = item.variants ??= {};
    seen[variant] = (seen[variant] ?? 0) + 1;
  }
}

function survey(book: BestiaryState, zoneId: string) {
  if (monsterResearchId(zoneId) && !book.surveyed.includes(zoneId)) book.surveyed.push(zoneId);
}

/** Start immediately before the first settlement on a marked journal step.
 * A clear proves the boss died. Reached stages, loot copies and possible
 * historical formations cannot prove individual kills or variants. */
export function beginBestiary(p: Profile, content: ContentIndex): BestiaryState {
  if (p.bestiary) return p.bestiary;
  ensureWorldProgress(p, content);
  p.schema = Math.max(p.schema, BESTIARY_SAVE_SCHEMA_VERSION);
  const book: BestiaryState = p.bestiary = { entries: {}, surveyed: [], goldRemainder: 0 };
  for (const zone of content.snapshot.zones) {
    if (zone.hidden || !zone.implemented || !monsterResearchId(zone.id)) continue;
    const completions = p.adventure.zones[zone.id]?.completions;
    const lead = zone.stages.find(stage => stage.role === "boss")?.enemies[0];
    if (lead && completions && Number.isSafeInteger(completions) && completions > 0) {
      credit(book, lead, completions);
      survey(book, zone.id);
    }
  }
  const last = p.uniqueEncounters?.lastResult;
  if (last?.outcome === "victory" && content.zones.get(last.zoneId)?.uniqueEncounter?.id === last.uniqueId) {
    credit(book, last.uniqueId, 1);
  }
  return book;
}

export function recordDefeats(book: BestiaryState, fight: PreparedFight): void {
  if (fight.record.encounter.uniqueId || !monsterResearchId(fight.setup.zone.id)) return;
  if (fight.summary.outcome === "victory") survey(book, fight.setup.zone.id);
  for (const enemy of fight.setup.enemies) {
    const final = fight.summary.enemies[enemy.index];
    if (final?.id === enemy.id && !final.alive) {
      credit(book, enemy.archetypeId, 1, encounterVariant(fight.record, enemy.index));
    }
  }
}

export function recordUniqueDefeat(book: BestiaryState, id: string): void {
  credit(book, id, 1);
}

/** Apply only to stage Gold, before caches, milestones and one-time rewards. */
export function monsterStageGold(p: Profile, record: FightRecord, base: number): number {
  const rank = monsterRank(record.encounter.zoneId, record.build.research);
  if (!rank || !p.bestiary) return base;
  const bonus = p.bestiary.goldRemainder + base * rank * 2;
  p.bestiary.goldRemainder = bonus % 100;
  return base + Math.floor(bonus / 100);
}

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;

export function bestiaryProblem(p: Profile): boolean {
  const s = p.bestiary;
  if (s === undefined) return p.schema === BESTIARY_SAVE_SCHEMA_VERSION;
  if (p.schema < BESTIARY_SAVE_SCHEMA_VERSION || !object(s) || Object.keys(s).length !== 3 ||
    !object(s.entries) || Object.keys(s.entries).length > 256 || !Array.isArray(s.surveyed) ||
    s.surveyed.length > MONSTER_IDS.length || new Set(s.surveyed).size !== s.surveyed.length ||
    s.surveyed.some(id => !monsterResearchId(id) || !p.adventure?.zones?.[id]?.unlocked) ||
    !Number.isSafeInteger(s.goldRemainder) || s.goldRemainder < 0 || s.goldRemainder >= 100 ||
    (s.goldRemainder && !MONSTER_IDS.some(id => p.library?.levels?.[id]))) return true;
  let total = 0;
  for (const [id, entry] of Object.entries(s.entries)) {
    if (!/^[a-z][a-z0-9_]{0,95}$/.test(id) || Object.hasOwn(Object.prototype, id) || !object(entry) ||
      !count(entry.defeats) || Object.keys(entry).length !== (entry.variants ? 2 : 1)) return true;
    total += entry.defeats;
    if (entry.variants !== undefined) {
      if (!object(entry.variants)) return true;
      let seen = 0;
      for (const [key, n] of Object.entries(entry.variants)) {
        if (!Object.hasOwn(VARIANTS, key) || !count(n)) return true;
        seen += n;
      }
      if (!Number.isSafeInteger(seen) || seen < 1 || seen > entry.defeats) return true;
    }
  }
  return !Number.isSafeInteger(total) || !Number.isSafeInteger(p.stats?.fights) || total > p.stats.fights * 3;
}

/** Additional catalog check at a trusted import boundary. */
export function bestiaryContentValid(p: Profile, content: ContentIndex): boolean {
  if (bestiaryProblem(p)) return false;
  const s = p.bestiary;
  if (!s) return true;
  const unique = new Set(content.snapshot.zones.map(z => z.uniqueEncounter?.id).filter(Boolean));
  return Object.entries(s.entries).every(([id, entry]) =>
    content.enemies.has(id) || (!entry.variants && unique.has(id)));
}
