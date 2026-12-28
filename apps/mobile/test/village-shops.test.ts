import { expect, it } from "vitest";
import {
  applyCommand, clanStock, ContentIndex, createProfile, eventStock, FIRST_FIELD_EVENT, heroStatsFor,
  huntWeekAt, parseSave, serializeSave, type FieldCommand,
} from "@emberbound/game-core";
import { CONTENT } from "@emberbound/game-content";
import type { CombatFrame } from "../src/game/session";
import { companionCues, type Reaction } from "../src/ui/village/companionCues";
import { lanternSpirits, tonicArt } from "../src/ui/village/lanternArt";
import { market, spiritOffers, spiritSource } from "../src/ui/village/villageMarket";

const start = FIRST_FIELD_EVENT;
const day = 86_400_000;
const content = new ContentIndex(CONTENT);
const fresh = () => createProfile(content, {
  name: "Scout", activeClassId: "monk", alternateClassId: "mage", masterSeed: 17, nowWallMs: start,
});

it("quotes one saved tonic purchase and rejects stale or unaffordable duplicates", () => {
  const profile = fresh();
  const initial = market(profile, start);
  expect(initial.purchase).toBeUndefined();
  expect(initial.tonic).toMatchObject({ costs: [12], tonic: 10 });
  profile.fieldMissions = { ...initial.board.state, seals: 24 };
  const { purchase } = market(profile, start);
  expect(purchase).toMatchObject({ offer: "booster", price: 12, event: 0, purchases: 0 });
  const submit = (cmd: FieldCommand) => applyCommand(profile, content, cmd, { contentTimeMs: start });
  expect(submit(purchase!).ok).toBe(true);
  expect(submit(purchase!).ok).toBe(false);
  expect(profile.fieldMissions).toMatchObject({ boostStages: 10, seals: 12 });
  expect(submit(market(profile, start).purchase!).ok).toBe(true);
  expect(market(profile, start + 14 * day).purchase).toBeUndefined();
  expect(profile.fieldMissions).toMatchObject({ boostStages: 20, seals: 0 });
});

it("derives every current and future spirit from the actual Market and Clan shop rotations", () => {
  const profile = fresh();
  expect(spiritOffers.map(o => o.id)).toEqual(Object.keys(lanternSpirits));
  for (let week = 0; week < 32; week++) {
    const now = start + week * 7 * day;
    const stock = market(profile, now);
    for (const offer of spiritOffers) {
      const { clan, price, current, change } = spiritSource(stock, offer.id);
      expect(price).toBe(clan ? 160 : 140);
      const available = (ms: number) => (clan ? clanStock(huntWeekAt(ms)) : eventStock(market(profile, ms).board.event))
        .some(o => o.id === offer.id);
      expect(current).toBe(available(now));
      expect(change).toBeGreaterThan(now);
      expect(available(change - 1)).toBe(current);
      expect(available(change)).toBe(!current);
    }
  }
});

it("saves only owned spirits, switches one at a time and leaves combat stats unchanged", () => {
  const profile = fresh();
  const before = heroStatsFor(profile, content);
  profile.fieldMissions = { ...market(profile, start).board.state, collection: ["familiar_1", "familiar_6"] };
  const wear = (id: string, equip: boolean) =>
    applyCommand(profile, content, { type: "wearStyle", id, equip }, { contentTimeMs: start });
  expect(wear("familiar_3", true).ok).toBe(false);
  expect(wear("familiar_1", true).ok).toBe(true);
  expect(wear("familiar_6", true).ok).toBe(true);
  const saved = parseSave(serializeSave(profile, start));
  if (!saved.ok) throw new Error(saved.reason);
  expect(saved.profile.fieldMissions?.wearing).toEqual(["familiar_6"]);
  expect(heroStatsFor(saved.profile, content)).toEqual(before);
  expect(wear("familiar_6", false).ok).toBe(true);
  expect(profile.fieldMissions.wearing).toEqual([]);
});

it("keeps all opaque sprite runs inside the native grid with seven distinct contours", () => {
  const masks = new Set<string>();
  for (const art of [...Object.values(lanternSpirits).map(s => s.art), tonicArt]) {
    const mask = Array(400).fill(".");
    for (const { path, color } of art) {
      expect(color).toMatch(/^#[a-f0-9]{6}$/i);
      for (const match of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
        const x = Number(match[1]), y = Number(match[2]), width = Number(match[3]);
        expect(y).toBeLessThan(20);
        expect(x + width).toBeLessThanOrEqual(20);
        mask.fill("#", 20 * y + x, 20 * y + x + width);
      }
    }
    masks.add(mask.join(""));
  }
  expect(masks.size).toBe(8);
});

it("reacts to visible crits, damage and victory once, skipping wards, seeks and fast-forward", () => {
  const fight = { summary: { durationMs: 1350 }, events: [
    { type: "hit", t: 10, tgt: "hero", eff: 0 },
    { type: "hit", t: 60, src: "hero", crit: 1 },
    { type: "hit", t: 70, tgt: "hero", eff: 500 },
    { type: "hit", t: 1060, tgt: "hero", eff: 100 },
    { type: "end", t: 1350, outcome: "victory" },
  ] };
  const saved: Reaction[] = [];
  const react = companionCues(cue => saved.push(cue));
  const frame = (elapsedMs: number, done = false) => react({
    fight: done ? null : fight, lastFight: done ? fight : null, elapsedMs,
  } as CombatFrame);
  for (const t of [0, 10, 60, 60, 80, 330, 650, 930, 1060]) frame(t);
  frame(0, true);
  frame(0, true);
  expect(saved).toEqual(["cheer", "flinch", "cheer"]);
  frame(100);
  frame(1300);
  expect(saved).toHaveLength(3);
  const restored = companionCues(cue => saved.push(cue));
  restored({ fight, elapsedMs: 1060 } as CombatFrame);
  restored({ lastFight: { ...fight }, elapsedMs: 0 } as CombatFrame);
  expect(saved).toHaveLength(3);
});
