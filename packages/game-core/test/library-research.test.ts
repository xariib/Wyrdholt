import { describe, expect, it } from "vitest";
import {
  advanceLibrary, canUnlockResearchSlot, createLibrary, DUST_PRICES, feasibleLibraryHistory, isResearchCommand, LIBRARY_SLOTS,
  RESEARCH, RESEARCH_IDS, researchCommand, researchEffects, researchProgress, researchQuote, validLibrary,
  type DustFactor, type LibraryProgress, type LibraryState, type LibraryWallet, type ResearchCommand, type ResearchId,
} from "../src/library/research";
import { Prng } from "../src/math/prng";
import { generalProject } from "../src/library/general";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const progress: LibraryProgress = { greenfieldsStage: 20, cleared: LIBRARY_SLOTS.map(gate => gate.zone) };
type Action<T = ResearchCommand> = T extends ResearchCommand ? Omit<T, "revision"> : never;
type Fixture = { state: LibraryState; wallet: LibraryWallet };
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

function act({ state, wallet }: Fixture, action: Action, at = state.updatedAtMs) {
  const command: ResearchCommand = { ...action, revision: state.revision };
  expect(researchCommand(state, wallet, progress, command, at)).toBeUndefined();
  expect(validLibrary(state, progress, at)).toBe(true);
  expect(feasibleLibraryHistory(state, 0)).toBe(true);
}
function fixture(slots = 1, gold = 100_000_000): Fixture {
  const f = { state: createLibrary(0), wallet: { gold, waystones: 875, dust: 2000 } };
  for (let slot = 0; slot < slots; slot++) act(f, { action: "unlock", slot });
  return f;
}
function advance({ state, wallet }: Fixture, at: number) {
  expect(advanceLibrary(state, wallet, at)).toBeUndefined();
  expect(validLibrary(state, progress, at)).toBe(true);
  expect(feasibleLibraryHistory(state, 0)).toBe(true);
}
function deny(f: Fixture, c: Action, at = f.state.updatedAtMs) {
  const before = copy(f);
  expect(researchCommand(f.state, f.wallet, progress, { ...c, revision: f.state.revision }, at)).toBeTruthy();
  expect(f).toEqual(before);
}

