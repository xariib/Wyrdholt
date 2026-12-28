import { applyPendingBuild, canonicalJson, chosenTalentPath, cloneProfile, currentBuild, equippedInstances,
  masteryRank, type ContentIndex, type Profile } from "@emberbound/game-core";
import type { BuildSnapshot, FightRecord, ItemInstance } from "@emberbound/shared-types";

/**
 * Push attempt history (C1 retune): shows the player that progress is working — how much enemy
 * HP was left at each attempt, and what changed in the build between attempts.
 * Presentation only: kept in local storage next to the save, never read by game-core.
 */
export interface Attempt {
  atWallMs: number;
  zoneId: string;
  outcome: "cleared" | "failed";
  /** 1-based stage where the run ended (stagesTotal when cleared). */
  stage: number;
  stagesTotal: number;
  /** Enemy HP left at the failure, in basis points of the stage's total (0 when cleared). */
  enemyLeftBp: number;
  source: "online" | "offline";
  classId: string;
  level: number;
  rank: number;
  /** Equipped base item per slot. */
  gear: Record<string, string>;
  /** Absent in pre-rematch local history. Never part of the save. */
  details?: BuildDetails;
  encounterKey?: string;
}

interface BuildDetails {
  catalog: string;
  items: Record<string, string>;
  talentIds: string[];
  art: string;
  bonuses: string;
}

type AttemptBuild = Pick<Attempt, "classId" | "level" | "rank" | "gear" | "details" | "encounterKey">;

const KEY = "emberbound.attempts.v1";
const PER_ZONE = 8;

type Store = Record<string, Record<string, Attempt[]>>;
// A rejected write must not make an older fight look like the latest result.
let unsaved: { storage: Storage | undefined; value: Store } | undefined;

function historyStorage(): Storage | undefined {
  try { return globalThis.localStorage; } catch { return undefined; }
}

function characterKey(profile: Profile): string {
  return `${profile.createdAtWallMs}-${profile.masterSeed}`;
}

export interface RetryTarget {
  zoneId: string;
  stage: number;
}

let retryFallback: { key: string; target: RetryTarget | null } | undefined;

export function setRetryTarget(profile: Profile, target: RetryTarget | null): void {
  const key = `emberbound.retry.v1:${characterKey(profile)}`;
  try {
    if (target) globalThis.localStorage.setItem(key, JSON.stringify(target));
    else globalThis.localStorage.removeItem(key);
    retryFallback = undefined;
  } catch {
    retryFallback = { key, target };
  }
}

export function retryTarget(profile: Profile, content: ContentIndex): RetryTarget | null {
  if (profile.adventure.activity === "push") return null;
  const key = `emberbound.retry.v1:${characterKey(profile)}`;
  try {
    const target: RetryTarget | null = retryFallback?.key === key
      ? retryFallback.target
      : JSON.parse(globalThis.localStorage.getItem(key) ?? "null");
    if (!target) return null;
    const zone = content.zones.get(target.zoneId);
    const progress = profile.adventure.zones[target.zoneId];
    return zone?.implemented && !zone.hidden && progress?.unlocked && !progress.cleared
      && Number.isInteger(target.stage) && target.stage > 0 && target.stage <= zone.stages.length ? target : null;
  } catch {
    return null;
  }
}

function read(): Store {
  const storage = historyStorage();
  if (unsaved && unsaved.storage === storage) return unsaved.value;
  try {
    const raw = storage?.getItem(KEY);
    const store = raw && JSON.parse(raw);
    return store && typeof store === "object" && !Array.isArray(store) ? store : {};
  } catch {
    return {};
  }
}

function write(store: Store): void {
  const storage = historyStorage();
  try {
    if (storage) {
      storage.setItem(KEY, JSON.stringify(store));
      unsaved = undefined;
      return;
    }
  } catch {
    // History stays available in memory if the storage quota is exhausted.
  }
  unsaved = { storage, value: store };
}

