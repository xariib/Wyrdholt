import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Container, Graphics } from "pixi.js";
import { expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, createProfile, prepareSparringFight } from "@emberbound/game-core";
import type { CombatEvent } from "@emberbound/shared-types";
import { finisherGlyphs, isFinisher } from "../src/art/finisherGlyphs";
import { skillArt } from "../src/art/skillArt";
import { readReleases, type Release } from "../src/game/releaseSignals";
import type { CombatFrame } from "../src/game/session";
import { FinisherArt } from "../src/render/finisherArt";
import { placeLabels } from "../src/render/labelLayout";
import { PALETTE } from "../src/render/pixelArt";
import { combatSounds } from "../src/ui/components/AdventureAudio";
import { finisherCue, playFinisher } from "../src/ui/components/finisherSounds";
import { ReleaseCount } from "../src/ui/components/ReleaseCount";
import { buildSummary } from "../src/ui/gearModel";
import { effectNames } from "../src/ui/trainingModel";

vi.mock("../src/game/session", () => ({ session: {} }));
vi.mock("../src/render/pixelArt", async importOriginal => ({
  ...await importOriginal<typeof import("../src/render/pixelArt")>(),
  spriteCanvas: ({ rows }: { rows: string[] }) => ({ toDataURL: () => rows.join(" ") }),
}));

const id = "finisher_briar_volley";
const prime: CombatEvent = { type: "status", status: id, src: "hero", tgt: "hero", t: 100, until: 520 };
const release: CombatEvent = { ...prime, type: "status_end", reason: "release", t: 968 };
const shot: CombatEvent = { type: "hit", via: id, src: "hero", tgt: "e0", t: 968 };
const ready = { id, ready: true }, fired = { id, ready: false };
const frame = (fight: { events: CombatEvent[] } | null, elapsedMs: number) => ({ fight, elapsedMs }) as CombatFrame;

it("follows actual releases on haste, web delay, seek, cancellation, terminal frames and unloading", () => {
  const states: (Release | null)[] = [];
  const draw = readReleases(value => states.push(value));
  const fight = { events: [prime, release] };
  for (const ms of [0, 100, 530, 967]) draw(frame(fight, ms));
  expect(states).toEqual([ready]);
  for (const ms of [968, 1817, 1818, 201]) draw(frame(fight, ms));
  expect(states).toEqual([ready, fired, null, ready]);
  const fast = { events: [prime, { ...release, t: 340 }, { type: "end", t: 360 } as CombatEvent] };
  draw(frame(fast, 340));
  draw(frame(fast, 360));
  expect(states.slice(-2)).toEqual([fired, null]);
  for (const reason of ["timeout", "defeat", "victory"]) {
    const cancel = { ...release, reason };
    const log = { events: [prime, cancel] };
    draw(frame(log, 100));
    draw(frame(log, 968));
    expect(states.slice(-2)).toEqual([ready, null]);
    expect(finisherCue(cancel)).toBeUndefined();
  }
  draw(frame(fight, 120));
  draw(frame(null, 0));
  expect(states.slice(-2)).toEqual([ready, null]);
});

it("plays one cue per phase across multiple targets and skips history on resume", () => {
  const heard: string[] = [];
  const audio = combatSounds(cue => heard.push(cue));
  const fight = { events: [prime, release, shot, shot, { ...shot, tgt: "e1" }] };
  for (const ms of [0, 100, 500, 930, 968, 969]) audio.draw(frame(fight, ms));
  expect(heard).toEqual(["prime:" + id, "fire:" + id]);
  const resumed = combatSounds(cue => heard.push(cue));
  for (const ms of [0, 968, 970]) resumed.draw(frame(fight, ms));
  expect(heard).toHaveLength(2);
});

