import { applyLootCleanup, setLootRule, type LootAction } from "../items/lootRules";
import { targetsFor } from "../loot/targets";
import { craftBramble, type BrambleInput } from "../items/bramble";
import { temper, type TemperInput } from "../items/tempering";
import { changeAppearance, type AppearanceInput } from "../items/appearance";
import type { ForgeConfig, ForgeInput, SlotId } from "@emberbound/shared-types";
import {
  applyPendingBuild,
  heroStatsFor,
  isFightActive,
  leaveCurrentRun,
  startRun,
  zoneProgress,
} from "../adventure/run";
import { leaveUniqueEncounter } from "../adventure/unique";
import { startBossAttempt } from "../boss/ladder";
import { activeBossAttempt } from "../boss/progress";
import { MANA_SURGE } from "../combat/manaSurge";
import { fieldCommand, recordFieldWork, type FieldCommand } from "../progression/fieldMissions";
import { setTalents } from "../character/talents";
import { attuneRiftArt } from "../character/riftArts";
import type { ContentIndex } from "../content";
import { advanceGame, type AdvanceGameOptions } from "../game";
import { fuse, forgeState } from "../items/forge";
import { bindLegacyEncounterGear, canUseItem, createInstance, discardIncompatiblePendingGear, findInstance, reconcileEquipment, reservedInstanceIds, upgradeClassGear } from "../items/inventory";
import { isItemLocked, setItemLock } from "../items/locks";
import { changeLoadout } from "../items/loadouts";
import { salvageItems, type BulkSalvageInput, type BulkSalvageReceipt } from "../items/bulkSalvage";
import { salvageItem, type SalvageInput, type SalvageReceipt } from "../items/salvage";
import type { Profile } from "../profile/types";

/**
 * Player commands. Every state change the player can make goes through here,
 * so a future server can validate a command log by replaying it.
 */
import { elderCommand, isElderCommand } from "../elder/arms";
import { playLabCommand, type LabCommand } from "../lab/loadout";
import { beginSpecials, creditSpecial,openDailyChest,submitCrucible } from "../crucible/rewards";
import { resolveLegend, type LegendChoice } from "../adventure/legends";
import { playResearch } from "../library/profile";
import { pathCommand } from "../paths/paths";
import { playAncient, type AncientOrder } from "../items/ancient";
import { playTown, type TownOrder } from "../village/town";
import { playFirstDays, type FirstDaysOrder } from "../progression/firstDays";
import { playRelic, type RelicOrder } from "../items/relics";
export type Command =
  | { type: "ancient"; input: AncientOrder }
  | { type: "town"; input: TownOrder }
  | { type: "firstDays"; input: FirstDaysOrder }
  | { type: "relic"; input: RelicOrder }
  | {type:"legend";input:LegendChoice}
  | LabCommand
  | {type:"elder";input:import("../elder/arms").ElderCommand}
  | { type:"submitCrucible";input:import("../crucible").CrucibleSubmission }
  | { type:"openDailyChest";day:number }
  | { type:"research"; input: import("../library/research").ResearchCommand }
  | { type:"paths"; specials?:1; input: import("../paths/catalog").PathCommand }
  | FieldCommand
  | { type: "channelMana"; runIndex: number; stageIndex: number }
  | { type: "setLootRule"; rarity: string; action: LootAction }
  | { type: "applyLootCleanup"; key: string }
  | { type: "leaveUniqueEncounter"; occurrenceId: number }
  | { type: "bulkSalvage"; input: BulkSalvageInput }
  | { type: "salvage"; input: SalvageInput }
  | { type: "setItemLock"; instanceId: number; locked: boolean }
  | { type: "forge"; input: ForgeInput }
  | { type: "craftBramble"; input: BrambleInput }
  | { type: "temper"; input: TemperInput }
  | { type: "appearance"; input: AppearanceInput }
  | { type: "devForge"; action: "unlock" | "gold" | "emptyGold" | "grant" | "reset"; slot?: SlotId; rarity?: string; count?: number }
  | { type: "startPush"; zoneId: string }
  | { type: "startFarm"; zoneId: string }
  | { type: "exchangeScrap"; amount: number }
  | { type: "loadout"; action: "save" | "equip" | "forget"; slot?: number; name?: string }
  | { type: "selectTarget"; source: string; itemId: string }
  | { type: "startBoss"; targetFarm?: string; tier: number; autoPush: boolean; bossId?: string }
  | { type: "equip"; slot: SlotId; instanceId: number }
  | { type: "setActiveClass"; classId: string }
  | { type: "setTalents"; classId: string; talentIds: string[]; resetPath?: true }
  | { type: "attuneRiftArt"; artId: string; rank: number }
  | { type: "cancelPending" }
  | { type: "markReviewed"; instanceIds: number[] }
  | { type: "advance"; ms: number }
  /** Developer-only: adds sample items for Gear UX evaluation. */
  | { type: "devGrant"; baseIds: string[] }
  /** Developer-only: unlocks every playable zone (visual checks). Clears nothing. */
  | { type: "devUnlockZones" };

