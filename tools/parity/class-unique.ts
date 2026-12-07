import { Prng, advanceAdventure, canonicalJson, createInstance, createProfile, prepareFight, replayFight,
  sha256Hex, simulateOffline, startRun, uniqueEncounterSeed, type ContentIndex } from "@emberbound/game-core";

/** Current-catalog parity probe. Historical fixtures continue to use their existing goldens. */
export function classUniqueDigest(content: ContentIndex): string {
  const cases = [];
  const { intervalMs, chanceBp, preparationMs } = content.snapshot.config.uniqueEncounters!;
  const live = { contentTimeMs: 0, offline: false };
  for (const zone of content.zones.values()) {
    if (!zone.uniqueEncounter?.classLootPools) continue;
    for (const classId of Object.keys(zone.uniqueEncounter.classLootPools)) {
      const profile = createProfile(content, { name: "Parity", activeClassId: classId,
        alternateClassId: classId === "monk" ? "mage" : "monk", nowWallMs: 0, masterSeed: 93 });
      profile.character.level = content.levelTotals.length;
      profile.character.xp = content.levelTotals.at(-1)!;
      const mastery = content.masteryTotals(content.classDef(classId).masteryTrackId);
      profile.character.masteryXp[classId] = mastery.at(-1)!;
      for (const id of content.uniqueRewardPool(zone.id, classId)) {
        const item = content.item(id);
        profile.equipment[item.slot] = createInstance(profile, id, { isNew: false }).id;
      }
      const run = startRun(profile, content, zone.id, "farm", 0);
      const stage = prepareFight(profile, content, run, { ...live, recordEvents: false });
      if (stage.summary.outcome !== "victory") throw new Error("Parity fixture must win the qualifying stage");
      let roll = 1;
      while (!new Prng(uniqueEncounterSeed(profile.masterSeed, roll, "appearance")).rollBp(chanceBp)) roll++;
      profile.uniqueEncounters = { rollIndex: roll - 1, eligibleMs: intervalMs - 1, lastResult: null, active: null };
      advanceAdventure(profile, content, stage.summary.durationMs + (preparationMs ?? 0), live);
      const active = profile.uniqueEncounters.active;
      if (!active) throw new Error("Parity fixture must enter the encounter");
      const replay = replayFight(content, active.record);
      const summary = simulateOffline(profile, content, replay.summary.durationMs, 0);
      cases.push({ zone: zone.id, classId, reservation: active.classReward, replay: replay.hash, results: summary.uniqueResults });
    }
  }
  if (!cases.length) throw new Error("Current catalog has no class-unique fixtures");
  return sha256Hex(canonicalJson(cases));
}
