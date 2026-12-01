import { describe, expect, it } from "vitest";
import {
  ArraySink, buildEncounter, canUseItem, combineRuleEffects, createInstance, createProfile, currentBuild, equippedInstances,
  executeRecord, partySnapshot, prepareFight, replayFight, replayPartyFight, resolveHeroStats, runPartyDungeon, simulateFight, type FightInput,
} from "@emberbound/game-core";
import { canDiscoverItem } from "../src/items/inventory";
import { content, newProfile, setLevel } from "./helpers";

const zones = content.snapshot.zones.filter(z => z.implemented && !z.hidden);
const rules = combineRuleEffects(content, []);
const classes = ["mage", "monk", "warrior", "ranger"];

function controlledFight(itemId?: string, classId = "warrior"): FightInput {
  const p = newProfile(93, classId, classId === "mage" ? "monk" : "mage");
  setLevel(p, 20);
  if (itemId) {
    const item = content.item(itemId);
    p.equipment[item.slot] = createInstance(p, item.id, { isNew: true }).id;
  }
  const build = currentBuild(p);
  const hero = resolveHeroStats(content, build, equippedInstances(p, build));
  // Control the cadence and incoming damage so all limits can be exercised in one fight.
  hero.critBp = 10_000;
  hero.attackRateMilli = 2_000;
  const enemies = buildEncounter(content, "greenfields", 19, rules).enemies.map(e => ({
    ...e, maxHp100: hero.attack100 * 35, attackRateMilli: 1_000, hitDamage100: 740,
  }));
  return { seed: 11, hero, enemies, effects: rules, startHp100: Math.floor(hero.maxHp100 * 0.45),
    config: { ...content.snapshot.config, damageVarianceBp: 0, maxFightMs: 16_000 } };
}
function play(input: FightInput) {
  const sink = new ArraySink();
  return { result: simulateFight(input, sink), events: sink.events };
}
function spacing(times: number[], minimum: number) {
  expect(times.length).toBeGreaterThan(1);
  for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(minimum);
}

