import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, FightCache, Prng, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION, activeBossAttempt,
  advanceAdventure, announceUniqueWarning, applyCommand, cloneProfile, createInstance,
  eligibleForgeIds, isItemLocked, parseSave, prepareFight, prepareUniqueEncounter, previewBulkSalvage,
  serializeSave, settleOffline, simulateOffline, startRun, uniqueEncounterContentValid, uniqueEncounterSeed,
  type Profile, type RunMode,
} from "../src";
import { content, newProfile, setLevel, setMastery } from "./helpers";

const live = { contentTimeMs: 0, offline: false };
const zone = "greenfields";
const tuning = content.snapshot.config.uniqueEncounters!;
const pool = content.zone(zone).uniqueEncounter!.lootPool;
const copies = (p: Profile) => p.inventory.instances.filter(copy => pool.includes(copy.baseId));

function player(developed = true) {
  const p = newProfile(1);
  if (developed) {
    setLevel(p, 40);
    setMastery(p, "monk", 25);
    for (const slot of ["weapon", "head", "chest", "gloves", "boots", "ring"] as const) {
      const def = content.snapshot.items.find(i => i.slot === slot && i.classId === "monk"
        && i.rarity === "legendary" && !i.signature && !i.huntId)!;
      p.equipment[slot] = createInstance(p, def.id, { isNew: false }).id;
    }
  }
  return p;
}

function reload(p: Profile, catalog = content): Profile {
  const saved = parseSave(serializeSave(p, 0));
  if (!saved.ok) throw new Error(saved.reason);
  expect(uniqueEncounterContentValid(saved.profile, catalog)).toBe(true);
  return saved.profile;
}

/** Place the clock just before the next *real winning roll*. No forced loot
 * or spawn commands are used; the normal stage must still be won. */
function nearRoll(p: Profile, catalog = content, previousRoll = p.uniqueEncounters?.rollIndex ?? 0) {
  const cfg = catalog.snapshot.config.uniqueEncounters!;
  let next = previousRoll + 1;
  while (!new Prng(uniqueEncounterSeed(p.masterSeed, next, "appearance")).rollBp(cfg.chanceBp)) next++;
  p.uniqueEncounters = { rollIndex: next - 1, eligibleMs: cfg.intervalMs - 1, active: null,
    lastResult: p.uniqueEncounters?.lastResult ?? null };
  return next;
}

function armStage(p: Profile, mode: RunMode = "trail", catalog = content, zoneId = zone) {
  const run = startRun(p, catalog, zoneId, mode, 0);
  const { summary } = prepareFight(p, catalog, run, { contentTimeMs: 0, recordEvents: false });
  expect(summary.outcome).toBe("victory");
  nearRoll(p, catalog);
  return summary.durationMs;
}

function start(p: Profile, mode: RunMode = "trail", catalog = content, zoneId = zone) {
  const stageMs = armStage(p, mode, catalog, zoneId);
  advanceAdventure(p, catalog, stageMs, live);
  const pending = p.uniqueEncounters!.preparation!;
  expect(pending.remainingMs).toBe(tuning.preparationMs);
  advanceAdventure(p, catalog, pending.remainingMs, live);
  const active = p.uniqueEncounters!.active!;
  expect(active).toBeTruthy();
  return prepareUniqueEncounter(catalog, active, true);
}

