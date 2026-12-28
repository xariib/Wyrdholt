import type {
  ClassDef,
  ContentSnapshot,
  DungeonDef,
  EnemyArchetypeDef,
  ItemDef,
  GearSetDef,
  HuntDef,
  RiftArtDef,
  LootTableDef,
  MasteryTrackDef,
  ProgressionDef,
  RaidDef,
  PromotionDef,
  RarityDef,
  RuleDef,
  SeasonDef,
  SoloBossDef,
  SoloBossTierDef,
  TalentTreeDef,
  ZoneDef,
} from "@emberbound/shared-types";
import { checkMechanic, validateKits } from "./kits";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { geometricCurveTotals, stepTotals } from "../math/fixed";
import { FINISHER_IDS, SLOT_ORDER } from "@emberbound/shared-types";

/**
 * Indexed, validated view of a content snapshot. Built once per content version.
 * game-core never imports game-content directly: content is always injected,
 * so a server can validate with a pinned content version.
 */
export class ContentIndex {
  readonly snapshot: ContentSnapshot;
  /** Current catalog first, then encounter-only revisions sharing the same player catalog. */
  readonly encounterVersions: readonly string[];
  /** Adventure hash, retained in existing records. */
  readonly hash: string;
  /** Solo Boss replays pin both boss data and the shared combat content. */
  readonly bossHash: string;
  readonly promotionHash: string;
  readonly longTermHash: string;
  readonly socialHash: string;
  readonly promotions = new Map<string, PromotionDef>();
  readonly seasons = new Map<string, SeasonDef>();
  readonly hunts = new Map<string, HuntDef>();
  readonly riftArts = new Map<string, RiftArtDef>();
  readonly talentTrees = new Map<string, TalentTreeDef>();
  readonly seasonHashes = new Map<string, string>();
  readonly dungeons = new Map<string, DungeonDef>();
  readonly raids = new Map<string, RaidDef>();
  readonly classes = new Map<string, ClassDef>();
  readonly tracks = new Map<string, MasteryTrackDef>();
  readonly items = new Map<string, ItemDef>();
  readonly gearSets = new Map<string, GearSetDef>();
  readonly enemies = new Map<string, EnemyArchetypeDef>();
  readonly zones = new Map<string, ZoneDef>();
  readonly lootTables = new Map<string, LootTableDef>();
  readonly rules = new Map<string, RuleDef>();
  readonly rarities = new Map<string, RarityDef>();
  readonly soloBosses = new Map<string, SoloBossDef>();
  readonly raritiesByOrder: RarityDef[];
  /** levelTotals[L-1] = total XP needed to reach level L. */
  readonly levelTotals: number[];
  private readonly masteryTotalsCache = new Map<string, number[]>();

  private previousLootContent?: ContentIndex;
  private previousEnemyContent?: ContentIndex;
  private previousChallengeContent?: ContentIndex;
  private previousCatalog?: ContentIndex;
  private previousSharedUniques?: ContentIndex;
  private previousPreparedClassUniques?: ContentIndex;
  private previousEquipmentContent?: ContentIndex;
  private readonly equipmentEncounterVariants = new Map<string, ContentIndex>();
  private preEncounterContent?: ContentIndex;
  private readonly uniqueArchives = new Map<string, ContentIndex>();
  private previousTalentContent?: ContentIndex;
  private previousAdventureContent?: ContentIndex;
  private previousBuildContent?: ContentIndex;
  private previousRiftContent?: ContentIndex;
  private previousSkillContent?: ContentIndex;

  get usesMasteryTalents(): boolean {
    return this.snapshot.contentVersion === "emberbound-content/0.10.0-hunts-and-talents";
  }

  private uniquePoolArchives() {
    const { previousUniquePools, previousPreparedUniquePools, previousOfflineUniquePools } = this.snapshot;
    return [previousUniquePools, previousPreparedUniquePools, previousOfflineUniquePools];
  }

  isUniqueEncounterReward(zoneId: string, baseId: string): boolean {
    const encounter = this.zones.get(zoneId)?.uniqueEncounter;
    return !!encounter && this.items.get(baseId)?.uniqueEncounterId === encounter.id
      && (Object.values(encounter.classLootPools ?? {}).some(pool => pool.includes(baseId))
        || encounter.lootPool.includes(baseId)
        || this.snapshot.previousSharedUniqueCatalog?.zones.find(zone => zone.id === zoneId)?.uniqueEncounter?.lootPool.includes(baseId)
        || this.uniquePoolArchives().some(archive => archive?.pools[zoneId]?.includes(baseId)));
  }

  uniqueRewardPool(zoneId: string, classId: string): readonly string[] {
    const encounter = this.zone(zoneId).uniqueEncounter!;
    if (!encounter.classLootPools) return encounter.lootPool;
    return must(encounter.classLootPools[classId], `unique reward pool ${zoneId}/${classId}`);
  }

