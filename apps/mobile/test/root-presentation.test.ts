import { expect, it, vi } from "vitest";
import type { CombatFrame } from "../src/game/session";
import { combatSounds } from "../src/ui/components/AdventureAudio";
import { rootPlayback, type RootMoment } from "../src/ui/components/RootPulse";

vi.mock("../src/game/session", () => ({ session: {} }));

const fight = {
  setup: { enemies: [{}, { rootHeal: { pulseTimesMs: [6000, 12000, 18000] } }] },
  events: [
    { type: "status", t: 4000, status: "root_pulse", pulse: 1, until: 6000 },
    { type: "status_end", t: 6000, status: "root_pulse", reason: "pulse" },
    { type: "heal", t: 6000, via: "root_pulse", eff: 1469 },
    { type: "status", t: 10000, status: "root_pulse", pulse: 2, until: 12000 },
    { type: "death", t: 12000, actor: "e1" },
    { type: "status_end", t: 12000, status: "root_pulse", reason: "caster_down" },
    { type: "death", t: 16000, actor: "e0" },
    { type: "end", t: 16000, outcome: "victory" },
  ],
  summary: { durationMs: 16000 },
} as unknown as NonNullable<CombatFrame["fight"]>;
const frame = (elapsedMs: number, mode = "push", log = fight) =>
  ({ fight: log, elapsedMs, run: { mode } }) as CombatFrame;

it("shows only the played warning, retains skip on rebuild and hides the intro during Farm", () => {
  const events: (RootMoment | null)[] = [];
  const hud = rootPlayback(moment => events.push(moment));
  hud.draw(frame(0));
  expect(events.at(-1)?.phase).toBe("intro");
  hud.skip();
  hud.draw(frame(1000, "push", { ...fight }));
  expect(events.at(-1)).toBeNull();
  hud.draw(frame(3999));
  expect(events.at(-1)).toBeNull();
  hud.draw(frame(4000));
  expect(events.at(-1)).toMatchObject({ phase: "casting", detail: "2.0s", progress: 0 });
  hud.draw(frame(5000));
  expect(events.at(-1)).toMatchObject({ progress: 50 });
  hud.draw(frame(6000));
  expect(events.at(-1)).toMatchObject({ phase: "heal", detail: "+14.69 HP" });
  hud.draw(frame(12000));
  expect(events.at(-1)?.phase).toBe("cut");
  hud.draw(frame(14500));
  expect(events.at(-1)).toBeNull();
  hud.draw(frame(16000));
  expect(events.at(-1)).toBeNull();
  hud.draw(frame(0, "farm"));
  expect(events.at(-1)).toBeNull();
  hud.draw(frame(10800, "farm"));
  expect(events.at(-1)).toMatchObject({ phase: "casting", detail: "1.2s" });
  hud.draw({ fight: null } as CombatFrame);
  expect(events.at(-1)).toBeNull();
});

it("hears the warning, heal and fall without a phantom heal on interruption or after a seek", () => {
  const cues: string[] = [];
  const sound = combatSounds(id => cues.push(id));
  vi.useFakeTimers();
  try {
    for (let t = 0; t <= 16000; t += 200) {
      vi.advanceTimersByTime(200);
      sound.draw(frame(t));
    }
    expect(cues).toEqual(["roots", "bloom", "roots", "timber"]);
    cues.length = 0;
    sound.draw(frame(0));
    sound.draw(frame(11500));
    sound.draw(frame(16000));
    expect(cues).toEqual([]);
  } finally { vi.useRealTimers(); }
});
