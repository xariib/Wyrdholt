import { expect, it } from "vitest";
import {
  applyCommand, createInstance, createProfile, parseSave, runBuildLab, serializeSave, sha256Hex,
} from "@emberbound/game-core";
import { CloudSaves } from "../src/authority/cloud";
import { SqliteAuthorityStore } from "../src/authority/sqlite";
import { loadLiveConfig } from "../src/live/config";

it("revalidates Build Lab equipment and slot ownership on the server and never accepts a simulation payout", async () => {
  const store = new SqliteAuthorityStore(":memory:");
  try {
    const { content } = loadLiveConfig();
    const at = Date.UTC(2027, 0, 1);
    const cloud = new CloudSaves(content, store, () => at);
    const profile = createProfile(content, {
      name: "Juniper", activeClassId: "warrior", alternateClassId: "mage", nowWallMs: at, masterSeed: 11,
    });
    const copy = createInstance(profile, "briar_edge", { isNew: false });
    const save = () => serializeSave(profile, at);
    const account = "login-" + sha256Hex("juniper");
    const linked = await cloud.link({ username: "juniper", salt: "a".repeat(32), save: save() }, "fixture");
    if (!linked.ok) throw Error(linked.error);
    const build = runBuildLab(profile, content, {
      mode: "fight", zoneId: "greenfields", stageIndex: 2, atMs: at, seed: 33, build: { gear: { weapon: copy.id } },
    }).selection!;
    const command = { type: "lab", action: "save", slot: 2, build } as const;
    expect(applyCommand(profile, content, command, { contentTimeMs: at }).ok).toBe(true);
    const step = { kind: "command", at, catalog: content.snapshot.contentVersion, command };
    const sync = { cursor: linked.cursor, requestId: "save-lab", historyVersion: 1, workshopVersion: 1, pathsVersion: 1,
      libraryVersion: 1, crucibleVersion: 1, elderVersion: 1, labVersion: 1, steps: [step], checksum: JSON.parse(save()).checksum };
    expect((await cloud.sync(account, { ...sync, labVersion: undefined })).ok).toBe(false);
    for (const change of [{ xp: 9999 }, { research: { weapon: 10 } }, { gear: { weapon: 999 } }, { gear: { weapon: "briar_edge" } },
      { classId: "mage" }, { arms: { storm: { enabled: true } } }]) {
      const bad = { ...step, command: { ...command, build: { ...build, ...change } } };
      expect((await cloud.sync(account, { ...sync, steps: [bad] })).ok).toBe(false);
    }
    const accepted = await cloud.sync(account, sync);
    if (!accepted.ok) throw Error(accepted.error);
    expect(await cloud.sync(account, sync)).toEqual(accepted);
    const saved = await cloud.download(account);
    if (!saved.ok) throw Error(saved.error);
    expect(saved.save).toEqual(save());
    expect(profile.equipment.weapon).toBeUndefined();
    const apply = { type: "lab", action: "apply", build } as const;
    expect(applyCommand(profile, content, apply, { contentTimeMs: at }).ok).toBe(true);
    const second = { ...sync, cursor: accepted.cursor, requestId: "apply-lab",
      steps: [{ ...step, command: apply }], checksum: JSON.parse(save()).checksum };
    expect((await cloud.sync(account, second)).ok).toBe(true);
    const download = await cloud.download(account);
    if (!download.ok) throw Error(download.error);
    const parsed = parseSave(download.save);
    if (!parsed.ok) throw Error(parsed.reason);
    expect(parsed.profile.equipment.weapon).toBe(copy.id);
    expect(parsed.profile.savedLoadouts?.["warrior/2"]?.weapon).toBe(copy.id);
    expect(parsed.profile.stats.fights).toBe(0);
    expect(parsed.profile.character.xp).toBe(0);
    expect(parsed.profile.masterSeed).toBe(11);
  } finally { store.close(); }
});
