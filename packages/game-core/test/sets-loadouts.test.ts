import { describe, expect, it } from "vitest";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { applyPendingBuild, cloneProfile, createInstance, currentBuild, equippedInstances, heroStatsFor,
  parseSave, previewSalvage, resolveHeroStats, serializeSave, validateProfile } from "@emberbound/game-core";
import { content, newProfile, run, setLevel } from "./helpers";

describe("linked equipment", () => {
  for (const set of content.gearSets.values()) it(`links ${set.name} at two, four and six with a separate full-set talent`, () => {
    const cls = content.snapshot.items.find(item => item.gearSetId === set.id)!.classId!;
    const p = newProfile(13, cls, cls === "mage" ? "monk" : "mage");
    for (const [i, slot] of SLOT_ORDER.entries()) {
      const piece = content.snapshot.items.find(item => item.gearSetId === set.id && item.classId === cls && item.slot === slot)!;
      p.equipment[slot] = createInstance(p, piece.id, { isNew: false }).id;
      const names = heroStatsFor(p, content).activeEffects.map(e => e.name);
      expect(names.includes(piece.effect!.name)).toBe(i + 1 >= 2);
      expect(names.includes(set.four.name)).toBe(i + 1 >= 4);
      expect(names.includes(set.six.name)).toBe(i + 1 === 6);
      expect(names.includes(set.complete.name)).toBe(i + 1 === 6);
    }
    delete p.equipment.weapon;
    expect(heroStatsFor(p, content).mechanics.map(m => m.id)).not.toContain(set.complete.mechanics[0]!.id);
  });

  it("counts equipped slots across rarity and reconstructs an older battle's single-piece effect", () => {
    const p = newProfile();
    const pieces = ["precision_iron_palm_wraps", "precision_cinder_crown_monk_mythic", "tempo_oath_of_embers_monk_mythic"].map(id => content.item(id));
    for (const piece of pieces) p.equipment[piece.slot] = createInstance(p, piece.id, { isNew: false }).id;
    const active = heroStatsFor(p, content).activeEffects.map(e => e.name);
    expect(active).toContain(pieces[0]!.effect!.name);
    expect(active).not.toContain(pieces[2]!.effect!.name);
    const archived = content.forFightVersion("emberbound-content/0.24.0-loot-rules");
    expect(archived.hash).toBe("3022c0d6f3040cf3ecba88c33384d55036dbaee1c873e33e182558ce24f32a34");
    const build = currentBuild(p);
    expect(resolveHeroStats(archived, build, equippedInstances(p, build)).activeEffects.map(e => e.name)).toContain(pieces[2]!.effect!.name);
  });
});

describe("named build loadouts", () => {
  it("restores gear, path, stat ranks and Rift Art together after reload at a safe boundary", () => {
    const p = newProfile();
    setLevel(p, 20);
    p.schema = 8;
    const tree = content.talentTrees.get("monk")!;
    const ids = [tree.branches[0]!.nodes[0]!.id, tree.statTracks![0]!.ranks[0]!.id].sort();
    expect(run(p, { type: "setTalents", classId: "monk", talentIds: ids }).ok).toBe(true);
    const art = [...content.riftArts.values()].find(a => a.classId === "monk")!;
    p.rift = { ranks: { [art.id]: 1 }, shards: 0, latestWindow: 0, equipped: { monk: { id: art.id, rank: 1 } } };
    const weapon = createInstance(p, "stillbell_wraps", { isNew: false });
    p.equipment.weapon = weapon.id;
    expect(run(p, { type: "loadout", action: "save", slot: 2, name: "Rift breaker" }).ok).toBe(true);
    delete p.equipment.weapon;
    delete p.rift.equipped.monk;
    p.character.talents!.monk = [tree.branches[1]!.nodes[0]!.id];
    expect(run(p, { type: "loadout", action: "save", slot: 3, name: "Trail" }).ok).toBe(true);
    p.rift.shards = art.ranks[1]!.cost;
    expect(run(p, { type: "attuneRiftArt", artId: art.id, rank: 2 }).ok).toBe(true);
    expect(previewSalvage(p, content, weapon.id).ok).toBe(false);
    expect(run(p, { type: "startPush", zoneId: "greenfields" }).ok).toBe(true);
    p.adventure.run!.phase = "fight";
    expect(run(p, { type: "loadout", action: "equip", slot: 2 })).toEqual({ ok: true, queued: true });
    expect(p.equipment).toEqual({});
    const saved = parseSave(serializeSave(p, 0));
    if (!saved.ok) throw new Error(saved.reason);
    const resumed = saved.profile;
    applyPendingBuild(resumed, content);
    expect(resumed.equipment).toEqual({ weapon: weapon.id });
    expect(resumed.character.talents?.monk).toEqual(ids);
    expect(resumed.rift?.equipped.monk).toEqual({ id: art.id, rank: 1 });
    expect(resumed.rift?.ranks[art.id]).toBe(2);
    expect(validateProfile(resumed)).toBeNull();
    expect(run(resumed, { type: "loadout", action: "equip", slot: 3 }).ok).toBe(true);
    expect(validateProfile(resumed)).toBeNull();
    applyPendingBuild(resumed, content);
    expect(resumed.rift?.equipped.monk).toBeUndefined();
    expect(resumed.character.talents?.monk).toEqual([tree.branches[1]!.nodes[0]!.id]);
    expect(resumed.equipment).toEqual({});
    expect(run(resumed, { type: "loadout", action: "forget", slot: 2 }).ok).toBe(true);
    expect(previewSalvage(resumed, content, weapon.id).ok).toBe(true);
  });

  it("opens legacy gear in slot one and rejects invalid commands without partial changes", () => {
    const p = newProfile();
    const copy = createInstance(p, "stillbell_wraps", { isNew: false });
    p.savedLoadouts = { monk: { weapon: copy.id } };
    expect(run(p, { type: "loadout", action: "equip", slot: 1 }).ok).toBe(true);
    expect(p.equipment.weapon).toBe(copy.id);
    const before = cloneProfile(p);
    expect(run(p, { type: "loadout", action: "save", slot: 4 }).ok).toBe(false);
    expect(run(p, { type: "loadout", action: "save", name: "" }).ok).toBe(false);
    expect(p).toEqual(before);
    p.savedLoadouts!["monk/2"] = { chest: copy.id };
    expect(run(p, { type: "loadout", action: "equip", slot: 2 }).ok).toBe(false);
    expect(p.equipment.weapon).toBe(copy.id);
  });
});
