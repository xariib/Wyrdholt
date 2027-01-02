import { milestoneGear, zoneMilestoneGold } from "../loot/targets";
import { recordDesign } from "./gearHistory";
import { canonicalJson } from "../hash/canonical";
import { fieldEventAt } from "../progression/fieldMissions";
import { refundRetiredTalents } from "../character/talents";
import { SLOT_ORDER, type BuildSnapshot, type ItemDef, type ItemInstance, type SlotId } from "@emberbound/shared-types";
import { fightResearch } from "../library/bonuses";
import { ASHEN_CROWN, ashenCrownAt } from "../boss/artifact";
import { promotionCleared } from "../boss/progress";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";

/**
 * Item-instance ownership.
 *
 * - Catalog definitions (ItemDef) live in content; owned copies are ItemInstance.
 * - Instance ids come from a per-character monotonic counter, so a replayed
 *   command sequence assigns identical ids (never random ids).
 * - `profile.inventory.instances` stays sorted by id, so lookups are O(log n).
 */

export function findInstance(profile: Profile, id: number): ItemInstance | undefined {
  const list = profile.inventory.instances;
  let lo = 0;
  let hi = list.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const item = list[mid];
    if (!item) break;
    if (item.id === id) return item;
    if (item.id < id) lo = mid + 1;
    else hi = mid - 1;
  }
  return undefined;
}

export function createInstance(
  profile: Profile,
  baseId: string,
  options: { isNew: boolean; provenance?: ItemInstance["provenance"] },
): ItemInstance {
  const id = profile.inventory.nextInstanceId;
  profile.inventory.nextInstanceId = id + 1;
  const instance: ItemInstance = { id, baseId, acquiredSeq: id, isNew: options.isNew };
  if (options.provenance) instance.provenance = options.provenance;
  // ids only grow, so appending keeps the list sorted.
  profile.inventory.instances.push(instance);
  recordDesign(profile, baseId);
  return instance;
}

export function canUseItem(item: ItemDef, classId: string, instance?: Pick<ItemInstance, "boundClassId">): boolean {
  return !item.classVariants && (item.classId === undefined || item.classId === classId)
    && (instance?.boundClassId === undefined || instance.boundClassId === classId);
}

/** Bind shared ownership once, keeping the archived item and recorded fights intact. */
export function bindLegacyEncounterGear(profile: Profile, content: ContentIndex): void {
  if (!content.snapshot.previousSharedUniqueCatalog || content.encounterVersions.includes(profile.contentVersion)) return;
  const classId = profile.character.activeClassId;
  for (const copy of profile.inventory.instances) {
    const item = content.items.get(copy.baseId);
    // Historical ownership records omit acquisition class.
    if (item?.uniqueEncounterId && !item.classId && !copy.boundClassId) copy.boundClassId = classId;
  }
  for (const [key, outfit] of Object.entries(profile.savedLoadouts ?? {})) {
    const owner = key.split("/")[0];
    for (const slot of SLOT_ORDER) {
      const copy = findInstance(profile, outfit[slot] ?? 0);
      if (copy?.boundClassId && copy.boundClassId !== owner) delete outfit[slot];
    }
  }
  const pending = profile.pending?.equipment;
  for (const slot of SLOT_ORDER) {
    const worn = findInstance(profile, profile.equipment[slot] ?? 0);
    if (worn?.boundClassId && worn.boundClassId !== classId) delete profile.equipment[slot];
    const copy = findInstance(profile, pending?.[slot] ?? 0);
    if (pending && copy?.boundClassId && copy.boundClassId !== (profile.pending?.activeClassId ?? classId)) delete pending[slot];
  }
}

/** Shared eligibility for Adventure loot and Forge outputs. Hunts award their named items separately. */
export function canDiscoverItem(item: ItemDef, classId: string, characterLevel: number): boolean {
  return !item.roadZoneId && !item.ancient && !item.pathId && !item.dungeonId && !item.uniqueEncounterId && !item.signature && !item.huntId && (!item.promotionBase || item.rarity === "mythic") && (item.minFindLevel ?? 1) <= characterLevel && canUseItem(item, classId);
}