function describeBuild(build: BuildSnapshot, instances: Map<number, ItemInstance>, content: ContentIndex): AttemptBuild {
  const { classId, characterLevel: level, riftArt } = build;
  const gear: Record<string, string> = {};
  const items: Record<string, string> = {};
  for (const [slot, id] of Object.entries(build.equipment)) {
    const item = instances.get(id);
    if (!item) continue;
    gear[slot] = item.baseId;
    // Reviewing a drop or swapping identical copies has no combat effect.
    const { rolls, modifiers, upgrade, seasonal } = item;
    items[slot] = canonicalJson({ rolls, modifiers, upgrade, seasonal });
  }
  const details = {
    catalog: content.snapshot.contentVersion,
    items,
    talentIds: [...(build.talentIds ?? [])].sort(),
    art: riftArt ? `${content.riftArts.get(riftArt.id)?.name ?? riftArt.id} R${riftArt.rank}` : "",
    bonuses: canonicalJson([build.artifactId, build.artifactAttackBp ?? 0, !!build.promoted, build.seasonRelicAttackBp ?? 0]),
  };
  return { classId, level, rank: masteryRank(content, classId, build.masteryXp), gear, details };
}

/** Project the next fight only. A queued choice must never rewrite the finished fight. */
export function buildState(profile: Profile, content: ContentIndex): AttemptBuild {
  const next = profile.pending ? cloneProfile(profile) : profile;
  if (next.pending) applyPendingBuild(next, content);
  const build = currentBuild(next);
  return describeBuild(build, equippedInstances(next, build), content);
}

export function fightBuildState(record: FightRecord, content: ContentIndex): AttemptBuild {
  const catalog = content.forFightVersion(record.contentVersion);
  const state = describeBuild(record.build, new Map(record.itemInstances.map(i => [i.id, i])), catalog);
  if (catalog.snapshot.contentVersion !== record.contentVersion) delete state.details;
  state.encounterKey = canonicalJson([record.contentHash, record.rulesVersion, record.encounter, record.activeRuleIds]);
  return state;
}

export function recordAttempt(
  profile: Profile,
  content: ContentIndex,
  result: { zoneId: string; cleared: boolean; stage: number; stagesTotal: number; enemyHp100: number; enemyMaxHp100: number },
  source: Attempt["source"],
  atWallMs: number,
  state: AttemptBuild = buildState(profile, content),
): void {
  const store = read();
  const key = characterKey(profile);
  const saved = store[key];
  const byZone = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : (store[key] = {});
  const list = Array.isArray(byZone[result.zoneId]) ? byZone[result.zoneId]! : (byZone[result.zoneId] = []);
  list.push({
    atWallMs,
    zoneId: result.zoneId,
    outcome: result.cleared ? "cleared" : "failed",
    stage: result.cleared ? result.stagesTotal : result.stage,
    stagesTotal: result.stagesTotal,
    enemyLeftBp: result.cleared || result.enemyMaxHp100 <= 0 ? 0 : Math.round((10_000 * result.enemyHp100) / result.enemyMaxHp100),
    source,
    ...state,
    ...(state.encounterKey ? { encounterKey: state.encounterKey + "/" + result.enemyMaxHp100 } : {}),
  });
  if (list.length > PER_ZONE) list.splice(0, list.length - PER_ZONE);
  write(store);
  setRetryTarget(profile, result.cleared ? null : { zoneId: result.zoneId, stage: result.stage });
}

export function attemptHistory(profile: Profile, zoneId: string): Attempt[] {
  const list = read()[characterKey(profile)]?.[zoneId];
  if (!Array.isArray(list)) return [];
  return list.slice(-PER_ZONE).filter(a => a && a.zoneId === zoneId
    && (a.outcome === "cleared" || a.outcome === "failed")
    && (a.classId === profile.character.activeClassId || a.classId === profile.character.alternateClassId)
    && Number.isSafeInteger(a.stage) && a.stage > 0 && Number.isSafeInteger(a.enemyLeftBp)
    && a.enemyLeftBp >= 0 && a.enemyLeftBp <= 10_000
    && Number.isSafeInteger(a.rank) && Number.isSafeInteger(a.level)
    && a.gear && typeof a.gear === "object" && !Array.isArray(a.gear));
}

