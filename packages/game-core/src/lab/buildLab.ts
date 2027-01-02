import {
  SLOT_ORDER, type ElderId, type EquippedRiftArt, type FightRecord, type ResearchRanks, type SlotId,
} from "@emberbound/shared-types";
import {
  advanceAdventure, FightCache, prepareFight, startRun, zoneProgress,
  type AdventureEvent, type PreparedFight,
} from "../adventure/run";
import { masteryRank } from "../character/progression";
import { selectedTalents } from "../character/talents";
import type { ContentIndex } from "../content";
import { ELDER_IDS, nextElderCost, type ElderState } from "../elder/arms";
import { ASCENSION_COSTS } from "../elder/ascension";
import { canUseItem, createInstance, findInstance } from "../items/inventory";
import { validRelicGear, type RelicGear } from "../items/relicGear";
import { socketCapacity } from "../items/awakening";
import { validSocketBuild } from "../items/runestones";
import { currentBuild, equippedInstances } from "../items/inventory";
import { elderProject, type ElderResearchId } from "../elder/research";
import { monsterProject } from "../bestiary/research";
import { CLASS_RESEARCH, classProject, meetsClassGate, type ClassResearchId, type StudyClassId } from "../library/classes";
import { validResearchRanks } from "../library/bonuses";
import { createLibrary } from "../library/research";
import { BP, mulDivRound } from "../math/fixed";
import { deriveSeed } from "../math/prng";
import { preparePathBattle, type PathBattleInput, type PathCurse } from "../paths/battle";
import { isPathCommand, type PathId, type Difficulty } from "../paths/catalog";
import { lastPathStep, pathBattleInput, type PathRun } from "../paths/paths";
import { cloneProfile } from "../profile/clone";
import type { Profile } from "../profile/types";
import { checkLabSelection, labSelection } from "./loadout";