export type CommandResult = { ok: true; queued: boolean; crafted?: number; forge?: import("@emberbound/shared-types").ForgeReceipt; salvage?: SalvageReceipt; bulkSalvage?: BulkSalvageReceipt; repeated?: boolean } | { ok: false; error: string };

const OK: CommandResult = { ok: true, queued: false };
const QUEUED: CommandResult = { ok: true, queued: true };

export function applyCommand(
  profile: Profile,
  content: ContentIndex,
  command: Command,
  options: Omit<AdvanceGameOptions, "offline"> & { offline?: boolean; forgeConfig?: ForgeConfig; allowDevForge?: boolean; authorityForgeSeed?: number; fieldMissionRules?: 1 | 2 },
): CommandResult {
  bindLegacyEncounterGear(profile, content);
  // Authority journals replayed against the pre-event catalog have no mission side effects.
  const fieldTime = content.snapshot.previousChallengeCatalog ? options.contentTimeMs : undefined;
  switch (command.type) {
    case "ancient": return playAncient(profile, content, command.input, options.contentTimeMs);
    case "town": return playTown(profile, content, command.input, options.contentTimeMs);
    case "firstDays": return playFirstDays(profile, content, command.input, options.contentTimeMs);
    case "relic": return playRelic(profile, content, command.input, options.contentTimeMs);
    case "lab": return playLabCommand(profile, content, command);
    case "legend": {
      const error=resolveLegend(profile,command.input);
      return error?{ok:false,error}:OK;
    }
    case "elder": {
      if (!profile.special && isElderCommand(command.input) && command.input.action==="goal" && !command.input.revision)
        beginSpecials(profile,content,options.contentTimeMs);
      const error=elderCommand(profile,command.input);
      return error?{ok:false,error}:OK;
    }
    case "openDailyChest": case "submitCrucible": {
      const error=command.type==="openDailyChest" ? openDailyChest(profile,content,command.day,options.contentTimeMs)
        : submitCrucible(profile,content,command.input,options.contentTimeMs);
      return error?{ok:false,error}:OK;
    }
    case "research": {
      const error=playResearch(profile,content,command.input,options.contentTimeMs);
      return error?{ok:false,error}:OK;
    }
    case "paths": {
      const prior=profile.paths?.receipt;
      const error = pathCommand(profile,content,command.input,options.contentTimeMs);
      if (!error && command.specials===1 && profile.paths?.receipt?.daily && prior!==profile.paths.receipt)
        creditSpecial(profile,content,options.contentTimeMs,"path");
      return error ? { ok:false,error } : OK;
    }
    case "craftBramble": return craftBramble(profile,content,command.input);
    case "temper": return temper(profile,content,command.input,isFightActive(profile));
    case "appearance": return changeAppearance(profile,content,command.input);
    case "claimFieldMission":
    case "claimFieldRewards":
    case "claimFieldChest":
    case "supplyFieldCamp":
    case "wearStyle":
    case "buyFieldOffer": {
      if (fieldTime === undefined) return { ok: false, error: "This catalog has no mission board." };
      const claims=profile.fieldMissions?.totalDailyClaims??0;
      const error = fieldCommand(profile, command, options.contentTimeMs, options.fieldMissionRules);
      if (!error && command.type==="claimFieldMission" && command.specials===1 && (profile.fieldMissions?.totalDailyClaims??0)>claims)
        creditSpecial(profile,content,options.contentTimeMs,"order");
      return error ? { ok: false, error } : OK;
    }
    case "channelMana": {
      const { run, activity } = profile.adventure;
      if (!run || activity === "idle" || run.phase !== "fight" || activeBossAttempt(profile)
        || profile.uniqueEncounters?.active || profile.uniqueEncounters?.preparation
        || run.runIndex !== command.runIndex || run.stageIndex !== command.stageIndex) {
        return { ok: false, error: "Channel Mana needs an active Adventure fight." };
      }
      if (run.surgeAtMs !== undefined) return { ok: false, error: "Mana was already channeled this fight." };
      if (run.elapsedMs < MANA_SURGE.chargeMs) return { ok: false, error: "Mana is still charging." };
      run.surgeAtMs = run.elapsedMs;
      if (fieldTime !== undefined) recordFieldWork(profile, fieldTime, "channel", 1, options.fieldMissionRules);
      return OK;
    }
    case "setLootRule": return setLootRule(profile, content, command.rarity, command.action);
    case "applyLootCleanup": return applyLootCleanup(profile, content, command.key);
    case "leaveUniqueEncounter": {
      const state = profile.uniqueEncounters;
      const occurrence = state?.preparation ?? state?.active;
      if (!occurrence || occurrence.occurrenceId !== command.occurrenceId) return { ok: false, error: "This encounter has already ended." };
      leaveUniqueEncounter(profile);
      const run = profile.adventure.run;
      if (applyPendingBuild(profile, content) && run && run.hp100 !== null) {
        run.hp100 = Math.min(run.hp100, heroStatsFor(profile, content).maxHp100);
      }
      return OK;
    }
    case "exchangeScrap": {
      if (!Number.isSafeInteger(command.amount) || command.amount <= 0 || profile.forgeScrap !== command.amount || !Number.isSafeInteger(profile.gold + command.amount)) return { ok: false, error: "Scrap balance changed." };
      profile.gold += command.amount;
      profile.forgeScrap = 0;
      return OK;
    }
    case "loadout": return changeLoadout(profile, content, command.action, command.slot, command.name);
    case "selectTarget": {
      if (activeBossAttempt(profile)?.record.encounter.bossId === command.source) return { ok: false, error: "Finish the current attempt before changing its target." };
      const cls = profile.pending?.activeClassId ?? profile.character.activeClassId;
      if (!targetsFor(content, command.source, cls).some(i => i.id === command.itemId)) return { ok: false, error: "Choose an eligible target." };
      (profile.targets ??= {})[command.source + "/" + cls] = command.itemId;
      return OK;
    }
    case "bulkSalvage": {
      const result = salvageItems(profile, content, command.input);
      if (result.ok && fieldTime !== undefined) recordFieldWork(profile, fieldTime, "salvage", result.bulkSalvage.copies.length, options.fieldMissionRules);
      return result;
    }
    case "salvage": {
      const result = salvageItem(profile, content, command.input);
      if (result.ok && fieldTime !== undefined) recordFieldWork(profile, fieldTime, "salvage", 1, options.fieldMissionRules);
      return result;
    }
    case "setItemLock": {
      const error = setItemLock(profile, command.instanceId, command.locked);
      return error ? { ok: false, error } : OK;
    }
    case "forge":
      return options.forgeConfig ? fuse(profile, content, options.forgeConfig, command.input, options.allowDevForge, options.authorityForgeSeed) : { ok: false, error: "Forge configuration unavailable." };
    case "devForge": {
      if (!options.allowDevForge || !options.forgeConfig) return { ok: false, error: "Forge DEV tools are disabled." };
      if (command.action === "gold" && !Number.isSafeInteger(profile.gold + 50000)) return { ok: false, error: "Gold counter exhausted." };
      const pool = command.action === "grant" ? content.snapshot.items.filter(i =>
        !i.roadZoneId && !i.ancient && !i.uniqueEncounterId && i.slot === command.slot && i.rarity === command.rarity && canUseItem(i, profile.character.activeClassId)) : [];
      const count = command.count ?? options.forgeConfig.recipes[command.rarity ?? ""]?.count ?? 1;
      if (command.action === "grant" && (!pool.length || !Number.isSafeInteger(count) || count < 1 || count > 2000
        || (profile.forge?.devItemIds?.length ?? 0) + count > 10000
        || !Number.isSafeInteger(profile.inventory.nextInstanceId + count))) return { ok: false, error: "Invalid or too large DEV grant." };
      const state = forgeState(profile);
      if (command.action === "unlock") state.devUnlocked = true;
      if (command.action === "gold") profile.gold += 50000;
      if (command.action === "emptyGold") profile.gold = 0;
      if (command.action === "grant") {
        state.devItemIds ??= [];
        for (let i = 0; i < count; i++) state.devItemIds.push(createInstance(profile, pool[i % pool.length]!.id, { isNew: true }).id);
      }
      if (command.action === "reset") {
        const reserved = reservedInstanceIds(profile), dev = new Set(state.devItemIds ?? []);
        profile.inventory.instances = profile.inventory.instances.filter(i => !dev.has(i.id) || reserved.has(i.id) || isItemLocked(profile, i.id));
        state.devItemIds = [...dev].filter(id => reserved.has(id) || isItemLocked(profile, id));
      }
      return OK;
    }
    case "advance":
      advanceGame(profile, content, command.ms, { ...options, offline: options.offline ?? false });
      return OK;
    case "startBoss": {
      const error = startBossAttempt(profile, content, command.tier, command.autoPush, command.bossId, options.contentTimeMs, command.targetFarm);
      if (!error && fieldTime !== undefined) {
        const hunt = command.bossId && content.hunts.get(command.bossId);
        recordFieldWork(profile, options.contentTimeMs, hunt ? (hunt.rift ? "rift" : "hunt") : "challenge", 1, options.fieldMissionRules);
      }
      return error ? { ok: false, error } : OK;
    }
    case "startPush":
      return startActivity(profile, content, command.zoneId, "push");
    case "startFarm":
      return startActivity(profile, content, command.zoneId, "farm");
    case "equip":
      return equip(profile, content, command.slot, command.instanceId);
    case "setActiveClass":
      return setActiveClass(profile, content, command.classId);
    case "attuneRiftArt":
      return attuneRiftArt(profile, content, command.artId, command.rank, isFightActive(profile));
    case "setTalents": {
      const result = setTalents(profile, content, command.classId, command.talentIds, isFightActive(profile), command.resetPath);
      return "error" in result ? { ok: false, error: result.error } : result.queued ? QUEUED : OK;
    }
    case "cancelPending": {
      // Skill purchases are already saved. Only a tree reset can release a chosen path.
      const talents = profile.pending?.talents;
      profile.pending = talents && Object.keys(talents).some(id => content.talentTrees.get(id)?.statTracks) ? { talents } : null;
      return OK;
    }
    case "markReviewed":
      for (const id of command.instanceIds) {
        const instance = findInstance(profile, id);
        if (instance) instance.isNew = false;
      }
      return OK;
    case "devGrant":
      if (command.baseIds.some(id => content.item(id).uniqueEncounterId)) return { ok: false, error: "Encounter equipment is awarded only by its encounter." };
      for (const baseId of command.baseIds) {
        createInstance(profile, baseId, { isNew: true, provenance: { source: "dev-grant" } });
      }
      return OK;
    case "devUnlockZones":
      for (const zone of content.snapshot.zones) {
        if (zone.implemented && !zone.hidden) zoneProgress(profile, zone.id).unlocked = true;
      }
      return OK;
  }
}