describe("Grand Library actions", () => {
  it("opens sequential slots after Greenfields 5 and the four zone clears for exactly 875 Waystones", () => {
    const f = fixture(0);
    const { state, wallet } = f;
    expect(validLibrary(state)).toBe(true);
    expect(canUnlockResearchSlot({ greenfieldsStage: 4, cleared: [] }, 0)).toBe(false);
    expect(canUnlockResearchSlot({ greenfieldsStage: 5, cleared: [] }, 0)).toBe(true);
    deny(f, { action: "unlock", slot: 1 });
    for (const [slot, gate] of LIBRARY_SLOTS.entries()) {
      const before = wallet.waystones;
      const locked = { greenfieldsStage: 4, cleared: progress.cleared.filter(id => id !== gate.zone) };
      expect(researchCommand(state, wallet, locked, { action: "unlock", slot, revision: state.revision }, 0)).toBeTruthy();
      expect(wallet.waystones).toBe(before);
      if (slot) {
        wallet.waystones = gate.waystones - 1;
        deny(f, { action: "unlock", slot });
        wallet.waystones = before;
      }
      act(f, { action: "unlock", slot });
      expect(before - wallet.waystones).toBe([0, 25, 100, 250, 500][slot]);
      expect(validLibrary(state, locked)).toBe(false);
    }
    expect(state.slots).toHaveLength(5);
    expect(wallet.waystones).toBe(0);
    deny(f, { action: "unlock", slot: 5 });
  });

  it("requires a current revision, valid clock and sufficient Gold without settling a failed transaction twice", () => {
    const f = fixture(1, 25);
    const { state, wallet } = f;
    deny(f, { action: "start", slot: 0, id: "speed" });
    const start = { action: "start", slot: 0, id: "weapon", revision: state.revision } as const;
    expect(researchCommand(state, wallet, progress, start, 10)).toBeUndefined();
    const snapshot = copy(f);
    expect(researchCommand(state, wallet, progress, start, HOUR)).toBeTruthy();
    expect(advanceLibrary(state, wallet, 9)).toBeTruthy();
    expect(f).toEqual(snapshot);
    deny(f, { action: "start", slot: 0, id: "speed" }, HOUR);
    expect(state.history).toHaveLength(0);
    expect(wallet.gold).toBe(0);
    advance(f, HOUR);
    advance(f, HOUR);
    expect(state.history).toEqual([{ id: "weapon", level: 1, slot: 0, atMs: 5 * MIN + 10, gold: 25 }]);
  });

  it("holds the queued level above the slot reserve, then pays once when new Gold arrives", () => {
    const f = fixture(2, 100);
    const { state, wallet } = f;
    act(f, { action: "favorite", id: "weapon" });
    expect(state.favorites).toEqual(["weapon"]);
    act(f, { action: "favorite", id: "weapon" });
    expect(state.favorites).toEqual([]);
    act(f, { action: "reserve", slot: 0, gold: 50 });
    act(f, { action: "start", slot: 0, id: "weapon" });
    act(f, { action: "auto", slot: 0, enabled: true });
    act(f, { action: "queue", slot: 0, id: "adventure" });
    deny(f, { action: "queue", slot: 0, id: "forge" });
    deny(f, { action: "start", slot: 1, id: "weapon" });
    deny(f, { action: "start", slot: 1, id: "adventure" });
    act(f, { action: "remove", slot: 0, index: 0 });
    deny(f, { action: "remove", slot: 0, index: 0 });
    act(f, { action: "queue", slot: 0, id: "vitality" });
    advance(f, 5 * MIN);
    expect(wallet.gold).toBe(50);
    expect(state.slots[0]!.job?.id).toBe("vitality");
    advance(f, HOUR);
    expect(state.slots[0]!.repeat).toBe("vitality");
    expect(state.slots[0]!.job).toBeUndefined();
    act(f, { action: "start", slot: 1, id: "weapon" });
    expect(wallet.gold).toBe(0);
    wallet.gold += 100;
    advance(f, HOUR);
    expect(wallet.gold).toBe(50);
    expect(state.slots[0]!.job).toMatchObject({ id: "vitality", level: 2, startedAtMs: HOUR, work: 0 });
    expect(state.slots[0]!.repeat).toBeUndefined();
    act(f, { action: "auto", slot: 0, enabled: false });
    advance(f, 2 * HOUR);
    expect(state.slots[0]!.job).toBeUndefined();
  });

  it("resolves simultaneous speed and price changes before spending by slot order", () => {
    const f = fixture(2, 174);
    act(f, { action: "start", slot: 0, id: "speed" });
    act(f, { action: "queue", slot: 0, id: "queue" });
    act(f, { action: "start", slot: 1, id: "cost" });
    act(f, { action: "queue", slot: 1, id: "discovery" });
    advance(f, 5 * MIN);
    const { state, wallet } = f;
    expect(state.levels).toEqual({ speed: 1, cost: 1 });
    expect(state.history.every(item => item.atMs === 5 * MIN)).toBe(true);
    expect(wallet.gold).toBe(0);
    expect(state.slots[0]!.job).toMatchObject({ id: "queue", gold: 99 });
    expect(state.slots[1]!.queue).toEqual(["discovery"]);
    expect(researchProgress(state, 0)).toEqual({ progressBp: 0, remainingMs: 294118 });
    advance(f, 5 * MIN + 294117);
    expect(researchEffects(state).queueCapacity).toBe(1);
    advance(f, 5 * MIN + 294118);
    expect(researchEffects(state).queueCapacity).toBe(2);
    expect(researchProgress(state, 0)).toBeNull();
  });
});