describe("exclusive gear in automatic combat", () => {
  it("uses a disjoint, wearable pool for every zone and keeps it out of ordinary loot and Forge outputs", () => {
    const all = zones.flatMap(zone => {
      const { id, lootPool } = zone.uniqueEncounter!;
      expect(lootPool.length).toBeGreaterThan(1);
      for (const piece of lootPool) {
        expect(content.item(piece)).toMatchObject({ uniqueEncounterId: id, minEncounterLevel: zone.stages.at(-1)!.level });
        for (const cls of classes) {
          expect(canUseItem(content.item(piece), cls)).toBe(true);
          expect(canDiscoverItem(content.item(piece), cls, 40)).toBe(false);
        }
      }
      return lootPool;
    });
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(zones.map(z => z.uniqueEncounter!.behavior.kind)).size).toBe(zones.length);
  });

  it.each(zones.flatMap(z => z.uniqueEncounter!.lootPool))("triggers every equipped mechanic on %s", itemId => {
    const { result } = play(controlledFight(itemId));
    for (const m of content.item(itemId).effect!.mechanics) expect(result.counters.procs[m.id], m.id).toBeGreaterThan(0);
  });

  it("limits both heals and triggers Marsh Balm only for critical basic hits", () => {
    for (const [item, id, cooldown] of [["fallowstep_boots", "second_harvest", 5_000], ["reedlight_crown", "marsh_balm", 4_000]] as const) {
      const input = controlledFight(item);
      const events = play(input).events.filter(e => e.type === "heal" && e.via === id);
      spacing(events.map(e => e.t), cooldown);
      expect(events.every(e => Number(e.hp) <= input.hero.maxHp100)).toBe(true);
      if (item === "fallowstep_boots") {
        input.startHp100 = null;
        input.enemies.forEach(e => { e.hitDamage100 = 1; });
      } else input.hero.critBp = 0;
      expect(play(input).result.counters.procs[id]).toBeUndefined();
    }
  });

  it("uses separate thread and bleed lines, consumes the third thread, and never retransmits the fork", () => {
    const cloth = play(controlledFight("shuttlegrips"));
    const threads = cloth.events.filter(e => e.type === "status" && e.status === "shuttle_thread");
    expect(Math.max(...threads.map(e => Number(e.stacks)))).toBe(3);
    expect(cloth.events.filter(e => e.type === "status_end" && e.status === "shuttle_thread")).toHaveLength(cloth.result.counters.procs.snap_thread!);
    expect(cloth.events.some(e => e.type === "tick" && e.status === "bleed")).toBe(true);
    const fork = controlledFight("tine_band");
    expect(play(fork).events.find(e => e.type === "hit" && e.via === "forked_tines")?.tgt).toBe("e1");
    fork.enemies.length = 1;
    expect(play(fork).result.counters.procs.forked_tines).toBeUndefined();
    const barb = play(controlledFight("silkshroud_hood"));
    spacing(barb.events.filter(e => e.via === "silk_barb").map(e => e.t), 5_000);
    expect(barb.events.some((event, i) => event.via === "silk_barb" && barb.events[i + 1]?.status === "bleed")).toBe(true);
  });

  it("refills broken glaze only, gates embers on haste and gates Ghostlight on damaging statuses", () => {
    const input = controlledFight("kilnplate");
    const wards = play(input).events.filter(e => e.type === "ward");
    expect(wards.every(e => Number(e.ward) <= Number(e.cap))).toBe(true);
    input.enemies.forEach(e => { e.hitDamage100 = 1; });
    input.config = { ...input.config, maxFightMs: 2_000 };
    expect(play(input).events.filter(e => e.type === "ward").map(e => e.via)).toEqual(["start"]);
    const fire = play(controlledFight("coalwalk_treads")).events;
    let activeUntil = 0;
    for (const event of fire) {
      if (event.type === "status" && event.status === "coalwalk") activeUntil = Number(event.until);
      if (event.via === "flying_coal") expect(event.t).toBeLessThan(activeUntil);
    }
    expect(play(controlledFight("wickglass_loop", "monk")).result.counters.procs.ghostlight).toBeUndefined();
  });

  it("delays enemy attacks without stunlocking, and only tolls against weakened targets", () => {
    const input = controlledFight("clapper_band");
    const { events } = play(input);
    spacing(events.filter(e => e.type === "status" && e.status === "stolen_beat").map(e => e.t), 6_000);
    const attacks = events.filter(e => e.type === "attack" && e.src === "e0").map(e => e.t);
    expect(attacks.some((t, i) => i > 0 && t - attacks[i - 1]! === 1_500)).toBe(true);
    const toll = controlledFight("tollkeepers_gauntlets");
    toll.enemies.forEach(e => { e.maxHp100 *= 100; });
    expect(play(toll).result.counters.procs.last_toll).toBeUndefined();
  });
});

