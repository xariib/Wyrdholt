import assert from "node:assert/strict";
import { CONTENT } from "@emberbound/game-content";
import { applyCommand, ContentIndex, parseSave, serializeSave } from "@emberbound/game-core";

const content = new ContentIndex(CONTENT);

/** Seed 76 has no sightings in the first 480 eligible minutes of these ordinary farm fixtures. */
export function seedUninterruptedFarm(context) {
  return context.addInitScript(() => {
    const randomValues = Crypto.prototype.getRandomValues;
    Crypto.prototype.getRandomValues = function (array) {
      if (!(array instanceof Uint32Array) || array.length !== 1) return randomValues.call(this, array);
      array[0] = 76;
      return array;
    };
  });
}

/** Place a disposable character in the encounter a visual or offline test needs. */
export async function startZoneFixture(page, zoneId, prepareProfile) {
  const { raw, now } = await page.evaluate(() => ({ raw: window.__ember.exportSave(), now: Date.now() }));
  const saved = parseSave(raw);
  assert(saved.ok);
  const profile = saved.profile;
  prepareProfile?.(profile, content);
  profile.adventure.zones[zoneId].unlocked = true;
  assert(applyCommand(profile, content, { type: "startPush", zoneId }, { contentTimeMs: now }).ok);
  await page.getByRole("button", { name: "Developer tools" }).click();
  await page.getByLabel("Save text to import").fill(serializeSave(profile, now));
  await page.getByRole("button", { name: "Review pasted save" }).click();
  await page.getByRole("button", { name: "Confirm replacement" }).click();
  await page.getByLabel("Save text to import").waitFor({ state: "hidden" });
  await page.locator(".zone-context .zone-name").filter({ hasText: content.zone(zoneId).name }).waitFor();
}
