import { SLOT_ORDER, type BuildSnapshot, type DamageType, type ItemEffectDef, type ItemInstance, type MechanicDef } from "@emberbound/shared-types";
import type { ContentIndex } from "../content";
import { applyBp, BP, HP_SCALE, mulDivRound } from "../math/fixed";
import { researchEffects } from "../library/research";
import { applyClassStudies } from "../library/classes";
import { applyGeneralStudies, type CombatStudy } from "../library/general";
import { awakenedItem } from "../items/awakening";
import { resolveRunestones, type RuneId } from "../items/runestones";
import { applyTechniqueBonus, masteryRank, resolveClassMechanics } from "./progression";
import { talentsForBuild } from "./talents";
import { canUseItem } from "../items/inventory";

export interface HeroStats {
  studyCombat?: CombatStudy;
  healingBp?: number;
  classId: string;
  level: number;
  masteryRank: number;
  maxHp100: number;
  attack100: number;
  armor: number;
  attackRateMilli: number;
  critBp: number;
  damageType: DamageType;
  /** Class mechanics first (technique order), then item effects in slot order. */
  mechanics: MechanicDef[];
  /** Parallel to `mechanics`: where each mechanic comes from. */
  mechanicSources: ("class" | "item")[];
  /** Display-only totals (whole units). */
  display: { hp: number; attack: number; armor: number; attackRateMilli: number; critBp: number };
  activeEffects: { name: string; source: "class" | "item" }[];
}

