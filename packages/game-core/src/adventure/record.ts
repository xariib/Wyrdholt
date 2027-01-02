import type { BuildSnapshot, FightRecord, ItemInstance } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { equippedInstances } from "../items/inventory";
import type { Profile } from "../profile/types";
import { adventureRulesVersion, buildRulesVersion } from "../rules/version";

/** The source copy can be modified or consumed after combat. Detach nested
 * values too, even on the fast path used for offline outcome records. */
function snapshot(item: ItemInstance): ItemInstance {
  const copy = { ...item };
  if (item.runes) copy.runes = [...item.runes];
  if (item.rolls) copy.rolls = { ...item.rolls };
  if (item.modifiers) copy.modifiers = [...item.modifiers];
  if (item.upgrade) copy.upgrade = { ...item.upgrade };
  if (item.seasonal) copy.seasonal = { ...item.seasonal, state: { ...item.seasonal.state } };
  if (item.provenance) copy.provenance = { ...item.provenance };
  return copy;
}

/** Snapshot all replay inputs, including the resolved rules and equipped copies. */
export function adventureFightRecord(
  profile: Profile, content: ContentIndex, build: BuildSnapshot,
  encounter: FightRecord["encounter"], startHp100: number | null,
  activeRuleIds: string[], seed: number, surgeAtMs?: number, equipped = equippedInstances(profile, build),
): FightRecord {
  return {
    format: build.promoted ? "emberbound-fight-record/3" : build.artifactAttackBp === undefined ? "emberbound-fight-record/1" : "emberbound-fight-record/2",
    rulesVersion: buildRulesVersion(build, equipped.values()) ??
      adventureRulesVersion(content, encounter, surgeAtMs !== undefined, build),
    ...(surgeAtMs === undefined ? {} : { surgeAtMs }),
    contentVersion: content.snapshot.contentVersion,
    contentHash: build.promoted ? content.promotionHash : content.hash,
    seed,
    build,
    itemInstances: Array.from(equipped.values(), snapshot),
    encounter,
    startHp100,
    activeRuleIds,
  };
}