  forUniquePreparation(version: string): ContentIndex {
    if (this.encounterVersions.includes(version)) return this.forFightVersion(version);
    if (this.snapshot.previousChallengeCatalog) {
      this.previousChallengeContent ??= new ContentIndex(this.snapshot.previousChallengeCatalog);
      return this.previousChallengeContent.forUniquePreparation(version);
    }
    if (version === this.snapshot.previousPreparedClassUniques?.contentVersion) return this.forFightVersion(version);
    if (this.snapshot.previousSharedUniqueCatalog) {
      const previous = this.forFightVersion(this.snapshot.previousSharedUniqueCatalog.contentVersion);
      return previous.forUniquePreparation(version);
    }
    const equipment = this.snapshot.previousEquipmentCatalog;
    if (version === equipment?.contentVersion) return this;
    const variant = equipment?.encounterVariants?.find(entry => entry.encounterContentVersion === version);
    return this.forFightVersion(variant?.contentVersion ?? version);
  }

  forFightVersion(version: string): ContentIndex {
    if (version === this.snapshot.contentVersion) return this;
    if (this.encounterVersions.includes(version)) {
      if (!this.previousEnemyContent) {
        const { previousEnemyCatalog, ...shared } = this.snapshot;
        this.previousEnemyContent = new ContentIndex({ ...shared, ...previousEnemyCatalog });
      }
      return this.previousEnemyContent.forFightVersion(version);
    }
    if (this.snapshot.previousChallengeCatalog) {
      this.previousChallengeContent ??= new ContentIndex(this.snapshot.previousChallengeCatalog);
      const prior = this.previousChallengeContent.forFightVersion(version);
      return prior.snapshot.contentVersion === version ? prior : this;
    }
    const { previousLootCatalog, forgeConfig: _forge, ...base } = this.snapshot;
    if (previousLootCatalog) {
      this.previousLootContent ??= new ContentIndex({ ...base, ...previousLootCatalog });
      const prior = this.previousLootContent.forFightVersion(version);
      return prior.snapshot.contentVersion === version ? prior : this;
    }
    const prepared = this.snapshot.previousPreparedClassUniques;
    if (prepared?.contentVersion === version) {
      if (this.previousPreparedClassUniques) return this.previousPreparedClassUniques;
      const { previousPreparedClassUniques: _prepared, ...catalog } = this.snapshot;
      return this.previousPreparedClassUniques = new ContentIndex({
        ...catalog, contentVersion: version,
        config: { ...catalog.config, uniqueEncounters: prepared.tuning },
      });
    }
    if (this.snapshot.previousSharedUniqueCatalog) {
      this.previousSharedUniques ??= new ContentIndex(this.snapshot.previousSharedUniqueCatalog);
      const prior = this.previousSharedUniques.forFightVersion(version);
      return prior.snapshot.contentVersion === version ? prior : this;
    }
    const equipment = this.snapshot.previousEquipmentCatalog;
    if (equipment) {
      const { previousEquipmentCatalog: _equipment, items, ...shared } = this.snapshot;
      this.previousEquipmentContent ??= new ContentIndex({
        ...shared, contentVersion: equipment.contentVersion, items: items.slice(0, equipment.itemCount),
      });
      const variant = equipment.encounterVariants?.find(entry => entry.contentVersion === version);
      if (variant) {
        let catalog = this.equipmentEncounterVariants.get(version);
        if (!catalog) {
          const prior = this.previousEquipmentContent.forFightVersion(variant.encounterContentVersion);
          catalog = new ContentIndex({
            ...prior.snapshot, contentVersion: version,
            items: [...prior.snapshot.items, ...items.slice(equipment.itemCount)],
          });
          this.equipmentEncounterVariants.set(version, catalog);
        }
        return catalog;
      }
      const prior = this.previousEquipmentContent.forFightVersion(version);
      return prior.snapshot.contentVersion === version ? prior : this;
    }
    const archivePools = this.uniquePoolArchives().find(archive => archive?.contentVersion === version);
    if (archivePools) {
      let archive = this.uniqueArchives.get(version);
      if (!archive) {
        const { previousUniquePools: _archive, previousPreparedUniquePools: _prepared, previousOfflineUniquePools: _offline, items, zones, config, ...shared } = this.snapshot;
        const oldIds = new Set(Object.values(archivePools.pools).flat());
        archive = new ContentIndex({ ...shared, contentVersion: version,
          config: { ...config, uniqueEncounters: archivePools.tuning },
          items: items.filter(item => !item.uniqueEncounterId || oldIds.has(item.id)),
          zones: zones.map(zone => zone.uniqueEncounter ? { ...zone, uniqueEncounter: {
            ...zone.uniqueEncounter, lootPool: archivePools.pools[zone.id]!,
          } } : zone),
        });
        this.uniqueArchives.set(version, archive);
      }
      return archive;
    }
    if (version === this.snapshot.previousEncounterVersion) {
      if (!this.preEncounterContent) {
        const { previousEncounterVersion, previousUniquePools: _pools, previousPreparedUniquePools: _prepared, previousOfflineUniquePools: _offline, config, zones, items, ...catalog } = this.snapshot;
        const { uniqueEncounters: _settings, ...oldConfig } = config;
        this.preEncounterContent = new ContentIndex({ ...catalog, contentVersion: previousEncounterVersion,
          config: oldConfig, zones: zones.map(({ uniqueEncounter: _hunt, ...zone }) => zone),
          items: items.filter(item => !item.uniqueEncounterId) });
      }
      return this.preEncounterContent;
    }
    if (this.snapshot.previousCatalog) {
      this.previousCatalog ??= new ContentIndex(this.snapshot.previousCatalog);
      const prior = this.previousCatalog.forFightVersion(version);
      return prior.snapshot.contentVersion === version ? prior : this;
    }
    const skills = this.snapshot.previousSkillCatalog;
    if (skills) {
      if (!this.previousSkillContent) {
        const { previousSkillCatalog: _skills, ...catalog } = this.snapshot;
        this.previousSkillContent = new ContentIndex({ ...catalog, contentVersion: skills.contentVersion, talentTrees: skills.trees });
      }
      const prior = this.previousSkillContent.forFightVersion(version);
      return prior.snapshot.contentVersion === version ? prior : this;
    }
    const archive = this.snapshot.previousRiftCatalog;
    if (archive && [archive.contentVersion, this.snapshot.previousBuildCatalog?.contentVersion,
      this.snapshot.previousAdventureCatalog?.contentVersion, this.snapshot.masteryTalentCatalog?.contentVersion].includes(version)) {
      if (!this.previousRiftContent) {
        const { previousRiftCatalog: _archive, riftArts: _arts, ...catalog } = this.snapshot;
        this.previousRiftContent = new ContentIndex({
          ...catalog, contentVersion: archive.contentVersion, zones: archive.zones, hunts: catalog.hunts?.filter(h => !h.rift),
          items: catalog.items.filter(item => !item.huntId || !this.hunts.get(item.huntId)?.rift),
        });
      }
      return this.previousRiftContent.forFightVersion(version);
    }
    const buildCatalog = this.snapshot.previousBuildCatalog;
    if (buildCatalog && (version === buildCatalog.contentVersion || version === this.snapshot.previousAdventureCatalog?.contentVersion
      || version === this.snapshot.masteryTalentCatalog?.contentVersion)) {
      if (!this.previousBuildContent) {
        const { previousBuildCatalog: _build, sparringRules: _sparring, ...catalog } = this.snapshot;
        this.previousBuildContent = new ContentIndex({
          ...catalog, contentVersion: buildCatalog.contentVersion, soloBosses: buildCatalog.soloBosses,
          items: catalog.items.map(({ minFindLevel: _level, ...item }) => item),
        });
      }
      return this.previousBuildContent.forFightVersion(version);
    }
    const previous = this.snapshot.previousAdventureCatalog;
    if (previous && (version === previous.contentVersion || version === this.snapshot.masteryTalentCatalog?.contentVersion)) {
      if (!this.previousAdventureContent) {
        const { previousAdventureCatalog: _previous, ...catalog } = this.snapshot;
        this.previousAdventureContent = new ContentIndex({
          ...catalog, contentVersion: previous.contentVersion, config: previous.config,
          zones: catalog.zones.map(z => z.id === previous.zone.id ? previous.zone : z),
        });
      }
      return this.previousAdventureContent.forFightVersion(version);
    }
    if (version !== this.snapshot.masteryTalentCatalog?.contentVersion) return this;
    if (this.previousTalentContent) return this.previousTalentContent;
    const { masteryTalentCatalog, ...catalog } = this.snapshot;
    return this.previousTalentContent = new ContentIndex({
      ...catalog, contentVersion: version, talentTrees: masteryTalentCatalog.trees,
    });
  }

