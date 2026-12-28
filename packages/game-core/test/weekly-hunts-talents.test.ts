import { describe, expect, it } from "vitest";
import { FORGE_V1 } from "@emberbound/game-content";
import {
  startRun, prepareFight, buildEncounter, combineRuleEffects, NULL_SINK, simulateFight, activeBossAttempt, applyCommand, bossProgress, cloneProfile, createInstance, currentBuild, fuse, riftWindowAt, dailyHuntsAt,
  chosenTalentPath, plannedTalentIds, talentPoints, upgradeClassGearIfSafe, parseSave, prepareBossFight, replayFight, resolveHeroStats, rollLoot, serializeSave, simulateOffline,
} from "@emberbound/game-core";
import { content, newProfile, run, setLevel, setMastery } from "./helpers";

const lastSecond = Date.UTC(2026, 10, 23, 23, 59, 59);
const nextDay = Date.UTC(2026, 10, 24);
const bramble = "hunt_brambleback";
const start = (profile: ReturnType<typeof newProfile>, at: number, bossId = bramble) =>
  applyCommand(profile, content, { type: "startBoss", tier: 1, autoPush: false, bossId }, { contentTimeMs: at });

function reload(profile: ReturnType<typeof newProfile>) {
  const parsed = parseSave(serializeSave(profile, lastSecond));
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.profile;
}

describe("daily Hunts", () => {
  it("reserves the final allocatable item ID for an active Hunt reward", () => {
    const p = newProfile(888, "warrior", "ranger");
    p.adventure.zones.greenfields!.cleared = true;
    setLevel(p, 25);
    setMastery(p, "warrior", 12);
    p.gold = 500;
    const instanceIds = Array.from({ length: 5 }, () => createInstance(p, "wayfarer_blade", { isNew: false }).id);
    p.inventory.nextInstanceId = Number.MAX_SAFE_INTEGER - 1;
    expect(start(p, lastSecond).ok).toBe(true);
    const before = cloneProfile(p);
    expect(fuse(p, content, FORGE_V1, { transactionId: 1, configVersion: FORGE_V1.version,
      slot: "weapon", rarity: "common", instanceIds }).ok).toBe(false);
    expect(p).toEqual(before);
    const fight = prepareBossFight(content, activeBossAttempt(p)!, false)!;
    simulateOffline(p, content, fight.summary.durationMs, lastSecond);
    expect(bossProgress(reload(p), bramble)?.lastResult?.huntRewardId).toBe(Number.MAX_SAFE_INTEGER - 1);
  });
  it("unlocks by region and pays one exclusive drop at the entry day's reset boundary", () => {
    const p = newProfile(888, "warrior", "ranger");
    expect(riftWindowAt(lastSecond).endsAtMs).toBe(nextDay);
    expect(riftWindowAt(nextDay).index).toBe(riftWindowAt(lastSecond).index + 1);
    expect(start(p, lastSecond).ok).toBe(false);
    p.adventure.zones.greenfields!.cleared = true;
    setLevel(p, 25);
    setMastery(p, "warrior", 12);
    expect(start(p, lastSecond).ok).toBe(true);
    expect(start(p, lastSecond, "hunt_gloamweaver").ok).toBe(false);
    const saved = reload(p);
    const offline = cloneProfile(saved);
    const attempt = activeBossAttempt(saved)!;
    const fight = prepareBossFight(content, attempt, false)!;
    const { durationMs, outcome } = fight.summary;
    expect(outcome).toBe("victory");
    expect(run(saved, { type: "setActiveClass", classId: "ranger" })).toMatchObject({ ok: true, queued: true });
    expect(applyCommand(saved, content, { type: "advance", ms: durationMs }, { contentTimeMs: nextDay }).ok).toBe(true);
    const summary = simulateOffline(offline, content, durationMs, nextDay);
    const reward = content.hunts.get(bramble)!;
    expect(saved.character.xp - p.character.xp).toBe(reward.xp);
    expect(saved.character.masteryXp.warrior! - p.character.masteryXp.warrior!).toBe(reward.mastery);
    expect(saved.character.masteryXp.ranger).toBe(0);
    expect(saved.gold - p.gold).toBe(reward.gold);
    expect(saved.inventory.instances.map(i => i.baseId)).toEqual([reward.rewards.warrior]);
    expect(offline.inventory.instances.map(i => i.baseId)).toEqual([reward.rewards.warrior]);
    expect(summary).toMatchObject({ itemsFound: 1, notableInstanceIds: [offline.inventory.instances[0]!.id] });
    expect(saved.character.activeClassId).toBe("ranger");
    expect(saved.character.huntTalentClasses).toEqual(["warrior"]);
    expect(offline.character.huntTalentClasses).toEqual(["warrior"]);
    expect(bossProgress(reload(saved), bramble)?.huntCompletedDay).toBe(riftWindowAt(lastSecond).index);
    expect(start(saved, lastSecond).ok).toBe(false);
    expect(start(saved, nextDay).ok).toBe(false);
    const alternate = dailyHuntsAt(content, nextDay).find(h => !h.rift && h.boss.unlockZoneId === "greenfields")!;
    expect(alternate.rewards.warrior).not.toBe(reward.rewards.warrior);
    expect(start(saved, nextDay + 86_400_000).ok).toBe(true);
    expect(bossProgress(reload(saved), bramble)?.attemptCount).toBe(2);
    expect(activeBossAttempt(saved)?.record.seed).not.toBe(attempt.record.seed);
  });

  it("lets a loss be retried and never drops Hunt gear from ordinary encounters", () => {
    const profile = newProfile(1);
    profile.adventure.zones.greenfields!.cleared = true;
    expect(start(profile, lastSecond).ok).toBe(true);
    const fight = prepareBossFight(content, activeBossAttempt(profile)!, false)!;
    expect(fight.summary.outcome).not.toBe("victory");
    expect(applyCommand(profile, content, { type: "advance", ms: fight.summary.durationMs }, { contentTimeMs: nextDay }).ok).toBe(true);
    expect(profile.inventory.instances).toHaveLength(0);
    expect(profile.gold).toBe(0);
    expect(start(reload(profile), lastSecond).ok).toBe(true);
    for (let seed = 1; seed <= 768; seed++) {
      const drop = rollLoot(profile, content, "ashen_cache", 20, seed, { source: "test" });
      expect(drop).toBeTruthy();
      expect(content.item(drop!.baseId).huntId).toBeUndefined();
    }
  });
});

