import type { CombatRecord, FightRecord, SlotId } from "@emberbound/shared-types";
import { advanceAdventure, prepareFight, startRun, zoneProgress } from "../adventure/run";
import { createBossFightRecord } from "../boss/attempt";
import { prepareBossFight } from "../boss/ladder";
import { applyCommand } from "../commands/commands";
import type { ContentIndex } from "../content";
import { prepareSparringFight } from "../encounter/sparring";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { canUseItem, createInstance } from "../items/inventory";
import { simulateOffline } from "../offline/offline";
import { createProfile } from "../profile/create";
import type { Profile, RunState } from "../profile/types";
import { replayFight } from "../replay/replay";
import { partySnapshot, runPartyDungeon } from "../replay/party";
import { resolveActiveRuleIds } from "../rules/modifiers";
import { encodeProfile } from "../save/codec";

/**
 * Deterministic self-test cases. The same list runs in:
 * - Node (vitest + parity runner),
 * - Bun (JavaScriptCore engine),
 * - a real WebKit browser (WebKitGTK via WebDriver),
 * - the in-app Determinism self-test screen (Android WebView, iOS, browsers).
 * Every case returns a SHA-256 over its complete authoritative output.
 */

export interface SelfTestCase {
  id: string;
  description: string;
  run(content: ContentIndex): CaseOutput;
}

export interface CaseOutput {
  hash: string;
  /** Short human-readable facts for reports. */
  detail: string;
}

export interface SelfTestResult {
  id: string;
  description: string;
  expected: string | null;
  actual: string;
  pass: boolean;
  detail: string;
  ms: number;
  error?: string;
}

