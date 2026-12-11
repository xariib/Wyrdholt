import type { SoloBossDef, ZoneDef } from "@emberbound/shared-types";
import { bossProgress, huntWeekAt, masteryRank, promotionCleared, riftUnlocked, riftWindowAt, type ContentIndex, type Profile } from "@emberbound/game-core";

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
  requirement?: string;
}

export function adventureGoals(profile: Profile, content: ContentIndex, now: number): AdventureGoal[] {
  const at = Math.max(now, profile.clock.lastSettledWallMs);
  const week = huntWeekAt(at), window = riftWindowAt(at);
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
  const hunts = [...content.hunts.values()];
  const unclaimed = (id: string) => {
    const state = bossProgress(profile, id);
    return (state?.huntCompletedWeek ?? -1) < week && (state?.huntWeek ?? -1) <= week;
  };
  const hunt = hunts.find(h => !h.rift && profile.adventure.zones[h.boss.unlockZoneId]?.cleared && unclaimed(h.boss.id));
  if (hunt) goals.push({ section: "hunts", boss: hunt.boss, start: true, detail: "Weekly Hunt available" });
  const rift = hunts.find(h => h.rift?.half === window.half);
  if (rift && riftUnlocked(profile) && window.index >= (profile.rift?.latestWindow ?? -1) && unclaimed(rift.boss.id)) {
    goals.push({ section: "rifts", boss: rift.boss, start: true, detail: "Rift open" });
  }
  if (trial && !trial.start) goals.push(trial);
  if (!goals.length && riftUnlocked(profile)) {
    const next = hunts.find(h => h.rift && h.rift.half !== window.half);
    if (next) goals.push({ section: "rifts", boss: next.boss, start: false, detail: next.rift!.half === 0 ? "Next Rift · Mon 00:00 UTC" : "Next Rift · Thu 00:00 UTC" });
  }
  return goals;
}
