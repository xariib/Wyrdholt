import type { EnemyArchetypeDef, FightRecord, StageDef, ZoneDef } from "@emberbound/shared-types";
import { adventureFightRecord } from "../adventure/record";
import type { PreparedFight } from "../adventure/run";
import { resolveHeroStats } from "../character/stats";
import { ArraySink, NULL_SINK, simulateFight } from "../combat/engine";
import type { ContentIndex } from "../content";
import { elderClocks } from "../elder/arms";
import { buildWaveEnemies } from "../encounter/budget";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { currentBuild } from "../items/inventory";
import { deriveSeed } from "../math/prng";
import { WORKSHOPS, counter } from "./catalog";
import type { PathsState } from "./paths";
import type { Profile } from "../profile/types";
import { checkRecordCompatibility, ReplayMismatchError } from "../replay/replay";
import { combineRuleEffects } from "../rules/modifiers";
import { BURIED_SAVE_SCHEMA_VERSION, FORGOTTEN_SAVE_SCHEMA_VERSION } from "../rules/version";
import { villageVisit } from "../village";
import { DELVES, DELVE_IDS, delveEnemy, delveZone, forgottenBoss, forgottenProgress, isDelve, type DelveId } from "./forgotten";

export type ForgeRoute = 0 | 1;
export interface BuriedState {
  /** One permanent checkpoint after each victory. The lantern and stories derive from these totals. */
  cleared: [number, number];
  forgotten?: Partial<Record<DelveId, [number, number]>>;
  fight?: { id?: DelveId; route: ForgeRoute; at: number; record: FightRecord };
}
export type BuriedAction = { action: "delve"; id?: DelveId; route: ForgeRoute } | { action: "resolveDelve" | "leaveDelve" };

export const FORGE_ROUTES = [
  { name: "Flooded Sluice", hazard: "Swarms and magic", phase: "Quench",
    tell: "At half health the Smith gains 45 armor for 4s, then strikes for 160% damage." },
  { name: "Charcoal Rise", hazard: "Armored guards", phase: "Flash fire",
    tell: "At half health the Smith ignites the coals. After 2s they strike for 260% damage." },
] as const;
export const HAMMER_BLOW = "Every third swing takes an extra second and hits for double damage.";
export const FORGE_DEPTH = 10;

const stories = [
  ["The other anvil", "Brann takes down the split horseshoe. Three new marks gleam inside the crack. He taps each one. The second knock returns, and the hearthstone tips on its edge."],
  ["A tin hart", "In the sluice you catch a twist of tin. Someone has punched a hart into it, one tiny hole at a time. Light from the coals runs through its antlers."],
  ["The charcoal book", "Brann rubs soot into the grooves on a slate. Every line is a village address. The last line reads, “One light for every gate.”"],
  ["The Hart Lantern", "The Smith lowers his hammer. On the anvil sits a lantern with a broken handle. Brann fits the split shoe through its loops and hangs it above his forge. A hart of light steps out onto the road."],
  ["A second shadow", "The girl from the fence comes to see the light. “He taught me to do that,” she says. Beneath the lantern she leaves a fresh strip of tin. By morning, two harts walk the road."],
] as const;

export function forgeLantern(p: Profile) {
  return p.paths?.buried?.cleared.includes(FORGE_DEPTH) ?? false;
}

function workshops(p: Profile) {
  const forge = p.paths?.progress.forge;
  return WORKSHOPS.filter((_, i) => !forge?.deeds.includes("room" + i));
}

export function buriedProgress(p: Profile, content: ContentIndex) {
  const fields = p.adventure.zones.greenfields;
  const missing = workshops(p);
  const clue = !fields?.cleared ? "Clear Greenfields to find Brann at the Tavern."
    : !villageVisit(p, content, "greenfields").complete ? "Bring Brann home. Clear Greenfields a second time."
    : missing.length || (p.paths?.progress.forge?.wins ?? 0) < WORKSHOPS.length
      ? "Win at each Forgotten Forge workshop. Still missing " + missing.join(", ") + "."
      : "";
  const cleared: readonly [number, number] = p.paths?.buried?.cleared ?? [0, 0];
  const lantern = forgeLantern(p);
  const read = [!clue, cleared[0] >= 5, cleared[1] >= 5, lantern, cleared.every(n => n === FORGE_DEPTH)];
  const next = routes.map((route, i) => {
    const stage = route.stages[cleared[i]!];
    if (!stage) return;
    return { level: stage.level, role: stage.role, names: stage.enemies.map(id => foes[id]!.name) };
  });
  return { clue, cleared, lantern, stories: stories.filter((_, i) => read[i]), next };
}