  constructor(snapshot: ContentSnapshot) {
    this.snapshot = snapshot;
    const versions = [snapshot.contentVersion];
    for (let archive = snapshot.previousEnemyCatalog; archive; archive = archive.previousEnemyCatalog) {
      if (!archive.contentVersion || versions.includes(archive.contentVersion) ||
        archive.contentVersion === snapshot.previousChallengeCatalog?.contentVersion) {
        throw new Error("Invalid encounter catalog version");
      }
      versions.push(archive.contentVersion);
    }
    this.encounterVersions = versions;
    // canonicalJson also enforces "integers only" across all content.
    const { previousEnemyCatalog: _enemies, previousChallengeCatalog: _challenge, previousLootCatalog: _loot, previousPreparedClassUniques: _preparedClass, previousSharedUniqueCatalog: _sharedUniques, previousEquipmentCatalog: _equipment, previousCatalog: _archive, previousEncounterVersion: _encounters, previousUniquePools: _pools, previousPreparedUniquePools: _prepared, previousOfflineUniquePools: _offline, soloBosses = [], longTerm, social, previousSkillCatalog: _skills, previousRiftCatalog: _rift, previousAdventureCatalog: _previous, previousBuildCatalog: _build, ...adventure } = snapshot;
    this.hash = sha256Hex(canonicalJson(adventure));
    this.bossHash = sha256Hex(canonicalJson({ adventureHash: this.hash, soloBosses }));
    this.promotionHash = sha256Hex(canonicalJson({ bossHash: this.bossHash, promotions: longTerm?.promotions ?? [] }));
    this.longTermHash = sha256Hex(canonicalJson({ bossHash: this.bossHash, longTerm: longTerm ?? null }));
    this.socialHash = sha256Hex(canonicalJson({ promotionHash: this.promotionHash, social: social ?? null }));
    for (const c of snapshot.classes) addUnique(this.classes, c.id, c, "class");
    for (const t of snapshot.masteryTracks) addUnique(this.tracks, t.id, t, "mastery track");
    for (const i of snapshot.items) addUnique(this.items, i.id, i, "item");
    for (const set of snapshot.gearSets ?? []) {
      addUnique(this.gearSets, set.id, set, "equipment set");
      for (const bonus of [set.four, set.six, set.complete]) {
        for (const rule of bonus.mechanics) checkMechanic(rule, set.id);
      }
    }
    for (const e of snapshot.enemies) addUnique(this.enemies, e.id, e, "enemy");
    for (const b of soloBosses) addUnique(this.soloBosses, b.id, b, "solo boss");
    for (const hunt of snapshot.hunts ?? []) {
      addUnique(this.hunts, hunt.boss.id, hunt, "hunt");
      addUnique(this.soloBosses, hunt.boss.id, hunt.boss, "solo boss");
    }
    for (const tree of snapshot.talentTrees ?? []) addUnique(this.talentTrees, tree.classId, tree, "talent tree");
    for (const art of snapshot.riftArts ?? []) addUnique(this.riftArts, art.id, art, "Rift Art");
    for (const z of snapshot.zones) addUnique(this.zones, z.id, z, "zone");
    for (const l of snapshot.lootTables) addUnique(this.lootTables, l.id, l, "loot table");
    for (const r of snapshot.rules) addUnique(this.rules, r.id, r, "rule");
    for (const r of snapshot.sparringRules ?? []) addUnique(this.rules, r.id, r, "sparring rule");
    for (const p of longTerm?.promotions ?? []) {
      addUnique(this.promotions, p.classId, p, "promotion");
      addUnique(this.soloBosses, p.boss.id, p.boss, "solo boss");
    }
    for (const s of longTerm?.seasons ?? []) {
      addUnique(this.seasons, s.boss.id, s, "season");
      this.seasonHashes.set(s.boss.id, sha256Hex(canonicalJson({ promotionHash: this.promotionHash, season: s })));
      addUnique(this.soloBosses, s.boss.id, s.boss, "solo boss");
      addUnique(this.rules, s.rule.id, s.rule, "rule");
    }
    for (const dungeon of social?.dungeons ?? []) addUnique(this.dungeons, dungeon.id, dungeon, "dungeon");
    for (const raid of social?.raids ?? []) addUnique(this.raids, raid.id, raid, "raid");
    for (const r of snapshot.rarities) addUnique(this.rarities, r.id, r, "rarity");
    this.raritiesByOrder = [...snapshot.rarities].sort((a, b) => a.order - b.order);
    this.levelTotals = progressionTotals(snapshot.config.levelXp, snapshot.config.maxCharacterLevel, "character level");
    this.validate();
  }

