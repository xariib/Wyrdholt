import { recordClan } from "../social/weekly";
import { FORGE_V1 } from "@emberbound/game-content";
import {
  ASCENSION_SAVE_SCHEMA_VERSION, FORGOTTEN_SAVE_SCHEMA_VERSION, TOWN_SAVE_SCHEMA_VERSION, generalProject, RELIC_SAVE_SCHEMA_VERSION, relicContentValid, CHALLENGE_SAVE_SCHEMA_VERSION, challengeProject, ANCIENT_SAVE_SCHEMA_VERSION, ancientContentValid, classProject, monsterProject, BESTIARY_SAVE_SCHEMA_VERSION, bestiaryContentValid,
  LEGEND_SAVE_SCHEMA_VERSION, BURIED_SAVE_SCHEMA_VERSION, ELDER_RESEARCH_SAVE_SCHEMA_VERSION, elderProject, crucibleWeekAt, verifiedCompetition, settleLibrary, pathsContentValid, selectedTalents, grantDelivery, riftUnlocked, huntWeekAt, type AdventureEvent, type BossResult, type ClanWork, RULES_VERSION, advanceGame, applyCommand, bossProgress, characterLevelFromXp, cloneProfile, fieldMissionBoard,
  feasibleResolve, feasibleLibraryHistory, findInstance, forgeBatch, grantPartyGold, parseSave, serializeSave, settleOffline, sha256Hex, uniqueEncounterContentValid,
  PATH_DAY, startGearHistory, upgradeClassGearIfSafe, validateNewCharacter, type ContentIndex, type Profile,
} from "@emberbound/game-core";
import { LEGACY_CATALOG_MARKERS, SLOT_ORDER } from "@emberbound/shared-types";
import { isPlayerCommand } from "./commands";
import { hostedBody, type AuthorityProfile, type AuthorityStore } from "./profiles";

const invalid = (error: string) => ({ ok: false as const, error });
const changed = () => invalid("Cloud save changed on another device. Review it before continuing sync.");
const id = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
const count = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const loginId = (name: unknown) => typeof name === "string" && /^[a-z0-9_-]{3,32}$/.test(name)
  ? "login-" + sha256Hex(name) : null;
const cursor = (record: AuthorityProfile) => record.cloud?.cursor ?? "legacy-" + record.revision;
const receipt = (record: AuthorityProfile) => ({
  ok: true as const, profileId: record.profileId, revision: record.revision, cursor: cursor(record),
  pendingGold: record.cloud?.pendingGold ?? 0, deliveries: record.cloud?.deliveries ?? [],
});

/** Unmarked entries predate catalog flags. Reject ambiguous and unknown markers. */
function journalCatalog(step: Record<string, unknown>): string | null | undefined {
  const keys = Object.keys(step).filter(key => key.startsWith("catalog"));
  if (!keys.length) return undefined;
  if (keys.length !== 1) return null;
  const key = keys[0];
  if (key === "catalog") return typeof step.catalog === "string" ? step.catalog : null;
  if ((key === "catalog26" || key === "catalog27") && step[key] === true) return LEGACY_CATALOG_MARKERS[key];
  return null;
}

