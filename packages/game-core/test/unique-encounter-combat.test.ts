import { describe, expect, it } from "vitest";
import {
  ArraySink, Prng, advanceAdventure, buildEncounter, canUseItem, combineRuleEffects, createInstance, createProfile, currentBuild, deriveSeed, equippedInstances,
  executeRecord, parseSave, partySnapshot, prepareFight, replayFight, replayPartyFight, resolveActiveRuleIds, resolveHeroStats, runPartyDungeon, runSelfTest,
  selectedUniqueGear, serializeSave, simulateFight, startRun, uniqueEncounterContentValid, uniqueEncounterSeed, type FightInput,
} from "@emberbound/game-core";
import { adventureFightRecord } from "../src/adventure/record";
import { canDiscoverItem } from "../src/items/inventory";
import { content, newProfile, setLevel } from "./helpers";

const zones = content.snapshot.zones.filter(z => z.implemented && !z.hidden);
const shared = content.forFightVersion(content.snapshot.previousSharedUniqueCatalog!.contentVersion);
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
      const { id, lootPool } = shared.zone(zone.id).uniqueEncounter!;
      expect(lootPool).toHaveLength(6);
      expect(new Set(lootPool.map(id => content.item(id).rarity))).toEqual(new Set([
        ({ greenfields: "rare", darkwood: "epic", ashen_mountains: "legendary", wisp_fen: "legendary", cinder_spire: "mythic" } as Record<string, string>)[zone.id],
      ]));
      const counts = new Map(lootPool.map(id => [id, 0]));
      let previous: string | undefined, backToBack = false;
      for (let occurrence = 1; occurrence <= 8_192; occurrence++) {
        const id = selectedUniqueGear(lootPool, 73, occurrence);
        counts.set(id, counts.get(id)! + 1);
        if (previous === id) backToBack = true;
        previous = id;
      }
      expect(backToBack).toBe(true);
      for (const count of counts.values()) {
        expect(count / 8_192).toBeGreaterThan(0.15);
        expect(count / 8_192).toBeLessThan(0.19);
      }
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

  it.each(zones.flatMap(z => shared.zone(z.id).uniqueEncounter!.lootPool.slice(0, 4)))("triggers every equipped mechanic on %s", itemId => {
    const input = controlledFight(itemId, itemId === "bogglass_mantle" ? "monk" : "warrior");
    if (itemId === "bogglass_mantle") {
      input.startHp100 = null;
      input.enemies.forEach(e => { e.hitDamage100 = 1; });
    }
    if (itemId === "vesper_helm_encounter_mythic") input.enemies.forEach(e => { e.hitDamage100 = input.hero.maxHp100 * 3; });
    const { result } = play(input);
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

  it("triggers Field Rations and Pass the Flame on basic killing blows", () => {
    for (const [item, id, type] of [
      ["reapers_mask", "field_rations", "heal"], ["lamplighters_mitts", "pass_the_flame", "status"],
    ] as const) {
      const input = controlledFight(item);
      for (const enemy of input.enemies) enemy.maxHp100 = 10;
      const { result, events } = play(input);
      expect(result.counters.procs[id]).toBe(1);
      expect(events.some(e => e.type === type && (e.via === id || e.status === id))).toBe(true);
    }
  });

  it("requires high health for First Light and three own damage-over-time stacks for Threaded Hex", () => {
    const healthy = controlledFight("dawnseed_signet", "ranger");
    expect(play(healthy).result.counters.procs.first_light).toBeUndefined();
    healthy.startHp100 = null;
    for (const enemy of healthy.enemies) enemy.hitDamage100 = 1;
    expect(play(healthy).result.counters.procs.first_light).toBeGreaterThan(0);

    const threaded = controlledFight("loomstone_ring", "warrior");
    threaded.hero.mechanics = threaded.hero.mechanics.filter(m => m.kind !== "on_hit_dot");
    expect(play(threaded).result.counters.procs.threaded_hex).toBeUndefined();
    threaded.hero.mechanics = [...threaded.hero.mechanics,
      { kind: "on_hit_dot", id: "hex_test_stack", statusId: "hex_test_stack", chanceBp: 10_000, maxStacks: 3, tickMs: 1000, durationMs: 4000, potencyBp: 700 }];
    expect(play(threaded).result.counters.procs.threaded_hex).toBeGreaterThan(0);
  });

  it("cleanses the Bell Keeper's burn and delays strikes only on a critical basic hit", () => {
    const cleanse = controlledFight("cocoon_mitts");
    cleanse.enemies[0]!.behavior = { kind: "knell", every: 1, tickBp: 1800, ticks: 2, tickMs: 1000 };
    const { result, events } = play(cleanse);
    expect(result.counters.procs.shed_silk).toBeGreaterThan(0);
    expect(events.some(e => e.type === "status_end" && e.status === "death_knell")).toBe(true);
    const crown = controlledFight("dissonant_crown");
    const delays = play(crown).events.filter(e => e.type === "status" && e.status === "broken_cadence");
    spacing(delays.map(e => e.t), 7000);
    crown.hero.critBp = 0;
    expect(play(crown).result.counters.procs.broken_cadence).toBeUndefined();
  });

  it("uses health crossings once and limits weaponized ward to available ward and 60% of Attack", () => {
    for (const [piece, id] of [["tempered_carapace", "quenched_shell"], ["ferryglass_signet", "second_wick"]] as const) {
      const input = controlledFight(piece);
      input.startHp100 = Math.floor(input.hero.maxHp100 * 0.62);
      for (const enemy of input.enemies) enemy.hitDamage100 = Math.ceil(input.hero.maxHp100 * 0.15);
      expect(play(input).result.counters.procs[id]).toBe(1);
      input.startHp100 = Math.floor(input.hero.maxHp100 * 0.3);
      expect(play(input).result.counters.procs[id]).toBeUndefined();
    }
    for (const [piece, id] of [["crucible_band", "banked_heat"], ["belltower_cuirass", "shattered_bronze"]] as const) {
      const input = controlledFight(piece, "ranger");
      expect(play(input).result.counters.procs[id]).toBeUndefined();
      input.hero.mechanics = [...input.hero.mechanics,
        { kind: "ward", id: "test_ward", startBp: 1000, capBp: 1000, every: 5, potencyBp: 5000 }];
      for (const enemy of input.enemies) enemy.hitDamage100 = 1;
      const { result, events } = play(input);
      expect(result.counters.procs[id]).toBeGreaterThan(0);
      const spent = events.filter(e => e.type === "ward" && e.via === id);
      if (piece === "crucible_band") expect(spent).toHaveLength(0);
      else {
        expect(spent).toHaveLength(result.counters.procs[id]!);
        for (const event of spent) {
          expect(event.amt).toBeLessThan(0);
          expect(-event.amt!).toBeLessThanOrEqual(Math.round(input.hero.attack100 * 0.6));
          expect(event.ward).toBeGreaterThanOrEqual(0);
        }
      }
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

  it("regrows one binding every eight seconds and gives retargeting haste only after the opening enemy", () => {
    const guarded = controlledFight("sheafguard_vest");
    const unguarded: FightInput = { ...guarded, hero: { ...guarded.hero, mechanics: [], mechanicSources: [] } };
    const incoming = (input: FightInput) => play(input).events.filter(e => e.type === "hit" && e.tgt === "hero");
    const before = incoming(unguarded), after = incoming(guarded);
    const blocked = after.filter(e => Number(e.amt) < Number(before.find(b => b.t === e.t)?.amt));
    spacing(blocked.map(e => e.t), 8_000);
    expect(blocked[0]!.t).toBe(before[0]!.t);
    const input = controlledFight("gleaners_gloves");
    const group = play(input);
    expect(group.events.filter(e => e.status === "fresh_furrow" && e.type === "status")).toHaveLength(1);
    input.enemies.length = 1;
    expect(play(input).result.counters.procs.fresh_furrow).toBeUndefined();
  });

  it("ambushes each primary target once and never uses an ally's damaging status for silk healing", () => {
    const ambush = play(controlledFight("broodveil_coat"));
    expect(ambush.events.filter(e => e.via === "silken_ambush").map(e => e.tgt)).toEqual(["e0", "e1"]);
    const silk = controlledFight("spindlewalk_boots"), casts = play(silk).events.filter(e => e.via === "draw_silk");
    spacing(casts.map(e => e.t), 4_000);
    const monk = controlledFight("spindlewalk_boots", "monk");
    monk.companions = [silk.hero, controlledFight(undefined, "ranger").hero];
    monk.enemies.forEach(e => { e.maxHp100 *= 5; });
    const partyHeals = play(monk).events.filter(e => e.via === "draw_silk");
    expect(partyHeals.length).toBeGreaterThan(0);
    expect(partyHeals.every(e => e.tgt === "hero1")).toBe(true);
  });

  it("caps the brand at one and vents only when a basic hit wounds low health", () => {
    const brand = controlledFight("bellows_grips");
    const burns = play(brand).events.filter(e => e.type === "status" && e.status === "bellows_brand");
    spacing(burns.map(e => e.t), 3_000);
    expect(burns.every(e => e.stacks === 1 && Number(e.until) === e.t + 4_000)).toBe(true);
    brand.hero.critBp = 0;
    expect(play(brand).result.counters.procs.bellows_brand).toBeUndefined();
    const vent = controlledFight("cinderlid_helm");
    spacing(play(vent).events.filter(e => e.type === "status" && e.status === "cooling_vent").map(e => e.t), 6_000);
    vent.startHp100 = null;
    vent.enemies.forEach(e => { e.hitDamage100 = 1; });
    expect(play(vent).result.counters.procs.cooling_vent).toBeUndefined();
  });

  it("stores only excess healing, caps its contribution to the shared ward, and respects the number of living foes", () => {
    const bottle = controlledFight("bogglass_mantle", "monk");
    bottle.startHp100 = null;
    bottle.enemies.forEach(e => { e.hitDamage100 = 1; });
    const wards = play(bottle).events.filter(e => e.type === "ward" && e.via === "bottled_light");
    expect(wards.length).toBeGreaterThan(0);
    expect(wards.every(e => Number(e.ward) <= bottle.hero.maxHp100 * 0.04)).toBe(true);
    bottle.startHp100 = 5_000;
    expect(play(bottle).result.counters.procs.bottled_light).toBeUndefined();
    const ferry = controlledFight("fenferry_sandals");
    const firstHeal = () => Number(play(ferry).events.find(e => e.via === "ferry_lights")!.amt);
    expect(firstHeal()).toBe(Math.round(ferry.hero.attack100 * 0.36));
    ferry.enemies.length = 1;
    expect(firstHeal()).toBe(Math.round(ferry.hero.attack100 * 0.18));
  });

  it("caps the armor contribution to Iron Peal and spends Last Vesper only once above its health threshold", () => {
    const iron = controlledFight("belfry_greaves");
    const peal = () => Number(play(iron).events.find(e => e.via === "iron_peal")!.amt);
    iron.hero.armor = 0;
    const unarmored = peal();
    iron.hero.armor = 1_000;
    const capped = peal();
    iron.hero.armor = 50_000;
    expect(capped).toBeGreaterThan(unarmored);
    expect(peal()).toBe(capped);
    const helm = controlledFight("vesper_helm");
    helm.enemies.forEach(e => { e.hitDamage100 = helm.hero.maxHp100 * 3; });
    const lethal = play(helm);
    expect(lethal.result.counters.procs.last_vesper).toBe(1);
    expect(lethal.events.filter(e => e.type === "hit" && e.tgt === "hero").map(e => e.hp)).toEqual([100, 0]);
    helm.startHp100 = Math.floor(helm.hero.maxHp100 / 5);
    expect(play(helm).result.counters.procs.last_vesper).toBeUndefined();
  });
});

describe("zone enemy budgets, behaviors and replay", () => {
  it("reconstructs the Android 0.14.0 catalog and its original four-piece pools", () => {
    const old = content.forFightVersion(content.snapshot.previousPreparedUniquePools!.contentVersion);
    expect(old.hash).toBe("84077ad8a921d9b5069b9b13c98d32bc45498c060a47e670f4e0a58d978a7cf9");
    const offline = content.forFightVersion(content.snapshot.previousOfflineUniquePools!.contentVersion);
    expect(offline.hash).toBe("96221ec6363ef936c834b60ec2ca68a5d6c3020f21ddcd01e760d30178c60678");
    for (const zone of zones) {
      expect(old.zone(zone.id).uniqueEncounter!.lootPool).toEqual(offline.zone(zone.id).uniqueEncounter!.lootPool.slice(0, 4));
    }
  });
  it("settles a saved 0.17 encounter using its original two-piece draw and combat record", () => {
    const old = content.forFightVersion("emberbound-content/0.17.0-unique-encounters");
    expect(old.hash).toBe("208fac3f527ca91ad87569b129ba9c44220b2046ff09c5d51c58fbbc04c43da5");
    const oldFixture = runSelfTest(old, null, () => 0, ["unique-shuttlewidow-thread-and-glaze"]);
    expect(oldFixture[0]!.actual).toBe("89c6281d25dacef0fb1e815389358df609ffc27130be4954f720e9cd6a1d39d7");
    expect(old.snapshot.config.uniqueEncounters?.preparationMs).toBeUndefined();
    for (const z of zones) expect(old.zone(z.id).uniqueEncounter!.lootPool).toEqual(content.snapshot.previousPreparedUniquePools!.pools[z.id]!.slice(0, 2));
    const p = newProfile(93);
    p.contentVersion = old.snapshot.contentVersion;
    setLevel(p, 40);
    const zone = "greenfields", oldPool = old.zone(zone).uniqueEncounter!.lootPool, newPool = content.uniqueRewardPool(zone, "monk");
    const oldTiming = old.snapshot.config.uniqueEncounters!;
    let occurrence = 1;
    while (!new Prng(uniqueEncounterSeed(p.masterSeed, occurrence, "appearance")).rollBp(oldTiming.chanceBp) ||
      selectedUniqueGear(oldPool, p.masterSeed, occurrence) === selectedUniqueGear(newPool, p.masterSeed, occurrence)) occurrence++;
    const live = { contentTimeMs: 0, offline: false };
    const run = startRun(p, old, zone, "trail", 0);
    const ordinary = prepareFight(p, old, run, { ...live, recordEvents: false });
    p.uniqueEncounters = { rollIndex: occurrence - 1, eligibleMs: oldTiming.intervalMs - 1, active: null, lastResult: null };
    advanceAdventure(p, old, ordinary.summary.durationMs + 333, live);
    const attempt = p.uniqueEncounters.active!;
    expect(attempt.record.contentVersion).toBe(old.snapshot.contentVersion);
    expect(attempt.elapsedMs).toBe(333);
    const parsed = parseSave(serializeSave(p, 0));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(uniqueEncounterContentValid(parsed.profile, content)).toBe(true);
    const fight = executeRecord(old, attempt.record, { recordEvents: false });
    expect(fight.summary.outcome).toBe("victory");
    advanceAdventure(parsed.profile, content, fight.summary.durationMs - attempt.elapsedMs, live);
    expect(parsed.profile.uniqueEncounters!.lastResult?.reward).toEqual({
      baseId: selectedUniqueGear(oldPool, p.masterSeed, occurrence), instanceId: attempt.reservedInstanceId,
    });
  });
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
    const hpRolls = new Set<number>();
    for (const level of [1, 40]) for (const effects of [rules, modified]) for (const seed of [1, 2, 3]) {
      const members = buildEncounter(content, zoneId, boss.index, effects, level).enemies;
      const [enemy] = buildEncounter(content, zoneId, boss.index, effects, level, hunt.id, seed).enemies;
      const total = members.reduce((hp, e) => hp + e.maxHp100, 0);
      const strength = 15_000 + new Prng(deriveSeed(seed, "unique/strength")).nextInt(2_501);
      expect(enemy!.maxHp100).toBe(Math.round(total * strength / 10_000));
      hpRolls.add(strength);
      const before = members.map((_, i) => members.slice(0, i + 1).reduce((hp, e) => hp + e.maxHp100, 0));
      const dps = members.reduce((value, e, i) => value + Math.round(Math.round(e.hitDamage100 * e.attackRateMilli / 1000) * before[i]! / total), 0);
      expect(Math.abs(enemy!.hitDamage100 * enemy!.attackRateMilli / 1000 - dps * strength / 10_000)).toBeLessThan(1.5);
    }
    expect(hpRolls.size).toBe(3);
    const p = newProfile();
    // A unique replacement chooses its rules when the record is constructed.
    const record = adventureFightRecord(p, content, currentBuild(p), { zoneId, stageIndex: boss.index, uniqueId: hunt.id },
      null, resolveActiveRuleIds(content, zone, boss, 0), uniqueEncounterSeed(p.masterSeed, 1, "combat"), true);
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
