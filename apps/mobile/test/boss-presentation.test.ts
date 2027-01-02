import { expect, it, vi } from "vitest";
import type { CombatFrame } from "../src/game/session";
import { combatSounds } from "../src/ui/components/AdventureAudio";
import { bossPlayback, type BossMoment } from "../src/ui/components/BossTell";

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

it("restores the Architect's live guard after a Rootling wakes, including after a seek", () => {
  const encounter = {
    setup: { enemies: [{ id: "e0", archetypeId: "first_root_boss", name: "The Architect", cocoon: {},
      mirrorGuard: { reductionBp: 2500 } }, {}, {}] },
    events: [
      { type: "status", t: 4000, status: "mirror_magic", until: 8000, tgt: "e0" },
      { type: "status", t: 4000, status: "matron_hatch", until: 6000, tgt: "e2" },
      { type: "status_end", t: 6000, status: "matron_hatch", tgt: "e2", reason: "hatched" },
      { type: "status_end", t: 6800, status: "mirror_magic", tgt: "e0", reason: "unbound" },
      { type: "status", t: 6800, status: "last_root", until: 9800, tgt: "e0" },
      { type: "death", t: 7750, actor: "e0" },
    ],
  } as unknown as NonNullable<CombatFrame["fight"]>;
  const events: (BossMoment | null)[] = [];
  const hud = bossPlayback(moment => events.push(moment));
  const at = (ms: number) => { hud.draw(frame(ms, "push", encounter)); return events.at(-1); };
  expect(at(5000)).toMatchObject({ text: "Rootling wakes", detail: "1.0s" });
  expect(at(6000)).toMatchObject({ text: "Magic −25%", detail: "2.0s" });
  expect(at(7000)).toMatchObject({ text: "Last root", detail: "2.8s" });
  expect(at(8000)).toBeNull();
  expect(at(6250)).toMatchObject({ text: "Magic −25%", detail: "1.8s" });
});

it("names the actual Delve boss and uses the selected route's armor and health threshold", () => {
  const encounter = {
    setup: { enemies: [{ id: "e0", archetypeId: "white_silence_boss", name: "The Pale Huntress",
      frostMantle: { thresholdBp: 3500, armor: 90 } }] },
    events: [
      { type: "status", t: 5000, status: "frost_mantle", until: 8000, tgt: "e0" },
      { type: "status", t: 5400, status: "gathering_charge", until: 6600, tgt: "e0" },
      { type: "status_end", t: 6600, status: "gathering_charge", tgt: "e0" },
    ],
  } as unknown as NonNullable<CombatFrame["fight"]>;
  const events: (BossMoment | null)[] = [];
  const hud = bossPlayback(moment => events.push(moment));
  const at = (ms: number) => { hud.draw(frame(ms, "push", encounter)); return events.at(-1); };
  expect(at(0)).toMatchObject({ text: "The Pale Huntress", detail: "Frost at 35% HP." });
  expect(at(5600)).toMatchObject({ text: "Charged shot", detail: "1.0s" });
  expect(at(6700)).toMatchObject({ text: "Frost · +90 Armor", detail: "1.3s" });
});

const matron = {
  setup: { enemies: [{ archetypeId: "hollow_matron", name: "Hollow Matron", cocoon: {} }, {}, {}] },
  events: [
    { type: "status", t: 0, status: "matron_egg", until: 6000, tgt: "e2" },
    { type: "status", t: 4000, status: "matron_hatch", until: 6000, tgt: "e2" },
    { type: "status_end", t: 6000, status: "matron_hatch", reason: "hatched" },
    { type: "status", t: 12000, status: "matron_weave", until: 14000 },
    { type: "status_end", t: 14000, status: "matron_weave", reason: "woven" },
    { type: "ward", t: 14000, via: "matron_cocoon", tgt: "e0", cap: 24915, ward: 24915 },
    { type: "hit", t: 14080, tgt: "hero", ward: 10 },
    { type: "tick", t: 14100, tgt: "e0", ward: 12500 },
    { type: "status_end", t: 14400, status: "matron_cocoon", reason: "broken" },
    { type: "hit", t: 14400, tgt: "e0", ward: 0 },
    { type: "death", t: 16000, actor: "e0" },
    { type: "end", t: 17000, outcome: "victory" },
  ],
} as unknown as NonNullable<CombatFrame["fight"]>;

it("plays the egg, hatch and silk meter from the combat log without mixing in the hero's ward", () => {
  const events: (BossMoment | null)[] = [];
  const hud = bossPlayback(moment => events.push(moment));
  const at = (ms: number) => { hud.draw(frame(ms, "push", matron)); return events.at(-1); };
  expect(at(0)).toMatchObject({ text: "Hollow Matron", phase: "intro" });
  hud.skip();
  expect(at(3999)).toBeNull();
  expect(at(4000)).toMatchObject({ text: "Brood hatching", detail: "2.0s" });
  expect(at(6000)?.phase).toBe("hatch");
  expect(at(13000)).toMatchObject({ progress: 50, detail: "1.0s" });
  expect(at(14080)).toMatchObject({ phase: "ward", progress: 100, detail: "250 HP" });
  expect(at(14100)).toMatchObject({ progress: 50, detail: "125 HP" });
  expect(at(14400)).toMatchObject({ phase: "cut", text: "Cocoon broken" });
  expect(at(17000)).toBeNull();
  const interrupted = { ...matron, events: [
    ...matron.events!.slice(0, 4), { type: "status_end" as const, t: 13800, status: "matron_weave", reason: "brood_down" },
  ] };
  hud.draw(frame(14000, "push", interrupted));
  expect(events.at(-1)).toMatchObject({ phase: "cut", text: "Weave stopped" });
  hud.draw(frame(1, "push", { ...matron, setup: { ...matron.setup, enemies: [{ ...matron.setup.enemies[0]!, cocoon: undefined }] }, events: [] }));
  expect(events.at(-1)).toBeNull();
});