  classDef(id: string): ClassDef {
    return must(this.classes.get(id), `class ${id}`);
  }
  track(id: string): MasteryTrackDef {
    return must(this.tracks.get(id), `mastery track ${id}`);
  }
  item(id: string): ItemDef {
    return must(this.items.get(id), `item ${id}`);
  }
  enemy(id: string): EnemyArchetypeDef {
    return must(this.enemies.get(id), `enemy ${id}`);
  }
  /** Shared by the encounter builder and record versioning. The test arena also uses these sprites. */
  rootHeal(zoneId: string, stageIndex: number): EnemyArchetypeDef["rootHeal"] {
    if (zoneId !== "greenfields") return;
    const stage = this.zones.get(zoneId)?.stages[stageIndex];
    if (stage?.role !== "boss" || !stage.enemies[1]) return;
    const heal = this.enemy(stage.enemies[1]).rootHeal;
    return heal && heal.bossId === stage.enemies[0] ? heal : undefined;
  }
  zone(id: string): ZoneDef {
    return must(this.zones.get(id), `zone ${id}`);
  }
  soloBossTier(id: string, tier: number): { boss: SoloBossDef; budget: SoloBossTierDef } {
    const boss = must(this.soloBosses.get(id), `solo boss ${id}`);
    const budget = Number.isSafeInteger(tier) && tier > 0 ? boss.tiers[tier - 1] : undefined;
    if (!budget && boss.endless && Number.isSafeInteger(tier) && tier > boss.tiers.length) {
      const depth = Math.min(tier - boss.tiers.length, 100000);
      const last = boss.tiers.at(-1)!;
      return { boss, budget: { hpBudget: last.hpBudget + depth * boss.endless.hpStep,
        dpsBudget100: last.dpsBudget100 + depth * boss.endless.dpsStep } };
    }
    return { boss, budget: must(budget, `tier ${tier} for solo boss ${id}`) };
  }
  lootTable(id: string): LootTableDef {
    return must(this.lootTables.get(id), `loot table ${id}`);
  }
  rarity(id: string): RarityDef {
    return must(this.rarities.get(id), `rarity ${id}`);
  }

