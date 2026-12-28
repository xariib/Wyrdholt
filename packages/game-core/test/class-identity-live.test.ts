import { describe, expect, it } from "vitest";
import * as core from "@emberbound/game-core";
import type { CombatRecord } from "@emberbound/shared-types";
import { creditUniqueEncounterTime } from "../src/adventure/unique";
import { trainedPlayer } from "./fixtures/class-identity";
import { content } from "./helpers";

// Derived from tools/sim/path-boss-study/study.mjs --revision, seed 4001,
// catalog 7fe31ba7. Hash complete event streams and summaries, excluding
// experiment-only version tags. Never load a scratch engine in the test suite.
const reference = {
  warrior: [
    "2c8aade170e2dfa47cac634a2075bc3fc71d8e657d20200f36fa1c6fe3144369",
    "66c935b75b2e1df020896f5e7b0b6d1deaf6e6284e89825d5bf08d10d25ee7c9",
    "8954134c3415fac62045fe2a0918a106f9e82e2bfccb15461d4165f290af826b",
    "5b7ad4302ba5a19f710b7dc883af241c4d1ac4cf02306d7e38ebe7296c692d58",
  ],
  mage: [
    "f72c7a757213372e23c196f52dec812b3957eda04c5cbd46d3862f26e5e280ae",
    "3008d9c71421a03d961b439f8012b67afb1b607291ca79e030f14c22dac3aec9",
    "65a8d3f0ca5af83dddafd22d778cb996ce12a97e07f44a49442fd514baa08494",
    "55e551b921b56ce0a8333a592876306bd421814efa701d5728763999b839e055",
  ],
  ranger: [
    "db5ad2b7d9777f3c1689020f5e9ab10a5fce79b6326c892a18a918654fe881fd",
    "de6ba7af368d45efa01a2ab03e2f5093c90c2e97811c45300b0cddf1dffb3bc5",
    "f4f4a25db47bf12008c509a7e32cf83548e6f035a997556469f6ca3185cd7a71",
    "b404c0da72054b145291102fe4abf4fa2e8ee948aa2f3e7123b312cbbc0bdcb0",
  ],
  monk: [
    "bf0a1b824f71c1ada0556de16637aea19f05d981ba672bfa9354be2a3e5b731f",
    "ea112d8f5cecec939013f2b12842cec07b85f31a018ae6db77b92319a6829399",
    "2e6e31e8dd78d4c70e0bcdd287b0654835c954c9c7d73a9fa51af9c1093ac83e",
    "34e09757633dc7a40d54e318db6a763cb3c3c45fbadaa446097eaab9568441e0",
  ],
};

const catalog = content.forFightVersion("emberbound-content/0.28.0-class-identity");

describe("0.28 integrated fight records", () => {
  for (const [cls, hashes] of Object.entries(reference)) {
    hashes.forEach((hash, branch) => {
      const path = catalog.talentTrees.get(cls)!.branches[branch]!;
      it(path.name + " matches the approved Matron, Drake, Bell Keeper and all five King tiers", () => {
        const early = trainedPlayer(catalog, cls, branch, 22), late = trainedPlayer(catalog, cls, branch, 40);
        const results: unknown[] = [];
        function verify(fight: core.PreparedFight | core.PreparedBossFight) {
          expect(fight.record.rulesVersion).toBe(core.CLASS_IDENTITY_RULES_VERSION);
          const record: CombatRecord = JSON.parse(JSON.stringify(fight.record));
          const replay = core.replayFight(content, record);
          expect(replay.events).toEqual(fight.events);
          expect(replay.summary).toEqual(fight.summary);
          expect(core.executeRecord(content, record, { recordEvents: false }).summary)
            .toEqual({ ...fight.summary, eventCount: 0 });
          results.push([replay.events, replay.summary]);
        }
        const matron = { zoneId: "darkwood", stageIndex: 19 };
        verify(core.prepareSparringFight(early, catalog, matron));
        verify(core.prepareSparringFight(late, catalog, matron));
        const training = core.createTraining(late, catalog, {
          target: { zoneId: "ashen_mountains", stageIndex: 19 }, builds: [{ kind: "current" }], trials: 1,
        });
        training.step();
        const side = training.result().sides[0]!;
        verify(side.fight);
        expect(side.effects.some(e => e.id === path.nodes[13]!.mechanic!.id && e.count > 0)).toBe(true);
        const copy = structuredClone(late);
        core.startRun(copy, catalog, "cinder_spire", "farm", 1200);
        creditUniqueEncounterTime(copy, catalog, "cinder_spire", 2048 * catalog.snapshot.config.uniqueEncounters!.intervalMs,
          { offline: false, contentTimeMs: copy.createdAtWallMs });
        verify(core.prepareUniqueEncounter(catalog, copy.uniqueEncounters!.active!, true));
        for (let tier = 1; tier <= 5; tier++) {
          const contentTimeMs = late.createdAtWallMs + late.clock.simulatedMs;
          expect(core.applyCommand(late, catalog, { type: "startBoss", tier, autoPush: false }, { contentTimeMs }).ok).toBe(true);
          const fight = core.prepareBossFight(catalog, late.ashenKing!.active!, true)!;
          verify(fight);
          core.advanceGame(late, catalog, fight.summary.durationMs, { offline: false, contentTimeMs });
          expect(late.ashenKing!.highestClearedTier).toBe(tier);
          expect(core.currentBuild(late).artifactAttackBp).toBe(core.ashenCrownAt(tier)?.attackBp);
        }
        expect(core.sha256Hex(core.canonicalJson(results))).toBe(hash);
      });
    });
  }

  it("uses the trained catalog on an ordinary stage, with or without Channel Mana", () => {
    const p = trainedPlayer(catalog, "mage", 1, 40);
    for (const surgeAtMs of [undefined, 2800]) {
      const fight = core.prepareFight(p, catalog, { zoneId: "cinder_spire", stageIndex: 9, runIndex: 1, hp100: null, surgeAtMs },
        { contentTimeMs: p.createdAtWallMs, recordEvents: true });
      expect(fight.record.rulesVersion).toBe(core.CLASS_IDENTITY_RULES_VERSION);
      expect(fight.summary.counters.procs.finisher_mirror_army).toBeGreaterThan(0);
      expect(core.replayFight(content, fight.record).events).toEqual(fight.events);
      expect(() => core.replayFight(content, { ...fight.record,
        rulesVersion: surgeAtMs ? core.MANA_SURGE.rulesVersion : core.RULES_VERSION })).toThrow(core.ReplayMismatchError);
    }
  });
});
