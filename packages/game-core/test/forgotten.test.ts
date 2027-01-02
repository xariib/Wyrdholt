import { describe, expect, it } from "vitest";
import {
  applyCommand, cloneProfile, DELVES, DELVE_IDS, delveTokens, FORGOTTEN_SAVE_SCHEMA_VERSION,
  forgottenBestiary, forgottenProgress, isPathCommand, parseSave, pathsContentValid, replayDelve, serializeSave,
  startGearHistory, type BuriedAction, type Profile,
} from "@emberbound/game-core";
import { content, newProfile, setLevel, setMastery, withMythicTempoGear } from "./helpers";

function veteran(cls = "warrior", seed = 227) {
  const p = newProfile(seed, cls, cls === "mage" ? "monk" : "mage");
  setLevel(p, 40);
  setMastery(p, cls, 25);
  withMythicTempoGear(p);
  Object.assign(p.adventure.zones.greenfields!, { bestStage: 20, cleared: true, completions: 2 });
  for (const id of DELVE_IDS) {
    const { zoneId } = DELVES[id];
    p.adventure.zones[zoneId] = { unlocked: true, cleared: true, completions: 3, bestStage: 20, checkpoint: null };
    if (DELVE_IDS.indexOf(id) >= 3) {
      const key = content.uniqueRewardPool(zoneId, cls)[0]!;
      (p.discoveries ??= {})[key] = { copies: 1, misses: 0 };
    }
  }
  const lastResult = { tier: 1, outcome: "victory", enemyHp100: 0, enemyMaxHp100: 93000 } as const;
  p.ashenKing = { version: 1, highestClearedTier: 1, attemptCount: 1, active: null, lastResult };
  p.longTerm = { version: 1, ladders: { hunt_gloamweaver: {
    version: 1, highestClearedTier: 0, attemptCount: 1, active: null, huntDay: 0, huntCompletedDay: 0,
    lastResult: { ...lastResult, huntRewardId: 1 },
  } } };
  startGearHistory(p, content);
  p.schema = 18;
  p.paths = {
    revision: 50, lastAt: 0, waystones: 5, wyrdsteel: 1, misses: 3, shrine: {},
    progress: { forge: { wins: 3, tiers: 1, dailies: 1, best: 0, paidDay: 0, deeds: ["room0", "room1", "room2", cls] } },
    buried: { cleared: [10, 0] },
  };
  return p;
}

function perform(p: Profile, action: BuriedAction, time = p.paths!.lastAt) {
  const input = { ...action, revision: p.paths!.revision };
  const result = applyCommand(p, content, { type: "paths", input }, { contentTimeMs: time });
  if (!result.ok) throw new Error(result.error);
  return input;
}

function read(p: Profile) {
  const save = parseSave(serializeSave(p, p.paths!.lastAt));
  if (!save.ok) throw new Error(save.reason);
  return save.profile;
}

function fight(p: Profile) {
  const f = p.paths!.buried!.fight!;
  return replayDelve(content, f.record, f.route);
}

const watch = { action: "delve", id: "forgotten_watch", route: 0 } as const;