// Only initial enrollment accepts a device snapshot. Subsequent requests contain
// inputs and a checksum, never a replacement profile, seed, balance or score.
function readInitialSave(text: unknown, content: ContentIndex, now: number): Profile | null {
  if (typeof text !== "string") return null;
  try {
    const parsed = parseSave(text);
    if (!parsed.ok || parsed.profile.rulesVersion !== RULES_VERSION) return null;
    const p = parsed.profile;
    if (!feasibleResolve(p,content)) return null;
    if (p.firstDays && p.firstDays.days.at(-1)! > Math.floor(now / PATH_DAY)) return null;
    if (p.library && !feasibleLibraryHistory(p.library, p.createdAtWallMs)) return null;
    if (!verifiedCompetition(p,content,now) || !pathsContentValid(p,content,now) || !bestiaryContentValid(p,content) || !ancientContentValid(p,content) || !relicContentValid(p,content)) return null;
    const { name, activeClassId, alternateClassId, level, xp, masteryXp } = p.character;
    const pair = [activeClassId, alternateClassId];
    if (validateNewCharacter(content, { name, activeClassId, alternateClassId, nowWallMs: p.createdAtWallMs, masterSeed: p.masterSeed })
      || level !== characterLevelFromXp(content, xp) || pair.some(c => !count(masteryXp[c]))
      || Object.keys(masteryXp).some(c => !pair.includes(c))
      || (p.pending?.activeClassId && !pair.includes(p.pending.activeClassId))
      || !count(p.createdAtWallMs) || p.clock.lastSettledWallMs < p.createdAtWallMs || p.clock.lastSettledWallMs > now + 60_000
      || !uniqueEncounterContentValid(p, content)) return null;
    const allocations = [...Object.entries(p.character.talents??{}), ...Object.entries(p.pending?.talents??{}),
      ...Object.entries(p.loadoutBuilds??{}).map(([key,b])=>[key.split("/")[0]!,b.talentIds] as const)];
    for (const [cls,ids] of allocations) {
      if (selectedTalents(content.talentTrees.get(cls),level,ids,p.character.huntTalentClasses?.includes(cls)).length!==ids.length) return null;
    }
    const zone = content.zones.get(p.adventure.zoneId);
    const run = p.adventure.run;
    if (!zone?.stages.length || (run && (run.zoneId !== zone.id || !zone.stages[run.stageIndex]))
      || p.inventory.instances.some(item => !content.items.has(item.baseId) || content.item(item.baseId).dungeonId)
      || !p.equipment || typeof p.equipment !== "object" || Array.isArray(p.equipment)) return null;
    for (const slot of SLOT_ORDER) {
      const copy = p.equipment[slot];
      if (copy !== undefined && content.items.get(findInstance(p, copy)?.baseId ?? "")?.slot !== slot) return null;
    }
    return p;
  } catch { return null; }
}

function fits(record: AuthorityProfile) {
  return new TextEncoder().encode(hostedBody(record)).length <= 1_900_000;
}

export class CloudSaves {
  constructor(private content: ContentIndex, private store: AuthorityStore, private now: () => number) {}

  async salt(name: unknown) {
    const accountId = loginId(name);
    const salt = accountId && (await this.store.read(accountId))?.cloud?.salt;
    return salt ? { ok: true, salt } : invalid("Check your username and password.");
  }

  async link(input: Record<string, unknown>, key: string) {
    const accountId = loginId(input.username);
    if (!accountId || typeof input.salt !== "string" || !/^[a-f0-9]{32}$/.test(input.salt)) return invalid("Invalid login.");
    const now = this.now();
    const profile = readInitialSave(input.save, this.content, now);
    if (!profile) return invalid("Cannot link this save. Check the game version and device clock.");
    const board = fieldMissionBoard(profile, now);
    const tiers = Object.fromEntries([...this.content.seasons.keys()].map(id => [id, bossProgress(profile, id)?.highestClearedTier ?? 0]));
    const record: AuthorityProfile = {
      accountId, profileId: crypto.randomUUID(), profile, revision: 0, leaderboard: {},
      cloud: { ...(profile.crucible && {crucibleWeek:profile.crucible.submission.week}),
        ...(profile.crucible?.submission.week===crucibleWeekAt(now) && {podium:{["w"+crucibleWeekAt(now)]:profile.crucible.score}}),
        cursor: crypto.randomUUID(), salt: input.salt, pendingGold: 0, leadMs: 0,
        imported: { event: board.event, seals: board.earnedSeals, tiers } },
    };
    if (!fits(record)) return invalid("Save is too large to link.");
    return await this.store.insert(record, sha256Hex(key)) ? receipt(record) : invalid("Username taken. Log in or choose another name.");
  }

  async download(accountId: string) {
    const record = await this.store.read(accountId);
    if (!record) return invalid("Login unavailable.");
    const result = receipt(record);
    // Credits are already included in the world balance. The device applies them
    // through its guarded write and echoes the receipt on its next sync.
    const save = serializeSave({ ...record.profile, gold: record.profile.gold - result.pendingGold }, this.now());
    return { ...result, save };
  }