export type LabMode = "fight" | "hundred" | "farm" | "offline";
export type LabArm = Partial<Pick<NonNullable<ElderState["owned"][ElderId]>, "power" | "secondary" | "cooldown" | "enabled" | "ascension">>;
export interface LabBuild extends RelicGear {
  classId?: string;
  level?: number;
  masteryRank?: number;
  /** Owned instance id, hypothetical base item id, or an explicitly empty slot. */
  gear?: Partial<Record<SlotId, number | string | null>>;
  awakened?: Partial<Record<SlotId, boolean>>;
  /** Includes both class skills and stat point allocations. */
  talentIds?: readonly string[];
  riftArt?: EquippedRiftArt | null;
  research?: ResearchRanks & Partial<Record<ElderResearchId, number>>;
  arms?: Partial<Record<ElderId, LabArm>>;
  /** Restart all enabled Arms, or exactly the preview selection from Sync. */
  align?: boolean | ElderId[];
}
export interface LabChallenge {
  id: PathId;
  difficulty: Difficulty;
  hidden?: boolean;
  curses?: readonly PathCurse[];
  room?: 0|1|2;
  guardian?: "wolf" | "boar";
}
export interface LabRequest {
  mode: LabMode;
  zoneId: string;
  /** Zero-based. Farming always starts at the entrance. */
  stageIndex?: number;
  seed: number;
  atMs: number;
  build?: LabBuild;
  /** Full HP, no transient boons, final encounter only. Never grants rewards. */
  challenge?: LabChallenge;
}
export interface LabResult {
  mode: LabMode;
  /** A replayable snapshot of the first encounter. Never a replacement save. */
  snapshot: FightRecord;
  effects: { name: string; source: "class" | "item" }[];
  /** A hint for the UI. Any real equip/save command must revalidate ownership. */
  owned: boolean;
  /** Only this fully materialized, owned selection may be saved or applied. */
  selection?: LabBuild;
  pathInput?: PathBattleInput;
  fight?: PreparedFight & { pathInput?: PathBattleInput };
  stats: LabStats;
}
export interface LabStats {
  fights: number;
  wins: number;
  defeats: number;
  timeouts: number;
  winBp: number;
  combatMs: number;
  elapsedMs: number;
  damageDealt100: number;
  damageTaken100: number;
  healing100: number;
  absorbed100: number;
  elderDamage100: number;
  dps100: number;
  meanHp100: number;
  meanHpBp: number;
  xp: number;
  mastery: number;
  gold: number;
  loot: number;
  procs: Record<string, number>;
  stopped: boolean;
  capped: boolean;
  fallbackZones: string[];
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error(message);
}
function numberIn(value: number, min: number, max: number) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function applyArms(copy: Profile, changes: LabBuild): boolean {
  if (!changes.arms && !changes.align) return true;
  const state: ElderState = copy.elder ??= { revision: 1, owned: {}, order: [] };
  const time = copy.clock.simulatedMs;
  let owned = !changes.align;
  for (const id of Object.keys(changes.arms ?? {}) as ElderId[]) {
    const patch = changes.arms![id];
    check(ELDER_IDS.includes(id) && patch && (patch.enabled === undefined || typeof patch.enabled === "boolean"),
      "Invalid Elder Arm.");
    const prior = state.owned[id];
    const level = prior ?? { enabled: true, power: 0, secondary: 0, cooldown: 0, startMs: time };
    if (!prior) {
      owned = false;
      state.order.push(id);
      state.owned[id] = level;
    }
    for (const branch of ["power", "secondary", "cooldown"] as const) {
      const rank = patch[branch];
      if (rank === undefined || rank === level[branch]) continue;
      const previous = { ...level, [branch]: rank - 1 };
      check(numberIn(rank, 0, 100) && (!rank || nextElderCost(id, branch, { [id]: previous }) !== null),
        "Invalid Elder Arm upgrade.");
      owned = false;
      level[branch] = rank;
      if (branch === "cooldown") level.startMs = time;
    }
    if (patch.ascension !== undefined && patch.ascension !== (level.ascension ?? 0)) {
      check(numberIn(patch.ascension, 0, ASCENSION_COSTS.length), "Invalid Elder Ascension rank.");
      owned = false;
      if (patch.ascension) level.ascension = patch.ascension;
      else delete level.ascension;
    }
    if (patch.enabled !== undefined && patch.enabled !== level.enabled) {
      level.enabled = patch.enabled;
      level.startMs = time;
    }
  }
  // Future purchases use current rules. Existing loadouts retain their pinned rate.
  if (!owned && changes.arms) state.tempered = true;
  if (changes.align) {
    const group = changes.align === true ? ELDER_IDS : changes.align;
    check(Array.isArray(group) && group.length > 0 && group.length <= ELDER_IDS.length &&
      group.every(id => ELDER_IDS.includes(id)), "Invalid preview group.");
    for (const id of group) {
      const level = state.owned[id];
      if (level?.enabled) level.startMs = time;
    }
    if (group.includes("guardian")) delete state.shield;
  }
  return owned;
}

/** All projection writes are confined to this clone. No command journal, device
 * seed, live counter or inventory object escapes the simulation. */