it("gives all 16 paths distinct 12px silhouettes, bounded attack sounds and identifiable choices", ({ onTestFinished }) => {
  // Some choices now resolve to painted Mastery art. Compare their actual
  // pixels in Node, just as the spriteCanvas stub above compares glyph rows.
  vi.stubGlobal("document", {
    createElement(tag: string) {
      expect(tag).toBe("canvas");
      const pixels = Array<string>(24 * 24).fill(".");
      const ctx = {
        fillStyle: "",
        fillRect(x: number, y: number, w: number, h: number) {
          for (let row = Math.max(y, 0); row < Math.min(y + h, 24); row++) {
            for (let col = Math.max(x, 0); col < Math.min(x + w, 24); col++) {
              pixels[row * 24 + col] = this.fillStyle;
            }
          }
        },
      };
      return { getContext: () => ctx, toDataURL: () => pixels.join(" ") };
    },
  });
  onTestFinished(() => { vi.unstubAllGlobals(); });
  const silhouettes = new Set(), buildUp = new Set(), contact = new Set(), choices = new Set();
  for (const tree of CONTENT.talentTrees!) for (const { nodes, hunt } of tree.branches) {
    const final = nodes.at(-1)!;
    const status = final.mechanic!.id;
    if (!isFinisher(status)) throw Error(status);
    const glyph = finisherGlyphs[status];
    expect(skillArt(final.id)).toBe(glyph);
    expect(glyph.split(" ")).toHaveLength(12);
    for (const row of glyph.split(" ")) {
      expect(row).toHaveLength(12);
      expect([...row].every(pixel => pixel === "." || PALETTE[pixel])).toBe(true);
    }
    silhouettes.add(glyph.replace(/[^. ]/g, "#"));
    const fork = nodes[3]!;
    expect(skillArt(fork.id)).not.toBe(skillArt(fork.alternative!.id));
    expect(skillArt(hunt![0]!.id)).not.toBe(skillArt(hunt![1]!.id));
    for (const node of [fork, fork.alternative!, nodes[8]!, ...hunt!]) {
      expect(skillArt(node.id)).not.toBe(skillArt("unknown"));
      choices.add(node.id);
    }
    for (const [e, set] of [[prime, buildUp], [release, contact]] as const) {
      const pulses: unknown[] = [];
      playFinisher(finisherCue({ ...e, status })!, (...pulse) => {
        const [hz, to, duration, volume, delay = 0] = pulse;
        expect(Math.min(hz, to)).toBeGreaterThan(30);
        expect(Math.max(hz, to)).toBeLessThanOrEqual(2600);
        expect(volume).toBeLessThanOrEqual(.05);
        expect(duration + delay).toBeLessThan(.6);
        pulses.push(pulse);
      });
      expect(pulses.length).toBeGreaterThan(0);
      expect(pulses.length).toBeLessThanOrEqual(3);
      set.add(JSON.stringify(pulses));
    }
  }
  expect([silhouettes.size, buildUp.size, contact.size, choices.size]).toEqual([16, 16, 16, 80]);
  expect(skillArt("mage_path1_hunt2")).toBe(skillArt("mage_mirror_bolt"));
  expect(skillArt("mage_path2_hunt1")).toBe(skillArt("monk_mending_palm"));
  expect(skillArt("ranger_path0_hunt2")).toBe(skillArt("mage_arcane_ward"));
  expect(skillArt("mage_wildfire")).not.toBe(skillArt("finisher_wildfire"));
});

