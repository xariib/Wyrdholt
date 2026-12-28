import { expect, it } from "vitest";
import type { PartyFightRecord } from "@emberbound/shared-types";
import {
  ContentIndex, advanceAdventure, advanceGame, applyCommand, cloneProfile, parseSave, partySnapshot, prepareFight, replayFight, replayPartyFight,
  runPartyDungeon, serializeSave, simulateOffline, startRun, uniqueEncounterContentValid, upgradeClassGearIfSafe,
} from "@emberbound/game-core";
import { creditUniqueEncounterTime } from "../src/adventure/unique";
import { catalogChain } from "./fixtures/catalog-chain";
import { content, newProfile, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

const { prior, elder, next } = catalogChain(content);

it("rejects duplicated, missing or misplaced releases and unsafe phase definitions", () => {
  const tree = next.snapshot.talentTrees![0]!;
  const release = tree.branches[0]!.nodes[13]!.mechanic!;
  for (const [path, rank, replacement] of [[1, 13, release], [0, 13, undefined], [0, 0, release]] as const) {
    const snapshot = structuredClone(next.snapshot);
    const node = snapshot.talentTrees![0]!.branches[path]!.nodes[rank]!;
    if (replacement) node.mechanic = replacement;
    else delete node.mechanic;
    expect(() => new ContentIndex(snapshot)).toThrow(/path finisher/);
  }
  const invalid = structuredClone(next.snapshot);
  invalid.enemies.find(enemy => enemy.cocoon)!.cocoon!.tellMs = 0;
  expect(() => new ContentIndex(invalid)).toThrow("Invalid cocoon");
  const wrongBoss = structuredClone(next.snapshot);
  wrongBoss.enemies.find(enemy => enemy.cocoon)!.drakeEruption = next.enemy("caldera_drake").drakeEruption!;
  expect(() => new ContentIndex(wrongBoss)).toThrow("Invalid eruption");
  const wrongForms = structuredClone(next.snapshot);
  wrongForms.soloBosses!.find(boss => boss.kingForms)!.kingForms!.intervalBp = 0;
  expect(() => new ContentIndex(wrongForms)).toThrow("Invalid King forms");
});

it("preserves the published Elder Root hashes when a new archive link is added", () => {
  const archived = next.forFightVersion(elder.snapshot.contentVersion);
  expect(archived.hash).toBe("ee31b0b68c11d6b67f462d627c3a693629d14a5955fc1e9676966fa7559730e3");
  expect(archived.bossHash).toBe("1e815346959598a8b09b3944e77b1ad0bc78ca879b9ee9108a9a34c46a0bab94");
  expect(archived.promotionHash).toBe("a8a2e62322d8ffee8de9ddc526a9642cfca1e9c256e6d3a011885da659891089");
  expect(archived.socialHash).toBe("17ab1cd43acf2ec83c8e63aed31dd26ba655bf96adb0f29caf4cc26322a75391");
  expect(archived.longTermHash).toBe("2b0cdd14ed5fa9316209a7c268cba8f4bcb526da0a09f402c7628903b3b4ffda");
  expect(archived.seasonHashes).toEqual(elder.seasonHashes);
  expect(next.encounterVersions).toEqual([next, elder, prior].map(c => c.snapshot.contentVersion));
  expect(archived.forFightVersion(prior.snapshot.contentVersion)).toBe(next.forFightVersion(prior.snapshot.contentVersion));
  expect(() => new ContentIndex({ ...next.snapshot, contentVersion: prior.snapshot.contentVersion }))
    .toThrow("Invalid encounter catalog version");
});

it.each([prior, elder])("restores solo boss definitions and all dependent hashes from $snapshot.contentVersion", catalog => {
  const archived = next.forFightVersion(catalog.snapshot.contentVersion);
  expect(next.soloBosses.get("ashen_king")!.kingForms).toBeDefined();
  expect(archived.soloBosses.get("ashen_king")!.kingForms).toBeUndefined();
  expect(archived.snapshot.soloBosses).toEqual(catalog.snapshot.soloBosses);
  for (const key of ["hash", "bossHash", "promotionHash", "socialHash", "longTermHash", "seasonHashes"] as const) {
    expect(archived[key]).toEqual(catalog[key]);
  }
});

it.each([prior, elder])("settles an unfinished King fight from $snapshot.contentVersion under its original rules", catalog => {
  const p = withLegendaryLadderGear(newProfile(4104, "mage", "monk"));
  p.contentVersion = catalog.snapshot.contentVersion;
  setLevel(p, 30);
  setMastery(p, "mage", 20);
  Object.assign(p.adventure.zones.ashen_mountains!, { unlocked: true, cleared: true, completions: 1, bestStage: 20 });
  const live = { offline: false, contentTimeMs: 0 };
  expect(applyCommand(p, catalog, { type: "startBoss", tier: 1, autoPush: false }, live).ok).toBe(true);
  const fight = replayFight(catalog, p.ashenKing!.active!.record);
  const elapsed = Math.floor(fight.summary.durationMs / 2);
  advanceGame(p, catalog, elapsed, live);
  const saved = parseSave(serializeSave(p, elapsed));
  if (!saved.ok) throw Error(saved.reason);
  const restored = saved.profile;
  upgradeClassGearIfSafe(restored, next);
  const record = restored.ashenKing!.active!.record;
  expect(record.contentVersion).toBe(catalog.snapshot.contentVersion);
  expect(replayFight(next, record)).toEqual(fight);
  const remaining = fight.summary.durationMs - elapsed;
  advanceGame(p, catalog, remaining, live);
  advanceGame(restored, next, remaining, live);
  expect(restored.ashenKing).toEqual(p.ashenKing);
  expect(restored.ashenKing).toMatchObject({ active: null, highestClearedTier: 1, attemptCount: 1 });
  expect(restored.gold).toBe(p.gold);
});

it.each([prior, elder])("keeps pinned encounters and party records from $snapshot.contentVersion", catalog => {
  const version = catalog.snapshot.contentVersion;
  expect(next.forUniquePreparation(version)).toBe(next.forFightVersion(version));
  const profile = newProfile(71);
  profile.contentVersion = version;
  setLevel(profile, 9);
  const run = startRun(profile, catalog, "greenfields", "push", 0);
  run.stageIndex = 19;
  const fight = prepareFight(profile, catalog, run, { contentTimeMs: 0, recordEvents: true });
  expect(replayFight(next, fight.record)).toEqual(replayFight(catalog, fight.record));
  const member = (id: string) => partySnapshot(catalog, id, 1, profile);
  const members: PartyFightRecord["members"] = [member("a"), member("b"), member("c")];
  const party = runPartyDungeon(catalog, "briar_vault", members, 71).fights[0]!;
  expect(replayPartyFight(next, party.record).hash).toBe(party.hash);

  // An older milestone flag must not reissue rewards on an encounter-only update.
  delete profile.adventure.zones.greenfields!.milestone;
  const before = cloneProfile(profile);
  upgradeClassGearIfSafe(profile, next);
  expect(profile).toEqual({ ...before, contentVersion: next.snapshot.contentVersion });
});

const prepared = elder.forFightVersion(elder.snapshot.previousPreparedClassUniques!.contentVersion);
it.each([prepared, prior, elder])("retains a Bell Keeper reservation from $snapshot.contentVersion through a mid-knell reload", catalog => {
  const p = newProfile(93);
  p.contentVersion = catalog.snapshot.contentVersion;
  setLevel(p, 40);
  p.adventure.zones.cinder_spire!.unlocked = true;
  startRun(p, catalog, "cinder_spire", "push", 1200);
  const live = { offline: false, contentTimeMs: 0 };
  for (let i = 0; i < 2048 && !p.uniqueEncounters?.preparation && !p.uniqueEncounters?.active; i++) {
    creditUniqueEncounterTime(p, catalog, "cinder_spire", 60_000, live);
  }
  const reservation = (p.uniqueEncounters!.preparation ?? p.uniqueEncounters!.active)!;
  upgradeClassGearIfSafe(p, next);
  advanceAdventure(p, next, 1, live);
  const attempt = p.uniqueEncounters!.active!;
  expect(attempt.record.contentVersion).toBe(catalog.snapshot.contentVersion);
  expect(attempt.record.encounter.uniqueId).toBe("bell_keeper");
  const expected = replayFight(catalog, attempt.record);
  const knell = expected.events.find(event => event.type === "status" && event.status === "death_knell")!;
  advanceAdventure(p, next, knell.t, live);
  const loaded = parseSave(serializeSave(p, knell.t + 1));
  if (!loaded.ok) throw Error(loaded.reason);
  expect(uniqueEncounterContentValid(loaded.profile, next)).toBe(true);
  const active = loaded.profile.uniqueEncounters!.active!;
  expect(active).toMatchObject({ reservedInstanceId: reservation.reservedInstanceId,
    rewardBaseId: reservation.rewardBaseId, classReward: reservation.classReward });
  expect(replayFight(next, active.record).hash).toBe(expected.hash);
  const summary = simulateOffline(loaded.profile, next, expected.summary.durationMs - active.elapsedMs, 0);
  expect(summary.uniqueResults).toMatchObject([{ occurrenceId: reservation.occurrenceId, outcome: expected.summary.outcome }]);
  expect(loaded.profile.uniqueEncounters!.active).toBeNull();
});