// Pinned outside the Adventure zone list. New routes cannot change old loot tables,
// replay hashes, regional progress, ordinary Bestiary counts or event payouts.
const RULES = "emberbound-rules/buried/1/";
const M = "cinder_mite", W = "bellows_wight", G = "slagbound_guard", S = "hollow_smith";
const foes: Record<string, EnemyArchetypeDef> = {
  [M]: { id: M, sprite: M, name: "Cinder Mite", hpWeight: 3, damageWeight: 4, armor: 3, damageType: "physical", attackRateMilli: 1250 },
  [W]: { id: W, sprite: W, name: "Bellows Wight", hpWeight: 6, damageWeight: 9, armor: 5, damageType: "magic", attackRateMilli: 750 },
  [G]: { id: G, sprite: G, name: "Slagbound Guard", hpWeight: 11, damageWeight: 8, armor: 24, damageType: "physical", attackRateMilli: 620 },
  [S]: { id: S, sprite: S, name: "The Hollow Smith", hpWeight: 1, damageWeight: 1, armor: 12, damageType: "physical", attackRateMilli: 740 },
};
type Row = [number, number, number, ...string[]];
function route(rows: Row[]): ZoneDef {
  const stages = rows.map(([level, hpBudget, dpsBudget100, ...enemies], index): StageDef => ({
    index, level, hpBudget, dpsBudget100, enemies, role: index === 9 ? "boss" : index === 4 || index === 8 ? "elite" : "normal",
  }));
  return {
    id: "buried_forge", background: "buried_forge", name: "The Buried Forge", description: "Below Brann’s hearth.",
    implemented: true, order: 0, stages, unlocks: [], trailStageIndex: 0, lootTableId: "", bossLootTableId: "",
    stageRewards: { xpBase: 0, xpPerLevel: 0, goldBase: 0, goldPerLevel: 0, masteryBase10: 0, masteryPerLevel10: 0 },
    firstClearGold: 0, cache: { xp: 0, gold: 0, mastery: 0, rolls: 0 },
  };
}

const routes = [
  route([
    [9, 790, 710, M, M, M], [9, 815, 730, W, M], [9, 900, 750, W, W], [10, 980, 780, M, W, M],
    [10, 1960, 1010, W, W, M], [11, 1380, 1080, M, M, W], [11, 1610, 1100, W, G], [12, 1860, 1210, W, M, W],
    [12, 2540, 1280, G, W, W], [13, 3050, 1260, S],
  ]),
  route([
    [9, 645, 650, G], [9, 720, 675, M, G], [9, 765, 690, G, M], [10, 815, 720, G, G],
    [10, 1710, 970, G, G, M], [11, 1150, 1010, G, W], [11, 1390, 1050, G, M, G], [12, 1570, 1095, G, G, W],
    [12, 2120, 1250, G, G], [13, 3020, 1250, S],
  ]),
] as const;

function seed(p: Profile, route: ForgeRoute, step: number, id?: DelveId) {
  const region = id ? "forgotten/1/" + id + "/" : "buried/1/";
  return deriveSeed(p.masterSeed, region + route + "/" + step);
}

// Preserve the exact v18 hash. The extra discriminator is only in new records.
function digest(base: FightRecord, route: ForgeRoute, id?: DelveId) {
  return sha256Hex(canonicalJson(id ? [base, route, id] : [base, route]));
}

function startFight(p: Profile, content: ContentIndex, route: ForgeRoute, step: number, id?: DelveId): FightRecord {
  const build = currentBuild(p);
  const clocks = elderClocks(p);
  if (clocks.length) build.elder = clocks;
  const base = adventureFightRecord(p, content.forFightVersion(p.contentVersion), build,
    { zoneId: id ? DELVES[id].zoneId : "greenfields", stageIndex: step }, null, [], seed(p, route, step, id));
  const prefix = id ? "emberbound-rules/forgotten/1/" + id + "/" : RULES;
  return { ...base, rulesVersion: prefix + digest(base, route, id) + "/" + base.rulesVersion };
}

