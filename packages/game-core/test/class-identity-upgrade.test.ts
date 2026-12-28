import { describe, expect, it } from "vitest";
import {
  CLASS_IDENTITY_RULES_VERSION, RULES_VERSION, advanceGame, applyCommand, currentBuild,
  parseSave, prepareFight, replayFight, serializeSave, startRun, upgradeClassGearIfSafe, validateProfile,
} from "@emberbound/game-core";
import { trainedPlayer } from "./fixtures/class-identity";
import { content } from "./helpers";

const elder = content.forFightVersion("emberbound-content/0.27.0-elder-root");
const identity = content.forFightVersion("emberbound-content/0.28.0-class-identity");

describe("0.27 save with a pending respec at the 0.28 boundary", () => {
  for (const { classId, branches } of elder.snapshot.talentTrees!) {
    branches.forEach((oldPath, branch) => {
      it(oldPath.name + " preserves the old fight and loadout, then applies the queued fork and Hunt", () => {
        const p = trainedPlayer(elder, classId, branch, 40);
        const clock = { contentTimeMs: p.createdAtWallMs, offline: false, recordEvents: true };
        const selection = currentBuild(p);
        const choices = selection.talentIds!;
        const fourth = oldPath.nodes[3]!;
        const hunt = oldPath.hunt!;
        const nextIds = choices.map(id => id === fourth.id ? fourth.alternative!.id :
          id === hunt[0]!.id ? hunt[1]!.id : id === hunt[1]!.id ? hunt[0]!.id : id).sort();
        const slot = 2;
        expect(applyCommand(p, elder, { type: "loadout", action: "save", name: oldPath.name, slot }, clock).ok).toBe(true);
        const run = startRun(p, elder, "cinder_spire", "farm", 0);
        run.stageIndex = 8;
        advanceGame(p, elder, 1, clock);
        const old = prepareFight(p, elder, run, clock);
        expect(old.record.rulesVersion).toBe(RULES_VERSION);
        expect(old.summary.outcome).toBe("victory");
        expect(old.hero.mechanics.some(m => m.kind === "path_finisher")).toBe(false);
        expect(applyCommand(p, elder, { type: "setTalents", classId, talentIds: nextIds }, clock))
          .toEqual({ ok: true, queued: true });

        const save = parseSave(serializeSave(p, clock.contentTimeMs));
        if (!save.ok) throw new Error(save.reason);
        const resumed = save.profile;
        upgradeClassGearIfSafe(resumed, identity);
        expect(resumed).toEqual(p);
        advanceGame(resumed, identity, old.summary.durationMs - 2, clock);
        expect(resumed.contentVersion).toBe(elder.snapshot.contentVersion);
        expect(currentBuild(resumed)).toEqual(selection);
        expect(resumed.pending?.talents?.[classId]).toEqual(nextIds);
        const pinned = prepareFight(resumed, identity, resumed.adventure.run!, clock);
        expect(pinned.record).toEqual(old.record);
        expect(pinned.events).toEqual(old.events);
        expect(replayFight(identity, old.record).events).toEqual(old.events);

        // Compare every settled field (including XP, drops, seed counters and gear)
        // to an uninterrupted 0.27 run. Only the catalog marker should differ.
        advanceGame(p, elder, old.summary.durationMs - 1, clock);
        advanceGame(resumed, identity, 1, clock);
        expect(resumed).toEqual({ ...p, contentVersion: identity.snapshot.contentVersion });
        expect(resumed.pending).toBeNull();
        const next = resumed.adventure.run!;
        expect(next.stageIndex).toBe(9);
        advanceGame(resumed, identity, next.restMs + 1, clock);
        const current = prepareFight(resumed, identity, next, clock);
        expect(current.record.contentVersion).toBe(identity.snapshot.contentVersion);
        expect(current.record.rulesVersion).toBe(CLASS_IDENTITY_RULES_VERSION);
        expect(current.record.build.talentIds).toEqual(nextIds);
        const path = identity.talentTrees.get(classId)!.branches[branch]!;
        const selectedHunt = path.hunt!.find(node => nextIds.includes(node.id))!;
        expect(current.hero.mechanics).toContainEqual(selectedHunt.mechanic);
        expect(current.hero.mechanics).toContainEqual(path.nodes[3]!.alternative!.mechanic);
        expect(current.hero.mechanics).toContainEqual(path.nodes[13]!.mechanic);
        expect(replayFight(identity, current.record).events).toEqual(current.events);

        expect(applyCommand(resumed, identity, { type: "loadout", action: "equip", slot }, clock))
          .toEqual({ ok: true, queued: true });
        advanceGame(resumed, identity, current.summary.durationMs - 1, clock);
        const restored = currentBuild(resumed);
        expect(restored.masteryXp).toBeGreaterThan(selection.masteryXp);
        expect(restored).toEqual({ ...selection, masteryXp: restored.masteryXp });
        expect(validateProfile(resumed)).toBeNull();
      });
    });
  }
});