export function discardIncompatiblePendingGear(profile: Profile, content: ContentIndex, classId: string): void {
  const equipment = profile.pending?.equipment;
  if (!equipment) return;
  for (const slot of SLOT_ORDER) {
    const instance = findInstance(profile, equipment[slot] ?? 0);
    if (instance && !canUseItem(content.item(instance.baseId), classId, instance)) delete equipment[slot];
  }
}

/** Keep owned gear when changing classes, but clear slots the new class cannot wear. */
export function reconcileEquipment(profile: Profile, content: ContentIndex, upgrade = false): boolean {
  const classId = profile.character.activeClassId;
  let changed = false;
  for (const slot of SLOT_ORDER) {
    const instance = findInstance(profile, profile.equipment[slot] ?? 0);
    if (!instance) continue;
    const item = content.item(instance.baseId);
    if (canUseItem(item, classId, instance)) continue;
    delete profile.equipment[slot];
    changed = true;
    if (slot === "weapon" && upgrade && !item.uniqueEncounterId) {
      // Preserve the tier of an old equipped weapon and keep the original copy intact.
      const replacement = content.snapshot.items.find(i => !i.roadZoneId && !i.uniqueEncounterId && i.slot === slot && i.rarity === item.rarity && i.classId === classId);
      if (!replacement) continue;
      const owned = profile.inventory.instances.find(i => i.baseId === replacement.id);
      if (owned) profile.equipment.weapon = owned.id;
      else if (Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) {
        profile.equipment.weapon = createInstance(profile, replacement.id, {
          isNew: false, provenance: { source: "class-gear-upgrade" },
        }).id;
      }
    }
  }
  for (const slot of SLOT_ORDER) {
    if (profile.equipment[slot] !== undefined || !content.snapshot.starterWeapons) continue;
    const replacement = profile.inventory.instances.find(i => {
      const item = content.item(i.baseId);
      return item.slot === slot && canUseItem(item, classId, i);
    });
    if (replacement) {
      profile.equipment[slot] = replacement.id;
      changed = true;
    }
  }
  return changed;
}

function unlockClearedExits(profile: Profile, content: ContentIndex): void {
  for (const zone of content.snapshot.zones) {
    if (!profile.adventure.zones[zone.id]?.cleared) continue;
    for (const next of zone.unlocks) {
      const progress = profile.adventure.zones[next] ??= { unlocked: true, cleared: false, bestStage: 0, completions: 0, checkpoint: null };
      progress.unlocked = true;
    }
  }
}