function baseFight(record: FightRecord, route: ForgeRoute) {
  if (typeof record.rulesVersion !== "string") return;
  const match = /^emberbound-rules\/(?:buried\/1|forgotten\/1\/([a-z_]+))\/([0-9a-f]{64})\/(.+)$/.exec(record.rulesVersion);
  if (!match) return;
  const id = match[1];
  if (id !== undefined && !isDelve(id)) return;
  if (typeof record.format !== "string" || !record.format.startsWith("emberbound-fight-record/") || !counter(route, 1)
    || record.encounter.zoneId !== (id ? DELVES[id].zoneId : "greenfields") || !counter(record.encounter.stageIndex, FORGE_DEPTH - 1)
    || record.encounter.uniqueId !== undefined || record.surgeAtMs !== undefined
    || record.startHp100 !== null || !Array.isArray(record.activeRuleIds) || record.activeRuleIds.length) return;
  const base = { ...record, rulesVersion: match[3]! };
  if (match[2] === digest(base, route, id)) return { base, id };
}

export function replayDelve(content: ContentIndex, record: FightRecord, route: ForgeRoute, events = true): PreparedFight {
  const encounter = baseFight(record, route);
  if (!encounter) throw new ReplayMismatchError("Invalid Forgotten Paths replay");
  const { base, id } = encounter;
  const catalog = content.forFightVersion(base.contentVersion);
  checkRecordCompatibility(catalog, base);
  const hero = resolveHeroStats(catalog, base.build, new Map(base.itemInstances.map(i => [i.id, i])));
  const zone = id ? delveZone(id, route) : routes[route];
  const stage = zone.stages[base.encounter.stageIndex]!;
  const effects = combineRuleEffects(catalog, []);
  const enemies = buildWaveEnemies({ enemy: id ? delveEnemy : key => foes[key]! }, stage, effects);
  if (id && stage.role === "boss") forgottenBoss(id, route, enemies, hero);
  else if (stage.role === "boss") {
    const smith = enemies[0]!;
    smith.behavior = { kind: "charge", every: 3, windupMs: 1000, hitBp: 20000 };
    if (route === 0) smith.frostMantle = { thresholdBp: 5000, telegraphMs: 4000, hitBp: 16000, armor: 45 };
    else smith.drakeEruption = { thresholdBp: 5000, telegraphMs: 2000, hitBp: 26000 };
  }
  const sink = events ? new ArraySink() : NULL_SINK;
  const summary = simulateFight({ hero, startHp100: null, seed: base.seed, enemies, effects,
    config: catalog.snapshot.config, elder: base.build.elder }, sink);
  return { key: "buried/" + record.rulesVersion, record, hero, setup: { zone, stage, enemies },
    summary, events: sink instanceof ArraySink ? sink.events : null };
}