describe("unique encounters during Adventure", () => {
  it("parks the run for exactly five minutes, applies preparation edits immediately, and pins the build only at battle entry", () => {
    const p = player();
    const stage = armStage(p, "push");
    const events: string[] = [];
    advanceAdventure(p, content, stage, { ...live, onEvent: e => events.push(e.type) });
    expect(events).toContain("uniqueWarning");
    expect(events).not.toContain("uniqueStarted");
    const warning = p.uniqueEncounters!.preparation!;
    const parked = cloneProfile(p).adventure.run;
    expect(applyCommand(p, content, { type: "setActiveClass", classId: "mage" }, live)).toEqual({ ok: true, queued: false });
    const mageGear = content.snapshot.items.find(i => i.slot === "weapon" && i.classId === "mage" && i.rarity === "epic")!;
    const weapon = createInstance(p, mageGear.id, { isNew: false });
    expect(applyCommand(p, content, { type: "equip", slot: "weapon", instanceId: weapon.id }, live)).toEqual({ ok: true, queued: false });
    advanceAdventure(p, content, 299_999, live);
    const saved = reload(p);
    expect(saved.adventure.run).toEqual(parked);
    expect(saved.uniqueEncounters!.preparation?.remainingMs).toBe(1);
    expect(saved.uniqueEncounters!.active).toBeNull();
    advanceAdventure(saved, content, 1, { ...live, onEvent: e => events.push(e.type) });
    expect(events.at(-1)).toBe("uniqueStarted");
    expect(saved.uniqueEncounters!.preparation).toBeUndefined();
    expect(saved.uniqueEncounters!.active).toMatchObject({
      occurrenceId: warning.occurrenceId, elapsedMs: 0, rewardBaseId: warning.rewardBaseId, reservedInstanceId: warning.reservedInstanceId,
      record: { build: { classId: "mage", equipment: { weapon: weapon.id } } },
    });
    expect(saved.adventure.run).toEqual(parked);
    expect(copies(saved)).toHaveLength(0);
  });

  it("holds an offline discovery until notified, including across restart, stale receipts and repeated settlements", () => {
    const p = player();
    const stage = armStage(p, "push");
    const now = 1_000_000;
    const summary = settleOffline(p, content, now);
    const warning = p.uniqueEncounters!.preparation!;
    expect(summary).toMatchObject({ stoppedReason: "unique-warning", simulatedMs: stage });
    expect(summary.uniqueResults).toBeUndefined();
    expect(warning).toMatchObject({ announced: false, remainingMs: 300_000 });
    const parked = reload(p);
    const capped = cloneProfile(parked);
    const horizon = now + content.snapshot.config.offlineCapMs;
    const outsideCap = settleOffline(capped, content, horizon + 60_000, horizon + 60_000, {
      deliveredWarning: { occurrenceId: warning.occurrenceId, zoneId: zone, uniqueId: warning.uniqueId, atWallMs: horizon + 1 },
    });
    expect(outsideCap).toMatchObject({ capped: true, stoppedReason: "unique-warning", simulatedMs: 0 });
    const foreground = reload(p);
    const notices: string[] = [];
    advanceAdventure(foreground, content, 16, { ...live, onEvent: e => notices.push(e.type) });
    advanceAdventure(foreground, content, 16, { ...live, onEvent: e => notices.push(e.type) });
    expect(notices).toEqual(["uniqueWarning"]);
    expect(foreground.uniqueEncounters?.preparation?.remainingMs).toBe(299_968);
    for (const invalid of [
      { occurrenceId: warning.occurrenceId - 1, zoneId: zone, uniqueId: warning.uniqueId, atWallMs: now },
      { occurrenceId: warning.occurrenceId, zoneId: "darkwood", uniqueId: warning.uniqueId, atWallMs: now },
      { occurrenceId: warning.occurrenceId, zoneId: zone, uniqueId: warning.uniqueId, atWallMs: now + 90_000 },
    ]) {
      const stale = cloneProfile(parked);
      expect(settleOffline(stale, content, now + 60_000, now + 60_000, { deliveredWarning: invalid }).simulatedMs).toBe(0);
      expect(stale.uniqueEncounters!.preparation).toEqual(warning);
    }
    expect(announceUniqueWarning(parked, warning.occurrenceId - 1)).toBe(false);
    expect(announceUniqueWarning(parked, warning.occurrenceId)).toBe(true);
    expect(announceUniqueWarning(parked, warning.occurrenceId)).toBe(false);
    settleOffline(parked, content, now + 299_999);
    expect(parked.uniqueEncounters!.preparation?.remainingMs).toBe(1);
    settleOffline(parked, content, now + 300_000);
    expect(parked.uniqueEncounters!.active?.elapsedMs).toBe(0);
    expect(settleOffline(parked, content, now + 300_000).itemsFound).toBe(0);
  });

  it("starts a matched offline warning at the later of discovery and actual delivery, identically in split absences", () => {
    const base = player();
    const stage = armStage(base, "push");
    const id = base.uniqueEncounters!.rollIndex + 1;
    for (const atWallMs of [stage - 100, stage, stage + 80_000]) {
      const time = stage + 150_000;
      const notice = { occurrenceId: id, zoneId: zone, uniqueId: "harvest_hart", atWallMs };
      const once = cloneProfile(base);
      settleOffline(once, content, time, time, { deliveredWarning: notice });
      expect(once.uniqueEncounters!.preparation).toMatchObject({ occurrenceId: id, announced: true,
        remainingMs: 300_000 - (time - Math.max(stage, atWallMs)) });
      const pieces = cloneProfile(base);
      for (const t of [stage, stage + 20_000, stage + 90_000, time]) {
        settleOffline(pieces, content, t, t, { deliveredWarning: notice });
      }
      expect(pieces.uniqueEncounters).toEqual(once.uniqueEncounters);
      expect(pieces.clock).toEqual(once.clock);
    }
  });

  it("flees only the requested warning or battle, keeps prior rewards and resumes the parked activity", () => {
    for (const inBattle of [false, true]) {
      const p = player();
      const stage = armStage(p, "push");
      advanceAdventure(p, content, stage + (inBattle ? 300_000 : 1000), live);
      const state = p.uniqueEncounters!;
      const id = (state.preparation ?? state.active)!.occurrenceId;
      const parked = cloneProfile(p).adventure.run;
      expect(applyCommand(p, content, { type: "leaveUniqueEncounter", occurrenceId: id + 1 }, live).ok).toBe(false);
      expect(applyCommand(p, content, { type: "leaveUniqueEncounter", occurrenceId: id }, live).ok).toBe(true);
      expect(p.adventure.run).toEqual(parked);
      expect(reload(p).uniqueEncounters).toMatchObject({ active: null, lastResult: { outcome: "left", occurrenceId: id } });
      expect(state.preparation).toBeUndefined();
      expect(applyCommand(p, content, { type: "leaveUniqueEncounter", occurrenceId: id }, live).ok).toBe(false);
      expect(copies(p)).toHaveLength(0);
      advanceAdventure(p, content, 50, live);
      expect(p.adventure.run?.elapsedMs).toBe(50);
    }
  });
  it("only credits a victorious nonboss stage, independent of frame rate, rest, re-entry and reload", () => {
    const p = player(), cache = new FightCache();
    const run = startRun(p, content, zone, "push", 6_000);
    const ordinary = prepareFight(p, content, run, { ...live, recordEvents: true, cache });
    const total = ordinary.summary.durationMs;
    const roll = nearRoll(p);
    p.schema = UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION;
    advanceAdventure(p, content, 6_000 + total - 1, { ...live, cache });
    expect(p.uniqueEncounters).toMatchObject({ rollIndex: roll - 1, eligibleMs: tuning.intervalMs - 1, active: null });
    const restored = reload(p);
    expect(applyCommand(restored, content, { type: "startPush", zoneId: zone }, live).ok).toBe(true);
    advanceAdventure(restored, content, 1, live);
    expect(restored.uniqueEncounters).toMatchObject({ rollIndex: roll, eligibleMs: total - 1, active: null,
      preparation: { occurrenceId: roll, remainingMs: 300_000, announced: true } });
    const held = cloneProfile(restored).adventure.run;
    advanceAdventure(restored, content, 1, live);
    expect(restored.adventure.run).toEqual(held);
    expect(restored.uniqueEncounters!.preparation!.remainingMs).toBe(299_999);
    const boss = player();
    const final = startRun(boss, content, zone, "push", 0);
    final.stageIndex = content.zone(zone).stages.find(s => s.role === "boss")!.index;
    nearRoll(boss);
    const clockBefore = { ...boss.uniqueEncounters };
    const bossFight = prepareFight(boss, content, final, { ...live, recordEvents: false });
    advanceAdventure(boss, content, bossFight.summary.durationMs, live);
    expect(boss.uniqueEncounters).toEqual(clockBefore);
  });

  it("uses the same interval on a fast trail farm regardless of fights, hits, rest or offline chunk size", () => {
    const p = player();
    startRun(p, content, zone, "trail", 0);
    let ms = 0, stages = 0;
    const arrivals: number[] = [];
    simulateOffline(p, content, 3_600_000, 0, { onEvent(e) {
      if (e.type === "fightSettled") { ms += e.durationMs; stages++; }
      if (e.type === "uniqueWarning") arrivals.push(e.occurrenceId);
    } });
    const intervals = Math.floor(ms / tuning.intervalMs);
    expect(stages).toBeGreaterThan(intervals * 10);
    expect(p.uniqueEncounters).toMatchObject({ rollIndex: intervals, eligibleMs: ms % tuning.intervalMs });
    const expected = Array.from({ length: intervals }, (_, i) => i + 1)
      .filter(n => new Prng(uniqueEncounterSeed(p.masterSeed, n, "appearance")).rollBp(tuning.chanceBp));
    expect(arrivals).toEqual(expected);
  });

  it("never overlaps a challenge or loses the occurrence when an invalid entry command is rejected", () => {
    const p = player();
    start(p);
    const challenge = { type: "startBoss", tier: 1, autoPush: false } as const;
    const id = p.uniqueEncounters!.active!.occurrenceId;
    expect(applyCommand(p, content, challenge, live).ok).toBe(false);
    expect(p.uniqueEncounters!.active?.occurrenceId).toBe(id);
    p.adventure.zones[content.soloBosses.get("ashen_king")!.unlockZoneId]!.cleared = true;
    expect(applyCommand(p, content, challenge, live).ok).toBe(true);
    expect(activeBossAttempt(p)).toBeTruthy();
    expect(p.uniqueEncounters).toMatchObject({ active: null, lastResult: { outcome: "left", occurrenceId: id } });
    expect(copies(reload(p))).toHaveLength(0);
  });

  it("delivers one locked copy from the source pool and replays one remaining millisecond identically offline", () => {
    const p = player();
    const fight = start(p, "push");
    const active = p.uniqueEncounters!.active!;
    const promised = active.rewardBaseId;
    const held = cloneProfile(p).adventure.run!;
    const extra = createInstance(p, "wayfarer_wraps", { isNew: true });
    expect(extra.id).toBeGreaterThan(active.reservedInstanceId);
    expect(applyCommand(p, content, { type: "setActiveClass", classId: "mage" }, live)).toMatchObject({ ok: true, queued: true });
    advanceAdventure(p, content, fight.summary.durationMs - 1, live);
    const restored = reload(p), offline = reload(p);
    expect(copies(restored)).toHaveLength(0);
    expect(prepareUniqueEncounter(content, restored.uniqueEncounters!.active!, true)).toEqual(fight);
    advanceAdventure(restored, content, 1, live);
    const summary = settleOffline(offline, content, 1);
    expect(summary.itemsFound).toBe(1);
    expect(summary.uniqueResults).toEqual([restored.uniqueEncounters!.lastResult]);
    expect(settleOffline(offline, content, 1).itemsFound).toBe(0);
    const loadedAgain = reload(offline);
    expect(loadedAgain.uniqueEncounters!.active).toBeNull();
    expect(copies(loadedAgain)).toHaveLength(1);
    expect(copies(loadedAgain)[0]).toMatchObject({ id: active.reservedInstanceId, baseId: promised, isNew: true });
    expect(loadedAgain.uniqueEncounters!.lastResult?.reward).toEqual({ instanceId: active.reservedInstanceId, baseId: promised });
    expect(loadedAgain.inventory.instances.map(i => i.id)).toEqual(restored.inventory.instances.map(i => i.id));
    expect(isItemLocked(loadedAgain, active.reservedInstanceId)).toBe(true);
    const drop = content.item(promised);
    expect(eligibleForgeIds(loadedAgain, content, drop.slot, drop.rarity)).not.toContain(active.reservedInstanceId);
    expect(previewBulkSalvage(loadedAgain, content, [active.reservedInstanceId]).ok).toBe(false);
    expect(restored.adventure.run).toMatchObject({ mode: held.mode, stageIndex: held.stageIndex, restMs: held.restMs, elapsedMs: held.elapsedMs });
    expect(restored.character.activeClassId).toBe("mage");
  });

  it("reserves the final allocatable instance ID and can deliver while the ID counter is full", () => {
    const p = player();
    p.inventory.nextInstanceId = Number.MAX_SAFE_INTEGER - 1;
    const fight = start(p);
    expect(p.inventory.nextInstanceId).toBe(Number.MAX_SAFE_INTEGER);
    advanceAdventure(p, content, fight.summary.durationMs, live);
    const delivered = reload(p);
    expect(copies(delivered)).toHaveLength(1);
    expect(copies(delivered)[0]!.id).toBe(Number.MAX_SAFE_INTEGER - 1);
  });

  it("retains the farm and pays no gear for a defeat, a deliberate exit or re-entering afterward", () => {
    const p = player(false);
    const fight = start(p);
    expect(fight.summary.outcome).toBe("defeat");
    advanceAdventure(p, content, fight.summary.durationMs, live);
    expect(p.uniqueEncounters!.lastResult?.outcome).toBe("defeat");
    expect(p.adventure.run?.mode).toBe("trail");
    expect(copies(p)).toHaveLength(0);
    start(p);
    const occurrence = p.uniqueEncounters!.active!.occurrenceId;
    p.adventure.zones.darkwood!.unlocked = true;
    expect(applyCommand(p, content, { type: "startPush", zoneId: "darkwood" }, live).ok).toBe(true);
    expect(p.uniqueEncounters!.lastResult).toMatchObject({ occurrenceId: occurrence, outcome: "left" });
    expect(applyCommand(p, content, { type: "startFarm", zoneId: zone }, live).ok).toBe(true);
    const reentered = reload(p);
    expect(reentered.uniqueEncounters!.active).toBeNull();
    expect(reentered.uniqueEncounters!.rollIndex).toBe(occurrence);
    expect(copies(reentered)).toHaveLength(0);
  });

  it("lets a kill one millisecond before escape win and gives timeout priority at the exact deadline", () => {
    const lethalAt = start(player()).summary.durationMs;
    for (const [deadline, wins] of [[lethalAt, false], [lethalAt + 1, true]] as const) {
      const catalog = new ContentIndex({ ...CONTENT, config: { ...CONTENT.config,
        uniqueEncounters: { ...tuning, durationMs: deadline } } });
      const p = player();
      start(p, "push", catalog);
      advanceAdventure(p, catalog, lethalAt - 1, live);
      expect(p.uniqueEncounters!.active?.elapsedMs).toBe(lethalAt - 1);
      advanceAdventure(p, catalog, 1, live);
      expect(p.uniqueEncounters!.lastResult?.outcome).toBe(wins ? "victory" : "timeout");
      expect(copies(p)).toHaveLength(wins ? 1 : 0);
      expect(p.adventure.run?.mode).toBe("push");
    }
  });

  const playable = CONTENT.zones.filter(z => z.implemented && !z.hidden);
  it.each(playable)("awards exactly one piece from $name on each of 32 repeat kills", region => {
    const p = player();
    const tree = content.talentTrees.get("monk")!;
    const tracks = tree.statTracks!.filter(t => t.group === "basic");
    const stats = tracks[0]!.ranks.flatMap((_, rank) => tracks.map(track => track.ranks[rank]!.id)).slice(0, 40);
    const talentIds = [...tree.branches[0]!.nodes.slice(0, 6).map(node => node.id), ...stats];
    expect(applyCommand(p, content, { type: "setTalents", classId: "monk", talentIds }, live).ok).toBe(true);
    Object.assign(p.adventure.zones[region.id]!, { unlocked: true, cleared: true, bestStage: 20, completions: 1, milestone: 15 });
    const source = region.uniqueEncounter!;
    const seen = new Set<string>();
    let previous: string | undefined, hadConsecutiveDuplicate = false;
    for (let i = 0; i < 32; i++) {
      const fight = start(p, "farm", content, region.id);
      expect(fight.summary.outcome).toBe("victory");
      advanceAdventure(p, content, fight.summary.durationMs, live);
      const result = p.uniqueEncounters!.lastResult!;
      expect(result).toMatchObject({ outcome: "victory", zoneId: region.id, uniqueId: source.id });
      const exclusive = p.inventory.instances.filter(copy => !!content.item(copy.baseId).uniqueEncounterId);
      expect(exclusive).toHaveLength(i + 1);
      expect(exclusive.every(copy => source.lootPool.includes(copy.baseId))).toBe(true);
      expect(exclusive.at(-1)).toMatchObject({ baseId: result.reward!.baseId, id: result.reward!.instanceId });
      seen.add(result.reward!.baseId);
      if (previous === result.reward!.baseId) hadConsecutiveDuplicate = true;
      previous = result.reward!.baseId;
    }
    expect([...seen].sort()).toEqual([...source.lootPool].sort());
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(hadConsecutiveDuplicate).toBe(true);
  });
});