describe("Aether Dust", () => {
  it("charges each of the twelve prices once, rejects stacking and only sells to an active slot", () => {
    const table = [[2, 14, 40], [5, 36, 100], [15, 110, 300], [40, 300, 800]];
    for (const [i, factor] of ([15, 20, 30, 40] as const).entries()) {
      for (const [j, hours] of ([1, 8, 24] as const).entries()) {
        const f = fixture();
        const cost = table[i]![j]!;
        expect(DUST_PRICES[factor][hours]).toBe(cost);
        const boost = { action: "boost", slot: 0, factor, hours } as const;
        deny(f, boost);
        act(f, { action: "start", slot: 0, id: "vitality" });
        f.wallet.dust = cost - 1;
        deny(f, boost);
        f.wallet.dust++;
        act(f, boost);
        expect(f.wallet.dust).toBe(0);
        expect(f.state.slots[0]!.boost?.remainingMs).toBe(hours * HOUR);
        expect(researchProgress(f.state, 0)?.remainingMs).toBe(5 * MIN * 10 / factor);
        f.wallet.dust = 2000;
        deny(f, boost);
      }
    }
  });

  it("preserves paid time during pause, Gold shortage and idle, including reload and project changes", () => {
    const f = fixture(1, 25);
    act(f, { action: "start", slot: 0, id: "weapon" });
    act(f, { action: "queue", slot: 0, id: "cost" });
    act(f, { action: "boost", slot: 0, factor: 15, hours: 1 });
    act(f, { action: "pause", slot: 0 }, MIN);
    const g = copy(f);
    advance(g, 9 * DAY);
    expect(researchProgress(g.state, 0)).toEqual({ progressBp: 3000, remainingMs: 140000 });
    expect(g.state.slots[0]!.boost?.remainingMs).toBe(HOUR - MIN);
    act(g, { action: "resume", slot: 0 });
    advance(g, 10 * DAY);
    expect(g.state.slots[0]!.boost?.remainingMs).toBe(HOUR - 200000);
    expect(g.state.slots[0]!.job).toBeUndefined();
    g.wallet.gold += 35;
    advance(g, 10 * DAY);
    advance(g, 11 * DAY);
    expect(g.state.slots[0]!.boost?.remainingMs).toBe(HOUR - 400000);
    expect(g.state.history.map(h => h.id)).toEqual(["cost", "weapon"]);
  });

  it("expires in the middle of a project and handles a boosted period granted by Scholar's Efficiency", () => {
    const f = fixture(2);
    act(f, { action: "start", slot: 0, id: "weapon" });
    act(f, { action: "auto", slot: 0, enabled: true });
    act(f, { action: "start", slot: 1, id: "scholar" });
    advance(f, 75 * MIN);
    expect(researchProgress(f.state, 0)?.remainingMs).toBe(80 * MIN);
    act(f, { action: "boost", slot: 0, factor: 15, hours: 1 });
    expect(f.state.slots[0]!.boost?.remainingMs).toBe(HOUR * 102 / 100);
    advance(f, 75 * MIN + 3_672_000);
    expect(f.state.slots[0]!.boost).toBeUndefined();
    expect(f.state.slots[0]!.job?.level).toBe(6);
    expect(researchProgress(f.state, 0)?.remainingMs).toBe(150 * MIN - (3_672_000 * 3 / 2 - 80 * MIN));
  });
});