  async sync(accountId: string, input: Record<string, unknown>) {
    const state = await this.store.read(accountId);
    if (!state || !id(input.requestId) || !id(input.cursor) || !Array.isArray(input.steps)
      || input.steps.length > 50_000 || typeof input.checksum !== "string") return invalid("Invalid sync request.");
    const requestHash = sha256Hex(JSON.stringify([input.cursor, input.steps, input.checksum]));
    if (input.requestId === cursor(state)) return state.cloud?.requestHash === requestHash ? receipt(state) : changed();
    if (input.cursor !== cursor(state)) return changed();
    if (state.profile.gearHistory && input.historyVersion !== 1) return invalid("Update the game first.");
    if (state.profile.special && input.crucibleVersion!==1) return invalid("Update the game first.");
    if (state.profile.schema>=ASCENSION_SAVE_SCHEMA_VERSION && input.ascensionVersion!==1) return invalid("Update the game first.");
    if (state.profile.firstDays && input.firstDaysVersion !== 1) return invalid("Update the game first.");
    if (state.profile.schema>=FORGOTTEN_SAVE_SCHEMA_VERSION && input.forgottenVersion!==1) return invalid("Update the game first.");
    if (state.profile.schema>=TOWN_SAVE_SCHEMA_VERSION && input.townVersion!==1) return invalid("Update the game first.");
    if (state.profile.schema>=RELIC_SAVE_SCHEMA_VERSION && input.relicVersion!==1) return invalid("Update the game first.");
    if (state.profile.schema>=CHALLENGE_SAVE_SCHEMA_VERSION && input.challengeVersion!==1) return invalid("Update the game first.");
    if (state.profile.schema>=ANCIENT_SAVE_SCHEMA_VERSION && input.ancientVersion!==1) return invalid("Update the game first.");
    const hasWorld=input.worldVersion===1||input.worldVersion===2;
    if (state.profile.schema>=BESTIARY_SAVE_SCHEMA_VERSION && input.worldVersion!==2) return invalid("Update the game first.");
    if (state.profile.schema>=LEGEND_SAVE_SCHEMA_VERSION && !hasWorld) return invalid("Update the game first.");
    if (state.profile.schema>=BURIED_SAVE_SCHEMA_VERSION && input.delveVersion!==1) return invalid("Update the game first.");
    if (state.profile.schema>=ELDER_RESEARCH_SAVE_SCHEMA_VERSION && input.studyVersion!==1) return invalid("Update the game first.");
    if (state.profile.elder?.tempered && input.temperVersion!==1) return invalid("Update the game first.");
    if (state.profile.elder && input.elderVersion!==1) return invalid("Update the game first.");
    if (state.profile.library && input.libraryVersion!==1) return invalid("Update the game first.");
    if (state.profile.paths && input.pathsVersion !== 1) return invalid("Update the game first.");
    if (state.profile.schema >= 12 && input.workshopVersion !== 1) return invalid("Update the game first.");
    const profile = cloneProfile(state.profile);
    const cloud = { ...state.cloud, ...(state.cloud?.deliveries ? {deliveries:[...state.cloud.deliveries]} : {}), cursor: input.requestId, requestHash, pendingGold: state.cloud?.pendingGold ?? 0, leadMs: state.cloud?.leadMs ?? 0 };
    profile.gold -= cloud.pendingGold;
    const social=await this.store.readSocial();
    const joined=social.weekly?.joined?.[state.profileId]??0;
    const work:ClanWork={};
    const observe = {
      onEvent:(event:AdventureEvent)=>{
        if (event.type!=="fightSettled" || event.outcome!=="victory") return;
        work.wins=(work.wins??0)+1;
        if (event.role==="elite" && !riftUnlocked(profile)) work.elites=(work.elites??0)+1;
        if (event.role==="boss") work.bosses=(work.bosses??0)+1;
      },
      onBossResult:(result:BossResult)=>{if (result.huntRewardId!==undefined) work.hunts=(work.hunts??0)+1;},
    };
    const now = this.now();
    try {
      // Accumulate clock drift across uploads. Splitting a request cannot repeatedly
      // spend the tolerance for animation frame jitter.
      let elapsed = 0;
      const { encounterVersions, snapshot } = this.content;
      const prior = snapshot.previousChallengeCatalog;
      let oldest = encounterVersions.indexOf(profile.contentVersion);
      if (oldest < 0) oldest = encounterVersions.length;
      for (const step of input.steps) {
        if (!step || !count(step.at) || step.at > now + 60_000 || step.at < profile.clock.lastSettledWallMs) return invalid("Check the device clock.");
        const at = step.at;
        // A batch can span several installations. Versions are ordered newest first.
        // The profile marker advances only when an in-flight encounter settles.
        const marker = journalCatalog(step);
        if (marker === null) return invalid("Invalid catalog marker.");
        const legacy = marker === undefined && prior && profile.contentVersion === prior.contentVersion;
        const version = legacy ? prior.contentVersion : marker ?? snapshot.contentVersion;
        const index = legacy ? encounterVersions.length : encounterVersions.indexOf(version);
        if (index < 0 || index > oldest) return invalid("Update the game first.");
        oldest = index;
        const rules = this.content.forFightVersion(version);
        if (step.worldRules!==undefined && (!hasWorld || (step.worldRules!==1 && (step.worldRules!==2 || input.worldVersion!==2)) ||
          (step.kind!=="live" && step.kind!=="offline"))) return invalid("Invalid world rules.");
        if ((step.kind==="live" || step.kind==="offline") &&
          ((profile.legends && step.worldRules===undefined) || (profile.schema>=BESTIARY_SAVE_SCHEMA_VERSION && step.worldRules!==2)))
          return invalid("Update the game first.");
        const hooks = { ...(at>=joined && huntWeekAt(at)===huntWeekAt(now) ? observe : {}),
          ...(step.worldRules===1 || step.worldRules===2 ? {worldRules:step.worldRules as 1|2} : {}) };
        if (step.kind === "live" && count(step.ms) && step.ms <= 86_400_000) {
          elapsed += step.ms;
          if (elapsed > at - state.profile.clock.lastSettledWallMs + 5000) return invalid("Clock changed. Review cloud save.");
          advanceGame(profile, rules, step.ms, { offline: false, contentTimeMs: at, ...hooks });
          profile.clock.lastSettledWallMs = at;
        } else if (step.kind === "collection") {
          if (input.historyVersion !== 1 || !step.catalog || profile.gearHistory ||
            Object.keys(step).some(k => !["kind", "at", "catalog"].includes(k))) return invalid("Invalid collection upgrade.");
          startGearHistory(profile, rules);
        } else if (step.kind === "prepare") {
          upgradeClassGearIfSafe(profile, rules);
        } else if (step.kind === "offline" || step.kind === "resume") {
          elapsed += at - profile.clock.lastSettledWallMs;
          if (step.kind === "offline") settleOffline(profile, rules, at, at, hooks);
          else { upgradeClassGearIfSafe(profile, rules); settleLibrary(profile,at); profile.clock.lastSettledWallMs = at; }
        } else if (step.kind === "delivery" && id(step.id)) {
          const delivery = cloud.deliveries?.[0];
          if (!delivery || delivery.id !== step.id || !grantDelivery(profile,rules,delivery)) return invalid("Invalid world reward.");
          cloud.deliveries!.shift();
        } else if (step.kind === "reward" && count(step.gold) && step.gold <= cloud.pendingGold) {
          if (!grantPartyGold(profile, step.gold)) return invalid("Invalid party reward.");
          cloud.pendingGold -= step.gold;
        } else if (step.kind === "batch" && id(step.tier) && ["step", "target"].includes(step.mode) && id(step.key)) {
          if (!forgeBatch(profile, rules, FORGE_V1, { mode: step.mode, tier: step.tier }, step.key).ok) return invalid("Forge state changed.");
        } else if (step.kind === "command" && isPlayerCommand(step.command, true)) {
          if (step.command.type === "firstDays") {
            if (input.firstDaysVersion !== 1) return invalid("Update the game first.");
            if (Math.floor(at / PATH_DAY) > Math.floor(now / PATH_DAY)) return invalid("Check the event day.");
          }
          if ((step.command.type==="submitCrucible" || step.command.type==="openDailyChest" ||
            ("specials" in step.command && step.command.specials===1)) && input.crucibleVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="submitCrucible" && step.command.input.week>crucibleWeekAt(now)) return invalid("Check the Crucible week.");
          if (step.command.type==="research" && "id" in step.command.input && elderProject(step.command.input.id)
              && input.studyVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="research" && "id" in step.command.input && input.worldVersion!==2 &&
            (classProject(step.command.input.id)||monsterProject(step.command.input.id))) return invalid("Update the game first.");
          if (input.ascensionVersion!==1 && (
            (step.command.type==="elder" && step.command.input.action==="ascend") ||
            (step.command.type==="ancient" && ["regalia","transform"].includes(step.command.input.action)) ||
            (step.command.type==="lab" && Object.values(step.command.build.arms??{}).some(arm=>arm && typeof arm==="object" && "ascension" in arm))))
            return invalid("Update the game first.");
          if (input.forgottenVersion!==1 && step.command.type==="paths" && step.command.input.action==="delve" &&
            step.command.input.id!==undefined) return invalid("Update the game first.");
          if (input.townVersion!==1 && (step.command.type==="town" ||
            (step.command.type==="research" && "id" in step.command.input && generalProject(step.command.input.id)) ||
            (step.command.type==="lab" && Object.keys(step.command.build.research??{}).some(generalProject))))
            return invalid("Update the game first.");
          if (input.relicVersion!==1 && (step.command.type==="relic" ||
            (step.command.type==="lab" && ("relic" in step.command.build || "runes" in step.command.build))))
            return invalid("Update the game first.");
          if (input.challengeVersion!==1) {
            if (step.command.type==="paths" && (step.command.input.action==="claimJournal" ||
              (step.command.input.action==="start" && step.command.input.hidden))) return invalid("Update the game first.");
            if (step.command.type==="research" && "id" in step.command.input &&
                challengeProject(step.command.input.id)) return invalid("Update the game first.");
          }
          if (step.command.type==="ancient" && input.ancientVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="legend" && !hasWorld) return invalid("Update the game first.");
          if (step.command.type==="lab" && input.labVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="elder" && step.command.input.temper && input.temperVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="elder" && input.elderVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="research" && input.libraryVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="paths" && ["delve","resolveDelve","leaveDelve"].includes(step.command.input.action) && input.delveVersion!==1) return invalid("Update the game first.");
          if (step.command.type==="paths" && input.pathsVersion!==1) return invalid("Update the game first.");
          if (["temper","appearance","craftBramble"].includes(step.command.type) && input.workshopVersion!==1)
            return invalid("Update the game first.");
          if (legacy && (step.command.type==="wearStyle" || (step.command.type==="buyFieldOffer" &&
              !["booster","relic"].includes(step.command.offer)))) return invalid("Update the game first.");
          const claims = profile.fieldMissions?.totalDailyClaims ?? 0;
          const result = applyCommand(profile, rules, step.command, { contentTimeMs: at, forgeConfig: FORGE_V1 });
          if (!result.ok) return invalid(result.error);
          if (step.command.type==="submitCrucible" && profile.crucible) {
            cloud.crucibleWeek=profile.crucible.submission.week;
            const week=crucibleWeekAt(now);
            // Late journals keep their single-player rewards but cannot replace
            // the verified result frozen at Monday 00:00 UTC.
            if(cloud.crucibleWeek===week) {
              const last=cloud.podium?.["w"+(week-1)];
              cloud.podium={...(last&&{["w"+(week-1)]:last}),["w"+week]:profile.crucible.score};
            }
          }
          if (legacy && profile.fieldMissions) delete profile.fieldMissions.carry;
          if (hooks===observe && (profile.fieldMissions?.totalDailyClaims ?? 0)>claims) work.orders=(work.orders??0)+1;
          if (step.command.type === "startBoss") profile.clock.lastSettledWallMs = at;
        } else return invalid("Invalid save action.");
      }
      cloud.leadMs = Math.max(-5000, cloud.leadMs + elapsed - (profile.clock.lastSettledWallMs - state.profile.clock.lastSettledWallMs));
      if (cloud.leadMs > 5000) return invalid("Check the device clock.");
      if (JSON.parse(serializeSave(profile, now)).checksum !== input.checksum) return invalid("Progress differs. Review your cloud save.");
    } catch { return invalid("Progress could not be verified."); }
    if (cloud.pendingGold && !grantPartyGold(profile, cloud.pendingGold)) return invalid("Party reward limit reached.");
    const next = { ...state, revision: state.revision + 1, profile, cloud };
    if (!fits(next)) return invalid("Save is too large to sync.");
    if (Object.keys(work).length && social.memberships[state.profileId]) {
      recordClan(social,state.profileId,now,work);
      if (await this.store.commitSocial(social.revision,{...social,revision:social.revision+1},[{accountId,revision:state.revision,update:next}])) return receipt(next);
    } else if (await this.store.commit(state.revision, next)) return receipt(next);
    const latest = await this.store.read(accountId);
    return latest && latest.cloud?.cursor === input.requestId && latest.cloud.requestHash === requestHash
      ? receipt(latest) : invalid("World changed. Retry sync.");
  }
}
