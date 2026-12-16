import type { SoloBossDef, ZoneDef } from "@emberbound/shared-types";
import { bossProgress, dailyHuntsAt, masteryRank, promotionCleared, riftUnlocked, riftWindowAt, type ContentIndex, type Profile } from "@emberbound/game-core";

export function playableZones(content: ContentIndex): ZoneDef[] {
  return content.snapshot.zones.filter((z) => z.implemented && !z.hidden).sort((a, b) => a.order - b.order);
}

/**
 * The safe Farm target after a failed Push: the highest cleared zone, or the first
 * zone's trail when nothing is cleared yet (the same choice offline catch-up makes).
 */
export function safeFarmZone(profile: Profile, content: ContentIndex): ZoneDef {
  const zones = playableZones(content);
  const cleared = zones.filter((z) => profile.adventure.zones[z.id]?.cleared);
  return cleared[cleared.length - 1] ?? zones[0]!;
}

export interface AdventureGoal {
  section: "trials" | "hunts" | "rifts";
  boss: SoloBossDef;
  start: boolean;
  detail: string;
  title?: string;
  requirement?: string;
}

export function adventureGoals(profile: Profile, content: ContentIndex, now: number): AdventureGoal[] {
  const at = Math.max(now, profile.clock.lastSettledWallMs);
  const window = riftWindowAt(at);
  const classId = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const promotion = content.promotions.get(classId);
  const goals: AdventureGoal[] = [];
  let trial: AdventureGoal | undefined;
  if (promotion && !promotionCleared(profile, classId)) {
    const level = profile.character.level, mastery = masteryRank(content, classId, profile.character.masteryXp[classId] ?? 0);
    const cleared = !!profile.adventure.zones[promotion.boss.unlockZoneId]?.cleared;
    const qualified = level >= promotion.level && mastery >= promotion.mastery;
    const requirement = cleared ? undefined : "Clear " + content.zone(promotion.boss.unlockZoneId).name;
    trial = { section: "trials", boss: promotion.boss, start: qualified && cleared, requirement,
      detail: qualified ? requirement ?? "Promotion ready" : `Lv ${level}/${promotion.level} · Mastery ${mastery}/${promotion.mastery}` };
    if (trial.start) goals.push(trial);
  }
  const hunts = dailyHuntsAt(content, at);
  const unclaimed = (id: string) => {
    const state = bossProgress(profile, id);
    return (state?.huntCompletedDay ?? -1) < window.index && (state?.huntDay ?? -1) <= window.index;
  };
  const hunt = hunts.find(h => !h.rift && profile.adventure.zones[h.boss.unlockZoneId]?.cleared && unclaimed(h.boss.id));
  if (hunt) goals.push({ section: "hunts", boss: hunt.boss, start: true, detail: "Daily Hunt available" });
  const rift = hunts.find(h => h.rift);
  if (rift && !riftUnlocked(profile) && !goals.length && profile.adventure.zoneId === "greenfields") {
    return [{ section: "rifts", boss: rift.boss, title: "Unlock Rifts", start: false, detail: "Defeat the stage 5 elite" }];
  }
  if (rift && riftUnlocked(profile) && window.index >= (profile.rift?.latestWindow ?? -1) && unclaimed(rift.boss.id)) {
    goals.push({ section: "rifts", boss: rift.boss, start: true, detail: "Rift open" });
  }
  if (trial && !trial.start) goals.push(trial);
  if (!goals.length && riftUnlocked(profile)) {
    const next = dailyHuntsAt(content, window.endsAtMs).find(h => h.rift);
    if (next) goals.push({ section: "rifts", boss: next.boss, start: false, detail: next.rift!.half === 0 ? "Next Rift · Mon 00:00 UTC" : "Next Rift · Thu 00:00 UTC" });
  }
  return goals;
}
