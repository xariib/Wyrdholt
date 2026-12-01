import type { BuildSnapshot, FightRecord } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { equippedInstances } from "../items/inventory";
import type { Profile } from "../profile/types";
import { LONG_TERM_RULES_VERSION, RULES_VERSION } from "../rules/version";

/** Snapshot all replay inputs, including the resolved rules and equipped copies. */
export function adventureFightRecord(
  profile: Profile, content: ContentIndex, build: BuildSnapshot,
  encounter: FightRecord["encounter"], startHp100: number | null,
  activeRuleIds: string[], seed: number, keepSnapshot: boolean,
): FightRecord {
  const instances = [...equippedInstances(profile, build).values()];
  return {
    format: build.promoted ? "emberbound-fight-record/3" : build.artifactAttackBp === undefined ? "emberbound-fight-record/1" : "emberbound-fight-record/2",
    rulesVersion: build.promoted ? LONG_TERM_RULES_VERSION : RULES_VERSION,
    contentVersion: content.snapshot.contentVersion,
    contentHash: build.promoted ? content.promotionHash : content.hash,
    seed,
    build,
    itemInstances: keepSnapshot ? instances.map(item => ({ ...item })) : instances,
    encounter,
    startHp100,
    activeRuleIds,
  };
}
