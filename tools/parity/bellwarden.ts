import {
  canonicalJson, createProfile, partySnapshot, replayBellwarden, runBellwarden, sha256Hex, type ContentIndex,
} from "@emberbound/game-core";

/** Check the live expedition in each engine without changing the historical save corpus. */
export function bellwardenDigest(content: ContentIndex): string {
  const results: string[] = [];
  for (const activeClassId of ["monk", "mage", "ranger", "warrior"]) {
    const profile = createProfile(content, {
      activeClassId, alternateClassId: activeClassId === "mage" ? "monk" : "mage",
      name: "Parity", masterSeed: 17, nowWallMs: 0,
    });
    const member = partySnapshot(content, activeClassId, 1, profile);
    for (const phase of [1, 2, 3] as const) {
      const fight = runBellwarden(content, member, phase, 17);
      const replay = replayBellwarden(content, JSON.parse(JSON.stringify(fight.record)));
      if (!fight.progress || replay.hash !== fight.hash) throw new Error("Bellwarden replay mismatch");
      results.push(fight.hash);
    }
  }
  return sha256Hex(canonicalJson(results));
}