/** Apply the catalog upgrade once at a safe fight boundary. */
export function upgradeClassGear(profile: Profile, content: ContentIndex): boolean {
  if (!content.snapshot.starterWeapons || profile.contentVersion === content.snapshot.contentVersion) return false;
  // Existing clears unlock new exits at this same safe boundary, without replaying rewards.
  if (content.encounterVersions.includes(profile.contentVersion)) {
    if (content.snapshot.previousEnemyCatalog?.zones) unlockClearedExits(profile, content);
    profile.contentVersion = content.snapshot.contentVersion;
    return false;
  }
  bindLegacyEncounterGear(profile, content);
  // Only the live rollout balance is grandfathered. Never sum old event journals.
  if (content.talentTrees.get(profile.character.activeClassId)?.branches[0]?.hunt && profile.fieldMissions && !profile.fieldMissions.carry) {
    const saved=profile.fieldMissions;
    const event=fieldEventAt(profile.clock.lastSettledWallMs);
    if (event && event.event===Math.floor(saved.wave/42)) saved.carry=true;
  }
  const refunded = !!content.snapshot.masteryTalentCatalog && refundRetiredTalents(profile, content);
  let migrated = false;
  const legacyHuntCopies = new Map<string, number>();
  for (const instance of profile.inventory.instances) {
    const item = content.item(instance.baseId);
    if (item.huntId && content.snapshot.previousCatalog) {
      const base = item.promotionBase ?? item.id;
      legacyHuntCopies.set(base, (legacyHuntCopies.get(base) ?? 0) + 1);
    }
    const queued = profile.pending?.equipment?.[item.slot] === instance.id && profile.equipment[item.slot] !== instance.id;
    const classId = (queued ? profile.pending?.activeClassId : undefined) ?? profile.character.activeClassId;
    const replacement = item.classVariants?.[classId];
    if (replacement) {
      instance.baseId = replacement;
      recordDesign(profile, replacement);
      migrated = true;
    }
  }
  for (const [id, copies] of legacyHuntCopies) {
    (profile.discoveries ??= {})[id] ??= {misses:0,copies};
  }
  // A content update alone must not equip deliberately empty slots. Only the
  // legacy shared-item/class conversion needs equipment reconciliation.
  const incompatible = SLOT_ORDER.some(slot => {
    const instance = findInstance(profile, profile.equipment[slot] ?? 0);
    return instance && !canUseItem(content.item(instance.baseId), profile.character.activeClassId, instance);
  });
  const changed = (migrated || incompatible ? reconcileEquipment(profile, content, true) : false) || migrated;
  discardIncompatiblePendingGear(profile, content, profile.pending?.activeClassId ?? profile.character.activeClassId);
  for (const zone of content.snapshot.zones) {
    const old = profile.adventure.zones[zone.id];
    if (zone.stages.length === 20 && old && old.milestone === undefined) {
      const credit = old.cleared ? 15 : old.bestStage > 5 ? 5 : 0;
      old.milestone = credit;
      if (old.cleared) old.bestStage = zone.stages.length;
      for (const stage of [5, 10, 15]) if (stage <= credit) {
        profile.gold = Math.min(Number.MAX_SAFE_INTEGER, profile.gold + zoneMilestoneGold(zone.rewardOrder ?? zone.order, stage));
        const gear = milestoneGear(content, zone.order, stage, profile.character.activeClassId);
        if (gear && Number.isSafeInteger(profile.inventory.nextInstanceId + 1)) {
          createInstance(profile, gear.id, { isNew: true, provenance: { source: "milestone", zoneId: zone.id, stageIndex: stage - 1 } });
          profile.stats.itemsFound++;
        }
      }
    }
  }
  unlockClearedExits(profile, content);
  profile.contentVersion = content.snapshot.contentVersion;
  return changed || refunded;
}

/** References from active, queued and saved builds. A single-copy preview checks its own effects. */
export function referencedInstanceIds(profile: Profile): Set<number> {
  const ids = new Set<number>();
  for (const id of Object.keys(profile.pending?.tempering ?? {})) ids.add(Number(id));
  for (const slot of SLOT_ORDER) {
    const id = profile.equipment[slot];
    if (id !== undefined) ids.add(id);
    const queued = profile.pending?.equipment?.[slot];
    if (queued !== undefined && queued !== null) ids.add(queued);
  }
  for (const outfit of Object.values(profile.savedLoadouts ?? {})) {
    for (const id of Object.values(outfit)) ids.add(id);
  }
  return ids;
}

/** Bulk operations must also protect every modified copy. */
export function reservedInstanceIds(profile: Profile): Set<number> {
  const ids = referencedInstanceIds(profile);
  if (profile.gearHistory) for (const copy of profile.inventory.instances) {
    if (copy.tempering || copy.ancientOrder || copy.awakened || copy.runes) ids.add(copy.id);
  }
  return ids;
}