describe("class skill trees", () => {
  it.each(["warrior", "monk", "mage", "ranger"])("enforces %s branch order, point budgets, and replay stats", classId => {
    const profile = newProfile(112, classId, classId === "mage" ? "monk" : "mage");
    const nodes = content.talentTrees.get(classId)!.branches[0]!.nodes.slice(0, 4);
    const spend = (...ids: string[]) => run(profile, { type: "setTalents", classId, talentIds: ids });
    expect(spend(nodes[0]!.id).ok).toBe(false);
    setMastery(profile, classId, 20);
    expect(spend(nodes[0]!.id).ok).toBe(false);
    setLevel(profile, 4);
    expect(spend(nodes[0]!.id, nodes[1]!.id).ok).toBe(false);
    setLevel(profile, 5);
    expect(spend(nodes[0]!.id, nodes[1]!.id).ok).toBe(true);
    expect(spend().ok).toBe(true);
    setLevel(profile, 30);
    setMastery(profile, classId, 1);
    expect(spend(nodes[1]!.id).ok).toBe(false);
    expect(spend(nodes[0]!.id, nodes[0]!.id).ok).toBe(false);
    expect(spend(nodes[0]!.id, "fake_skill").ok).toBe(false);
    const before = currentBuild(profile);
    expect(spend(...nodes.map(node => node.id)).ok).toBe(true);
    const loaded = reload(profile);
    const after = currentBuild(loaded);
    const baseStats = resolveHeroStats(content, before, new Map());
    const talented = resolveHeroStats(content, after, new Map());
    expect(after.talentIds).toEqual(nodes.map(node => node.id).sort());
    expect(talented.mechanics.map(mechanic => mechanic.id)).toContain(nodes[3]!.mechanic!.id);
    expect(talented.display).not.toEqual(baseStats.display);
    expect(spend().ok).toBe(true);
    expect(currentBuild(reload(profile)).talentIds).toBeUndefined();
  });

  it.each(["warrior", "monk", "mage", "ranger"])("fires the original %s paths in automatic combat", classId => {
    const archive = content.forFightVersion("emberbound-content/0.27.0-elder-root");
    const p = newProfile(137, classId, classId === "mage" ? "monk" : "mage");
    p.contentVersion = archive.snapshot.contentVersion;
    setLevel(p, 30);
    const effects = combineRuleEffects(archive, []);
    // Durable targets keep both pack skills and stack consumers observable.
    const enemies = buildEncounter(archive, "greenfields", 4, effects).enemies;
    const pack = [0, 1, 2].map(i => ({ ...enemies[0]!, id: `target_${i}`, maxHp100: 1_000_000, hitDamage100: 150 }));
    for (const { nodes, legacy } of archive.talentTrees.get(classId)!.branches.slice(0,2)) {
      expect(applyCommand(p, archive, { type: "setTalents", classId, talentIds: [] }, { contentTimeMs: 0 }).ok).toBe(true);
      expect(applyCommand(p, archive, { type: "setTalents", classId, talentIds: nodes.slice(0, 10).map(node => node.id) }, { contentTimeMs: 0 }).ok).toBe(true);
      const hero = resolveHeroStats(archive, currentBuild(p), new Map());
      const { counters } = simulateFight({ seed: 137, startHp100: Math.floor(hero.maxHp100 / 2), hero, effects,
        enemies: pack, config: archive.snapshot.config }, NULL_SINK);
      for (const { mechanic } of nodes.filter(n=>legacy!.includes(n.id))) {
        if (!mechanic) continue;
        if (mechanic.kind === "ward" && mechanic.startBp) expect(counters.absorbed100).toBeGreaterThan(0);
        else if (mechanic.kind !== "armor_pierce") expect(counters.procs[mechanic.id], mechanic.id).toBeGreaterThan(0);
      }
    }
  });

  it.each(["warrior", "monk", "mage", "ranger"])("locks the chosen %s path until a full reset and trains independent stats", classId => {
    let p = newProfile(41, classId, classId === "mage" ? "monk" : "mage");
    const tree = content.talentTrees.get(classId)!;
    const [first, second] = tree.branches.map(path => path.nodes[0]!.id) as [string, string];
    const [health1, health2] = tree.statTracks![0]!.ranks.map(rank => rank.id) as [string, string, string];
    const spend = (...talentIds: string[]) => run(p, { type: "setTalents", classId, talentIds });
    setLevel(p, 8);
    expect(spend(health2).ok).toBe(false);
    expect(spend(health1).ok).toBe(true);
    expect(chosenTalentPath(tree, plannedTalentIds(p, tree))).toBeUndefined();
    expect(spend(first, second, health1).ok).toBe(false);
    expect(spend(second, health1, health2).ok).toBe(true);
    p = reload(p);
    const before = cloneProfile(p);
    expect(spend(first, health1).ok).toBe(false);
    expect(spend(health1, health2).ok).toBe(false);
    expect(spend(first, second).ok).toBe(false);
    expect(spend(second, `${p.character.alternateClassId}_stat_health_1`).ok).toBe(false);
    expect(p).toEqual(before);
    expect(spend(second, health1, health2, tree.statTracks![0]!.ranks[2]!.id).ok).toBe(true);
    expect(chosenTalentPath(tree, plannedTalentIds(p, tree))).toBe(tree.branches[1]);
    expect(spend().ok).toBe(true);
    expect(plannedTalentIds(reload(p), tree)).toEqual([]);
    expect(spend(first).ok).toBe(true);
  });

  it.each(["warrior", "monk", "mage", "ranger"])("applies all shared and exclusive %s ranks to its own combat build", classId => {
    const p = newProfile(42, classId, classId === "mage" ? "monk" : "mage");
    setLevel(p, 30);
    setMastery(p, classId, 20);
    const base = resolveHeroStats(content, currentBuild(p), new Map());
    const alternate = p.character.alternateClassId;
    const tracks = content.talentTrees.get(classId)!.statTracks!;
    expect(tracks.map(track => track.group)).toEqual(["basic", "basic", "basic", "class", "class"]);
    for (const track of tracks) {
      const ids = track.ranks.map(node => node.id);
      expect(run(p, { type: "setTalents", classId, talentIds: ids }).ok).toBe(true);
      const trained = resolveHeroStats(content, currentBuild(reload(p)), new Map());
      const { stats, techniqueBonus } = track.ranks[0]!;
      if (stats) {
        expect(trained.maxHp100 - base.maxHp100).toBe((stats.hp ?? 0) * 100 * ids.length);
        expect(trained.attack100 - base.attack100).toBe((stats.attack ?? 0) * 100 * ids.length);
        expect(trained.armor - base.armor).toBe((stats.armor ?? 0) * ids.length);
      } else {
        const { mechanicId, field, amount } = techniqueBonus!;
        const original = base.mechanics.find(m => m.id === mechanicId) as Partial<Record<typeof field, number>>;
        expect(trained.mechanics.find(m => m.id === mechanicId)).toMatchObject({ [field]: original[field]! + ids.length * amount });
      }
      expect(run(p, { type: "setTalents", classId: alternate, talentIds: ids }).ok).toBe(false);
    }
    const trainedIds = currentBuild(p).talentIds;
    expect(run(p, { type: "setActiveClass", classId: alternate }).ok).toBe(true);
    expect(currentBuild(p).talentIds).toBeUndefined();
    expect(run(p, { type: "setActiveClass", classId }).ok).toBe(true);
    expect(currentBuild(reload(p)).talentIds).toEqual(trainedIds);
  });

  it("awards level points to both classes and keeps their choices separate across switches", () => {
    expect(Array.from({ length: 30 }, (_, i) => talentPoints(i + 1) - talentPoints(i)).flatMap((gain, i) => gain ? [i + 1] : []))
      .toEqual([2,5,8,11,14,17,20,23,26,29]);
    const p = newProfile(42, "monk", "mage");
    setLevel(p, 2);
    const spend = (classId: string, id: string) => run(p, { type: "setTalents", classId, talentIds: [id] });
    expect(spend("mage", "monk_gale_step").ok).toBe(false);
    expect(spend("ranger", "ranger_adder_bite").ok).toBe(false);
    expect(spend("monk", "monk_gale_step").ok).toBe(true);
    expect(spend("mage", "mage_mirror_veil").ok).toBe(true);
    expect(currentBuild(p).talentIds).toEqual(["monk_gale_step"]);
    run(p, { type: "setActiveClass", classId: "mage" });
    expect(currentBuild(reload(p)).talentIds).toEqual(["mage_mirror_veil"]);
    expect(resolveHeroStats(content, currentBuild(p), new Map()).mechanics.map(m => m.id))
      .toEqual(expect.arrayContaining(["talent_mirror_veil"]));
  });

  it("resumes an Adventure fight with its released build before applying the queued new path", () => {
    const p = newProfile(55, "mage", "warrior");
    const legacy = content.forFightVersion("emberbound-content/0.10.0-hunts-and-talents");
    p.contentVersion = legacy.snapshot.contentVersion;
    p.schema = 7;
    setLevel(p, 12);
    setMastery(p, "mage", 9);
    p.character.talents = { mage: ["mage_hot_coals", "mage_living_ember"] };
    const runState = startRun(p, legacy, "greenfields", "trail", 0);
    const context = { contentTimeMs: 0, recordEvents: true };
    const original = prepareFight(p, legacy, runState, context);
    applyCommand(p, legacy, { type: "advance", ms: 1 }, context);
    const saved = reload(p);
    const resumed = prepareFight(saved, content, saved.adventure.run!, context);
    expect(resumed.events).toEqual(original.events);
    expect(resumed.record).toEqual(original.record);
    expect(run(saved, { type: "setTalents", classId: "mage", talentIds: ["mage_mirror_veil"] })).toMatchObject({ ok: true, queued: true });
    simulateOffline(saved, content, original.summary.durationMs - 1, 0);
    expect(saved.contentVersion).toBe(content.snapshot.contentVersion);
    expect(currentBuild(reload(saved)).talentIds).toEqual(["mage_mirror_veil"]);
  });

  it("finishes a released Mastery-build Hunt with the old skills, then refunds both old trees", () => {
    const legacy = content.forFightVersion("emberbound-content/0.10.0-hunts-and-talents");
    expect(legacy.hash).toBe("e54e43701dcf2ca8db7f33a17b542afc6d1aa11f0ba7f6ab7b2346909a7d8c2a");
    const p = newProfile(713, "warrior", "mage");
    p.contentVersion = legacy.snapshot.contentVersion;
    p.schema = 7;
    setLevel(p, 25);
    setMastery(p, "warrior", 12);
    p.character.talents = { warrior: ["warrior_honed_edge"], mage: ["mage_hot_coals"] };
    p.adventure.zones.greenfields!.cleared = true;
    expect(applyCommand(p, legacy, { type: "startBoss", tier: 1, autoPush: false, bossId: bramble }, { contentTimeMs: lastSecond }).ok).toBe(true);
    const record = activeBossAttempt(p)!.record;
    const original = replayFight(legacy, record);
    expect(replayFight(content, record).hash).toBe(original.hash);
    const saved = reload(p);
    upgradeClassGearIfSafe(saved, content);
    expect(saved.contentVersion).toBe(legacy.snapshot.contentVersion);
    expect(run(saved, { type: "setTalents", classId: "mage", talentIds: ["mage_cinder_spark"] })).toMatchObject({ ok: true, queued: true });
    simulateOffline(saved, content, original.summary.durationMs, lastSecond);
    expect(saved.contentVersion).toBe(content.snapshot.contentVersion);
    expect(saved.character.talents).toEqual({ mage: ["mage_cinder_spark"] });
    expect(reload(saved).character.huntTalentClasses).toEqual(["warrior"]);
  });

  it("saves a respec during combat and applies it only after settlement", () => {
    const profile = newProfile(112, "warrior", "mage");
    profile.adventure.zones.greenfields!.cleared = true;
    setLevel(profile, 25);
    setMastery(profile, "warrior", 9);
    const spend = (p: typeof profile, ...talentIds: string[]) => run(p, { type: "setTalents", classId: "warrior", talentIds });
    expect(spend(profile, "warrior_notch").ok).toBe(true);
    expect(start(profile, lastSecond).ok).toBe(true);
    expect(spend(profile, "warrior_riposte").ok).toBe(false);
    expect(spend(profile)).toEqual({ ok: true, queued: true });
    const saved = reload(profile);
    const ids = ["warrior_riposte", "warrior_stat_health_1"];
    expect(spend(saved, ...ids)).toEqual({ ok: true, queued: true });
    expect(run(saved, { type: "cancelPending" }).ok).toBe(true);
    expect(spend(saved, "warrior_notch").ok).toBe(false);
    const attempt = activeBossAttempt(saved)!;
    expect(attempt.record.build.talentIds).toEqual(["warrior_notch"]);
    expect(currentBuild(saved).talentIds).toEqual(["warrior_notch"]);
    const fight = prepareBossFight(content, attempt, false)!;
    applyCommand(saved, content, { type: "advance", ms: fight.summary.durationMs }, { contentTimeMs: nextDay });
    expect(currentBuild(reload(saved)).talentIds).toEqual(ids);
  });

  it.each(["emberbound-content/0.11.0-level-skills", "emberbound-content/0.14.0-rift-hunts"])(
    "settles a mixed-path %s fight intact, refunds its points and preserves the other class", version => {
      const prior = content.forFightVersion(version);
      if (version.includes("0.14.")) expect(prior.hash).toBe("07744208af8d50ef79b9ae435ee853233feedea56d33a52fe44838f552a822dd");
      const p = newProfile(41, "warrior", "mage");
      p.contentVersion = version;
      setLevel(p, 23);
      p.schema = 7;
      p.character.huntTalentClasses = ["warrior"];
      const mixed = ["warrior_notch", "warrior_riposte"];
      p.character.talents = { warrior: mixed, mage: ["mage_mirror_veil"] };
      const state = startRun(p, prior, "greenfields", "trail", 0);
      const options = { contentTimeMs: 0, recordEvents: true };
      const fight = prepareFight(p, prior, state, options);
      expect(fight.hero.mechanics.map(m => m.id)).toEqual(expect.arrayContaining(["talent_notch", "talent_riposte"]));
      applyCommand(p, prior, { type: "advance", ms: 1 }, options);
      const saved = reload(p);
      upgradeClassGearIfSafe(saved, content);
      expect(replayFight(content, fight.record).events).toEqual(fight.events);
      expect(prepareFight(saved, content, saved.adventure.run!, options).record).toEqual(fight.record);
      const tree = content.talentTrees.get("warrior")!;
      expect(plannedTalentIds(saved, tree)).toEqual([]);
      const respec = cloneProfile(saved);
      expect(run(respec, { type: "setTalents", classId: "warrior", talentIds: ["warrior_riposte", "warrior_stat_health_1"] }))
        .toEqual({ ok: true, queued: true });
      simulateOffline(respec, content, fight.summary.durationMs - 1, 0);
      expect(currentBuild(reload(respec)).talentIds).toEqual(["warrior_riposte", "warrior_stat_health_1"]);
      simulateOffline(saved, content, fight.summary.durationMs - 1, 0);
      expect(saved.contentVersion).toBe(content.snapshot.contentVersion);
      expect(saved.character.talents).toEqual({ mage: ["mage_mirror_veil"] });
      expect(saved.character.huntTalentClasses).toEqual(["warrior"]);
      const next = prepareFight(saved, content, saved.adventure.run!, options);
      expect(() => replayFight(content, { ...next.record, build: { ...next.record.build, talentIds: mixed } })).toThrow("Invalid talent selection");
    });

  it("honors the refund of an old queued mixed tree over a previously active single path", () => {
    const p = newProfile(43, "warrior", "mage");
    const prior = content.forFightVersion("emberbound-content/0.14.0-rift-hunts");
    p.contentVersion = prior.snapshot.contentVersion;
    p.schema = 7;
    setLevel(p, 8);
    p.character.talents = { warrior: ["warrior_riposte"] };
    const runState = startRun(p, prior, "greenfields", "trail", 0);
    const fight = prepareFight(p, prior, runState, { contentTimeMs: 0, recordEvents: false });
    p.pending = { talents: { warrior: ["warrior_notch", "warrior_riposte"] } };
    simulateOffline(p, content, fight.summary.durationMs, 0);
    expect(currentBuild(reload(p)).talentIds).toBeUndefined();
  });

  it("earns one permanent skill point per class and pins it in the next fight", () => {
    const profile = newProfile(713, "warrior", "mage");
    profile.adventure.zones.greenfields!.cleared = true;
    setLevel(profile, 40);
    setMastery(profile, "warrior", 12);
    function fullBuild(classId: string) {
      const tree = content.talentTrees.get(classId)!;
      return [...tree.branches[0]!.nodes, tree.branches[0]!.hunt![0]!, ...tree.statTracks![0]!.ranks].map(node => node.id);
    }
    const ids = fullBuild("warrior");
    const spend = (p: typeof profile) => run(p, { type: "setTalents", classId: "warrior", talentIds: ids });
    function win(p: typeof profile, at: number) {
      const attempt = activeBossAttempt(p)!;
      const fight = prepareBossFight(content, attempt, false)!;
      expect(fight.summary.outcome).toBe("victory");
      applyCommand(p, content, { type: "advance", ms: fight.summary.durationMs }, { contentTimeMs: at });
    }
    expect(spend(profile).ok).toBe(false);
    expect(start(profile, lastSecond).ok).toBe(true);
    expect(activeBossAttempt(profile)!.record.build.huntTalentPoint).toBeUndefined();
    const restored = reload(profile);
    win(restored, lastSecond);
    expect(spend(restored).ok).toBe(true);
    expect(currentBuild(reload(restored))).toMatchObject({ talentIds: [...ids].sort(), huntTalentPoint: true });
    expect(start(restored, nextDay, "hunt_mossfang").ok).toBe(true);
    const second = reload(restored);
    const record = activeBossAttempt(second)!.record;
    expect(record.build.huntTalentPoint).toBe(true);
    const { huntTalentPoint: _point, ...withoutPoint } = record.build;
    expect(() => replayFight(content, { ...record, build: withoutPoint })).toThrow("Invalid talent selection");
    win(second, nextDay);
    expect(second.character.huntTalentClasses).toEqual(["warrior"]);
    setMastery(second, "mage", 12);
    const mageIds = fullBuild("mage");
    expect(run(second, { type: "setTalents", classId: "mage", talentIds: mageIds }).ok).toBe(false);
  });
});
