import type { PartyFightRecord, PartyMemberSnapshot } from "@emberbound/shared-types";
import { talentsForBuild } from "../character/talents";
import { resolveHeroStats } from "../character/stats";
import { ArraySink, simulateFight } from "../combat/engine";
import type { ContentIndex } from "../content";
import { buildWaveEnemies } from "../encounter/budget";
import { canonicalJson } from "../hash/canonical";
import { sha256Hex } from "../hash/sha256";
import { currentBuild, equippedInstances, upgradeClassGear } from "../items/inventory";
import { mulDivRound } from "../math/fixed";
import { deriveSeed } from "../math/prng";
import { validShrine } from "../paths/shrine";
import { validSocketBuild } from "../items/runestones";
import { validResearchRanks } from "../library/bonuses";
import { cloneProfile } from "../profile/clone";
import type { Profile } from "../profile/types";
import { combineRuleEffects } from "../rules/modifiers";
import { ReplayMismatchError } from "./replay";

export function partySnapshot(content: ContentIndex, profileId: string, revision: number, profile: Profile): PartyMemberSnapshot {
  if (content.snapshot.starterWeapons && profile.contentVersion !== content.snapshot.contentVersion) {
    // The borrowed build starts a new fight independently of the owner's current fight.
    profile = cloneProfile(profile);
    upgradeClassGear(profile, content);
  }
  const build = currentBuild(profile);
  const itemInstances = [...equippedInstances(profile, build).values()];
  return JSON.parse(canonicalJson({ profileId, revision, build, itemInstances })) as PartyMemberSnapshot;
}

export function replayPartyFight(content: ContentIndex, record: PartyFightRecord) {
  // Party records predate the contentVersion field and pin the catalog by hash.
  if (record.contentHash !== content.socialHash) {
    const catalog = content.snapshot;
    for (const version of [...content.encounterVersions.slice(1),
      catalog.previousChallengeCatalog?.contentVersion, catalog.previousChallengeCatalog?.previousChallengeCatalog?.contentVersion, catalog.previousLootCatalog?.contentVersion, catalog.previousPreparedClassUniques?.contentVersion, catalog.previousSharedUniqueCatalog?.contentVersion, catalog.previousEquipmentCatalog?.contentVersion,
      ...(catalog.previousEquipmentCatalog?.encounterVariants?.map(variant => variant.contentVersion) ?? []),
      catalog.previousUniquePools?.contentVersion, catalog.previousPreparedUniquePools?.contentVersion,
      catalog.previousOfflineUniquePools?.contentVersion, catalog.previousEncounterVersion, catalog.previousCatalog?.contentVersion,
      catalog.previousSkillCatalog?.contentVersion, catalog.previousRiftCatalog?.contentVersion,
      catalog.previousBuildCatalog?.contentVersion, catalog.previousAdventureCatalog?.contentVersion, catalog.masteryTalentCatalog?.contentVersion]) {
      if (!version) continue;
      const prior = content.forFightVersion(version);
      if (prior.socialHash === record.contentHash) { content = prior; break; }
    }
  }
  if (record.format !== "emberbound-party-fight-record/1" || record.contentHash !== content.socialHash) {
    throw new ReplayMismatchError("Party fight content mismatch");
  }
  const { kind, id, wave } = record.encounter;
  const size = record.members.length;
  if (size < 3 || size > (kind === "raid" ? 6 : 3) || new Set(record.members.map(m => m.profileId)).size !== size) {
    throw new ReplayMismatchError("Invalid party size or duplicate character");
  }
  const training = record.guildTraining ?? 0;
  if (!Number.isInteger(training) || training < 0 || training > 5 || (training > 0 && kind !== "raid")) {
    throw new ReplayMismatchError("Invalid guild raid training");
  }
  const definition = kind === "dungeon" ? content.dungeons.get(id)?.waves[wave]
    : kind === "raid" ? content.raids.get(id)?.phases[wave] : undefined;
  if (!definition) throw new ReplayMismatchError("Unknown party encounter");
  const [lead, ...companions] = record.members;
  const statsFor = (member: PartyMemberSnapshot) => {
    if (!validSocketBuild(content,member.build,member.itemInstances)) throw new ReplayMismatchError("Invalid party relics or runes");
    if (member.build.research !== undefined && !validResearchRanks(member.build.research, member.build)) throw new ReplayMismatchError("Invalid party research ranks");
    if (member.build.shrine !== undefined && !validShrine(member.build.shrine)) throw new ReplayMismatchError("Invalid party Shrine ranks");
    if (member.build.seasonRelicAttackBp !== undefined) throw new ReplayMismatchError("Season Relics apply in their own ladder");
    if (member.build.talentIds && content.talentTrees.get(member.build.classId)?.branches[0]?.hunt &&
        talentsForBuild(content,member.build).length!==member.build.talentIds.length) throw new ReplayMismatchError("Invalid party skill selection");
    const hero = resolveHeroStats(content, member.build, new Map(member.itemInstances.map(item => [item.id, item])));
    if (training) hero.attack100 = mulDivRound(hero.attack100, 100 + 4 * training, 100);
    return hero;
  };
  const effects = combineRuleEffects(content, definition.ruleIds ?? []);
  const sink = new ArraySink();
  const summary = simulateFight({
    hero: statsFor(lead), companions: companions.map(statsFor), startHp100: null,
    enemies: buildWaveEnemies(content, definition, effects), effects, config: content.snapshot.config, seed: record.seed,
  }, sink);
  const events = sink.events;
  const hash = sha256Hex(canonicalJson({ record, events, summary }));
  return { record, summary, events, hash };
}

export function runPartyDungeon(content: ContentIndex, id: string, members: PartyFightRecord["members"], seed: number) {
  const dungeon = content.dungeons.get(id);
  if (!dungeon) throw new ReplayMismatchError("Unknown dungeon");
  const fights: ReturnType<typeof replayPartyFight>[] = [];
  for (let wave = 0; wave < dungeon.waves.length; wave += 1) {
    const record: PartyFightRecord = {
      format: "emberbound-party-fight-record/1", contentHash: content.socialHash,
      encounter: { kind: "dungeon", id, wave }, members, seed: deriveSeed(seed, `dungeon/${id}/${wave}`),
    };
    const fight = replayPartyFight(content, record);
    fights.push(fight);
    if (fight.summary.outcome !== "victory") break;
  }
  return { won: fights.length === dungeon.waves.length && fights.every(fight => fight.summary.outcome === "victory"), fights };
}