export interface GoldenFile {
  rulesVersion: string;
  contentVersion: string;
  contentHash: string;
  generatedBy: string;
  cases: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function baseProfile(content: ContentIndex, seed: number, active: string, alternate: string): Profile {
  return createProfile(content, {
    name: "Fixture",
    activeClassId: active,
    alternateClassId: alternate,
    masterSeed: seed,
    nowWallMs: 0,
  });
}

function setLevel(content: ContentIndex, profile: Profile, level: number): void {
  profile.character.xp = content.levelTotals[level - 1] ?? 0;
  profile.character.level = level;
}

function setMastery(content: ContentIndex, profile: Profile, classId: string, rank: number): void {
  const track = content.classDef(classId).masteryTrackId;
  profile.character.masteryXp[classId] = content.masteryTotals(track)[rank - 1] ?? 0;
}

function equipNew(content: ContentIndex, profile: Profile, baseIds: readonly string[]): void {
  for (const baseId of baseIds) {
    const template = content.item(baseId);
    const item = content.item(template.classVariants?.[profile.character.activeClassId] ?? baseId);
    const instance = createInstance(profile, item.id, { isNew: false });
    profile.equipment[item.slot as SlotId] = instance.id;
  }
}

function fightRecordFor(
  content: ContentIndex,
  profile: Profile,
  zoneId: string,
  stageIndex: number,
  hp100: number | null,
  runIndex: number,
): FightRecord {
  const run: RunState = {
    zoneId,
    mode: "push",
    runIndex,
    stageIndex,
    hp100,
    phase: "fight",
    elapsedMs: 0,
    restMs: 0,
    runElapsedMs: 0,
    bestAtStart: 0,
    totals: { xp: 0, gold: 0, mastery: 0, items: 0 },
  };
  return prepareFight(profile, content, run, { contentTimeMs: 0, recordEvents: false }).record;
}

function replayCase(content: ContentIndex, record: CombatRecord): CaseOutput {
  const r = replayFight(content, record);
  const s = r.summary;
  return {
    hash: r.hash,
    detail: `${s.outcome} in ${s.durationMs}ms, ${r.events.length} events, hero ${s.hero.hp100}/${s.hero.maxHp100}, draws ${s.rngDraws}`,
  };
}

function profileHash(profile: Profile, extra: unknown): string {
  return sha256Hex(canonicalJson({ profile: encodeProfile(profile), extra }));
}

// ---------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------

export const SELF_TEST_CASES: readonly SelfTestCase[] = [
  {
    id: "fight-adventure-channel-mana",
    description: "Channel Mana between attacks in a Darkwood elite fight and replay its haste window",
    run(content) {
      const p = baseProfile(content, 17, "mage", "monk");
      setLevel(content, p, 16);
      setMastery(content, p, "mage", 7);
      equipNew(content, p, ["apprentice_staff", "linen_hood", "trail_tunic"]);
      const stage = startRun(p, content, "darkwood", "push", 0);
      stage.stageIndex = 9;
      const options = { contentTimeMs: 0, recordEvents: true, offline: false };
      advanceAdventure(p, content, 2215, options);
      const result = applyCommand(p, content, { type: "channelMana", runIndex: stage.runIndex, stageIndex: stage.stageIndex }, options);
      if (!result.ok) throw new Error(result.error);
      return replayCase(content, prepareFight(p, content, stage, options).record);
    },
  },
  {
    id: "fight-glassfire-ward",
    description: "Glassfire Staff and Robe in an Ashen pack, with ward-gated bolts and Scattered Sparks",
    run(content) {
      const p = baseProfile(content, 3921, "mage", "monk");
      setLevel(content, p, 12);
      equipNew(content, p, ["glassfire_staff", "glassfire_robe", "glassfire_loop"]);
      return replayCase(content, fightRecordFor(content, p, "ashen_mountains", 9, null, 2));
    },
  },
  {
    id: "unique-hart-offline-victory",
    description: "Discover and defeat the Harvest Hart during a ten-minute absence with Banked Heat and a ward",
    run(content) {
      const p = baseProfile(content, 9_014, "monk", "mage");
      setLevel(content, p, 20);
      setMastery(content, p, "monk", 12);
      equipNew(content, p, ["thunder_palm_wraps", "kilnplate", "crucible_band", "fenferry_sandals", "vesper_helm"]);
      startRun(p, content, "greenfields", "trail", 0);
      const cfg = content.snapshot.config.uniqueEncounters!;
      p.uniqueEncounters = { rollIndex: 45, eligibleMs: cfg.intervalMs - 1, active: null, lastResult: null };
      const summary = simulateOffline(p, content, 600_000, 600_000);
      const result = summary.uniqueResults?.[0];
      if (result?.outcome !== "victory" || !result.reward || p.uniqueEncounters.preparation) throw new Error("Offline fight did not finish");
      return { hash: profileHash(p, summary), detail: "Offline discovery, combat and locked gear delivery completed" };
    },
  },
  {
    id: "unique-hart-sudden-arrival",
    description: "Meet the Harvest Hart at a stage boundary and settle the reserved single drop",
    run(content) {
      const live = { offline: false, contentTimeMs: 0 };
      const p = baseProfile(content, 9_014, "monk", "mage");
      setLevel(content, p, 20);
      setMastery(content, p, "monk", 12);
      equipNew(content, p, ["thunder_palm_wraps", "bogglass_mantle", "fenferry_sandals", "vesper_helm", "bellows_grips"]);
      const run = startRun(p, content, "greenfields", "trail", 0);
      const cfg = content.snapshot.config.uniqueEncounters!;
      // This seed's 46th appearance roll wins. Credit its last millisecond in normal combat.
      p.uniqueEncounters = { rollIndex: 45, eligibleMs: cfg.intervalMs - 1, active: null, lastResult: null };
      const ordinary = prepareFight(p, content, run, { ...live, recordEvents: false });
      advanceAdventure(p, content, ordinary.summary.durationMs, live);
      const attempt = p.uniqueEncounters.active;
      if (!attempt || attempt.elapsedMs !== 0 || p.uniqueEncounters.preparation) throw new Error("Encounter did not start at the stage boundary");
      const fight = replayFight(content, attempt.record);
      advanceAdventure(p, content, fight.summary.durationMs, live);
      const reward = p.uniqueEncounters.lastResult?.reward;
      if (reward?.baseId !== attempt.rewardBaseId || reward?.instanceId !== attempt.reservedInstanceId) throw new Error("Lost promised gear");
      return { hash: profileHash(p, { fightHash: fight.hash, occurrenceId: attempt.occurrenceId }), detail: "Started immediately and defeated the Harvest Hart" };
    },
  },
  {
    id: "unique-shuttlewidow-thread-and-glaze",
    description: "Shuttlewidow delays a Warrior wearing Shuttlegrips and Kilnplate",
    run(content) {
      const p = baseProfile(content, 9_013, "warrior", "mage");
      setLevel(content, p, 20);
      setMastery(content, p, "warrior", 15);
      equipNew(content, p, ["bloodletter", "shuttlegrips", "kilnplate", "wickglass_loop"]);
      const zone = content.zone("darkwood");
      const record = fightRecordFor(content, p, zone.id, zone.stages.findIndex(stage => stage.role === "boss"), null, 24);
      record.encounter.uniqueId = zone.uniqueEncounter!.id;
      return replayCase(content, record);
    },
  },
  {
    id: "rift-rotation-and-art",
    description: "Earn both Rift drops, learn Stillwater Breath and replay the equipped art against Ironroot",
    run(content) {
      const p = baseProfile(content, 34, "monk", "mage");
      setLevel(content, p, 12);
      setMastery(content, p, "monk", 10);
      equipNew(content, p, ["tempo_thunder_palm_wraps", "crown_of_thorns", "cinderweave", "venom_grips", "pilgrims_pace", "moonlit_loop"]);
      zoneProgress(p, "greenfields").bestStage = 6;
      const glasswingAt = content.hunts.get("hunt_rift_glasswing")?.dailySlot === undefined ? 1_795_651_200_000 : 1_795_478_400_000;
      for (const [bossId, at] of [["hunt_rift_ironroot", 1_795_392_000_000], ["hunt_rift_glasswing", glasswingAt]] as const) {
        const entry = applyCommand(p, content, { type: "startBoss", bossId, tier: 1, autoPush: false }, { contentTimeMs: at });
        if (!entry.ok) throw new Error(entry.error);
        const fight = prepareBossFight(content, p.longTerm!.ladders[bossId]!.active!, false)!;
        simulateOffline(p, content, fight.summary.durationMs, at);
      }
      const selection = applyCommand(p, content, { type: "attuneRiftArt", artId: "monk_rift_breath", rank: 1 }, { contentTimeMs: glasswingAt });
      if (!selection.ok) throw new Error(selection.error);
      const practice = prepareSparringFight(p, content, { bossId: "hunt_rift_ironroot", tier: 1 });
      return { hash: profileHash(p, { practice: replayCase(content, practice.record).hash }), detail: "Two Rift victories and a rank-one art" };
    },
  },
  {
    id: "sparring-ashen-pack",
    description: "Rehearse a three-enemy Ashen stage in Endurance conditions using the equipped build",
    run(content) {
      const p = baseProfile(content, 7_146, "ranger", "monk");
      setLevel(content, p, 28);
      setMastery(content, p, "ranger", 20);
      equipNew(content, p, ["tempo_venomstring", "cinderweave", "venom_grips"]);
      Object.assign(zoneProgress(p, "ashen_mountains"), { unlocked: true, bestStage: 9 });
      const fight = prepareSparringFight(p, content, { zoneId: "ashen_mountains", stageIndex: 8 }, "sparring_endurance");
      return replayCase(content, fight.record);
    },
  },
  {
    id: "hunt-warrior-red-blade",
    description: "A Warrior Hunt with Red Blade, trained Bleed damage and specialist Epic gear settles offline",
    run(content) {
      const p = baseProfile(content, 901, "warrior", "mage");
      const at = 1_795_392_000_000;
      setLevel(content, p, 18);
      setMastery(content, p, "warrior", 12);
      zoneProgress(p, "greenfields").cleared = true;
      equipNew(content, p, ["precision_iron_vow", "tempo_venom_grips_warrior", "bulwark_ironbark_mantle_warrior"]);
      const chosen = applyCommand(p, content, { type: "setTalents", classId: "warrior",
        talentIds: ["warrior_notch", "warrior_path0_2", "warrior_sword_grip", "warrior_path0_4", "warrior_open_wound", "warrior_stat_bleed_damage_1"] }, { contentTimeMs: at });
      if (!chosen.ok) throw new Error(chosen.error);
      const started = applyCommand(p, content, { type: "startBoss", bossId: "hunt_brambleback", tier: 1, autoPush: false }, { contentTimeMs: at });
      if (!started.ok) throw new Error(started.error);
      const record = p.longTerm!.ladders.hunt_brambleback!.active!.record;
      const replay = replayFight(content, record);
      const summary = simulateOffline(p, content, replay.summary.durationMs, at);
      return { hash: profileHash(p, { replay: replay.hash, summary }), detail: `${replay.summary.outcome}, ${summary.itemsFound} drop, ${summary.mastery} mastery XP` };
    },
  },
  {
    id: "fight-c5-season-tier-1",
    description: "Mage M20 against the Hollow Frost season rule",
    run(content) {
      const p = baseProfile(content, 5_001, "mage", "monk");
      setLevel(content, p, 25);
      setMastery(content, p, "mage", 20);
      equipNew(content, p, ["stormcaller", "crown_of_thorns", "cinderweave", "venom_grips", "pilgrims_pace", "moonlit_loop"]);
      return replayCase(content, createBossFightRecord(p, content, { bossId: "season_hollow_frost", tier: 1, attemptIndex: 1 }));
    },
  },
  {
    id: "fight-c7-briar-vault-party",
    description: "Warrior, Mage and Ranger with separate party builds and status lines",
    run(content) {
      const member = (classId: string, seed: number) => {
        const p = baseProfile(content, seed, classId, "monk");
        setLevel(content, p, 12);
        setMastery(content, p, classId, 15);
        equipNew(content, p, ["venom_grips"]);
        return partySnapshot(content, classId, 7, p);
      };
      const dungeon = runPartyDungeon(content, "briar_vault", [member("warrior", 1), member("mage", 2), member("ranger", 3)], 7_001);
      return { hash: sha256Hex(canonicalJson(dungeon.fights.map(fight => fight.hash))), detail: `${dungeon.fights.length} waves, ${dungeon.won ? "victory" : "failed"}` };
    },
  },
  {
    id: "fight-c4-ashen-king-tier-1",
    description: "Mage M14, level 19, Darkwood gear, Ashen King tier 1",
    run(content) {
      const p = baseProfile(content, 4_001, "mage", "monk");
      setLevel(content, p, 19);
      setMastery(content, p, "mage", 14);
      equipNew(content, p, ["stormcaller", "crown_of_thorns", "cinderweave", "venom_grips", "pilgrims_pace", "moonlit_loop"]);
      return replayCase(content, createBossFightRecord(p, content, { bossId: "ashen_king", tier: 1, attemptIndex: 1 }));
    },
  },
  {
    id: "c4-ashen-crown-offline",
    description: "Finish Ashen King tier 1 offline, then replay a Farm fight with the Ashen Crown",
    run(content) {
      const p = baseProfile(content, 4_105, "warrior", "ranger");
      setLevel(content, p, 30);
      setMastery(content, p, "warrior", 20);
      equipNew(content, p, content.snapshot.items.filter(item => !item.uniqueEncounterId && item.rarity === "legendary" && canUseItem(item, "warrior")).map(item => item.id));
      Object.assign(zoneProgress(p, "ashen_mountains"), { unlocked: true, cleared: true, bestStage: 10, completions: 1 });
      const start = applyCommand(p, content, { type: "startBoss", tier: 1, autoPush: true }, { contentTimeMs: 0 });
      const active = p.ashenKing?.active;
      if (!start.ok || !active) throw new Error("Ashen King attempt did not start");
      const fight = prepareBossFight(content, active, false);
      if (!fight) throw new Error("Ashen King attempt did not replay");
      const summary = simulateOffline(p, content, fight.summary.durationMs + 500, 0);
      const farm = p.adventure.run;
      if (!farm || p.ashenKing?.highestClearedTier !== 1 || p.ashenKing.active) throw new Error("Tier 1 did not settle into Farm");
      const replay = replayCase(content, prepareFight(p, content, farm, { contentTimeMs: 0, recordEvents: false }).record);
      return { hash: profileHash(p, { summary, farmHash: replay.hash }), detail: replay.detail };
    },
  },
  ...["monk", "mage", "warrior", "ranger"].flatMap((classId) =>
    ["epic", "legendary"].map((rarity): SelfTestCase => ({
      id: `fight-c3-${classId}-${rarity}`,
      description: `C3 ${classId} M15, level 18, full ${rarity} gear, Ashen Boss, carried HP`,
      run(content) {
        const p = baseProfile(content, 6_006, classId, classId === "monk" ? "mage" : "monk");
        setLevel(content, p, 18);
        setMastery(content, p, classId, 15);
        equipNew(content, p, content.snapshot.items.filter(item => !item.uniqueEncounterId && item.rarity === rarity && canUseItem(item, classId)).map(item => item.id));
        return replayCase(content, fightRecordFor(content, p, "ashen_mountains", 9, 18_000, 6));
      },
    })),
  ),
  {
    id: "fight-c3-ranger-three-poison-owners",
    description: "Ranger M20 with Venomstring and Venom Grips: three independent Poison owners",
    run(content) {
      const p = baseProfile(content, 6_007, "ranger", "mage");
      setLevel(content, p, 18);
      setMastery(content, p, "ranger", 20);
      equipNew(content, p, ["venomstring", "venom_grips", "ghostwalk", "oath_of_embers"]);
      return replayCase(content, fightRecordFor(content, p, "ashen_mountains", 9, null, 7));
    },
  },
  {
    id: "fight-monk-m1-l1-stage1",
    description: "Monk M1, level 1, starter gear, Greenfields stage 1 (1 enemy)",
    run(content) {
      const p = baseProfile(content, 101, "monk", "mage");
      return replayCase(content, fightRecordFor(content, p, "greenfields", 0, null, 1));
    },
  },
  {
    id: "fight-monk-m20-l7-elite",
    description: "Monk M20 (Flow, combos), level 7, Rare weapon + Flowing Wraps, stage 5 Elite",
    run(content) {
      const p = baseProfile(content, 202, "monk", "mage");
      setLevel(content, p, 7);
      setMastery(content, p, "monk", 20);
      equipNew(content, p, [content.snapshot.starterWeapons ? "iron_palm_wraps" : "bloodletter", "flowing_wraps", "seers_circlet"]);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 4, null, 3));
    },
  },
  {
    id: "fight-monk-m15-venom-three",
    description: "Monk M15, level 6, Venom Grips poison, stage 7 (3 enemies)",
    run(content) {
      const p = baseProfile(content, 303, "monk", "mage");
      setLevel(content, p, 6);
      setMastery(content, p, "monk", 15);
      equipNew(content, p, ["venom_grips", content.snapshot.starterWeapons ? "reedweave_wraps" : "briar_edge"]);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 6, 9_000, 7));
    },
  },
  {
    id: "fight-mage-m20-l6-three",
    description: "Mage M20 (Spellstorm, 2 Burn stacks), level 6, Ember Seal + Stormcaller, stage 9 (3 enemies)",
    run(content) {
      const p = baseProfile(content, 404, "mage", "monk");
      setLevel(content, p, 6);
      setMastery(content, p, "mage", 20);
      equipNew(content, p, ["ember_seal", "stormcaller", "ironbark_mantle"]);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 8, null, 11));
    },
  },
  {
    id: "fight-mage-m1-l2-boss",
    description: "Mage M1, level 2, starter gear vs the Greenfields boss group (close fight)",
    run(content) {
      const p = baseProfile(content, 505, "mage", "monk");
      setLevel(content, p, 2);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 9, null, 2));
    },
  },
  {
    id: "fight-monk-m5-low-hp",
    description: "Monk M5, level 3, entering stage 8 with 5 HP (HP carry-over input)",
    run(content) {
      const p = baseProfile(content, 606, "monk", "mage");
      setLevel(content, p, 3);
      setMastery(content, p, "monk", 5);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 7, 500, 5));
    },
  },
  {
    id: "fight-rule-hook-hardy",
    description: "Monk M10 in the test zone with the test-only rule enemy HP +50% (rules hook)",
    run(content) {
      const p = baseProfile(content, 707, "monk", "mage");
      setLevel(content, p, 5);
      setMastery(content, p, "monk", 10);
      const record = fightRecordFor(content, p, "test_grounds", 5, null, 4);
      if (!record.activeRuleIds.includes("test_enemy_hp_150")) throw new Error("rule hook not applied");
      return replayCase(content, record);
    },
  },
  {
    id: "fight-timeout",
    description: "Monk M1 vs boss with test rules Iron Hide + Soft Hits (expected 120s timeout)",
    run(content) {
      const p = baseProfile(content, 808, "monk", "mage");
      // Keep this a timeout case after empty starts; archived starter catalogs
      // retain their original fixture and golden hashes.
      if (Object.keys(p.equipment).length === 0) setLevel(content, p, 3);
      const record = fightRecordFor(content, p, "greenfields", 9, null, 9);
      record.activeRuleIds = ["test_enemy_tough", "test_enemy_soft"];
      return replayCase(content, record);
    },
  },
  {
    id: "fight-time-window-rule",
    description: "Mage M15 with a time-windowed DoT rule resolved inside its window",
    run(content) {
      const p = baseProfile(content, 909, "mage", "monk");
      setLevel(content, p, 4);
      setMastery(content, p, "mage", 15);
      const zone = content.zone("greenfields");
      const stage = zone.stages[3]!;
      const inside = resolveActiveRuleIds(content, zone, stage, 1_500_000, ["test_windowed_embers"]);
      const outside = resolveActiveRuleIds(content, zone, stage, 2_000_000, ["test_windowed_embers"]);
      if (inside.length !== 1 || outside.length !== 0) throw new Error("time window resolution failed");
      const record = fightRecordFor(content, p, "greenfields", 3, null, 6);
      record.activeRuleIds = inside;
      return replayCase(content, record);
    },
  },
  // --- C2 preparation: Warrior and Ranger --------------------------------------
  {
    id: "fight-warrior-m10-l8-elite",
    description: "Warrior M10 (Bleed, Retaliation, Execute), level 8, starter gear, Greenfields Elite (1 enemy)",
    run(content) {
      const p = baseProfile(content, 1_001, "warrior", "ranger");
      setLevel(content, p, 8);
      setMastery(content, p, "warrior", 10);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 4, null, 12));
    },
  },
  {
    id: "fight-warrior-m20-bleed-owners-boss",
    description: "Warrior M20 with Bloodletter (item Bleed beside class Bleed), level 12, Darkwood Boss + 2 adds",
    run(content) {
      const p = baseProfile(content, 1_002, "warrior", "monk");
      setLevel(content, p, 12);
      setMastery(content, p, "warrior", 20);
      equipNew(content, p, ["bloodletter", "ironbark_mantle", "flowing_wraps"]);
      return replayCase(content, fightRecordFor(content, p, "darkwood", 9, null, 13));
    },
  },
  {
    id: "fight-ranger-m5-l6-two",
    description: "Ranger M5 (Poison, Split Arrow), level 6, starter gear, Greenfields stage 4 (2 enemies)",
    run(content) {
      const p = baseProfile(content, 1_003, "ranger", "warrior");
      setLevel(content, p, 6);
      setMastery(content, p, "ranger", 5);
      return replayCase(content, fightRecordFor(content, p, "greenfields", 3, null, 14));
    },
  },
  {
    id: "fight-ranger-m20-venom-three",
    description: "Ranger M20 (Split x2, Piercing, Venom Burst) with Venom Grips (item Poison), level 14, Darkwood stage 7 (3 enemies)",
    run(content) {
      const p = baseProfile(content, 1_004, "ranger", "mage");
      setLevel(content, p, 14);
      setMastery(content, p, "ranger", 20);
      equipNew(content, p, ["venom_grips", content.snapshot.starterWeapons ? "gale_bow" : "stormcaller", "cinderweave"]);
      return replayCase(content, fightRecordFor(content, p, "darkwood", 6, null, 15));
    },
  },
  {
    id: "fight-mage-ward-m7-l10-boss",
    description: "Mage M7 (Arcane Ward, Burn, Wildfire), level 10, Greenfields Rare set, Darkwood Boss + 2 adds (ward absorbs)",
    run(content) {
      const p = baseProfile(content, 1_006, "mage", "monk");
      setLevel(content, p, 10);
      setMastery(content, p, "mage", 7);
      equipNew(content, p, [content.snapshot.starterWeapons ? "coalheart_staff" : "bloodletter", "seers_circlet", "ironbark_mantle", "flowing_wraps", "huntsmans_stride", "ember_seal"]);
      return replayCase(content, fightRecordFor(content, p, "darkwood", 9, null, 16));
    },
  },
  {
    id: "adventure-ranger-warrior-offline",
    description: "Level-4 Ranger pushes Greenfields offline for 1 hour, then switches to Warrior for 30 minutes",
    run(content) {
      const p = baseProfile(content, 1_005, "ranger", "warrior");
      setLevel(content, p, 4);
      applyCommand(p, content, { type: "startPush", zoneId: "greenfields" }, { contentTimeMs: 0 });
      const first = simulateOffline(p, content, 60 * 60_000, 0);
      applyCommand(p, content, { type: "setActiveClass", classId: "warrior" }, { contentTimeMs: 0 });
      const second = simulateOffline(p, content, 30 * 60_000, 0);
      return {
        hash: profileHash(p, { first, second }),
        detail: `fights ${first.fights}+${second.fights}, level ${p.character.level}, active ${p.character.activeClassId}, ranger xp ${p.character.masteryXp["ranger"] ?? 0}, warrior xp ${p.character.masteryXp["warrior"] ?? 0}`,
      };
    },
  },
  {
    id: "adventure-push-12min-chunked",
    description: "New Monk/Mage character: Push Greenfields for 12 simulated minutes in irregular chunks",
    run(content) {
      const p = baseProfile(content, 1_234, "monk", "mage");
      applyCommand(p, content, { type: "startPush", zoneId: "greenfields" }, { contentTimeMs: 0 });
      let remaining = 12 * 60_000;
      let step = 997;
      let restarts = 0;
      while (remaining > 0) {
        const ms = Math.min(step, remaining);
        applyCommand(p, content, { type: "advance", ms }, { contentTimeMs: 0 });
        remaining -= ms;
        step = step === 997 ? 16 : step === 16 ? 4_321 : 997;
        if (p.adventure.activity === "idle") {
          // Online defeat stops the activity: the player retries Push, or farms the trail.
          restarts += 1;
          const zp = p.adventure.zones["greenfields"];
          const cmd = restarts % 3 === 0 || zp?.cleared ? "startFarm" : "startPush";
          applyCommand(p, content, { type: cmd, zoneId: "greenfields" }, { contentTimeMs: 0 });
        }
      }
      return {
        hash: profileHash(p, { restarts }),
        detail: `level ${p.character.level}, gold ${p.gold}, items ${p.inventory.instances.length}, fights ${p.stats.fights}, cleared ${String(p.adventure.zones["greenfields"]?.cleared)}`,
      };
    },
  },
  {
    id: "offline-2h-push-fallback",
    description: "Level-3 Mage pushes offline for 2 hours (Push failure falls back to safe farming)",
    run(content) {
      const p = baseProfile(content, 4_242, "mage", "monk");
      setLevel(content, p, 3);
      applyCommand(p, content, { type: "startPush", zoneId: "greenfields" }, { contentTimeMs: 0 });
      const summary = simulateOffline(p, content, 2 * 60 * 60_000, 0);
      return {
        hash: profileHash(p, summary),
        detail: `push ${summary.push.status}, fights ${summary.fights}, xp ${summary.xp}, items ${summary.itemsFound}, level ${summary.levelBefore}->${summary.levelAfter}`,
      };
    },
  },
  {
    id: "build-snapshot-rule",
    description: "Gear and class changes during a fight are queued and do not alter that fight",
    run(content) {
      const p = baseProfile(content, 5_151, "monk", "mage");
      const extra = createInstance(p, content.snapshot.starterWeapons ? "willow_focus" : "briar_edge", { isNew: true });
      startRun(p, content, "greenfields", "push", 0);
      applyCommand(p, content, { type: "advance", ms: 1 }, { contentTimeMs: 0 });
      const before = prepareFight(p, content, p.adventure.run!, { contentTimeMs: 0, recordEvents: false });
      const cls = applyCommand(p, content, { type: "setActiveClass", classId: "mage" }, { contentTimeMs: 0 });
      const eq = applyCommand(p, content, { type: "equip", slot: "weapon", instanceId: extra.id }, { contentTimeMs: 0 });
      const during = prepareFight(p, content, p.adventure.run!, { contentTimeMs: 0, recordEvents: false });
      if (!eq.ok || !eq.queued || !cls.ok || !cls.queued) throw new Error("changes were not queued");
      if (before.summary !== during.summary && canonicalJson(before.summary) !== canonicalJson(during.summary)) {
        throw new Error("fight changed after a queued build change");
      }
      applyCommand(p, content, { type: "advance", ms: 60_000 }, { contentTimeMs: 0 });
      if (p.character.activeClassId !== "mage" || p.equipment.weapon !== extra.id) throw new Error("changes did not apply at the boundary");
      return {
        hash: profileHash(p, { fight: before.summary }),
        detail: `queued ok; after boundary class=${p.character.activeClassId}, weapon=${String(p.equipment.weapon)}`,
      };
    },
  },
];