function project(profile: Profile, content: ContentIndex, request: LabRequest) {
  const build = request.build ?? {};
  const copy = cloneProfile(profile);
  const c = copy.character;
  const id = build.classId ?? c.activeClassId;
  const cls = content.classes.get(id);
  check(cls?.implemented && cls.tier === 1, "Choose an available class.");
  let owned = id === c.activeClassId;
  if (id !== c.activeClassId) {
    c.alternateClassId = c.activeClassId;
    c.activeClassId = id;
  }
  c.masteryXp[id] ??= 0;
  if (build.level !== undefined && build.level !== c.level) {
    check(numberIn(build.level, 1, content.levelTotals.length), "Invalid character level.");
    c.xp = content.levelTotals[build.level - 1]!;
    c.level = build.level;
    owned = false;
  }
  if (build.masteryRank !== undefined && build.masteryRank !== masteryRank(content, id, c.masteryXp[id])) {
    const xp = content.masteryTotals(cls.masteryTrackId);
    check(numberIn(build.masteryRank, 1, xp.length), "Invalid Mastery rank.");
    c.masteryXp[id] = xp[build.masteryRank - 1]!;
    owned = false;
  }
  const skills = build.talentIds ?? c.talents?.[id] ?? [];
  check(selectedTalents(content.talentTrees.get(id), c.level, skills, c.huntTalentClasses?.includes(id)).length === skills.length,
    "Choose skills and stats available at this level.");
  (c.talents ??= {})[id] = [...skills];
  check(Object.keys(build.gear ?? {}).every(slot => SLOT_ORDER.includes(slot as SlotId)), "Invalid gear slot.");
  for (const slot of SLOT_ORDER) {
    const pick = build.gear?.[slot];
    const gear = pick === undefined ? copy.equipment[slot] : pick;
    if (gear === undefined || gear === null) {
      delete copy.equipment[slot];
      continue;
    }
    const item = typeof gear === "string" ? createInstance(copy, gear, { isNew: false }) : findInstance(copy, gear);
    const def = item && content.items.get(item.baseId);
    if (!def || !item || def.slot !== slot || !canUseItem(def, id, item)) {
      check(pick === undefined, "This item cannot be equipped by this class.");
      delete copy.equipment[slot];
      continue;
    }
    if (typeof gear === "string") owned = false;
    copy.equipment[slot] = item.id;
  }
  if (build.awakened) {
    for (const [slot, enabled] of Object.entries(build.awakened)) {
      const item = findInstance(copy, copy.equipment[slot as SlotId] ?? 0);
      check(SLOT_ORDER.includes(slot as SlotId) && typeof enabled === "boolean" && item,
        "Choose a piece for this Awakened slot.");
      check(!enabled || ["legendary", "mythic"].includes(content.item(item.baseId).rarity),
        "Only Legendary and Mythic gear can be Awakened.");
      if (!!item.awakened !== enabled) owned = false;
      if (enabled) item.awakened = true;
      else delete item.awakened;
    }
  }
  check(validRelicGear(build), "Choose a valid Ancient Relic and different stones per item.");
  if (build.relic !== undefined) {
    if (build.relic) {
      if (!copy.relics?.owned.includes(build.relic)) owned=false;
      (copy.relics ??= {owned:[],active:{},finds:[],history:[],words:[]}).active[id]=build.relic;
    } else if (copy.relics) delete copy.relics.active[id];
  }
  for (const slot of SLOT_ORDER) {
    const stones=build.runes?.[slot];
    if (!stones) continue;
    const item=findInstance(copy,copy.equipment[slot]??0);
    check(item && stones.length<=socketCapacity(content.item(item.baseId),item), "Choose gear with enough sockets.");
    if (stones.length && !copy.relics) owned=false;
    if (stones.length) item.runes=[...stones];
    else delete item.runes;
  }
  if (build.runes || build.awakened || copy.relics) {
    const worn=currentBuild(copy);
    check(validSocketBuild(content,worn,[...equippedInstances(copy,worn).values()]), "Check socket limits and use at most three copies of each stone.");
  }
  if (build.riftArt === null) {
    if (copy.rift) delete copy.rift.equipped[id];
  } else if (build.riftArt) {
    const art = content.riftArts.get(build.riftArt.id), rank = build.riftArt.rank;
    check(art && art.classId === id && numberIn(rank, 1, art.ranks.length), "Invalid Rift Art.");
    const rift: NonNullable<Profile["rift"]> = copy.rift ??= { shards: 0, latestWindow: 0, ranks: {}, equipped: {} };
    if ((rift.ranks[art.id] ?? 0) < rank) owned = false;
    rift.equipped[id] = { id: art.id, rank };
  }
  if (!applyArms(copy, build)) owned = false;
  // A planned lower Mastery cannot inherit the original hero's advanced studies.
  if (copy.library) for (const project of CLASS_RESEARCH[id as StudyClassId] ?? []) {
    if (!meetsClassGate(project, c.masteryXp[id])) delete copy.library.levels[project];
  }
  if (build.research) {
    const library = copy.library ??= createLibrary(request.atMs);
    for (const id of Object.keys(build.research) as (keyof ResearchRanks | ElderResearchId)[]) {
      const rank = build.research[id];
      const arm = elderProject(id);
      check(rank !== undefined && (arm ? numberIn(rank, 0, 5) : validResearchRanks({ [id]: rank === 0 ? 1 : rank })),
        "Invalid research rank.");
      if (arm && rank) check(copy.elder?.owned[arm], "Add the matching Elder Arm to this build.");
      const owner = classProject(id);
      if (rank && owner) check(owner === c.activeClassId && meetsClassGate(id as ClassResearchId, c.masteryXp[owner]),
        "Choose the matching class and required Mastery rank.");
      if (rank && monsterProject(id)) copy.bestiary ??= { entries: {}, surveyed: [], goldRemainder: 0 };
      if ((library.levels[id] ?? 0) !== rank) owned = false;
      if (rank) library.levels[id] = rank;
      else delete library.levels[id];
    }
  }
  copy.contentVersion = content.snapshot.contentVersion;
  copy.masterSeed = deriveSeed(request.seed, "build-lab/1");
  copy.clock.lastSettledWallMs = request.atMs;
  copy.pending = null;
  delete copy.uniqueEncounters;
  copy.adventure.runCounter = 0;
  copy.adventure.run = null;
  copy.adventure.activity = "idle";
  // A repeatable test zone should not include one-time first-clear or milestone items.
  const progress = zoneProgress(copy, request.zoneId);
  progress.unlocked = progress.cleared = true;
  progress.checkpoint = null;
  progress.completions = Math.max(1, progress.completions);
  progress.bestStage = progress.milestone = content.zone(request.zoneId).stages.length;
  return { copy, owned };
}