it("keeps the two Wildfire effects distinct in the build summary and Training Grounds", () => {
  const content = new ContentIndex(CONTENT);
  const profile = createProfile(content, {
    name: "Ember", activeClassId: "mage", alternateClassId: "ranger", masterSeed: 42, nowWallMs: 0,
  });
  profile.character.level = 40;
  profile.character.xp = content.levelTotals[39]!;
  profile.character.masteryXp.mage = content.masteryTotals(content.classDef("mage").masteryTrackId)[19]!;
  const path = content.talentTrees.get("mage")!.branches.find(b => b.name === "Cinderweaving")!;
  const talentIds = path.nodes.map(node => node.id);
  expect(applyCommand(profile, content, { type: "setTalents", classId: "mage", talentIds }, { contentTimeMs: 0 }).ok).toBe(true);
  const effects = buildSummary(profile, content).classEffects;
  expect(effects.find(e => e.id === "mage_wildfire")).toMatchObject({ name: "Wildfire", description: expect.stringContaining("Every 3 attacks") });
  expect(effects.find(e => e.id === talentIds.at(-1))).toMatchObject({ name: "Wildfire · Finisher", description: path.nodes.at(-1)!.description });
  const fight = prepareSparringFight(profile, content, { zoneId: "greenfields", stageIndex: 0 });
  const names = effectNames(content, fight.record);
  expect(names.get("wildfire")).toBe("Wildfire");
  expect(names.get("finisher_wildfire")).toBe("Wildfire · Finisher");
});

it("counts real finisher releases separately from the Mage's Mastery Wildfire", () => {
  const mastery = { id: "wildfire", count: 237 };
  const path = { id: "finisher_wildfire", count: 123 };
  const summary = (effects: typeof path[]) => renderToStaticMarkup(createElement(ReleaseCount, { effects, trials: 100 }));
  expect(summary([mastery])).toBe("");
  expect(summary([mastery, path])).toContain('aria-label="Wildfire released 123 times in 100 fights"');
  expect(summary([mastery, path])).toContain("×123");
});

it("groups echoes by target, holds reduced motion still and clears stale impact art", () => {
  const ink = { clear: vi.fn(), rect() { return this; }, fill() { return this; } };
  const art = new FinisherArt(ink as unknown as Graphics, actor => [actor === "hero" ? 20 : 80, 100]);
  art.event(prime, 0, true);
  art.draw(0, true);
  art.draw(700, true);
  expect(ink.clear).toHaveBeenCalledOnce();
  expect(art.snapshot().windup).toEqual([{ src: "hero", id }]);
  for (const event of [release, shot, shot, { ...shot, tgt: "e1" }]) art.event(event, 968);
  art.draw(968, true);
  art.draw(1260, true);
  expect(ink.clear).toHaveBeenCalledTimes(2);
  expect(art.snapshot()).toEqual({ windup: [], impact: [{ src: "hero", id, targets: { e0: 2, e1: 1 } }] });
  art.draw(1388, false);
  expect(art.ink.visible).toBe(false);
  art.settle();
  for (const event of [prime, release, shot]) art.event(event, 1600, true);
  art.draw(1600, false);
  expect(art.ink.visible).toBe(false);
});

it("packs simultaneous hits within a cropped 320px scene, retaining the newest critical", () => {
  const labels = Array.from({ length: 40 }, (_, i) => {
    const x = [29, 76, 99, 122][i % 4]!;
    const node = {
      x, y: 95 + i % 8, visible: true, children: [{ x: (2 + i % 7) * 4 }],
      position: { set(left: number, top: number) { node.x = left; node.y = top; } },
      scale: { x: 1 + i % 2, set(size: number) { this.x = size; } },
    };
    return { actor: { baseX: x }, node: node as unknown as Container };
  });
  placeLabels(labels, 160, 65);
  expect(labels.at(-1)!.node.visible).toBe(true);
  const boxes: {x: number; y: number; right: number; bottom: number}[] = [];
  for (const { node } of labels.filter(f => f.node.visible)) {
    const { x, y, scale } = node;
    const right = x + (node.children[0]!.x + 5) * scale.x, bottom = y + 7 * scale.x;
    expect(x >= 0 && right <= 160 && y >= 65 && bottom <= 102).toBe(true);
    expect(boxes.every(b => x > b.right || right < b.x || y > b.bottom || bottom < b.y)).toBe(true);
    boxes.push({ x, y, right, bottom });
  }
  expect(boxes.length).toBeGreaterThan(1);
});
