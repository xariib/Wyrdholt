import { describe, expect, it } from "vitest";
import type { PartyFightRecord } from "@emberbound/shared-types";
import {
  ContentIndex, ELDER_ROOT_RULES_VERSION, LONG_TERM_RULES_VERSION, MANA_SURGE, RULES_VERSION, ReplayMismatchError,
  cloneProfile, partySnapshot, prepareFight, replayFight, replayPartyFight, runPartyDungeon, startRun,
  upgradeClassGearIfSafe,
} from "@emberbound/game-core";
import { content, newProfile, setLevel } from "./helpers";

const prior = content.forFightVersion("emberbound-content/0.26.0-specializations");

function encounter(catalog: ContentIndex, surgeAtMs?: number, promoted = false, stageIndex = 19) {
  const p = newProfile(71);
  p.contentVersion = catalog.snapshot.contentVersion;
  setLevel(p, promoted ? 30 : 9);
  if (promoted) p.longTerm = { version: 1, ladders: {
    trial_monk: { version: 1, highestClearedTier: 1, attemptCount: 1, active: null, lastResult: null },
  } };
  const run = startRun(p, catalog, "greenfields", promoted ? "farm" : "push", 0);
  run.stageIndex = stageIndex;
  if (surgeAtMs !== undefined) run.surgeAtMs = surgeAtMs;
  return prepareFight(p, catalog, run, { contentTimeMs: 0, recordEvents: true });
}

describe("Elder Root catalog boundary", () => {
  it("preserves all four released 0.26 hashes and routes pending unique encounters to the same catalog", () => {
    expect(prior.hash).toBe("ae383cc023347cabae5e7694e73791d8519de340742964e4ba071f419a1fa55e");
    expect(prior.promotionHash).toBe("8488121c40b13b09f624b340bb1e432ae236a4875686dbf624bb4661d566e9c7");
    expect(prior.socialHash).toBe("c3a0c670c71b6854fd9e02e46336ba15ab71e7e89faad240cdee50d9531a1b33");
    expect(prior.bossHash).toBe("b19b9ebe13471d8cb3e235aabe088149d4e6e8ea267f44eb6dee40fcad7fb063");
    expect(content.forUniquePreparation(prior.snapshot.contentVersion)).toBe(prior);
    expect(prior.enemy("sproutling").rootHeal).toBeUndefined();
  });

  it.each([
    [undefined, RULES_VERSION, "1bcac7e909344f7cfeebf2f45b9480443f645700165b8c039fef6c0b64ddccea"],
    [2800, MANA_SURGE.rulesVersion, "830807959ac96dc07c29c1573d1a29795fa8b19f12b58ae2a0a2320f9b3bf892"],
  ] as const)("replays the pre-update event stream with surge at %s and rejects swapped rule tags", (at, version, hash) => {
    const old = encounter(prior, at).record;
    expect(old.rulesVersion).toBe(version);
    expect(replayFight(content, old).hash).toBe(hash);
    const current = encounter(content, at);
    expect(current.record.rulesVersion).toBe(ELDER_ROOT_RULES_VERSION);
    expect(replayFight(content, current.record).events).toEqual(current.events);
    expect(() => replayFight(content, { ...old, rulesVersion: ELDER_ROOT_RULES_VERSION })).toThrow(ReplayMismatchError);
    expect(() => replayFight(content, { ...current.record, rulesVersion: version })).toThrow(ReplayMismatchError);
    expect(encounter(content, at, false, 18).record.rulesVersion).toBe(version);
  });

  it("retains promotion validation and excludes other farm stages", () => {
    for (const at of [undefined, 2800]) {
      const current = encounter(content, at, true);
      expect(current.record).toMatchObject({ format: "emberbound-fight-record/3", rulesVersion: ELDER_ROOT_RULES_VERSION });
      expect(replayFight(content, current.record).events).toEqual(current.events);
      const version = at === undefined ? LONG_TERM_RULES_VERSION : MANA_SURGE.rulesVersion;
      expect(encounter(content, at, true, 18).record.rulesVersion).toBe(version);
      const old = encounter(prior, at, true);
      expect(old.record.rulesVersion).toBe(version);
      expect(replayFight(content, old.record).events).toEqual(old.events);
    }
  });

  it("resolves 0.26 party records by social hash without an explicit catalog version", () => {
    const p = newProfile();
    p.contentVersion = prior.snapshot.contentVersion;
    const member = (id: string) => partySnapshot(prior, id, 1, p);
    const members: PartyFightRecord["members"] = [member("a"), member("b"), member("c")];
    const old = runPartyDungeon(prior, "briar_vault", members, 71).fights[0]!;
    expect(replayPartyFight(content, old.record).hash).toBe(old.hash);
    const current = runPartyDungeon(content, "briar_vault", members, 71).fights[0]!;
    expect(current.events).toEqual(old.events);
  });

  it("updates only the catalog marker on a settled 0.26 save", () => {
    const p = newProfile();
    p.contentVersion = prior.snapshot.contentVersion;
    const original = cloneProfile(p);
    upgradeClassGearIfSafe(p, content);
    expect(p).toEqual({ ...original, contentVersion: content.snapshot.contentVersion });
  });

  it.each([
    { healBp: 201 }, { healBp: 0 }, { telegraphMs: 1999 }, { pulseTimesMs: [6000, 12000] },
    { pulseTimesMs: [6000, 12000, 18500] }, { bossId: "sproutling" },
  ])("rejects out-of-contract support tuning %j", change => {
    const enemies = content.snapshot.enemies.map(enemy => enemy.rootHeal
      ? { ...enemy, rootHeal: { ...enemy.rootHeal, ...change } } : enemy);
    expect(() => new ContentIndex({ ...content.snapshot, enemies })).toThrow("Invalid root heal");
  });
});