describe("zone enemy budgets, behaviors and replay", () => {
  it("keeps the previous progression catalog hash and never attaches a unique fight to an archived record", () => {
    const old = content.forFightVersion("emberbound-content/0.16.0-progression");
    expect(old.hash).toBe("73db29e99f23d665ea34d77f6b00c2a529f018c0b8978d0e3816c6a66e79dd05");
    expect(old.zone("greenfields").uniqueEncounter).toBeUndefined();
    const member = (name: string) => partySnapshot(old, name, 1, createProfile(old, {
      name, activeClassId: "monk", alternateClassId: "mage", masterSeed: 11, nowWallMs: 0,
    }));
    const oldFight = runPartyDungeon(old, "briar_vault", [member("First"), member("Second"), member("Third")], 11).fights[0]!;
    expect(replayPartyFight(content, oldFight.record).hash).toBe(oldFight.hash);
  });

  it.each(zones.map(z => z.id))("derives %s from its actual zone boss, including level pressure and rules", zoneId => {
    const zone = content.zone(zoneId), boss = zone.stages.at(-1)!, hunt = zone.uniqueEncounter!;
    const modified = combineRuleEffects(content, ["test_enemy_hp_150", "test_enemy_soft"]);
    for (const level of [1, 40]) for (const effects of [rules, modified]) {
      const members = buildEncounter(content, zoneId, boss.index, effects, level).enemies;
      const [enemy] = buildEncounter(content, zoneId, boss.index, effects, level, hunt.id).enemies;
      const total = members.reduce((hp, e) => hp + e.maxHp100, 0);
      expect(enemy!.maxHp100).toBe(Math.round(total * hunt.hpBp / 10_000));
      const before = members.map((_, i) => members.slice(0, i + 1).reduce((hp, e) => hp + e.maxHp100, 0));
      const dps = members.reduce((value, e, i) => value + Math.round(Math.round(e.hitDamage100 * e.attackRateMilli / 1000) * before[i]! / total), 0);
      expect(Math.abs(enemy!.hitDamage100 * enemy!.attackRateMilli / 1000 - dps * hunt.damageBp / 10_000)).toBeLessThan(1.5);
    }
    const p = newProfile();
    const { record } = prepareFight(p, content, { zoneId, stageIndex: boss.index, runIndex: 1, hp100: null }, { contentTimeMs: 0, recordEvents: false });
    record.encounter.uniqueId = hunt.id;
    const live = executeRecord(content, record, { recordEvents: true });
    const replay = replayFight(content, JSON.parse(JSON.stringify(record)));
    expect(replay.summary).toEqual(live.summary);
    expect(replay.events).toEqual(live.events);
    expect(() => replayFight(content, { ...record, encounter: { ...record.encounter, stageIndex: 0 } })).toThrow();
  });

  it("charges, webs, closes its shell, rekindles once or burns the hero according to its identity", () => {
    const keys = ["harvest_charge", "widow_web", "kiln_shell", "rekindle", "death_knell"];
    for (const [i, zone] of zones.entries()) {
      const setup = controlledFight();
      const hunt = zone.uniqueEncounter!;
      setup.enemies = [{ ...setup.enemies[0]!, behavior: hunt.behavior }];
      const { events, result } = play(setup);
      expect(result.counters.procs[keys[i]!], hunt.id).toBeGreaterThan(0);
      if (hunt.behavior.kind === "rekindle") expect(events.filter(e => e.type === "heal" && e.tgt === "e0")).toHaveLength(1);
      if (hunt.behavior.kind === "knell") expect(events.some(e => e.type === "tick" && e.tgt === "hero")).toBe(true);
      if (hunt.behavior.kind === "charge") {
        const charge = events.find(e => e.via === "harvest_charge")!;
        expect(events.find(e => e.status === "gathering_charge")?.until).toBe(charge.t);
      }
      if (hunt.behavior.kind === "shell") {
        const simple = { ...setup, enemies: [{ ...setup.enemies[0]!, behavior: undefined }] };
        expect(Number(events.find(e => e.via === "basic")?.amt)).toBeLessThan(Number(play(simple).events.find(e => e.via === "basic")?.amt));
      }
      if (hunt.behavior.kind === "web") {
        const simple = { ...setup, enemies: [{ ...setup.enemies[0]!, behavior: undefined }] };
        const webTime = events.find(e => e.status === "widow_web")!.t;
        const nextAttack = (stream: typeof events) => stream.find(e => e.type === "attack" && e.src === "hero" && e.t > webTime)!.t;
        expect(nextAttack(events) - nextAttack(play(simple).events)).toBe(hunt.behavior.delayMs);
      }
    }
  });

  it("gives escape precedence over fatal damage exactly at the deadline", () => {
    const input = controlledFight();
    input.enemies = [{ ...input.enemies[0]!, maxHp100: 1 }];
    input.escapeAtMs = input.config.heroFirstAttackMs;
    const escape = play(input);
    expect(escape.result).toMatchObject({ outcome: "timeout", enemies: [{ alive: true }] });
    expect(escape.events.filter(e => e.type === "hit")).toHaveLength(0);
    input.escapeAtMs++;
    expect(play(input).result.outcome).toBe("victory");
  });

  it("counts each knell tick and ward absorption exactly once toward incoming combat pressure", () => {
    const input = controlledFight("kilnplate", "mage");
    input.enemies = [{ ...input.enemies[0]!, behavior: content.zone("cinder_spire").uniqueEncounter!.behavior }];
    const { result, events } = play(input);
    const hits = events.filter(e => (e.type === "tick" || e.type === "hit") && e.tgt === "hero");
    expect(hits.filter(e => e.status === "death_knell").length).toBeGreaterThan(0);
    expect(result.counters.absorbed100).toBeGreaterThan(0);
    expect(hits.reduce((sum, e) => sum + Number(e.eff), 0)).toBe(result.counters.damageTaken100);
    expect(hits.reduce((sum, e) => sum + Number(e.abs ?? 0), 0)).toBe(result.counters.absorbed100);
  });
});