function startActivity(profile: Profile, content: ContentIndex, zoneId: string, kind: "push" | "farm"): CommandResult {
  if (activeBossAttempt(profile)) return { ok: false, error: "Adventure resumes when the challenge attempt ends." };
  const zone = content.zones.get(zoneId);
  if (!zone || zone.hidden) return { ok: false, error: "Unknown zone." };
  if (!zone.implemented) return { ok: false, error: `${zone.name} is not playable in this build.` };
  const zp = zoneProgress(profile, zoneId);
  if (!zp.unlocked) return { ok: false, error: `${zone.name} is locked.` };
  const adv = profile.adventure;

  if (kind === "push") {
    if (zp.cleared) return { ok: false, error: `${zone.name} is already cleared. Farm it instead.` };
    if (adv.activity === "push" && adv.run?.zoneId === zoneId) return OK;
  } else {
    const mode = zp.cleared ? "farm" : "trail";
    if (adv.activity === "farm" && adv.run?.zoneId === zoneId && adv.run.mode === mode) return OK;
  }

  // An explicit activity change ends the old attempt cleanly, then applies queued changes.
  leaveCurrentRun(profile);
  applyPendingBuild(profile, content);
  const cfg = content.snapshot.config;
  if (kind === "push") startRun(profile, content, zoneId, "push", cfg.restMs);
  else startRun(profile, content, zoneId, zp.cleared ? "farm" : "trail", cfg.restMs);
  adv.lastResult = null;
  return OK;
}