export function runSelfTest(
  content: ContentIndex,
  golden: GoldenFile | null,
  now: () => number,
  only?: readonly string[],
): SelfTestResult[] {
  if (golden) content = content.forFightVersion(golden.contentVersion);
  const results: SelfTestResult[] = [];
  for (const c of SELF_TEST_CASES) {
    if (only && !only.includes(c.id)) continue;
    const started = now();
    const expected = golden?.cases[c.id] ?? null;
    try {
      const out = c.run(content);
      results.push({
        id: c.id,
        description: c.description,
        expected,
        actual: out.hash,
        pass: expected !== null && expected === out.hash,
        detail: out.detail,
        ms: now() - started,
      });
    } catch (error) {
      results.push({
        id: c.id,
        description: c.description,
        expected,
        actual: "",
        pass: false,
        detail: "",
        ms: now() - started,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}

/** Golden file must match the loaded rules and content, or every case is meaningless. */
export function goldenMatches(golden: GoldenFile, content: ContentIndex, rulesVersion: string): string | null {
  content = content.forFightVersion(golden.contentVersion);
  if (golden.rulesVersion !== rulesVersion) return `golden rules ${golden.rulesVersion} != core ${rulesVersion}`;
  if (golden.contentHash !== content.hash) return `golden content hash differs from loaded content`;
  return null;
}