  /** masteryTotals[rank-1] = total mastery XP required for that rank. */
  masteryTotals(trackId: string): number[] {
    let totals = this.masteryTotalsCache.get(trackId);
    if (!totals) {
      const track = this.track(trackId);
      totals = progressionTotals(track.xp, track.maxRank, `mastery track ${trackId}`);
      this.masteryTotalsCache.set(trackId, totals);
    }
    return totals;
  }

  private validate(): void {
    for (const boss of this.soloBosses.values()) {
      const forms = boss.kingForms;
      if (forms && (boss.id !== "ashen_king" || forms.intervalBp !== 8000 || forms.damageBp !== 8000 ||
        forms.exposedBp !== 11000)) throw new Error("Invalid King forms for " + boss.id);
    }
    for (const enemy of this.enemies.values()) {
      const cocoon = enemy.cocoon, heat = enemy.drakeEruption;
      const mirror = enemy.mirrorGuard;
      const guardian = enemy.id === "aldren";
      const royal = guardian || enemy.id === "orren";
      const root = mirror?.lastRoot;
      if ((guardian && (!root || root.thresholdBp !== 5000 || root.telegraphMs !== 3000 || root.hitBp !== 7000)) ||
        (!guardian && root) || (mirror && (!royal && !["veil_knight","gallows_knight"].includes(enemy.id) ||
        mirror.periodMs !== 6000 || mirror.first !== (royal ? "magic" : "physical") ||
        mirror.first !== enemy.damageType || mirror.reductionBp !== (royal ? 1800 : 1500)))) {
        throw new Error("Invalid mirror guard for " + enemy.id);
      }
      const tide = enemy.tidalSurge;
      if (tide && (enemy.id !== "vaelora" || tide.thresholdBp !== 5500 || tide.telegraphMs !== 3000 ||
        tide.hitBp !== 7000)) throw new Error("Invalid tidal surge for " + enemy.id);
      const frost = enemy.frostMantle;
      if (frost && (enemy.id !== "skadiir" || frost.thresholdBp !== 6000 || frost.telegraphMs !== 3000 ||
        frost.hitBp !== 6500 || frost.armor !== 24)) throw new Error("Invalid frost mantle for " + enemy.id);
      if (cocoon && (enemy.id !== "hollow_matron" || cocoon.hatchMs !== 6000 || cocoon.tellMs !== 2000 ||
        cocoon.hpBp !== 400 || cocoon.thresholdBp !== 4000)) throw new Error("Invalid cocoon for " + enemy.id);
      if (heat && (enemy.id !== "caldera_drake" || heat.thresholdBp !== 5000 || heat.telegraphMs !== 2000 ||
        heat.hitBp !== 2500)) throw new Error("Invalid eruption for " + enemy.id);
      const heal = enemy.rootHeal;
      if (!heal) continue;
      if (enemy.id !== "sproutling" || heal.bossId !== "elder_root" || !this.enemies.has(heal.bossId) ||
        !Number.isSafeInteger(heal.healBp) || heal.healBp < 1 || heal.healBp > 200 ||
        heal.telegraphMs !== 2000 || !Array.isArray(heal.pulseTimesMs) || heal.pulseTimesMs.length !== 3 ||
        [6000, 12000, 18000].some((t, i) => heal.pulseTimesMs[i] !== t)) throw new Error("Invalid root heal for " + enemy.id);
    }
    const tuning = this.snapshot.config.uniqueEncounters;
    const strength = tuning?.strengthBp;
    if (strength && (!Number.isSafeInteger(strength.min) || !Number.isSafeInteger(strength.max)
      || strength.min < 1 || strength.max < strength.min || strength.max > 100_000)) throw new Error("Invalid unique encounter strength range");
    if (tuning && (!Number.isSafeInteger(tuning.intervalMs) || tuning.intervalMs < 1 ||
      (tuning.preparationMs !== undefined && (!Number.isSafeInteger(tuning.preparationMs) || tuning.preparationMs < 1)) ||
      !Number.isSafeInteger(tuning.durationMs) || tuning.durationMs < 1 ||
      !Number.isSafeInteger(tuning.chanceBp) || tuning.chanceBp < 0 || tuning.chanceBp > 10_000)) throw new Error("Invalid unique encounter tuning");
    const uniqueIds = new Set<string>();
    const lateXp = this.snapshot.config.lateAdventureXp;
    if (lateXp && (!Number.isSafeInteger(lateXp.fromLevel) || lateXp.fromLevel < 1 || lateXp.fromLevel > this.levelTotals.length
      || !Number.isSafeInteger(lateXp.rateBp) || lateXp.rateBp <= 0 || lateXp.rateBp > 10_000)) throw new Error("Invalid late Adventure XP rate");
    const playable = [...this.classes.values()].filter(cls => cls.implemented && cls.tier === 1);
    const talentIds = new Set<string>();
    const finishers = new Set<string>();
    for (const tree of this.talentTrees.values()) {
      if (!playable.some(cls => cls.id === tree.classId) || tree.branches.length !== (tree.branches[0]?.hunt ? 4 : 2)
        || tree.branches.some(branch => branch.nodes.length !== (branch.hunt ? 14 : this.usesMasteryTalents ? 3 : tree.statTracks?.some(t => t.ranks.length > 3) ? 7 : 4))
        || tree.statTracks?.some(track => !track.ranks.length)) throw new Error(`Invalid talent tree ${tree.classId}`);
      const statRanks = tree.statTracks?.flatMap(track => track.ranks) ?? [];
      for (const node of [...tree.branches.flatMap(branch => [...branch.nodes.flatMap(n=>n.alternative ? [n,n.alternative] : [n]), ...branch.hunt ?? []]), ...statRanks]) {
        if (!node.id.startsWith(`${tree.classId}_`) || talentIds.has(node.id)
          || Object.values(node.stats ?? {}).some(value => !Number.isSafeInteger(value) || value < 0)) throw new Error(`Invalid talent ${node.id}`);
        talentIds.add(node.id);
        if (node.mechanic?.kind === "path_finisher") {
          const { id, potencyBp } = node.mechanic;
          if (!FINISHER_IDS.includes(id) || finishers.has(id) || !tree.branches.some(b => b.nodes[13] === node) ||
            !Number.isSafeInteger(potencyBp) || potencyBp < 1 || potencyBp > 10000) {
            throw new Error("Invalid path finisher " + node.id);
          }
          finishers.add(id);
        }
        if (node.mechanic) checkMechanic(node.mechanic, `talent ${node.id}`);
      }
    }
    if (finishers.size && finishers.size !== FINISHER_IDS.length) throw new Error("Incomplete path finishers");
    for (const art of this.riftArts.values()) {
      if (!playable.some(cls => cls.id === art.classId) || !art.id.startsWith(art.classId + "_rift_") || art.ranks.length !== 3) throw new Error("Invalid Rift Art " + art.id);
      for (const { cost, mechanic } of art.ranks) {
        if (!Number.isSafeInteger(cost) || cost <= 0 || mechanic.id !== art.id) throw new Error("Invalid Rift Art rank " + art.id);
        checkMechanic(mechanic, art.id);
      }
    }
    const riftSlots = new Set<number>();
    for (const hunt of this.hunts.values()) {
      if (hunt.rift) {
        const { half, scaling, shards } = hunt.rift;
        const rotation = hunt.dailySlot ?? half;
        if ((half !== 0 && half !== 1) || riftSlots.has(rotation) || shards < 1 || !Number.isSafeInteger(shards) || scaling[0]?.level !== 1
          || scaling.at(-1)?.level !== this.levelTotals.length || scaling.some((p, i) =>
            p.hpBudget < 1 || p.dpsBudget100 < 1 || (i > 0 && p.level <= scaling[i - 1]!.level))) throw new Error("Invalid Rift Hunt " + hunt.boss.id);
        riftSlots.add(rotation);
      }
      if (!hunt.boss.id.startsWith("hunt_") || hunt.boss.tiers.length !== 1
        || [hunt.xp, hunt.mastery, hunt.gold].some(value => !Number.isSafeInteger(value) || value < (hunt.rift ? 0 : 1))
        || playable.some(cls => {
          const reward = this.items.get(hunt.rewards[cls.id] ?? "");
          return reward?.classId !== cls.id || reward.huntId !== hunt.boss.id;
        })) throw new Error(`Invalid hunt ${hunt.boss.id}`);
    }
    if (riftSlots.size === 1 || [...riftSlots].some(slot => !Number.isInteger(slot) || slot < 0 || slot >= riftSlots.size)) throw new Error("Invalid Rift rotation");
    for (const dungeon of this.dungeons.values()) {
      if (!this.zone(dungeon.unlockZoneId).implemented || !dungeon.waves.length || dungeon.rewardGold < 1 || dungeon.guildMarks < 0) {
        throw new Error(`Invalid dungeon ${dungeon.id}`);
      }
    }
    for (const raid of this.raids.values()) {
      if (!raid.phases.length || raid.durationMs <= 0 || raid.rewardGold < 1
        || raid.phases.some(p => p.damageGoal100 <= 0 || p.addGoal <= 0 || p.enemies.length < 2)) throw new Error(`Invalid raid ${raid.id}`);
    }
    for (const wave of [...this.dungeons.values()].flatMap(d => d.waves).concat([...this.raids.values()].flatMap(r => r.phases))) {
      if (!wave.enemies.length || wave.enemies.length > 3 || wave.hpBudget <= 0 || wave.dpsBudget100 <= 0) throw new Error("Invalid party encounter");
      for (const enemy of wave.enemies) this.enemy(enemy);
      for (const rule of wave.ruleIds ?? []) must(this.rules.get(rule), `rule ${rule}`);
    }
    for (const p of this.promotions.values()) {
      const cls = this.classDef(p.classId);
      if (p.boss.id !== `trial_${p.classId}` || p.boss.tiers.length !== 1 || !cls.implemented || cls.tier !== 1
        || p.level < 1 || p.level > this.levelTotals.length || p.mastery < 1 || p.mastery > this.track(cls.masteryTrackId).maxRank
        || p.attackBp < 1 || p.attackBp > 10_000) throw new Error(`Invalid promotion ${p.classId}`);
    }
    let previousEnd = 0;
    for (const s of [...this.seasons.values()].sort((a, b) => a.startMs - b.startMs)) {
      if (!s.boss.id.startsWith("season_") || s.startMs < previousEnd || s.tierIntervalMs <= 0
        || s.startMs + s.tierIntervalMs * (s.boss.tiers.length - 1) >= s.endMs
        || s.titles.length !== s.boss.tiers.length || s.relicAttackBp.length !== s.boss.tiers.length
        || s.relicAttackBp.some(bp => bp < 1 || bp > 10_000) || s.rule.availability || s.rule.testOnly) {
        throw new Error(`Invalid season ${s.boss.id}`);
      }
      previousEnd = s.endMs;
    }
    for (const boss of this.soloBosses.values()) {
      if (!this.zone(boss.unlockZoneId).implemented || boss.tiers.length === 0 || boss.attackRateMilli <= 0 || boss.armor < 0
        || boss.tiers.some(tier => tier.hpBudget <= 0 || tier.dpsBudget100 <= 0 || (tier.levelPressure &&
          (tier.levelPressure.level < 1 || tier.levelPressure.level > this.levelTotals.length || tier.levelPressure.damageBpPerLevel <= 0)))) {
        throw new Error(`Invalid solo boss ${boss.id}`);
      }
    }
    for (const c of this.snapshot.classes) {
      this.track(c.masteryTrackId);
      if (c.parentClassId !== null) this.classDef(c.parentClassId);
    }
    for (const z of this.snapshot.zones) {
      const hunt = z.uniqueEncounter;
      if (tuning && z.implemented && !z.hidden && !hunt) throw new Error("Missing unique encounter in " + z.id);
      if (hunt) {
        const behavior = hunt.behavior;
        if (Object.values(behavior).some(value => typeof value === "number" && value <= 0) ||
          (behavior.kind === "shell" && (behavior.closedMs >= behavior.cycleMs || behavior.reductionBp >= 10_000)) ||
          (behavior.kind === "rekindle" && (behavior.thresholdBp > 10_000 || behavior.healBp > 10_000))) {
          throw new Error("Invalid unique enemy behavior in " + z.id);
        }
        if (!tuning || !z.implemented || z.hidden || uniqueIds.has(hunt.id) || !hunt.id || !hunt.name || !hunt.sprite ||
          z.stages.filter(stage => stage.role === "boss").length !== 1 || hunt.hpBp <= 0 || hunt.damageBp <= 0 ||
          (hunt.classLootPools ? hunt.lootPool.length !== 0 : (hunt.lootPool.length < 2 || new Set(hunt.lootPool).size !== hunt.lootPool.length ||
            hunt.lootPool.some(id => this.item(id).uniqueEncounterId !== hunt.id || !this.item(id).effect?.mechanics.length)
            || new Set(hunt.lootPool.map(id => this.item(id).rarity)).size !== 1))) {
          throw new Error("Invalid unique encounter in " + z.id);
        }
        if (hunt.classLootPools) {
          const classes = this.snapshot.classes.filter(cls => cls.implemented);
          const slots = [2, 1, 2, 2, 1, 2];
          const ordinaryTables = [z.lootTableId, z.bossLootTableId, z.cacheLootTableId ?? z.bossLootTableId, z.id + "_elite"]
            .flatMap(id => this.lootTables.get(id) ?? []);
          const rarity = [...this.raritiesByOrder].reverse().find(tier => ordinaryTables.some(table =>
            table.dropChanceBp > 0 && (table.weights[tier.id] ?? 0) > 0 && tier.order <= this.rarity(table.maxRarity).order));
          if (Object.keys(hunt.classLootPools).length !== classes.length) throw new Error(`Invalid class pool keys in ${z.id}`);
          for (const cls of classes) {
            const pool = this.uniqueRewardPool(z.id, cls.id).map(id => this.item(id));
            if (pool.length !== 10 || new Set(pool.map(item => item.id)).size !== 10
              || SLOT_ORDER.some((slot, i) => pool.filter(item => item.slot === slot).length !== slots[i])
              || pool.some(item => item.classId !== cls.id || item.uniqueZoneId !== z.id || item.uniqueEncounterId !== hunt.id
                || item.rarity !== rarity?.id || !item.name || !item.icon || !item.artworkBase || !item.buildRole
                || !item.effect?.name || !item.effect.description || !item.effect.mechanics.length
                || !Object.keys(item.stats).length || Object.values(item.stats).some(value => !Number.isSafeInteger(value) || value <= 0))) {
              throw new Error(`Invalid unique rewards for ${z.id}/${cls.id}`);
            }
          }
        } else if (this.snapshot.previousSharedUniqueCatalog && z.implemented && !z.hidden) {
          throw new Error(`Missing class reward pools in ${z.id}`);
        }
        uniqueIds.add(hunt.id);
      }
      this.lootTable(z.lootTableId);
      this.lootTable(z.bossLootTableId);
      if (z.cacheLootTableId !== undefined) this.lootTable(z.cacheLootTableId);
      for (const u of z.unlocks) this.zone(u);
      z.stages.forEach((s, i) => {
        if (s.index !== i) throw new Error(`zone ${z.id}: stage index mismatch at ${i}`);
        if (s.underlevelDamageBpPerLevel !== undefined && (!Number.isSafeInteger(s.underlevelDamageBpPerLevel)
          || s.underlevelDamageBpPerLevel < 0)) throw new Error(`zone ${z.id}: invalid underlevel damage at ${i}`);
        if (s.levelPressure && (s.levelPressure.level < 1 || s.levelPressure.level > this.levelTotals.length
          || s.levelPressure.damageBpPerLevel <= 0)) throw new Error("Invalid zone boss pressure " + z.id);
        if (s.enemies.length < 1 || s.enemies.length > 3) {
          throw new Error(`zone ${z.id} stage ${i}: 1-3 enemies required`);
        }
        if (s.floodEnemies && (z.id !== "sunken_kingdom" || s.role === "boss" ||
          s.floodEnemies.length <= s.enemies.length || s.floodEnemies.length > 3)) {
          throw new Error("Invalid tide formation " + z.id);
        }
        for (const e of [...s.enemies, ...s.floodEnemies ?? []]) this.enemy(e);
        for (const r of s.ruleIds ?? []) must(this.rules.get(r), `rule ${r}`);
      });
    }
    const activeUniqueNames = new Set<string>();
    const activeUniqueTraits = new Set<string>();
    for (const i of this.snapshot.items) {
      if (i.gearSetId && (!this.gearSets.has(i.gearSetId) || !i.effect)) throw new Error("Invalid set piece " + i.id);
      if (i.uniqueEncounterId && !this.snapshot.zones.some(z => this.isUniqueEncounterReward(z.id, i.id))) {
        throw new Error("Unknown exclusive gear source for " + i.id);
      }
      if (i.uniqueZoneId && !this.zones.get(i.uniqueZoneId)?.uniqueEncounter?.classLootPools?.[i.classId ?? ""]?.includes(i.id)) {
        throw new Error(`Unlisted class unique reward ${i.id}`);
      }
      if (i.uniqueZoneId && i.effect) {
        if (activeUniqueNames.has(i.name) || activeUniqueTraits.has(i.effect.name)) throw new Error(`Duplicate class unique identity ${i.id}`);
        activeUniqueNames.add(i.name);
        activeUniqueTraits.add(i.effect.name);
      }
      this.rarity(i.rarity);
      if (i.minFindLevel !== undefined && (i.minFindLevel < 1 || i.minFindLevel > this.levelTotals.length)) throw new Error(`Invalid discovery level for ${i.id}`);
      if (i.classId !== undefined) this.classDef(i.classId);
      if (i.huntId && (!i.classId || this.hunts.get(i.huntId)?.rewards[i.classId] !== (i.promotionBase ?? i.id))) throw new Error(`Invalid hunt reward ${i.id}`);
      if (i.classVariants) {
        if (i.classId !== undefined) throw new Error(`Class variant template ${i.id} cannot be wearable`);
        for (const cls of this.classes.values()) {
          if (!cls.implemented || cls.tier !== 1) continue;
          const variant = this.item(i.classVariants[cls.id] ?? "");
          if (variant.classId !== cls.id || variant.slot !== i.slot || variant.rarity !== i.rarity || variant.classVariants) {
            throw new Error(`Invalid class variant for ${i.id}/${cls.id}`);
          }
          if (canonicalJson(variant.effect ?? null) !== canonicalJson(i.effect ?? null)) {
            throw new Error(`Class variant ${variant.id} must preserve its source effect`);
          }
        }
      }
    }
    for (const s of this.snapshot.starterItems) {
      const item = this.item(s);
      if (this.snapshot.starterWeapons && (item.slot === "weapon" || item.classId !== undefined)) {
        throw new Error(`Invalid shared starter item ${item.id}`);
      }
    }
    if (this.snapshot.starterWeapons) {
      for (const [classId, itemId] of Object.entries(this.snapshot.starterWeapons)) {
        const cls = this.classDef(classId);
        if (!cls.implemented || cls.tier !== 1) throw new Error(`Invalid starter class ${classId}`);
        const starter = this.item(itemId);
        if (starter.slot !== "weapon" || starter.classId !== cls.id) throw new Error(`Invalid starter weapon for ${cls.id}`);
      }
    }
    for (const l of this.snapshot.lootTables) {
      this.rarity(l.maxRarity);
      for (const r of Object.keys(l.weights)) this.rarity(r);
    }
    validateKits(this);
  }
}

/** totals[i] = XP needed to reach level/rank i + 1 (totals[0] = 0). */
function progressionTotals(def: ProgressionDef, max: number, label: string): number[] {
  if (def.steps !== undefined) {
    if (def.steps.length !== max - 1) {
      throw new Error(`${label}: ${def.steps.length} XP steps for max ${max} (need ${max - 1})`);
    }
    return stepTotals(def.steps);
  }
  return geometricCurveTotals(def.curve.firstStep, def.curve.growthBp, max - 1);
}

function addUnique<T>(map: Map<string, T>, id: string, value: T, label: string): void {
  if (map.has(id)) throw new Error(`Duplicate ${label} id: ${id}`);
  map.set(id, value);
}

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) throw new Error(`Unknown ${label}`);
  return value;
}