/** A local cache remembers only the most recently prepared fight. Settlement,
 * not preparation, determines if it belongs in the performance totals. */
class LabCache extends FightCache {
  last?: PreparedFight;
  constructor() { super(1); }
  override put(fight: PreparedFight) {
    super.put(fight);
    this.last = fight;
  }
}

function challengeTrial(choice: LabChallenge): PathBattleInput {
  const { id, difficulty, hidden, room = 0, curses = [], guardian = "wolf" } = choice;
  check((hidden === undefined || typeof hidden === "boolean") && ["wolf", "boar"].includes(guardian)
    && isPathCommand({ revision: 0, action: "start", id, difficulty, room, curses, ...(hidden && {hidden}) }),
    "Choose a valid Challenge. The Mirror Cell needs four or more curses.");
  const run: PathRun = { id, difficulty, room, curses: [...curses], visited: [], step: 0,
    hp: 0, maxHp: 0, attack: 0, armor: 0, ...(hidden && { hidden: true }) };
  run.step = lastPathStep(run) - 1;
  return pathBattleInput(run, 0, hidden ? "widow" : guardian);
}

export function runBuildLab(profile: Profile, content: ContentIndex, request: LabRequest): LabResult {
  const { mode, seed, atMs, zoneId } = request;
  const zone = content.zone(zoneId);
  check(zone.implemented && !zone.hidden, "Choose a playable zone.");
  check(numberIn(seed, 0, 0xffffffff) && numberIn(atMs, 0, Number.MAX_SAFE_INTEGER - 28800000), "Invalid simulation seed or time.");
  check(["fight", "hundred", "farm", "offline"].includes(mode), "Choose a simulation mode.");
  const single = mode === "fight" || mode === "hundred";
  check(!request.challenge || (single && zoneId === "greenfields"), "Choose a single fight or 100 battles for Challenges.");
  const target = request.challenge ? challengeTrial(request.challenge) : undefined;
  const stage = single && !target ? request.stageIndex ?? 0 : 0;
  check(numberIn(stage, 0, zone.stages.length - 1), "Choose a valid stage.");
  const { copy, owned } = project(profile, content, request);
  const proposed = owned ? labSelection(copy) : undefined;
  const selection = proposed && !checkLabSelection(profile, content, proposed) ? proposed : undefined;
  const stats: LabStats = {
    fights: 0, wins: 0, defeats: 0, timeouts: 0, winBp: 0, combatMs: 0, elapsedMs: 0, damageDealt100: 0,
    damageTaken100: 0, healing100: 0, absorbed100: 0, elderDamage100: 0, dps100: 0, meanHp100: 0, meanHpBp: 0,
    xp: 0, mastery: 0, gold: 0, loot: 0, procs: {}, stopped: false, capped: false, fallbackZones: [],
  };
  const offline = mode === "offline";
  const requested = offline ? 28800000 : 1800000;
  const window = offline ? Math.min(requested, content.snapshot.config.offlineCapMs) : requested;
  stats.capped = offline && window < requested;
  const contentTimeMs = single ? atMs : atMs + requested;
  let first: LabResult["fight"];
  let hp = 0, fraction = 0;
  const cache = new LabCache();
  function countFight({ summary }: PreparedFight) {
    const { counters } = summary;
    stats.fights++;
    if (summary.outcome === "victory") stats.wins++;
    else if (summary.outcome === "defeat") stats.defeats++;
    else stats.timeouts++;
    stats.combatMs += summary.durationMs;
    stats.damageDealt100 += counters.damageDealt100;
    stats.damageTaken100 += counters.damageTaken100;
    stats.healing100 += counters.healing100;
    stats.absorbed100 += counters.absorbed100 ?? 0;
    stats.elderDamage100 += summary.elderDamage100 ?? 0;
    hp += summary.hero.hp100;
    fraction += mulDivRound(summary.hero.hp100, BP, summary.hero.maxHp100);
    for (const [id, count] of Object.entries(counters.procs)) stats.procs[id] = (stats.procs[id] ?? 0) + count;
  }
  function observe(event: AdventureEvent) {
    if (event.type === "fallback") stats.fallbackZones.push(event.zoneId);
    if (event.type === "stopped" && !single) stats.stopped = true;
    if (event.type !== "fightSettled" && event.type !== "uniqueSettled") return;
    countFight(cache.last!);
    if (event.type === "fightSettled") {
      stats.loot += event.itemIds.length;
    } else if (event.result.reward) stats.loot++;
  }
  for (let trial = 0; trial < (mode === "hundred" ? 100 : 1); trial++) {
    if (target) {
      const input = { ...target, seed: deriveSeed(copy.masterSeed, "challenge/1/" + target.path + "/" + trial) };
      const fight = preparePathBattle(copy, content, input, mode === "fight");
      first ??= fight;
      countFight(fight);
      stats.elapsedMs += fight.summary.durationMs;
      continue;
    }
    // Separate run indices keep fight and loot seeds paired across comparisons.
    // The hundred battles all start from the same unadvanced character.
    const p = mode === "hundred" ? cloneProfile(copy) : copy;
    p.adventure.runCounter = trial;
    const run = startRun(p, content, zoneId, "farm", 0);
    run.stageIndex = stage;
    run.phase = "fight";
    const fight = prepareFight(p, content, run, { contentTimeMs, recordEvents: mode === "fight", cache });
    first ??= fight;
    const before = p.clock.simulatedMs;
    const cls = p.character.activeClassId;
    const xp = p.character.xp, mastery = p.character.masteryXp[cls]!, gold = p.gold;
    // Research remains fixed at the selected ranks. The live Adventure pipeline
    // still applies real carry HP, rest time, recovery, item rules and leveling.
    advanceAdventure(p, content, single ? Math.max(1, fight.summary.durationMs) : window,
      { contentTimeMs, offline, cache, onEvent: observe });
    stats.elapsedMs += p.clock.simulatedMs - before;
    stats.xp += p.character.xp - xp;
    stats.mastery += p.character.masteryXp[cls]! - mastery;
    stats.gold += p.gold - gold;
  }
  check(first && stats.fights, "No battles were completed.");
  stats.winBp = mulDivRound(stats.wins, BP, stats.fights);
  stats.dps100 = stats.combatMs ? mulDivRound(stats.damageDealt100, 1000, stats.combatMs) : 0;
  stats.meanHp100 = mulDivRound(hp, 1, stats.fights);
  stats.meanHpBp = mulDivRound(fraction, 1, stats.fights);
  return { mode, owned: !!selection, ...(selection && { selection }), stats, snapshot: first.record, effects: first.hero.activeEffects,
    ...(first.pathInput && { pathInput: first.pathInput }),
    ...(mode === "fight" ? { fight: first } : {}) };
}