/** Called under the same revision, UTC monotonicity and journal checks as Four Paths. */
export function changeDelve(p: Profile, content: ContentIndex, paths: PathsState, c: BuriedAction, now: number) {
  if (paths.active) return "Finish or leave your current Path first.";
  const progress = buriedProgress(p, content);
  if (progress.clue) return progress.clue;
  const s: BuriedState = paths.buried ?? { cleared: [0, 0] };
  if (c.action === "delve") {
    if (s.fight) return "Already fighting.";
    const clue = c.id && forgottenProgress(p, content, c.id).clue;
    if (clue) return clue;
    const cleared: [number, number] = c.id ? s.forgotten?.[c.id] ?? [0, 0] : s.cleared;
    const step = cleared[c.route];
    if (step === FORGE_DEPTH) return "Route complete.";
    s.fight = { ...(c.id && { id: c.id }), route: c.route, at: now, record: startFight(p, content, c.route, step, c.id) };
    if (c.id) (s.forgotten ??= {})[c.id] = cleared;
    paths.buried = s;
    p.schema = Math.max(p.schema, c.id ? FORGOTTEN_SAVE_SCHEMA_VERSION : BURIED_SAVE_SCHEMA_VERSION);
    return;
  }
  const f = s.fight;
  if (!f) return "No active battle.";
  if (c.action === "resolveDelve") {
    const { summary } = replayDelve(content, f.record, f.route, false);
    if (now - f.at < summary.durationMs) return "Still fighting.";
    if (summary.outcome === "victory") {
      const cleared = f.id ? s.forgotten![f.id]! : s.cleared;
      cleared[f.route]++;
    }
  }
  delete s.fight;
}

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function buriedProblem(p: Profile, buildProblem: (r: Record<string, unknown>, p: Profile) => boolean) {
  const paths = p.paths;
  const s = paths?.buried;
  if (s === undefined) return p.schema === BURIED_SAVE_SCHEMA_VERSION;
  const fields = p.adventure?.zones?.greenfields;
  if (p.schema < BURIED_SAVE_SCHEMA_VERSION || !paths || !fields?.cleared || (fields.completions ?? 0) < 2
    || !object(s) || Object.keys(s).some(k => k !== "cleared" && k !== "fight" && k !== "forgotten")
    || !Array.isArray(s.cleared) || s.cleared.length !== 2 || !s.cleared.every(n => counter(n, FORGE_DEPTH))
    || (paths.progress.forge?.wins ?? 0) < WORKSHOPS.length || workshops(p).length) return true;
  let total = WORKSHOPS.length + s.cleared[0] + s.cleared[1];
  if (s.forgotten !== undefined) {
    if (p.schema < FORGOTTEN_SAVE_SCHEMA_VERSION || !object(s.forgotten)
      || !Object.keys(s.forgotten).length || !Object.keys(s.forgotten).every(isDelve)) return true;
    let open = s.cleared.includes(FORGE_DEPTH);
    for (const id of DELVE_IDS) {
      const pair = s.forgotten[id];
      if (pair !== undefined) {
        if (!open || !p.adventure.zones[DELVES[id].zoneId]?.cleared
          || !Array.isArray(pair) || pair.length !== 2 || !pair.every(n => counter(n, FORGE_DEPTH))) return true;
        total += pair[0] + pair[1];
      }
      open = pair?.includes(FORGE_DEPTH) ?? false;
    }
  }
  if (paths.revision < 2 * total + Number(!!s.fight)) return true;
  const f = s.fight;
  if (f === undefined) return false;
  if (paths.active || !object(f) || (f.id !== undefined && !isDelve(f.id))
    || Object.keys(f).length !== (f.id ? 4 : 3) || !counter(f.route, 1)
    || !counter(f.at, paths.lastAt) || f.at < p.createdAtWallMs
    || !object(f.record) || !object(f.record.encounter)) return true;
  const pair = f.id ? s.forgotten?.[f.id] : s.cleared;
  if (!pair || f.record.encounter.stageIndex !== pair[f.route]
    || f.record.seed !== seed(p, f.route, pair[f.route], f.id) || buildProblem(f.record, p)) return true;
  const checked = baseFight(f.record, f.route);
  return !checked || checked.id !== f.id;
}

export function buriedContentValid(p: Profile, content: ContentIndex) {
  const chapters = p.paths?.buried?.forgotten;
  if (chapters && DELVE_IDS.some(id => chapters[id] && forgottenProgress(p, content, id).clue)) return false;
  const f = p.paths?.buried?.fight;
  if (!f) return true;
  try { replayDelve(content, f.record, f.route, false); return true; }
  catch { return false; }
}

/** Each room can be cleared once per route. Derive sightings only from
 * completed rooms, including the allies at the Watch and the First Root. */
export function forgottenBestiary(profile: Profile) {
  interface Sighting {
    id: string;
    name: string;
    sprite: string;
    region: { id: string; name: string };
    damage: EnemyArchetypeDef["damageType"];
    boss: boolean;
    trails: { name: string; rooms: number[]; phase?: string; tell?: string }[];
  }
  const buried = profile.paths?.buried;
  const sightings = new Map<string, Sighting>();
  if (buried) for (const id of [undefined, ...DELVE_IDS]) {
    const cleared = id ? buried.forgotten?.[id] : buried.cleared;
    if (!cleared) continue;
    for (const route of [0,1] as const) {
      if (!cleared[route]) continue;
      const zone = id ? delveZone(id,route) : routes[route];
      const trail = id ? DELVES[id].routes[route] : FORGE_ROUTES[route];
      for (const stage of zone.stages.slice(0, cleared[route])) {
        for (const key of new Set(stage.enemies)) {
          const enemy = id ? delveEnemy(key) : foes[key]!;
          const boss = stage.role === "boss" && key === stage.enemies[0];
          let entry = sightings.get(key);
          if (!entry) {
            entry = { id:key, name:enemy.name, sprite:enemy.sprite, damage:enemy.damageType, boss,
              region:{ id:zone.id, name:zone.name }, trails:[] };
            sightings.set(key, entry);
          }
          let record = entry.trails.find(t => t.name === trail.name);
          if (!record) {
            record = { name:trail.name, rooms:[], ...(boss && { phase:trail.phase, tell:trail.tell }) };
            entry.trails.push(record);
          }
          record.rooms.push(stage.index+1);
        }
      }
    }
  }
  return [...sightings.values()];
}