describe("The Forgotten Paths", () => {
  it("reveals completed rooms once per trail without revealing pending encounters", () => {
    expect(forgottenBestiary(newProfile())).toEqual([]);
    const p = veteran();
    p.paths!.buried!.cleared = [1,0];
    const draft = read(p);
    const before = cloneProfile(draft);
    expect(forgottenBestiary(draft)).toMatchObject([
      { id:"cinder_mite", trails:[{name:"Flooded Sluice", rooms:[1]}] },
    ]);
    expect(draft).toEqual(before);
    p.paths!.buried!.cleared = [10,9];
    const seen = forgottenBestiary(read(p));
    expect(seen).toHaveLength(4);
    expect(seen.find(e=>e.boss)?.trails.map(t=>t.phase)).toEqual(["Quench"]);
    perform(p,watch);
    expect(forgottenBestiary(read(p))).toEqual(seen);
    perform(p,{action:"resolveDelve"},fight(p).summary.durationMs);
    expect(forgottenBestiary(read(p)).slice(4)).toMatchObject([
      {name:"Wood Runner", boss:false, trails:[{name:"Silk Road",rooms:[1]}]},
    ]);
  });

  it("uses the previous token, Beacon and homecoming, and never bumps a locked save", () => {
    const p = veteran();
    expect(read(p).schema).toBe(18);
    p.paths!.buried!.cleared = [9, 9];
    const before = cloneProfile(p);
    expect(() => perform(p, watch)).toThrow("Buried Forge");
    expect(p).toEqual(before);
    p.paths!.buried!.cleared[1]++;
    p.adventure.zones.darkwood!.cleared = false;
    expect(() => perform(p, watch)).toThrow("Beacon");
    p.adventure.zones.darkwood!.cleared = true;
    delete p.longTerm;
    expect(() => perform(p, watch)).toThrow("Gloamweaver");
    expect(() => perform(p, { ...watch, id: "silent_kiln" })).toThrow("Forgotten Watch");
    expect(p.schema).toBe(18);
    p.schema = FORGOTTEN_SAVE_SCHEMA_VERSION;
    expect(read(p).paths!.buried!.forgotten).toBeUndefined();
  });

  it("pins hero, branch, stage and region with a fresh seed domain on a v18 save", () => {
    const p = veteran("mage");
    for (const id of [null, 0, "darkwood", "constructor", "__proto__", "other", {}]) {
      expect(isPathCommand({ revision: 1, ...watch, id })).toBe(false);
    }
    const input = perform(p, watch);
    expect(p.schema).toBe(25);
    expect(pathsContentValid(read(p), content, 0)).toBe(true);
    const before = cloneProfile(p);
    expect(() => perform(p, { action: "resolveDelve" })).toThrow("Still fighting");
    expect(() => perform(p, { action: "delve", route: 1 })).toThrow();
    expect(applyCommand(p, content, { type: "paths", input }, { contentTimeMs: 0 }).ok).toBe(false);
    expect(p).toEqual(before);
    for (const change of [
      (s: Profile) => s.schema = 24,
      (s: Profile) => s.paths!.buried!.forgotten!.silent_kiln = [0, 0],
      (s: Profile) => s.paths!.buried!.forgotten!.forgotten_watch = [0, 11],
      (s: Profile) => s.paths!.buried!.forgotten!.forgotten_watch = [1, 0],
      (s: Profile) => delete s.paths!.buried!.forgotten,
      (s: Profile) => delete s.paths!.buried!.fight!.id,
      (s: Profile) => s.paths!.buried!.fight!.route = 1,
      (s: Profile) => s.paths!.buried!.fight!.record.build.characterLevel++,
      (s: Profile) => s.paths!.buried!.fight!.record.seed++,
      (s: Profile) => s.paths!.buried!.fight!.record.encounter.zoneId = "greenfields",
    ]) {
      const s = cloneProfile(p);
      change(s);
      expect(parseSave(serializeSave(s, 0)).ok).toBe(false);
    }
    const locked = cloneProfile(p);
    delete locked.longTerm;
    expect(pathsContentValid(locked, content, 0)).toBe(false);
    const live = fight(p);
    p.equipment = {};
    expect(fight(p)).toEqual(live);
    perform(p, { action: "leaveDelve" });
    setLevel(p, 1);
    setMastery(p, "mage", 1);
    perform(p, watch);
    expect(fight(p).record.seed).toBe(live.record.seed);
    const loss = fight(p);
    expect(loss.summary.outcome).not.toBe("victory");
    perform(p, { action: "resolveDelve" }, loss.summary.durationMs);
    expect(p.paths!.buried!.forgotten!.forgotten_watch).toEqual([0, 0]);
    perform(p, watch);
    expect(fight(read(p))).toEqual(loss);
  });

  it("plays all 160 encounters, with unique checkpoints, five stories and one village token per region", () => {
    const p = veteran();
    const before = cloneProfile(p);
    const seeds = new Set<number>();
    for (const [region, id] of DELVE_IDS.entries()) {
      expect(forgottenProgress(p, content, id).stories).toHaveLength(1);
      for (const route of [1, 0] as const) {
        for (let step = 0; step < 10; step++) {
          const preview = forgottenProgress(p, content, id).next[route]!;
          perform(p, { action: "delve", id, route });
          const f = fight(p);
          expect(f.setup.zone.id).toBe(id);
          expect(f.setup.stage.index).toBe(step);
          expect(f.setup.enemies.map(e => e.name)).toEqual(preview.names);
          expect(f.summary.outcome, id + "/" + route + "/" + step).toBe("victory");
          expect(seeds.has(f.record.seed)).toBe(false);
          seeds.add(f.record.seed);
          if (step === 9) {
            expect(f.setup.enemies[0]!.name).toBe(DELVES[id].boss);
            expect(fight(read(p))).toEqual(f);
            expect(pathsContentValid(p, content, p.paths!.lastAt)).toBe(true);
          }
          perform(p, { action: "resolveDelve" }, p.paths!.lastAt + f.summary.durationMs);
          expect(forgottenProgress(p, content, id).cleared[route]).toBe(step + 1);
        }
        expect(delveTokens(p)).toEqual(DELVE_IDS.slice(0, region + 1));
        expect(forgottenProgress(p, content, id).stories).toHaveLength(route ? 3 : 5);
        expect(() => perform(p, { action: "delve", id, route })).toThrow("Route complete");
      }
    }
    expect(seeds.size).toBe(160);
    const records = forgottenBestiary(read(p));
    expect(records).toHaveLength(28);
    expect(records.filter(r => r.boss)).toHaveLength(9);
    for(const id of DELVE_IDS) {
      const area = records.filter(e => e.region.id===id);
      expect(area).toHaveLength(3);
      expect(area.find(e => e.boss)?.trails.map(t => t.tell)).toEqual(DELVES[id].routes.map(r => r.tell));
      for(const entry of area) for(const t of entry.trails) expect(new Set(t.rooms).size).toBe(t.rooms.length);
    }
    const root = records.find(e => e.id==="first_root_scout")!;
    expect(root.boss).toBe(false);
    expect(root.trails.every(t=>t.rooms.includes(10))).toBe(true);
    expect(delveTokens(read(p))).toEqual(DELVE_IDS);
    expect(p.gold).toBe(before.gold);
    expect(p.adventure).toEqual(before.adventure);
    expect(p.inventory).toEqual(before.inventory);
    expect(p.paths!.progress).toEqual(before.paths!.progress);
    expect(p.paths!.waystones).toBe(before.paths!.waystones);
    expect(p.paths!.wyrdsteel).toBe(before.paths!.wyrdsteel);
  });
});
