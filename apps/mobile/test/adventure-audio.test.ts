import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AdventureReward, CombatFrame } from "../src/game/session";
import { listenForAdventureSounds } from "../src/ui/components/AdventureAudio";

const listeners = vi.hoisted(() => ({
  frame: vi.fn<(frame: Partial<CombatFrame>) => void>(),
  reward: vi.fn<(reward: Partial<AdventureReward>) => void>(),
}));
vi.mock("../src/game/session", () => ({
  session: {
    onFrame: (fn: typeof listeners.frame) => {
      listeners.frame.mockImplementation(fn);
      return () => listeners.frame.mockReset();
    },
    onAdventureReward: (fn: typeof listeners.reward) => {
      listeners.reward.mockImplementation(fn);
      return () => listeners.reward.mockReset();
    },
    content: { rarity: (id: string) => ({ notable: id === "rare" }) },
  },
}));

const fight = {
  summary: { durationMs: 2000 },
  events: [
    { type: "hit", t: 430, src: "hero", crit: 0 },
    { type: "hit", t: 500, src: "foe", crit: 1 },
    { type: "hit", t: 600, src: "hero", crit: 1 },
    { type: "hit", t: 603, src: "hero", crit: 1 },
    { type: "hit", t: 2000, src: "hero", crit: 1 },
  ],
} as AdventureReward["fight"];
const loot = [{ rarity: "rare" }] as AdventureReward["items"];
let heard: string[];
let stop: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  heard = [];
  stop = listenForAdventureSounds(cue => heard.push(cue));
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it("plays critical hits at contact, limits quick repeats and plays a finishing hit during rest", () => {
  listeners.frame({ fight, elapsedMs: 400 });
  listeners.frame({ fight, elapsedMs: 599 });
  expect(heard).toEqual([]);
  listeners.frame({ fight, elapsedMs: 600 });
  listeners.frame({ fight, elapsedMs: 604 });
  expect(heard).toEqual(["crit"]);
  for (const elapsedMs of [1000, 1400, 1800]) {
    vi.advanceTimersByTime(400);
    listeners.frame({ fight, elapsedMs });
  }
  listeners.frame({ fight: null, lastFight: fight });
  listeners.frame({ fight: null, lastFight: fight });
  expect(heard).toEqual(["crit", "crit"]);
});

it("keeps first gear, notable loot and a simultaneous level-up distinct", () => {
  listeners.frame({ fight, elapsedMs: 1980 });
  listeners.reward({ fight, items: [], levelsGained: 0 });
  expect(heard).toEqual([]);
  const reward = { fight, items: loot, firstGear: true, levelsGained: 1 };
  listeners.reward(reward);
  listeners.reward(reward);
  expect(heard).toEqual(["gear", "rare", "level"]);
  stop();
  vi.advanceTimersByTime(4000);
  listeners.frame({ fight, elapsedMs: 1990 });
  listeners.reward(reward);
  expect(heard).toHaveLength(3);
});

it("skips historical events on a seek, a rebuilt combat log or a long pause", () => {
  listeners.frame({ fight, elapsedMs: 1 });
  listeners.frame({ fight, elapsedMs: 605 });
  listeners.frame({ fight: { ...fight }, elapsedMs: 610 });
  listeners.reward({ fight, items: loot, levelsGained: 1 });
  listeners.frame({ fight, elapsedMs: 1980 });
  vi.advanceTimersByTime(500);
  listeners.reward({ fight, items: loot, levelsGained: 1 });
  listeners.frame({ fight: null, lastFight: fight });
  expect(heard).toEqual([]);
});
