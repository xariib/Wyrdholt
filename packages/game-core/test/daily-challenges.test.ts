import { describe, expect, it } from "vitest";
import { activeBossAttempt, applyCommand, dailyHuntsAt, prepareBossFight, serializeSave, parseSave, simulateOffline } from "@emberbound/game-core";
import { content, newProfile, setLevel, setMastery } from "./helpers";

const day = 86_400_000;
const origin = Date.UTC(2026, 10, 23);
describe("daily challenge calendar", () => {
  it("offers one boss per region and one Rift, with different gear on successive days", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 4; d++) {
      const current = dailyHuntsAt(content, origin + d * day);
      const next = dailyHuntsAt(content, origin + (d + 1) * day);
      expect(current).toHaveLength(4);
      for (const hunt of current) {
        seen.add(hunt.boss.id);
        expect(next.some(h => h.boss.id === hunt.boss.id)).toBe(false);
        expect(next.some(h => h.rewards.mage === hunt.rewards.mage)).toBe(false);
        expect(content.item(hunt.rewards.mage!)).toMatchObject({ classId: "mage", huntId: hunt.boss.id });
      }
    }
    expect(seen.size).toBe(10);
  });

  it("finishes a pre-update Hunt at its old payout and migrates to daily payouts on the next entry", () => {
    const old = content.forFightVersion("emberbound-content/0.24.0-loot-rules");
    const profile = newProfile(713, "warrior", "mage");
    profile.contentVersion = old.snapshot.contentVersion;
    profile.adventure.zones.greenfields!.cleared = true;
    setLevel(profile, 25);
    setMastery(profile, "warrior", 12);
    const start = { type: "startBoss", bossId: "hunt_brambleback", tier: 1, autoPush: false } as const;
    expect(applyCommand(profile, old, start, { contentTimeMs: origin - 1 }).ok).toBe(true);
    const record = activeBossAttempt(profile)!;
    const fight = prepareBossFight(content, record, false)!;
    expect(fight.summary.outcome).toBe("victory");
    const before = profile.character.xp;
    simulateOffline(profile, content, fight.summary.durationMs, origin - 1);
    expect(profile.character.xp - before).toBe(old.hunts.get(start.bossId)!.xp);
    expect(applyCommand(profile, content, start, { contentTimeMs: origin + day / 2 }).ok).toBe(true);
    expect(parseSave(serializeSave(profile, origin + day / 2)).ok).toBe(true);
    const current = prepareBossFight(content, activeBossAttempt(profile)!, false)!;
    const beforeDaily = profile.character.xp;
    simulateOffline(profile, content, current.summary.durationMs, origin + day / 2);
    expect(profile.character.xp - beforeDaily).toBe(content.hunts.get(start.bossId)!.xp);
    expect(parseSave(serializeSave(profile, origin + day / 2)).ok).toBe(true);
  });
});