/** Build snapshot of the CURRENT (not pending) build. */
export function currentBuild(profile: Profile, shrine = profile.paths?.shrine, levels = profile.library?.levels): BuildSnapshot {
  const classId = profile.character.activeClassId;
  const equipment: Partial<Record<SlotId, number>> = {};
  for (const slot of SLOT_ORDER) {
    const id = profile.equipment[slot];
    if (id !== undefined) equipment[slot] = id;
  }
  const crown = profile.ashenKing && ashenCrownAt(profile.ashenKing.highestClearedTier);
  const talentIds = profile.character.talents?.[classId];
  const riftArt = profile.rift?.equipped[classId];
  const research = fightResearch(levels, classId);
  const relic = profile.relics?.active[classId];
  return {
    ...(relic && {relic}),
    ...(research ? { research } : {}),
    ...(shrine && Object.keys(shrine).length ? { shrine: { ...shrine } } : {}),
    characterLevel: profile.character.level,
    classId,
    masteryXp: profile.character.masteryXp[classId] ?? 0,
    equipment,
    artifactId: crown ? ASHEN_CROWN.id : null,
    ...(crown ? { artifactAttackBp: crown.attackBp } : {}),
    ...(promotionCleared(profile, classId) ? { promoted: true } as const : {}),
    ...(talentIds?.length ? { talentIds: [...talentIds] } : {}),
    ...(riftArt ? { riftArt: { ...riftArt } } : {}),
    ...(talentIds?.length && profile.character.huntTalentClasses?.includes(classId) ? { huntTalentPoint: true } as const : {}),
  };
}

/** Equipped instances as a map, for stat resolution and replay records. */
export function equippedInstances(profile: Profile, build: BuildSnapshot): Map<number, ItemInstance> {
  const map = new Map<number, ItemInstance>();
  for (const slot of SLOT_ORDER) {
    const id = build.equipment[slot];
    if (id === undefined) continue;
    const instance = findInstance(profile, id);
    if (!instance) throw new Error(`Equipped instance ${id} is not owned`);
    map.set(id, instance);
  }
  return map;
}

/** Match the item fields used by Gear and Training. Omit cosmetic flags and provenance. */
export function itemBonuses({ rolls, modifiers, upgrade, seasonal, tempering, awakened, runes }: ItemInstance): string {
  return rolls === undefined && modifiers === undefined && upgrade === undefined && seasonal === undefined && !tempering && !awakened && !runes
    ? "{}" : canonicalJson({ rolls, modifiers, upgrade, seasonal, tempering, awakened, runes });
}

/** A slot ID alone cannot distinguish changes to an owned copy between fights. */
export function equippedKey(instances: ReadonlyMap<number, ItemInstance>): string {
  let key = "";
  for (const item of instances.values()) {
    // Length prefix the variable part, including any nested modifiers.
    const bonuses = itemBonuses(item);
    key += "|" + item.id + "/" + item.baseId + "/" + (item.boundClassId ?? "") + "/" + bonuses.length + ":" + bonuses;
  }
  return key;
}

/**
 * Stable string key of a build's choices. Combine with equippedKey for live gear.
 * `masteryPart` lets callers key by rank (stats) or by exact XP (records).
 */
export function buildKey(build: BuildSnapshot, masteryPart?: number): string {
  const e = build.equipment;
  const art = build.riftArt;
  const talents = (build.talentIds?.length ? `|talents:${build.talentIds.join(",")}${build.huntTalentPoint ? "+hunt" : ""}` : "")
    + (art ? `|rift:${art.id}/${art.rank}` : "")
    + (build.relic ? "|relic:" + build.relic : "")
    + (build.shrine ? `|shrine:${canonicalJson(build.shrine)}` : "")
    + (build.research ? `|library:${canonicalJson(build.research)}` : "")
    + (build.elder && masteryPart===undefined ? `|elder:${canonicalJson(build.elder)}` : "");
  return `${build.classId}|${build.characterLevel}|${masteryPart ?? build.masteryXp}|${build.artifactId ?? "-"}|${e.weapon ?? "-"}|${e.head ?? "-"}|${e.chest ?? "-"}|${e.gloves ?? "-"}|${e.boots ?? "-"}|${e.ring ?? "-"}${build.artifactAttackBp === undefined ? "" : `|${build.artifactAttackBp}`}${build.promoted ? "|promoted" : ""}${talents}`;
}