export function equippedSetCounts(content: ContentIndex, build: Pick<BuildSnapshot, "equipment" | "classId">, instances: ReadonlyMap<number, ItemInstance>): Map<string, number> {
  const counts = new Map<string, number>();
  if (!content.gearSets.size) return counts;
  for (const slot of SLOT_ORDER) {
    const copy = instances.get(build.equipment[slot] ?? 0);
    if (!copy) continue;
    const item = content.item(copy.baseId);
    if (item.gearSetId && item.slot === slot && canUseItem(item, build.classId, copy)) {
      counts.set(item.gearSetId, (counts.get(item.gearSetId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Resolve a build snapshot into combat stats. Deterministic and integer-only.
 * `instances` must contain every equipped instance id.
 */
export function resolveHeroStats(
  content: ContentIndex,
  build: BuildSnapshot,
  instances: ReadonlyMap<number, ItemInstance>,
): HeroStats {
  const cls = content.classDef(build.classId);
  if (!cls.implemented) throw new Error(`Class ${cls.id} is not implemented in this build`);
  const track = content.track(cls.masteryTrackId);
  const level = build.characterLevel;
  const rank = masteryRank(content, cls.id, build.masteryXp);
  const lv = level - 1;

  const baseAttack = cls.base.attack + cls.growth.attack * lv;
  // Mastery foundation in hundredths of attack (rules 0.3.0): every rank adds its share, so
  // no rank rounds to +0 (with whole units, a level-11 Monk gained nothing from M6 to M7).
  const foundation100 = mulDivRound(baseAttack * HP_SCALE, track.foundationAttackBpPerRank * (rank - 1), BP);
  let hp = cls.base.hp + cls.growth.hp * lv;
  let attack = baseAttack;
  let armor = cls.base.armor + cls.growth.armor * lv;
  let attackRateMilli = cls.base.attackRateMilli;
  let critBp = cls.base.critBp;

  const mechanics = resolveClassMechanics(content, cls.id, rank);
  const mechanicSources: ("class" | "item")[] = mechanics.map(() => "class");
  const activeEffects: HeroStats["activeEffects"] = track.techniques
    .filter((t) => t.unlockRank <= rank)
    .map((t) => ({ name: t.name, source: "class" as const }));

  if (build.riftArt) {
    const art = content.riftArts.get(build.riftArt.id);
    const rank = art?.ranks[build.riftArt.rank - 1];
    if (!art || art.classId !== cls.id || !rank) throw new Error("Invalid equipped Rift Art");
    mechanics.push({ ...rank.mechanic });
    mechanicSources.push("class");
    activeEffects.push({ name: art.name, source: "class" });
  }
  // Replace only the basic technique. Training still adds its earned bonuses.
  const chest = instances.get(build.equipment.chest ?? 0);
  if (chest?.tempering?.startsWith("legend") && canUseItem(content.item(chest.baseId), cls.id, chest)) {
    const technique = mechanics.find((m,i) => mechanicSources[i] === "class" &&
      (cls.id === "warrior" ? m.id === "retaliation" : cls.id === "mage" ? m.id === "arcane_ward"
        : cls.id === "ranger" ? m.id === "split_arrow" : m.id === "restoring_rhythm"));
    if (technique) {
      if (cls.id === "warrior") Object.assign(technique,{chanceBp:7000,potencyBp:5000});
      if (cls.id === "mage") Object.assign(technique,{every:2,potencyBp:350});
      if (cls.id === "ranger") Object.assign(technique,{every:1,targets:1,potencyBp:6000});
      if (cls.id === "monk") Object.assign(technique,{cooldownMs:4000,potencyBp:1500});
      activeEffects.push({name:"Quickened technique",source:"item"});
    }
  }
  const classStudy = applyClassStudies(build, mechanics, activeEffects);
  const selected = talentsForBuild(content,build);
  const conversion = selected.some(t=>t.mechanic?.kind==="path_release" && t.mechanic.alternate);
  for (const talent of selected) {
    if (conversion && talent.mechanic?.kind==="path_release" && !talent.mechanic.alternate) continue;
    hp += talent.stats?.hp ?? 0;
    attack += talent.stats?.attack ?? 0;
    armor += talent.stats?.armor ?? 0;
    attackRateMilli += talent.stats?.attackRateMilli ?? 0;
    critBp += talent.stats?.critBp ?? 0;
    if (talent.techniqueBonus) applyTechniqueBonus(mechanics, talent.techniqueBonus);
    if (talent.mechanic) {
      mechanics.push({ ...talent.mechanic });
      mechanicSources.push("class");
      activeEffects.push({ name: talent.name, source: "class" });
    }
  }

  const sets = equippedSetCounts(content, build, instances);
  let attackRune = false, lifeRune = false;
  let sockets: RuneId[][] | undefined;
  function addGearEffect(effect: ItemEffectDef) {
    for (const mechanic of effect.mechanics) {
      mechanics.push({ ...mechanic });
      mechanicSources.push("item");
    }
    activeEffects.push({ name: effect.name, source: "item" });
  }
  for (const slot of SLOT_ORDER) {
    const instanceId = build.equipment[slot];
    if (instanceId === undefined) continue;
    const instance = instances.get(instanceId);
    if (!instance) throw new Error(`Equipped instance ${instanceId} missing from snapshot`);
    const base = content.item(instance.baseId);
    const item = instance.awakened ? awakenedItem(base) : base;
    if (item.slot !== slot) throw new Error(`Item ${item.id} cannot be equipped in ${slot}`);
    if ((item.uniqueZoneId || instance.boundClassId || (item.classId && content.talentTrees.get(cls.id)?.branches[0]?.hunt)) && !canUseItem(item, cls.id, instance)) continue;
    hp += item.stats.hp ?? 0;
    if (instance.runes) (sockets ??= []).push(instance.runes);
    attack += item.stats.attack ?? 0;
    armor += item.stats.armor ?? 0;
    attackRateMilli += item.stats.attackRateMilli ?? 0;
    critBp += item.stats.critBp ?? 0;
    if (instance.tempering === "vitality" && slot === "weapon") {
      attack -= 2;
      hp += 15;
      activeEffects.push({name:"Vitality",source:"item"});
    }
    if (slot === "chest" && instance.tempering) {
      attackRune = instance.tempering.endsWith("ember");
      lifeRune = instance.tempering.endsWith("oak");
      if (attackRune || lifeRune) activeEffects.push({name:attackRune?"Ember rune":"Oak rune",source:"item"});
    }
    // The original Last Stand ring retains its individual effect with one piece.
    if (item.effect && (item.pathId === "stand" || !item.gearSetId || (sets.get(item.gearSetId) ?? 0) >= 2)) addGearEffect(item.effect);
  }
  for (const [id, count] of sets) {
    const set = content.gearSets.get(id)!;
    if (count >= 4) addGearEffect(set.four);
    if (count === 6) {
      addGearEffect(set.six);
      addGearEffect(set.complete);
    }
  }

  const stones = build.relic || sockets ? resolveRunestones(build.relic, sockets ?? [], (name,mechanic)=>{
    if (mechanic) {
      mechanics.push(mechanic);
      mechanicSources.push("item");
    }
    activeEffects.push({name,source:"item"});
  }) : undefined;
  const studyCombat = build.research && applyGeneralStudies(build, (name,mechanic)=>{
    if (mechanic) {
      mechanics.push(mechanic);
      mechanicSources.push("class");
    }
    activeEffects.push({name,source:"class"});
  });
  claimStatusOwnership(mechanics);

  let attack100 = attack * HP_SCALE + foundation100;
  if (build.artifactAttackBp !== undefined) attack100 = mulDivRound(attack100, BP + build.artifactAttackBp, BP);
  if (build.promoted) {
    const promotion = content.promotions.get(cls.id);
    if (!promotion) throw new Error(`Unknown promotion for ${cls.id}`);
    attack100 = mulDivRound(attack100, BP + promotion.attackBp, BP);
    activeEffects.push({ name: promotion.name, source: "class" });
  }
  if (build.seasonRelicAttackBp !== undefined) attack100 = mulDivRound(attack100, BP + build.seasonRelicAttackBp, BP);
  if (attackRune) attack100 = mulDivRound(attack100, 10200, BP);
  let maxHp100 = lifeRune ? mulDivRound(hp * HP_SCALE, 10300, BP) : hp * HP_SCALE;
  // Shrine and research are additive. Round once after all flat gear bonuses.
  const study = build.research && researchEffects({ levels: build.research });
  const healthBp = 100 * (build.shrine?.oak ?? 0) + (study?.hpBp ?? 0) + (classStudy?.hpBp ?? 0) + (stones?.hpBp ?? 0);
  const armorBp = 100 * (build.shrine?.roots ?? 0) + (study?.armorBp ?? 0) + (classStudy?.armorBp ?? 0) + (stones?.armorBp ?? 0);
  const speedBp = (study?.attackSpeedBp ?? 0) + (classStudy?.hasteBp ?? 0);
  const criticalBp = (study?.criticalBp ?? 0) + (classStudy?.criticalBp ?? 0) + (stones?.criticalBp ?? 0);
  if (healthBp) maxHp100 = applyBp(maxHp100, BP + healthBp);
  if (build.shrine?.edge || study?.attackBp) attack100 = applyBp(attack100, BP + 50 * (build.shrine?.edge ?? 0) + (study?.attackBp ?? 0));
  if (armorBp) armor = applyBp(armor, BP + armorBp);
  if (speedBp) attackRateMilli = applyBp(attackRateMilli, BP + speedBp);
  if (criticalBp) critBp = Math.min(BP, critBp + criticalBp);
  return {
    ...(studyCombat && {studyCombat}),
    ...(study?.healingBp ? { healingBp: study.healingBp } : {}),
    classId: cls.id,
    level,
    masteryRank: rank,
    maxHp100,
    attack100,
    armor,
    attackRateMilli,
    critBp,
    damageType: cls.damageType,
    mechanics,
    mechanicSources,
    display: { hp: Math.round(maxHp100 / HP_SCALE), attack: Math.round(attack100 / HP_SCALE), armor, attackRateMilli, critBp },
    activeEffects,
  };
}

/**
 * One owner per hero status line (C2). Class mechanics come first, then items in slot order;
 * a later mechanic that names a status already owned by another mechanic gets its own line,
 * `${statusId}:${mechanicId}` (e.g. Bloodletter's Rend on a Warrior becomes `bleed:rend`).
 * Each line keeps its own stacks, parameters and damage attribution, so a class Bleed and an
 * item Bleed never overwrite each other. Content without such overlaps is unchanged.
 */
function claimStatusOwnership(mechanics: MechanicDef[]): void {
  const owner = new Map<string, string>();
  for (let i = 0; i < mechanics.length; i += 1) {
    const m = mechanics[i]!;
    if (m.kind !== "on_hit_dot" && m.kind !== "nth_hit_haste") continue;
    const current = owner.get(m.statusId);
    if (current === undefined) {
      owner.set(m.statusId, m.id);
    } else if (current !== m.id) {
      const statusId = `${m.statusId}:${m.id}`;
      mechanics[i] = { ...m, statusId };
      owner.set(statusId, m.id);
    }
  }
}
