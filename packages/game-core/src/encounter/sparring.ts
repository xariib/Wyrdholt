import type { BossFightRecord, FightRecord } from "@emberbound/shared-types";
import { applyPendingBuild, prepareFight, type PreparedFight } from "../adventure/run";
import { createBossFightRecord } from "../boss/attempt";
import type { PreparedBossFight } from "../boss/ladder";
import { ASHEN_KING_ID, riftUnlocked } from "../boss/progress";
import type { ContentIndex } from "../content";
import { deriveSeed } from "../math/prng";
import { cloneProfile } from "../profile/clone";
import type { Profile } from "../profile/types";
import { executeRecord } from "../replay/replay";

export type SparringTarget = FightRecord["encounter"] | BossFightRecord["encounter"];

export function sparringTargets(profile: Profile, content: ContentIndex): SparringTarget[] {
  const targets: SparringTarget[] = [];
  for (const zone of content.zones.values()) {
    const progress = profile.adventure.zones[zone.id];
    if (!zone.implemented || zone.hidden || !progress?.unlocked) continue;
    const reached = progress.cleared ? zone.stages.length : Math.max(zone.id === profile.adventure.zoneId ? 1 : 0, progress.bestStage);
    for (const stage of zone.stages.slice(0, reached)) targets.push({ zoneId: zone.id, stageIndex: stage.index });
  }
  for (const boss of content.soloBosses.values()) {
    if (content.hunts.get(boss.id)?.rift ? !riftUnlocked(profile) : !profile.adventure.zones[boss.unlockZoneId]?.cleared) continue;
    const tiers = boss.id === ASHEN_KING_ID ? Math.min(boss.tiers.length, (profile.ashenKing?.highestClearedTier ?? 0) + 1)
      : content.hunts.has(boss.id) ? 1 : 0;
    for (let tier = 1; tier <= tiers; tier++) targets.push({ bossId: boss.id, tier });
  }
  return targets;
}

export function sparringTargetKey(target: SparringTarget): string {
  return "zoneId" in target ? `zone/${target.zoneId}/${target.stageIndex}` : `boss/${target.bossId}/${target.tier}`;
}

/** Full-HP rehearsal of a reached encounter. Queued build choices are previewed on a copy. */
export function prepareSparringFight(profile: Profile, content: ContentIndex, target: SparringTarget, ruleId?: string): PreparedFight | PreparedBossFight {
  const key = sparringTargetKey(target);
  if (!sparringTargets(profile, content).some(choice => sparringTargetKey(choice) === key)) throw new Error("Reach this encounter to practice it.");
  if (ruleId !== undefined && (!("zoneId" in target) || !content.snapshot.sparringRules?.some(rule => rule.id === ruleId))) {
    throw new Error("Choose a practice condition for an Adventure stage.");
  }
  let player = profile;
  if (profile.pending || profile.contentVersion !== content.snapshot.contentVersion) {
    player = cloneProfile(profile);
    applyPendingBuild(player, content);
  }
  const seed = deriveSeed(player.masterSeed, `sparring/${key}`);
  if ("zoneId" in target) {
    const fight = prepareFight(player, content, { ...target, runIndex: seed, hp100: null }, {
      contentTimeMs: player.createdAtWallMs, recordEvents: true, extraRuleIds: ruleId ? [ruleId] : [],
    });
    return { ...fight, key: `${key}/${ruleId ?? "normal"}` };
  }
  const record = createBossFightRecord(player, content, { ...target, attemptIndex: 1 });
  record.seed = seed;
  return { ...executeRecord(content, record, { recordEvents: true }), record, key };
}
