import { expect, it } from "vitest";
import { elderClock, ELDER_IDS, Prng, syncPreview } from "../src";
import type { ElderClock, ElderId } from "@emberbound/shared-types";

const minute = 60_000, hour = 60 * minute;
const trio = ["worldtree", "treasure", "starfall"] as const;
const base = trio.map(id => elderClock(id, {}));
function minuteClock(id: ElderId, nextMs = minute): ElderClock {
  return { ...elderClock(id, {}), periodMs: minute, nextMs };
}

it("keeps the first shared start and repeat interval independent of the chosen horizon", () => {
  expect(syncPreview(base, 3 * minute)).toMatchObject({
    firstMs: 900_000, intervalMs: 900_000, jointStarts: 0, overlapMs: 0,
  });
  // The cast at exactly 15 minutes is counted, but it has not yet contributed duration.
  expect(syncPreview(base)).toMatchObject({ jointStarts: 1, overlapMs: 0 });
  expect(syncPreview(base, 15 * minute + 1)).toMatchObject({ jointStarts: 1, overlapMs: 1 });
  expect(syncPreview(base, hour)).toMatchObject({ jointStarts: 4, overlapMs: 18_000 });
  const forecast = syncPreview(base, 8 * hour);
  expect(forecast).toMatchObject({ jointStarts: 32, overlapMs: 186_000 });
  expect(forecast.timeline.map(lane => lane.times.length)).toEqual([320, 480, 288]);
  expect(syncPreview(ELDER_IDS.map(id => elderClock(id, {})), 8 * hour))
    .toMatchObject({ jointStarts: 0, firstMs: 11 * hour, overlapMs: 0 });
});

it("measures overlapping windows even if starts never coincide", () => {
  const synced = trio.map(id => minuteClock(id));
  const staggered = [minuteClock("worldtree", 58_000), minuteClock("treasure", 59_000), minuteClock("starfall")];
  const before = structuredClone(staggered);
  expect(syncPreview(synced, 8 * hour)).toMatchObject({ jointStarts: 480, overlapMs: 479 * 6_000 });
  expect(syncPreview(staggered, 8 * hour)).toMatchObject({ firstMs: null, jointStarts: 0, overlapMs: 479 * 6_000 });
  expect(staggered).toEqual(before);
  expect(syncPreview([minuteClock("treasure", 52_000), minuteClock("starfall")], 8 * hour).overlapMs).toBe(0);
  expect(syncPreview([minuteClock("storm"), minuteClock("worldtree")], 8 * hour))
    .toMatchObject({ jointStarts: 480, overlapMs: 0 });
});

it("clips in-flight effects and research to the requested range without inventing a first cast", () => {
  const fresh = minuteClock("starfall", 59_500);
  const active = { ...fresh, fresh: undefined, study: [0, 0, 3] as [number, number, number] };
  expect(syncPreview([fresh], 3 * minute).overlapMs).toBe(12_500);
  expect(syncPreview([active], 3 * minute).overlapMs).toBe(22_500);
  expect(syncPreview([active], 7_000)).toMatchObject({ overlapMs: 7_000, jointStarts: 0 });
});

it("matches a per-millisecond check of 128 short forecasts with arbitrary offsets", () => {
  for (let seed = 0; seed < 128; seed++) {
    const random = new Prng(seed);
    const until = 5_000 + random.nextInt(5_000);
    const clocks = base.slice(0, 2 + seed % 2).map((clock): ElderClock => {
      const periodMs = 1_000 + random.nextInt(4) * 500;
      const nextMs = seed % 2 ? periodMs - 17 : 1 + random.nextInt(periodMs);
      return { ...clock, periodMs, nextMs, fresh: random.nextInt(2) ? true : undefined,
        durationMs: seed % 8 ? random.nextInt(periodMs + 1) : periodMs };
    });
    let jointStarts = 0, overlapMs = 0;
    for (let ms = 0; ms <= until; ms++) {
      if (clocks.every(c => ms >= c.nextMs && (ms - c.nextMs) % c.periodMs === 0)) jointStarts++;
      if (ms < until && clocks.every(c => (!c.fresh || ms >= c.nextMs) &&
          (ms - c.nextMs + c.periodMs) % c.periodMs < c.durationMs)) overlapMs++;
    }
    expect(syncPreview(clocks, until), "seed " + seed).toMatchObject({ jointStarts, overlapMs });
  }
});

it("rejects unbounded horizons and clocks before expanding the timeline", () => {
  for (const windowMs of [0, -1, 0.1, NaN, Infinity, 8 * hour + 1]) {
    expect(() => syncPreview(base, windowMs)).toThrow("Invalid Elder timeline");
  }
  expect(() => syncPreview([{ ...base[0]!, periodMs: 0 }])).toThrow("Invalid Elder timeline");
  expect(syncPreview([], 3 * minute)).toMatchObject({ firstMs: null, jointStarts: 0, overlapMs: 0 });
});
