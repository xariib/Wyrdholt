import { collectionRolls, type ContentIndex, type Profile } from "@emberbound/game-core";
import type { EnemyArchetypeDef, StageDef, UniqueZoneEncounterDef, ZoneDef } from "@emberbound/shared-types";

export interface Habitat {
  zone: ZoneDef;
  stages: StageDef[];
  kind: "Common" | "Elite" | "Boss" | "Boss ally" | "Rare";
}

export interface Creature {
  id: string;
  name: string;
  sprite: string;
  habitats: Habitat[];
  enemy?: EnemyArchetypeDef;
  rare?: UniqueZoneEncounterDef;
  keywords: string;
}

// An elite formation can include common enemies. Classify by the actual
// formations in this region, including allies exclusive to the boss fight.
function role(id: string, stages: StageDef[]): Habitat["kind"] {
  if (stages.some(s => s.role === "boss" && s.enemies[0] === id)) return "Boss";
  if (stages.some(s => s.role === "elite" && s.enemies.every(e => e === id))) return "Elite";
  if (stages.some(s => s.role === "normal")) return "Common";
  return stages.some(s => s.role === "elite") ? "Elite" : "Boss ally";
}

export function bestiaryIndex(content: ContentIndex) {
  const regions = content.snapshot.zones.filter(z => z.implemented && !z.hidden);
  const creatures: Creature[] = [];
  for (const zone of regions) {
    const rare = zone.uniqueEncounter;
    if (!rare) continue;
    const drops = Object.values(rare.classLootPools ?? { shared: rare.lootPool }).flat().map(id => content.item(id).name);
    creatures.push({ id: rare.id, name: rare.name, sprite: rare.sprite, rare,
      habitats: [{ zone, stages: [], kind: "Rare" }],
      keywords: [rare.name, "unique encounter", rare.description, ...drops].join(" ").toLowerCase() });
  }
  for (const enemy of content.snapshot.enemies) {
    const habitats: Habitat[] = [];
    for (const zone of regions) {
      const stages = zone.stages.filter(s => s.enemies.includes(enemy.id) || s.floodEnemies?.includes(enemy.id));
      if (stages.length) habitats.push({ zone, stages, kind: role(enemy.id, stages) });
    }
    if (habitats.length) creatures.push({ id: enemy.id, name: enemy.name, sprite: enemy.sprite, enemy, habitats,
      keywords: (enemy.name + " " + enemy.damageType).toLowerCase() });
  }
  creatures.sort((a, b) => a.habitats[0]!.zone.order - b.habitats[0]!.zone.order);
  return { regions, creatures };
}

export function bestiaryMatches(creatures: Creature[], region: string, search: string) {
  const query = search.trim().toLowerCase();
  return creatures.flatMap(creature => {
    const habitat = creature.habitats.find(h => (!region || h.zone.id === region) &&
      (creature.keywords.includes(query) || h.zone.name.toLowerCase().includes(query) || h.kind.toLowerCase().includes(query)));
    return habitat ? [{ creature, habitat }] : [];
  });
}

/** bestStage is a one-based entry record. It does not record enemy deaths. */
export function habitatProgress(profile: Profile, habitat: Habitat) {
  const { zone, stages } = habitat;
  const progress = profile.adventure.zones[zone.id];
  const unlocked = !!progress?.unlocked;
  const reached = progress?.cleared ? zone.stages.length : Math.max(progress?.bestStage ?? 0, progress?.milestone ?? 0);
  const first = stages[0];
  const canFarm = unlocked && (!!progress?.cleared || habitat.kind === "Rare" || stages.some(s => s.index === zone.trailStageIndex));
  return { unlocked, reached, first, canFarm, cleared: !!progress?.cleared };
}

export function rareProgress(profile: Profile, content: ContentIndex, zone: ZoneDef) {
  const pool = content.uniqueRewardPool(zone.id, profile.character.activeClassId);
  const found = pool.filter(id => (profile.discoveries?.[id]?.copies ?? 0) > 0).length;
  const last = profile.uniqueEncounters?.lastResult;
  return { found, total: pool.length, last: last?.uniqueId === zone.uniqueEncounter?.id ? last?.outcome : undefined };
}

export function stageRanges(stages: StageDef[]) {
  const runs: string[] = [];
  for (let i = 0; i < stages.length; i++) {
    const first = stages[i]!.index + 1;
    while (i + 1 < stages.length && stages[i + 1]!.index === stages[i]!.index + 1) i++;
    const last = stages[i]!.index + 1;
    runs.push(first === last ? String(first) : first + "–" + last);
  }
  return runs.join(", ");
}

export function stageSources(habitat: Habitat, content: ContentIndex) {
  const { zone, stages } = habitat;
  const rolls = [...collectionRolls(zone)];
  return (["normal", "elite", "boss"] as const).flatMap(role => {
    const group = stages.filter(s => s.role === role);
    if (!group.length) return [];
    // Excludes the separate cache roll, which shares the boss stage.
    const roll = rolls.find(r => r.kind === role)!;
    return [{ role, ranges: stageRanges(group), table: content.lootTable(roll.tableId),
      fullChanceMs: roll.timed ? content.snapshot.config.lootFullChanceMs : 0 }];
  });
}

export function encounterHint(enemy: EnemyArchetypeDef, habitat: Habitat) {
  const { zone, stages } = habitat;
  const shield = enemy.mirrorGuard;
  if (shield?.lastRoot) return "Every " + shield.periodMs / 1000 + "s the shield switches between magic and physical. Matching direct hits deal " +
    shield.reductionBp / 100 + "% less damage. At " + shield.lastRoot.thresholdBp / 100 + "% HP the shield breaks. Finish him within " +
    shield.lastRoot.telegraphMs / 1000 + "s to stop one magic hit at " + shield.lastRoot.hitBp / 100 + "% power.";
  if (enemy.mirrorGuard) return "The shield changes every " + enemy.mirrorGuard.periodMs / 1000 +
    "s. Direct hits of the shown type deal " + enemy.mirrorGuard.reductionBp / 100 + "% less damage. Damage over time bypasses it.";
  const boss = stages.find(s => s.role === "boss");
  if (boss && boss.enemies[0] === enemy.id) {
    const allies = boss.enemies.length - 1;
    if (allies) return "Fights alongside " + (allies === 1 ? "one ally" : allies + " allies") + ". Clear the entire group to win.";
    return "Fights alone. Single-target attacks concentrate damage on the boss.";
  }
  if (stages.some(s => s.floodEnemies?.includes(enemy.id) && !s.enemies.includes(enemy.id))) {
    return "An extra ray joins at high tide. Use area attacks.";
  }
  if (enemy.armor >= 8) return "Heavy armor reduces physical damage. Magic attacks count half the target’s armor.";
  if (enemy.damageType === "magic") return "Its magic strikes count half your armor. Ward can absorb the damage.";
  const pack = stages.find(s => s.enemies.filter(id => id === enemy.id).length > 1);
  if (pack) return "Several fight together on " + zone.name + " stage " + (pack.index + 1) + ". Split attacks can hit more than one.";
  return "Physical strikes face your full armor. Ward absorbs damage before it reaches your health.";
}