function complete(d: BuildDetails | undefined): d is BuildDetails {
  return !!d && typeof d.catalog === "string" && Array.isArray(d.talentIds) && d.talentIds.every(id => typeof id === "string")
    && !!d.items && typeof d.items === "object" && !Array.isArray(d.items)
    && typeof d.art === "string" && typeof d.bonuses === "string";
}

export function buildChanges(prev: Attempt, cur: AttemptBuild, content: ContentIndex): string[] {
  const out: string[] = [];
  const a = prev.details, b = cur.details;
  const known = complete(a) && complete(b) && a.catalog === b.catalog;
  const tree = content.talentTrees.get(cur.classId);
  if (known && tree && cur.classId === prev.classId) {
    const oldPath = chosenTalentPath(tree, a.talentIds)?.name;
    const newPath = chosenTalentPath(tree, b.talentIds)?.name;
    if (oldPath !== newPath) out.push(newPath ?? "Path reset");
    const stats = new Set<string>();
    for (const track of tree.statTracks ?? []) {
      const count = (ids: string[]) => track.ranks.filter(r => ids.includes(r.id)).length;
      const from = count(a.talentIds), to = count(b.talentIds);
      if (from !== to) out.push(`${track.name} ${from} → ${to}`);
      for (const r of track.ranks) stats.add(r.id);
    }
    if (oldPath === newPath) {
      const added = b.talentIds.filter(id => !stats.has(id) && !a.talentIds.includes(id));
      const removed = a.talentIds.filter(id => !stats.has(id) && !b.talentIds.includes(id));
      if (added.length || removed.length) {
        const nodes = tree.branches.flatMap(path => [...path.nodes, ...(path.hunt ?? [])]);
        const skill = nodes.flatMap(node => node.alternative ? [node, node.alternative] : [node])
          .find(node => node.id === added[0]);
        out.push(skill && added.length === 1 ? skill.name : "Skills changed");
      }
    }
  }
  if (known && a.art !== b.art) out.push(b.art || "Rift Art removed");
  if (known && a.bonuses !== b.bonuses) out.push("Bonuses changed");
  if (cur.classId !== prev.classId) out.push(`class ${content.classDef(prev.classId).name} → ${content.classDef(cur.classId).name}`);
  if (cur.level !== prev.level) out.push(`level ${prev.level} → ${cur.level}`);
  if (cur.classId === prev.classId && cur.rank !== prev.rank) out.push(`Mastery M${prev.rank} → M${cur.rank}`);
  const slots = new Set([...Object.keys(prev.gear), ...Object.keys(cur.gear)]);
  let changed = 0;
  for (const s of slots) if (prev.gear[s] !== cur.gear[s] || (known && a.items[s] !== b.items[s])) changed += 1;
  if (changed > 0) out.push(`${changed} gear ${changed === 1 ? "slot" : "slots"} changed`);
  if (!known) out.push("Partial build history");
  return out;
}

export function attemptProgress(prev: Attempt | undefined, last: Attempt): string {
  if (last.outcome === "cleared") return "Zone cleared";
  if (prev?.outcome === "failed" && prev.zoneId === last.zoneId && prev.stagesTotal === last.stagesTotal) {
    if (prev.stage !== last.stage) return `Stage ${prev.stage} → ${last.stage}`;
    if (typeof prev.encounterKey === "string" && prev.encounterKey === last.encounterKey) {
      return `Enemy HP ${prev.enemyLeftBp / 100}% → ${last.enemyLeftBp / 100}%`;
    }
  }
  return `Stage ${last.stage}`;
}

/** "Boss 35%" / "stage 5 · 40%" / "cleared" for one attempt. */
export function attemptLabel(a: Attempt, content: ContentIndex): string {
  if (a.outcome === "cleared") return "cleared";
  const role = a.stage === a.stagesTotal ? "boss" : content.zone(a.zoneId).stages[a.stage - 1]?.role;
  const where = role === "boss" ? "Boss" : role === "elite" ? `Elite (stage ${a.stage})` : `stage ${a.stage}`;
  return `${where} ${Math.round(a.enemyLeftBp / 100)}%`;
}
