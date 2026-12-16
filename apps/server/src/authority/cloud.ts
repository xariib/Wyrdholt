import { FORGE_V1 } from "@emberbound/game-content";
import {
  RULES_VERSION, advanceGame, applyCommand, bossProgress, characterLevelFromXp, cloneProfile, fieldMissionBoard,
  findInstance, forgeBatch, grantPartyGold, parseSave, serializeSave, settleOffline, sha256Hex, uniqueEncounterContentValid,
  upgradeClassGearIfSafe, validateNewCharacter, type ContentIndex, type Profile,
} from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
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
  pendingGold: record.cloud?.pendingGold ?? 0,
});

// Only initial enrollment accepts a device snapshot. Subsequent requests contain
// inputs and a checksum, never a replacement profile, seed, balance or score.
function readInitialSave(text: unknown, content: ContentIndex, now: number): Profile | null {
  if (typeof text !== "string") return null;
  try {
    const parsed = parseSave(text);
    if (!parsed.ok || parsed.profile.rulesVersion !== RULES_VERSION) return null;
    const p = parsed.profile;
    const { name, activeClassId, alternateClassId, level, xp, masteryXp } = p.character;
    const pair = [activeClassId, alternateClassId];
    if (validateNewCharacter(content, { name, activeClassId, alternateClassId, nowWallMs: p.createdAtWallMs, masterSeed: p.masterSeed })
      || level !== characterLevelFromXp(content, xp) || pair.some(c => !count(masteryXp[c]))
      || Object.keys(masteryXp).some(c => !pair.includes(c))
      || (p.pending?.activeClassId && !pair.includes(p.pending.activeClassId))
      || !count(p.createdAtWallMs) || p.clock.lastSettledWallMs < p.createdAtWallMs || p.clock.lastSettledWallMs > now + 60_000
      || !uniqueEncounterContentValid(p, content)) return null;
    const zone = content.zones.get(p.adventure.zoneId);
    const run = p.adventure.run;
    if (!zone?.stages.length || (run && (run.zoneId !== zone.id || !zone.stages[run.stageIndex]))
      || p.inventory.instances.some(item => !content.items.has(item.baseId))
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
      cloud: { cursor: crypto.randomUUID(), salt: input.salt, pendingGold: 0, leadMs: 0,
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
    const profile = cloneProfile(state.profile);
    const cloud = { ...state.cloud, cursor: input.requestId, requestHash, pendingGold: state.cloud?.pendingGold ?? 0, leadMs: state.cloud?.leadMs ?? 0 };
    profile.gold -= cloud.pendingGold;
    const now = this.now();
    try {
      // Accumulate clock drift across uploads. Splitting a request cannot repeatedly
      // spend the tolerance for animation frame jitter.
      let elapsed = 0;
      for (const step of input.steps) {
        if (!step || !count(step.at) || step.at > now + 60_000 || step.at < profile.clock.lastSettledWallMs) return invalid("Check the device clock.");
        const at = step.at;
        if (step.kind === "live" && count(step.ms) && step.ms <= 86_400_000) {
          elapsed += step.ms;
          if (elapsed > at - state.profile.clock.lastSettledWallMs + 5000) return invalid("Clock changed. Review cloud save.");
          advanceGame(profile, this.content, step.ms, { offline: false, contentTimeMs: at });
          profile.clock.lastSettledWallMs = at;
        } else if (step.kind === "prepare") {
          upgradeClassGearIfSafe(profile, this.content);
        } else if (step.kind === "offline" || step.kind === "resume") {
          elapsed += at - profile.clock.lastSettledWallMs;
          if (step.kind === "offline") settleOffline(profile, this.content, at);
          else { upgradeClassGearIfSafe(profile, this.content); profile.clock.lastSettledWallMs = at; }
        } else if (step.kind === "reward" && count(step.gold) && step.gold <= cloud.pendingGold) {
          if (!grantPartyGold(profile, step.gold)) return invalid("Invalid party reward.");
          cloud.pendingGold -= step.gold;
        } else if (step.kind === "batch" && id(step.tier) && ["step", "target"].includes(step.mode) && id(step.key)) {
          if (!forgeBatch(profile, this.content, FORGE_V1, { mode: step.mode, tier: step.tier }, step.key).ok) return invalid("Forge state changed.");
        } else if (step.kind === "command" && isPlayerCommand(step.command, true)) {
          const result = applyCommand(profile, this.content, step.command, { contentTimeMs: at, forgeConfig: FORGE_V1 });
          if (!result.ok) return invalid(result.error);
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
    if (await this.store.commit(state.revision, next)) return receipt(next);
    const latest = await this.store.read(accountId);
    return latest && latest.cloud?.cursor === input.requestId && latest.cloud.requestHash === requestHash
      ? receipt(latest) : invalid("World changed. Retry sync.");
  }
}