describe("Library persistence and long-term progression", () => {
  function concurrent() {
    const f = fixture(5);
    for (const [slot, id] of (["speed", "cost", "manuscripts", "adventure", "precision"] as const).entries()) {
      act(f, { action: "start", id, slot });
      act(f, { action: "auto", slot, enabled: true });
      if (slot < 4) {
        const factor = [15, 20, 30, 40][slot] as DustFactor;
        act(f, { action: "boost", slot, factor, hours: slot === 0 ? 1 : slot === 1 ? 8 : 24 });
      }
    }
    return f;
  }

  it("matches single offline settlement for 100 seeded clock partitions with changing prices and rates", () => {
    const base = concurrent();
    const horizons = [HOUR, 8 * HOUR, DAY, 7 * DAY, 30 * DAY, 90 * DAY, 180 * DAY, 365 * DAY, 730 * DAY, 1825 * DAY];
    for (const horizon of horizons) {
      const expected = copy(base);
      advance(expected, horizon);
      for (let seed = 0; seed < 100; seed++) {
        const rng = new Prng(seed);
        const f = copy(base);
        const times = Array.from({ length: 10 }, () => Math.floor(horizon / 10000) * rng.nextInt(10000));
        for (const at of times.sort((a, b) => a - b)) advanceLibrary(f.state, f.wallet, at);
        advanceLibrary(f.state, f.wallet, horizon);
        expect(f).toEqual(expected);
      }
    }
  }, 15000);

  it("allows exact ×4 boundaries, parallel jobs, an idle pause and queued work after a long offline interval", () => {
    const f = fixture(2);
    for (const [slot, id] of (["weapon", "armor"] as const).entries()) {
      act(f, { action: "start", slot, id });
      act(f, { action: "boost", slot, factor: 40, hours: 24 });
      act(f, { action: "auto", slot, enabled: true });
    }
    advance(f, 75_000);
    expect(f.state.history.map(e => e.atMs)).toEqual([75_000, 75_000]);
    expect(feasibleLibraryHistory(f.state, 1)).toBe(false);
    act(f, { action: "pause", slot: 1 });
    advance(f, DAY);
    act(f, { action: "resume", slot: 1 });
    advance(f, 365 * DAY);
    expect(f.state.history).toHaveLength(40);
    const forged = copy(f.state);
    // At most one job can finish in a given slot at this instant.
    const adjacent = forged.history.findIndex((e, i) => i > 0 && e.slot === forged.history[i - 1]!.slot);
    expect(adjacent).toBeGreaterThan(0);
    forged.history[adjacent - 1]!.atMs = forged.history[adjacent]!.atMs;
    expect(validLibrary(forged, progress)).toBe(true);
    expect(feasibleLibraryHistory(forged, 0)).toBe(false);
  });

  it("completes all 15 original projects, caps each rank at 30 days and stops Auto Research at the cap", () => {
    const f = fixture(5);
    const original = RESEARCH_IDS.filter(id => !generalProject(id) && ["Library", "Combat", "Survival", "Economy"].includes(RESEARCH[id].category));
    for (let i = 0; i < original.length; i += 5) {
      for (const [slot, id] of original.slice(i, i + 5).entries()) {
        act(f, { action: "start", slot, id });
        act(f, { action: "auto", slot, enabled: true });
      }
      advance(f, f.state.updatedAtMs + 365 * DAY);
    }
    expect(f.state.history).toHaveLength(284);
    expect(f.state.slots.every(row => !row.job && !row.repeat)).toBe(true);
    expect(original).toHaveLength(15);
    for (const id of original) {
      expect(f.state.levels[id]).toBe(RESEARCH[id].maxLevel);
      expect(researchQuote(f.state, id)).toBeNull();
      deny(f, { action: "start", slot: 0, id });
    }
    expect(researchEffects(f.state)).toEqual({
      speedBp: 4000, costDiscountBp: 2000, queueCapacity: 5, boostDurationBp: 4000, manuscriptsBp: 2000,
      attackBp: 1000, attackSpeedBp: 1000, criticalBp: 500, hpBp: 2000, armorBp: 2000, healingBp: 2000,
      adventureXpBp: 2000, masteryBp: 2000, equipmentChanceBp: 200, forgeDiscountBp: 2000,
    });
    const unboosted = fixture();
    act(unboosted, { action: "start", slot: 0, id: "weapon" });
    act(unboosted, { action: "auto", slot: 0, enabled: true });
    advance(unboosted, 365 * DAY);
    const [last, before] = unboosted.state.history;
    expect(last!.atMs - before!.atMs).toBe(30 * DAY);
  });

  it("rejects malformed, duplicate or unearned saved progress and injected command fields", () => {
    const f = concurrent();
    advance(f, 11 * MIN);
    expect(validLibrary(copy(f.state), progress, 11 * MIN - 1)).toBe(false);
    for (const action of [
      { action: "start", id: "toString" }, { action: "start", id: "speed", cost: 0 },
      { action: "boost", factor: "20", hours: 1 }, { action: "boost", factor: 20, hours: 6 },
      { action: "reserve", gold: -1 }, { action: "remove", index: 0.1 }, { action: "unlock", slot: 5 },
    ]) expect(isResearchCommand({ slot: 0, revision: 1, ...action })).toBe(false);
    const corruptions: ((s: LibraryState) => void)[] = [
      s => { s.slots[0]!.job!.work = -1; },
      s => { s.slots[0]!.job!.requiredMs++; },
      s => { s.slots[0]!.job!.gold = 0; },
      s => { s.slots[0]!.boost!.remainingMs = 0; },
      s => { s.slots[0]!.queue = [s.slots[1]!.job!.id]; },
      s => { s.slots[0]!.queue = ["speed", "cost"]; },
      s => { s.slots[0]!.queue = ["cheat" as ResearchId]; },
      s => { s.levels.armor = 1; },
      s => { s.history[0]!.atMs++; s.history[0]!.level++; },
      s => { s.history.pop(); },
      s => { s.favorites = ["speed", "speed"]; },
    ];
    for (const corrupt of corruptions) {
      const state = copy(f.state);
      corrupt(state);
      expect(validLibrary(state)).toBe(false);
    }
  });
});
