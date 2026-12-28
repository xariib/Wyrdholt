import {
  applyPendingBuild, canonicalJson, cloneProfile, findInstance, LOADOUT_SLOTS, loadoutKey,
  sparringTargets, sparringTargetKey, type ContentIndex, type Profile, type SparringTarget,
  type TrainingBuild,
} from "@emberbound/game-core";
import { SLOT_ORDER, type CombatRecord, type ItemDef } from "@emberbound/shared-types";
import { SLOT_LABELS } from "./format";
import { talentEffectName } from "./activeEffects";
import { groupsForSlot, itemBonuses, pickInstance } from "./gearModel";

export interface TrainingChoice {
  key: string;
  label: string;
  build: TrainingBuild;
  item?: ItemDef;
}

function opponent(content: ContentIndex, target: SparringTarget) {
  const key = sparringTargetKey(target);
  if ("bossId" in target) {
    const boss = content.soloBosses.get(target.bossId)!;
    const label = content.hunts.has(boss.id) ? boss.name : boss.name + " · Tier " + target.tier;
    return { key, label, name: boss.name, sprite: boss.sprite, zone: content.zone(boss.unlockZoneId), target };
  }
  const zone = content.zone(target.zoneId);
  const stage = zone.stages[target.stageIndex]!;
  const enemies = stage.enemies.map(id => content.enemy(id));
  const lead = enemies[0]!;
  const name = lead.name + (stage.floodEnemies ? " · " + enemies.length + "–" + stage.floodEnemies.length + " foes" :
    enemies.length > 1 ? " +" + (enemies.length - 1) : "");
  return { key, label: zone.name + " · " + (stage.index + 1) + " · " + name, name, sprite: lead.sprite, zone, target };
}

/** Keep selectors, single trials and 100-pair runs on one point in time while Farm carries on. */
export function trainingSetup(profile: Profile, content: ContentIndex) {
  const snapshot = cloneProfile(profile);
  delete snapshot.uniqueEncounters;
  applyPendingBuild(snapshot, content);
  const opponents = sparringTargets(snapshot, content).map(target => opponent(content, target));
  const latest = opponents.filter(({ target }) => "zoneId" in target && target.zoneId === snapshot.adventure.zoneId).at(-1);
  const cls = snapshot.character.activeClassId;
  const choices: TrainingChoice[] = [
    { key: "current", label: profile.pending ? "Current + queued" : "Current build", build: { kind: "current" } },
  ];
  for (const slot of LOADOUT_SLOTS) {
    const key = loadoutKey(cls, slot);
    if (!snapshot.savedLoadouts?.[key]) continue;
    choices.push({ key: "loadout:" + slot, label: slot + " · " + (snapshot.loadoutBuilds?.[key]?.name ?? "Saved gear"),
      build: { kind: "loadout", slot } });
  }
  for (const slot of SLOT_ORDER) {
    for (const group of groupsForSlot(snapshot, content, slot)) {
      if (group.equippedHere) continue;
      const instanceId = pickInstance(snapshot, group, slot);
      choices.push({ key: "item:" + instanceId, item: group.item, build: { kind: "item", instanceId },
        label: SLOT_LABELS[slot] + " · " + group.item.name + " #" + instanceId });
    }
  }
  return { snapshot, choices, opponents, latest: latest ?? opponents[0] };
}

/** A slot may have been overwritten, or a copy consumed since the snapshot. The command still validates ownership. */
export function sameTrainingChoice(before: Profile, now: Profile, build: TrainingBuild) {
  const cls = before.character.activeClassId;
  if (now.character.activeClassId !== cls || now.pending?.activeClassId || before.masterSeed !== now.masterSeed
    || before.createdAtWallMs !== now.createdAtWallMs) return false;
  const matches = (id: number) => {
    const item = findInstance(before, id);
    const live = findInstance(now, id);
    return !!item && !!live && item.baseId === live.baseId && item.boundClassId === live.boundClassId && itemBonuses(item) === itemBonuses(live);
  };
  if (build.kind === "item") return matches(build.instanceId);
  if (build.kind !== "loadout") return false;
  const slot = loadoutKey(cls, build.slot);
  const signature = (p: Profile) => canonicalJson([p.savedLoadouts?.[slot] ?? null, p.loadoutBuilds?.[slot] ?? null]);
  const equipment = before.savedLoadouts?.[slot];
  return !!equipment && signature(before) === signature(now) && Object.values(equipment).every(matches);
}

export function effectNames(content: ContentIndex, record: CombatRecord) {
  const { build } = record;
  const names = new Map<string, string>();
  const cls = content.classDef(build.classId);
  const techniques = content.tracks.get(cls.masteryTrackId)?.techniques ?? [];
  for (const technique of techniques) {
    for (const m of technique.add ?? []) names.set(m.id, technique.name);
  }
  for (const branch of content.talentTrees.get(cls.id)?.branches ?? []) {
    for (const node of [...branch.nodes, ...branch.hunt ?? []]) {
      for (const talent of [node, node.alternative]) {
        if (talent?.mechanic) names.set(talent.mechanic.id, talentEffectName(talent, techniques));
      }
    }
  }
  const art = build.riftArt && content.riftArts.get(build.riftArt.id);
  if (art) for (const rank of art.ranks) names.set(rank.mechanic.id, art.name);
  for (const copy of record.itemInstances) {
    const item = content.item(copy.baseId);
    const set = item.gearSetId && content.gearSets.get(item.gearSetId);
    for (const effect of [item.effect, ...set ? [set.four, set.six, set.complete] : []]) {
      if (effect) for (const m of effect.mechanics) names.set(m.id, effect.name);
    }
  }
  for (const id of record.activeRuleIds) names.set(id, content.rules.get(id)?.name ?? id);
  return names;
}