function equip(profile: Profile, content: ContentIndex, slot: SlotId, instanceId: number): CommandResult {
  const instance = findInstance(profile, instanceId);
  if (!instance) return { ok: false, error: "You do not own that item." };
  const item = content.item(instance.baseId);
  if (item.slot !== slot) return { ok: false, error: `${item.name} does not fit the ${slot} slot.` };
  const fighting = isFightActive(profile);
  const encounter = profile.uniqueEncounters;
  const locked = content.snapshot.previousSharedUniqueCatalog && (encounter?.preparation || encounter?.active);
  const classId = (fighting && !locked ? profile.pending?.activeClassId : undefined) ?? profile.character.activeClassId;
  if (item.classVariants) return { ok: false, error: "This legacy item adapts to your class after the current fight." };
  if (!canUseItem(item, classId, instance)) return { ok: false, error: `${item.name} requires ${content.classDef(item.classId ?? instance.boundClassId!).name}.` };
  if (fighting && locked && profile.pending?.activeClassId) return { ok: false, error: "The encounter build is set. Edit gear after battle." };
  instance.isNew = false;
  if (fighting) {
    // Build snapshot rule: the running fight keeps its build.
    const pending = profile.pending ?? {};
    const equipment = { ...(pending.equipment ?? {}) };
    if (profile.equipment[slot] === instanceId) delete equipment[slot];
    else equipment[slot] = instanceId;
    pending.equipment = equipment;
    profile.pending = pending;
    return QUEUED;
  }
  profile.equipment[slot] = instanceId;
  if (profile.pending?.equipment && !profile.pending.activeClassId) delete profile.pending.equipment[slot];
  return OK;
}

function setActiveClass(profile: Profile, content: ContentIndex, classId: string): CommandResult {
  const c = profile.character;
  if (content.snapshot.previousSharedUniqueCatalog && (profile.uniqueEncounters?.preparation || profile.uniqueEncounters?.active)) {
    return classId === c.activeClassId ? OK : { ok: false, error: "Your class is locked until the unique encounter ends." };
  }
  if (classId !== c.activeClassId && classId !== c.alternateClassId) {
    return { ok: false, error: "That class is not learned." };
  }
  if (isFightActive(profile)) {
    const pending = profile.pending ?? {};
    if (classId === c.activeClassId) delete pending.activeClassId;
    else pending.activeClassId = classId;
    profile.pending = pending;
    discardIncompatiblePendingGear(profile, content, classId);
    return QUEUED;
  }
  upgradeClassGear(profile, content);
  if (classId !== c.activeClassId) {
    c.alternateClassId = c.activeClassId;
    c.activeClassId = classId;
    reconcileEquipment(profile, content);
  }
  if (profile.pending) delete profile.pending.activeClassId;
  discardIncompatiblePendingGear(profile, content, classId);
  return OK;
}
