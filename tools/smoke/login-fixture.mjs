import { createHash } from "node:crypto";
import { createProfile, serializeSave } from "@emberbound/game-core";

// Use a real username enrollment on the disposable authority. Never target a hosted world.
export async function linkFixture(post, content, name, activeClassId, at = Date.now()) {
  const profile = createProfile(content, { name, activeClassId, alternateClassId: activeClassId === "mage" ? "monk" : "mage",
    nowWallMs: at, masterSeed: 11 });
  const token = createHash("sha256").update(crypto.randomUUID()).digest("base64url");
  const receipt = await post("cloud/link", { username: name.toLowerCase().replaceAll(" ", "_"),
    salt: "a".repeat(32), save: serializeSave(profile, at) }, token);
  return { ...receipt, token };
}
