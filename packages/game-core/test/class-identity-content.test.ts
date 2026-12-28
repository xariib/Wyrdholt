import { expect, it } from "vitest";
import {
  ContentIndex, activeBossAttempt, applyCommand, createTraining, prepareBossFight, replayFight, serializeSave,
} from "@emberbound/game-core";
import { content, newProfile, run, setLevel, setMastery, withLegendaryLadderGear } from "./helpers";

const elder = content.forFightVersion("emberbound-content/0.27.0-elder-root");
const identity = content.forFightVersion("emberbound-content/0.28.0-class-identity");

it("ships the approved Hunt revision over the unmodified Elder Root archive", () => {
  expect(elder.hash).toBe("ee31b0b68c11d6b67f462d627c3a693629d14a5955fc1e9676966fa7559730e3");
  // The study measured talents in isolation, before adding the three boss phases.
  const reviewed = new ContentIndex({
    ...elder.snapshot, contentVersion: "experiment/path-hunt-revision", talentTrees: identity.snapshot.talentTrees,
  });
  expect(reviewed.hash).toBe("3a64141fb174e6307087f3eb44614221c5a447e01db9ef7ec8207e64c5860164");
  expect(identity.snapshot.enemies).toEqual(elder.snapshot.enemies.map(enemy => {
    if (enemy.id === "hollow_matron") {
      return { ...enemy, cocoon: { hatchMs: 6000, tellMs: 2000, hpBp: 400, thresholdBp: 4000 } };
    }
    if (enemy.id === "caldera_drake") {
      return { ...enemy, drakeEruption: { thresholdBp: 5000, telegraphMs: 2000, hitBp: 2500 } };
    }
    return enemy;
  }));
  expect(identity.snapshot.soloBosses).toEqual(elder.snapshot.soloBosses!.map(boss => boss.id === "ashen_king"
    ? { ...boss, kingForms: { intervalBp: 8000, damageBp: 8000, exposedBp: 11000 } }
    : boss));
});

it("keeps every saved rank, fork, legacy and Hunt ID and assigns one unique finisher per path", () => {
  const selections = (catalog: ContentIndex) => catalog.snapshot.talentTrees!.map(tree => ({
    ...tree,
    branches: tree.branches.map(path => ({
      ...path,
      nodes: path.nodes.map(node => [node.id, node.alternative?.id]),
      hunt: path.hunt!.map(node => node.id),
    })),
  }));
  expect(selections(identity)).toEqual(selections(elder));
  const paths = identity.snapshot.talentTrees!.flatMap(tree => tree.branches);
  expect(paths).toHaveLength(16);
  const finalIds = paths.map(path => {
    const final = path.nodes[13]!.mechanic!;
    expect(final.kind).toBe("path_finisher");
    const options = path.nodes.flatMap(node => node.alternative ? [node, node.alternative] : [node]);
    expect([...options, ...path.hunt!].filter(node => node.mechanic?.kind === "path_finisher")).toEqual([path.nodes[13]]);
    return final.id;
  });
  expect(new Set(finalIds).size).toBe(16);
});

for (const { classId, branches, statTracks } of identity.snapshot.talentTrees!) {
  for (const path of branches) it(path.name + " earns a solo Hunt point and trains both choices on the Drake", () => {
    const p = withLegendaryLadderGear(newProfile(17, classId, classId === "mage" ? "monk" : "mage"));
    setLevel(p, 40);
    setMastery(p, classId, 20);
    for (const id of ["greenfields", "darkwood", "ashen_mountains"]) {
      Object.assign(p.adventure.zones[id]!, { unlocked: true, cleared: true, completions: 1, bestStage: 20, milestone: 15 });
    }
    const ranks = statTracks!.slice(0, 3).flatMap((track, i) => track.ranks.slice(0, i === 2 ? 12 : 14));
    const ids = [...path.nodes, ...ranks].map(node => node.id);
    const spend = (...extra: string[]) => run(p, { type: "setTalents", classId, talentIds: [...ids, ...extra] }).ok;
    const huntA = path.hunt![0]!, huntB = path.hunt![1]!;
    expect(spend()).toBe(true);
    expect(spend(huntA.id)).toBe(false);

    const clock = { contentTimeMs: Date.UTC(2026, 10, 23) };
    const start = { type: "startBoss", bossId: "hunt_brambleback", tier: 1, autoPush: false } as const;
    expect(applyCommand(p, content, start, clock).ok).toBe(true);
    const solo = prepareBossFight(content, activeBossAttempt(p)!, false)!;
    expect(solo.summary.outcome).toBe("victory");
    expect(applyCommand(p, content, { type: "advance", ms: solo.summary.durationMs }, clock).ok).toBe(true);
    expect(p.character.huntTalentClasses).toEqual([classId]);
    expect(spend(huntA.id, huntB.id)).toBe(false);
    expect(spend(huntB.id)).toBe(true);
    expect(run(p, { type: "loadout", action: "save", slot: 1 }).ok).toBe(true);
    expect(spend(huntA.id)).toBe(true);

    const before = serializeSave(p, 0);
    const job = createTraining(p, content, {
      target: { zoneId: "ashen_mountains", stageIndex: 19 }, trials: 1,
      builds: [{ kind: "current" }, { kind: "loadout", slot: 1 }],
    });
    job.step();
    const { sides } = job.result();
    expect(sides).toHaveLength(2);
    const finisher = path.nodes[13]!.mechanic!;
    for (const [i, side] of sides.entries()) {
      const { record, events, hero, summary } = side.fight;
      const selected = path.hunt![i]!;
      expect(record.build.talentIds).toEqual([...ids, selected.id].sort());
      expect(hero.mechanics).toContainEqual(selected.mechanic);
      expect(hero.mechanics.filter(m => m.kind === "path_finisher")).toEqual([finisher]);
      expect(side.wins).toBe(1);
      const releases = events!.filter(e => e.type === "status_end" && e.status === finisher.id && e.reason === "release");
      expect(releases.length).toBeGreaterThan(0);
      expect(releases.length).toBeLessThanOrEqual(Math.floor(summary.counters.heroHits / 6));
      expect(side.effects).toContainEqual({ id: finisher.id, count: releases.length });
      expect(replayFight(content, record).events).toEqual(events);
    }
    expect(serializeSave(p, 0)).toBe(before);
  });
}