it("plays distinct sounds on the hatch, spin and break, once each", () => {
  const heard: string[] = [];
  const sounds = combatSounds(id => heard.push(id));
  for (let t = 0; t <= 17000; t += 200) sounds.draw(frame(t, "push", matron));
  expect(heard).toEqual(["skitter", "hatch", "spin", "tear", "matronFall"]);
});

it("shows only the played warning, retains skip on rebuild and hides the intro during Farm", () => {
  const events: (BossMoment | null)[] = [];
  const hud = bossPlayback(moment => events.push(moment));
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

function playLog(enemy: object, events: object[]) {
  const log = { setup: { enemies: [enemy] }, events } as unknown as NonNullable<CombatFrame["fight"]>;
  let current: BossMoment | null = null;
  const cues: string[] = [];
  const sound = combatSounds(id => cues.push(id));
  const hud = bossPlayback(m => { current = m; });
  function at(ms: number, entry = log): BossMoment | null {
    const value = frame(ms, "farm", entry);
    hud.draw(value);
    sound.draw(value);
    return current;
  }
  return { log, at, cues };
}

it("holds the bell warning through a delay, then clears the curse if a cleanse happens before the second tick", () => {
  const { at, cues, log } = playLog({ name: "The Bell Keeper", behavior: { kind: "knell", ticks: 2, every: 3 } }, [
    { type: "attack", src: "e0", t: 1200 },
    { type: "attack", src: "hero", t: 2100 },
    { type: "attack", src: "e0", t: 2400 },
    { type: "status", tgt: "e0", status: "critical_delay", t: 3000, until: 3800 },
    { type: "attack", src: "e0", t: 4400 },
    { type: "status", status: "death_knell", tgt: "hero", t: 4400, until: 6400 },
    { type: "tick", status: "death_knell", tgt: "hero", t: 5400, eff: 0 },
    { type: "status_end", status: "death_knell", tgt: "hero", t: 5500 },
    { type: "death", actor: "e0", t: 5800 },
    { type: "end", outcome: "victory", t: 5800 },
  ]);
  expect(at(0)?.phase).toBe("intro");
  expect(at(2399)?.detail).toBe("1/3");
  expect(at(2400)?.text).toBe("Next hit burns");
  expect(at(4399)?.phase).toBe("warning");
  expect(at(4400)?.text).toBe("Burning knell");
  expect(at(5400)?.text).toBe("Ward absorbed");
  expect(at(5500)?.text).toBe("Curse lifted");
  expect(at(5800)).toBeNull();
  expect(cues).toEqual(["bronze", "knell", "hush", "bellFall"]);
  expect(at(3550, { ...log })?.text).toBe("Next hit burns");
  expect(cues).toHaveLength(4);
});

it("changes the King's rhythm and resolves a double threshold at one timestamp", () => {
  const { at, cues } = playLog({ name: "Ashen King", kingForms: { exposedBp: 11000 } }, [
    { type: "status", status: "king_haste", t: 4100 },
    { type: "status_end", status: "king_haste", t: 4100 },
    { type: "status", status: "king_exposed", t: 4100 },
    { type: "death", actor: "e0", t: 4240 },
  ]);
  expect(at(0)?.text).toBe("Ashen King");
  expect(at(4099)).toBeNull();
  expect(at(4100)).toMatchObject({ phase: "exposed", detail: "King takes +10% damage" });
  expect(at(4240)).toBeNull();
  expect(cues).toEqual(["rush", "crack", "kingFall"]);
});

it("shows heat from HP damage, hides a cancelled eruption and sounds only a confirmed blast", () => {
  const { at, cues, log } = playLog({ name: "Caldera Drake", maxHp100: 20000, drakeEruption: { thresholdBp: 5000 } }, [
    { type: "hit", tgt: "e0", hp: 15000, t: 3600 },
    { type: "status", status: "drake_eruption", t: 4600, until: 6600 },
    { type: "status_end", status: "drake_eruption", t: 6600, reason: "eruption" },
    { type: "hit", via: "drake_eruption", eff: 1040, t: 6600 },
  ]);
  expect(at(3600)).toMatchObject({ phase: "heat", progress: 50 });
  expect(at(4599)?.progress).toBe(50);
  expect(at(4600)?.detail).toBe("2.0s");
  expect(at(6550)?.phase).toBe("casting");
  expect(at(6600)?.detail).toBe("−10.4 HP");
  expect(cues).toEqual(["rumble", "blast"]);
  const cancelled = { ...log, events: [...log.events!.slice(0, 2),
    { type: "status_end" as const, status: "drake_eruption", t: 6600, reason: "boss_down" }] };
  expect(at(6500, cancelled)?.phase).toBe("casting");
  expect(at(6600, cancelled)).toBeNull();
  expect(cues).toEqual(["rumble", "blast"]);
});
