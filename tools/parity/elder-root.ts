import {
  ELDER_ROOT_RULES_VERSION, advanceAdventure, canonicalJson, createProfile, fightHash, prepareFight,
  replayFight, sha256Hex, simulateOffline, startRun, type ContentIndex,
} from "@emberbound/game-core";

/** Exercise current encounter rules alongside the archived self-test, with and without Channel Mana. */
export function elderRootDigest(content: ContentIndex): string {
  const cases = [];
  for (const surgeAtMs of [undefined, 2800]) {
    const p = createProfile(content, { name: "Parity", activeClassId: "monk", alternateClassId: "mage",
      nowWallMs: 0, masterSeed: 71 });
    p.character.level = 10;
    p.character.xp = content.levelTotals[9]!;
    const run = startRun(p, content, "greenfields", "push", 0);
    run.stageIndex = 19;
    if (surgeAtMs !== undefined) run.surgeAtMs = surgeAtMs;
    advanceAdventure(p, content, 5000, { offline: false, contentTimeMs: 0 });
    const fight = prepareFight(p, content, run, { contentTimeMs: 0, recordEvents: true });
    const replay = replayFight(content, fight.record);
    if (fight.record.rulesVersion !== ELDER_ROOT_RULES_VERSION || replay.summary.counters.procs.root_pulse !== 3 ||
      replay.hash !== fightHash(fight.record, fight.events!, fight.summary)) throw new Error("Elder Root replay mismatch");
    const report = simulateOffline(p, content, fight.summary.durationMs - 5000, 5000);
    if (report.fights !== 1 || report.push?.status !== "cleared") throw new Error("Elder Root settlement mismatch");
    cases.push({ replay: replay.hash, profile: p });
  }
  return sha256Hex(canonicalJson(cases));
}
