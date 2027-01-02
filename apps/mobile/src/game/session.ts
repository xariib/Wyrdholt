import { CloudSync, type CloudPreview, type Step } from "./cloudSync";
import { CONTENT, DEV_SAMPLE_ITEMS, FORGE_V1 } from "@emberbound/game-content";
import {
  battleSeason, type WorldEvent,
  ContentIndex,
  forgeBatch, type ForgeBatch,
  FightCache,
  RULES_VERSION,
  ASHEN_KING_ID,
  activeBossAttempt,
  advanceGame, settleLibrary, pathsContentValid,
  applyCommand,
  bossProgress,
  canUseItem,
  canonicalJson,
  createProfile,
  dailyChestPlan,
  startGearHistory,
  findInstance,
  grantPartyGold, grantDelivery, type WorldDelivery,
  heroStatsFor,
  parseSave,
  prepareBossFight,
  prepareFight,
  prepareUniqueEncounter,
  serializeSave,
  cloneProfile,
  upgradeClassGearIfSafe,
  relicContentValid, ancientContentValid, bestiaryContentValid, uniqueEncounterContentValid,
  type AdventureEvent,
  type BossFightCache,
  type Command,
  type CommandResult,
  type OfflineSummary,
  type PreparedBossFight,
  type PreparedFight,
  type Profile,
  type RunResult,
  type RunState,
  type SaveFileAdapter,
} from "@emberbound/game-core";
import { SLOT_ORDER, type CombatRecord, type ForgeInput, type ItemDef } from "@emberbound/shared-types";
import { perfMonitor } from "../platform/perfMonitor";
import { randomSeed, DEV_TOOLS } from "../platform/device";
import { CapacitorSaveFs, storageDescription, withStorageOwnership, type SaveOwnership } from "../platform/storage";
import { SaveGuard, initialSaveGate, type GateInfo, type SaveOutcome, type ActionOutcome, type SaveIntent, type SaveSlot } from "./saveGuard";
export type { GateInfo, SaveOutcome, ActionOutcome, SaveIntent, SaveSlot } from "./saveGuard";
import { runOfflineCatchUp, type OfflineRunResult } from "./offlineRunner";
import { resumeAfterDefeat, settlementTelemetry, type SettlementTelemetry } from "./settlement";
import { attemptHistory, fightBuildState, recordAttempt, setRetryTarget } from "./attempts";

/**
 * GameSession owns the authoritative profile on the client and the
 * simulation clock. It is framework-agnostic:
 * - React subscribes to coarse UI snapshots (bumped on meaningful changes only).
 * - The PixiJS renderer subscribes to per-frame CombatFrames and only reads them.
 * Neither can change combat outcomes; all changes go through game-core commands.
 */

export type SessionPhase = "loading" | "create" | "catching-up" | "playing" | "error" | "storage-blocked";

export interface Toast {
  id: number;
  text: string;
  tone: "info" | "loot" | "success" | "warning";
  pastStage?: number;
  milestone?: "level" | "find" | "rift" | "clear";
  milestoneTitle?: string;
  firstCache?: { xp: number; gold: number; zoneId: string };
  encounterNotice?: boolean;
  kingNotice?: boolean;
  findId?: number;
}

export interface UiState {
  version: number;
  phase: SessionPhase;
  profile: Profile | null;
  offline: OfflineView | null;
  runResult: RunResult | null;
  toast: Toast | null;
  /** Shown on the create screen (e.g. an outdated test-build save was set aside). */
  notice: string | null;
  save: { lastSavedWallMs: number | null; bytes: number; mainHash: string | null; storage: string; loadedFrom: string; problems: string[]; gate: GateInfo };
  error: string | null;
  busy: string | null;
}

export interface OfflineView {
  summary: OfflineSummary;
  computeMs: number;
  totalMs: number;
  mode: string;
  kept: boolean;
  /** Notable finds resolved from the simulated profile (works for discarded benchmarks too). */
  notable: { instanceId: number; baseId: string }[];
  /** Before/after measurement of the settlement (shown in the summary and its developer details). */
  telemetry: SettlementTelemetry;
  /** The profile after the settlement (attempt history lookups). */
  profileAfter: Profile;
}

function notableFrom(profile: Profile, summary: OfflineSummary): OfflineView["notable"] {
  const out: OfflineView["notable"] = [];
  for (const id of summary.notableInstanceIds) {
    const inst = profile.inventory.instances.find((i) => i.id === id);
    if (inst) out.push({ instanceId: id, baseId: inst.baseId });
  }
  return out;
}

export interface CombatFrame {
  activity: Profile["adventure"]["activity"];
  season?: WorldEvent;
  run: RunState | null;
  /** Fight currently resolving (phase = fight). */
  fight: PreparedFight | PreparedBossFight | null;
  /** Most recent fight that finished (shown during rests and after a defeat). */
  lastFight: PreparedFight | null;
  /** Playback position inside `fight`, in simulation ms. */
  elapsedMs: number;
  heroMaxHp100: number;
  /** HP the hero carries into the current/next stage (x100, null = full). */
  carriedHp100: number | null;
  frameId: number;
}

type Listener = () => void;
type FrameListener = (frame: CombatFrame) => void;
export interface AdventureReward {
  fight: PreparedFight;
  gold: number;
  xp: number;
  items: ItemDef[];
  firstGear: boolean;
  levelsGained: number;
}
type RewardListener = (reward: AdventureReward) => void;

const AUTOSAVE_MS = 10_000;
const SHOW_OFFLINE_SUMMARY_MS = 60_000;
/** Absences up to this length are settled on the main thread (see OfflineRunOptions). */
const MAIN_THREAD_CATCH_UP_MS = 30 * 60_000;
const MAX_FRAME_STEP_MS = 5_000;

export class GameSession {
  readonly cloud = new CloudSync(this);
  readonly content = new ContentIndex(CONTENT);
  readonly rulesVersion = RULES_VERSION;
  private readonly fs: SaveFileAdapter;
  private readonly guard: SaveGuard;
  private ownerEpoch = 0;
  private actionOwner: number | null = null;
  // A current init can end in refusal, which itself revokes the save owner.
  // Startup completion belongs to the request, not that revoked save epoch.
  private initRequest = 0;
  private readonly cache = new FightCache(6);
  private readonly bossCache: BossFightCache = new WeakMap();
  private ui: UiState = {
    version: 0,
    phase: "loading",
    profile: null,
    offline: null,
    runResult: null,
    toast: null,
    notice: null,
    save: { lastSavedWallMs: null, bytes: 0, mainHash: null, storage: storageDescription(), loadedFrom: "-", problems: [], gate: initialSaveGate() },
    error: null,
    busy: null,
  };
  private readonly listeners = new Set<Listener>();
  private readonly frameListeners = new Set<FrameListener>();
  private readonly rewardListeners = new Set<RewardListener>();
  private raf = 0;
  private running = false;
  private lastTick = 0;
  private carryMs = 0;
  private frameId = 0;
  private lastFight: PreparedFight | null = null;
  private currentFightKey = "";
  private saveChain: Promise<void> = Promise.resolve();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastAutosave = 0;
  private toastSeq = 0;
  private catchingUp = false;
  private foreground = true;
  private updateRequired = false;
  private foregroundTask: Promise<void> | null = null;
  private savedActionTask: Promise<CommandResult> | null = null;
  private catchUpTask: Promise<void> | null = null;
  private catchUpThroughWallMs = 0;
  /** What the most recent kept offline settlement changed (developer progress check). */
  lastSettlement: SettlementTelemetry | null = null;

  constructor(options: { fs?: SaveFileAdapter; ownership?: SaveOwnership } = {}) {
    this.fs = options.fs ?? new CapacitorSaveFs();
    this.guard = new SaveGuard(this.fs, RULES_VERSION, options.ownership ?? withStorageOwnership, (gate) => {
      if (gate.mode === "blocked" || gate.mode === "uninspected") {
        this.ownerEpoch += 1;
        this.actionOwner = null;
        this.pauseLive();
        this.catchingUp = false;
        this.catchUpTask = null;
        this.foregroundTask = null;
      }
      this.bump({
        save: { ...this.ui.save, gate },
        ...(gate.mode === "blocked" ? { phase: "storage-blocked", busy: null, error: `Save access blocked (${gate.reason}). Automatic changes are paused.` } : {}),
      });
    });
  }
  private pauseLive(): void {
    this.stopClock();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
  }
  private canSettle(): boolean {
    return this.guard.gate.mode === "writable" && this.actionOwner === null
      && (this.ui.phase === "loading" || this.ui.phase === "playing" || this.ui.phase === "catching-up");
  }
  private canPlay(): boolean {
    return this.canSettle() && this.ui.phase !== "loading";
  }
  private blockedResult(): Extract<SaveOutcome, { status: "blocked" }> {
    return { status: "blocked", reason: this.guard.gate.reason ?? "ownership", generation: this.guard.gate.generation };
  }
  private track<T>(work: Promise<T>): Promise<T> {
    this.saveChain = work.then(() => undefined, () => undefined);
    return work;
  }
  private acknowledge(receipt: Extract<SaveOutcome, { status: "saved" }>): void {
    this.bump({ save: { ...this.ui.save, lastSavedWallMs: receipt.savedAtWallMs, bytes: receipt.bytes, mainHash: receipt.mainHash } });
  }
  private beginAction(): number {
    this.ownerEpoch += 1;
    this.actionOwner = this.ownerEpoch;
    this.pauseLive();
    return this.ownerEpoch;
  }
  private finishAction(epoch: number, preserveLiveTime = false): void {
    if (epoch !== this.ownerEpoch || this.actionOwner !== epoch) return;
    const lastTick = this.lastTick, carryMs = this.carryMs;
    this.actionOwner = null;
    this.startClock();
    // Locks/salvage only suspend mutation while saving. Keep outstanding frame time;
    // the next frame advances it, or uses normal wall-clock catch-up for a long gap.
    // Background/foreground still owns its usual settlement when no clock starts.
    if (preserveLiveTime && this.running) {
      this.lastTick = lastTick;
      this.carryMs = carryMs;
    }
  }

  // ------------------------------------------------------------------ store

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): UiState => this.ui;

  onFrame(listener: FrameListener): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  onAdventureReward(listener: RewardListener): () => void {
    this.rewardListeners.add(listener);
    return () => this.rewardListeners.delete(listener);
  }

  private bump(patch: Partial<UiState> = {}): void {
    this.ui = { ...this.ui, ...patch, version: this.ui.version + 1 };
    for (const l of this.listeners) l();
  }

  get profile(): Profile | null {
    return this.ui.profile;
  }

  // -------------------------------------------------------------- lifecycle

  private resolveReady: () => void = () => undefined;
  /**
   * Resolves once startup has finished (save loaded and time away settled, or the
   * create-character screen is shown). Heavy optional work such as loading PixiJS
   * waits for this so it cannot delay the first interactive screen (F6).
   */
  readonly ready: Promise<void> = new Promise((resolve) => {
    this.resolveReady = resolve;
  });

  private completeStartup(request: number): void {
    if (request !== this.initRequest) return;
    if (this.ui.phase === "create" || this.ui.phase === "playing"
      || this.ui.phase === "storage-blocked" || this.ui.phase === "error") this.resolveReady();
  }

  /** Saves can parse structurally while referencing content this client cannot display. */
  private supportsProfile(profile: Profile): boolean {
    const { character, adventure } = profile;
    const zone = this.content.zones.get(adventure.zoneId);
    if (character.activeClassId === character.alternateClassId || !this.content.classes.get(character.activeClassId)?.implemented
      || !this.content.classes.get(character.alternateClassId)?.implemented
      || !zone?.stages.length || !profile.equipment || typeof profile.equipment !== "object" || Array.isArray(profile.equipment)) return false;
    const run = adventure.run;
    if (run && (run.zoneId !== zone.id || !zone.stages[run.stageIndex])) return false;
    if (!uniqueEncounterContentValid(profile, this.content) || !bestiaryContentValid(profile,this.content) || !ancientContentValid(profile,this.content) || !relicContentValid(profile,this.content)) return false;
    if (profile.inventory.instances.some(item => !this.content.items.has(item.baseId))) return false;
    for (const slot of SLOT_ORDER) {
      const id = profile.equipment[slot];
      if (id === undefined) continue;
      const item = findInstance(profile, id);
      if (!item || this.content.item(item.baseId).slot !== slot) return false;
    }
    return true;
  }

  async init(): Promise<void> {
    const request = ++this.initRequest;
    this.pauseLive();
    this.bump({ phase: "loading", profile: null, busy: null, error: null, offline: null, runResult: null });
    const inspection = this.track(this.guard.refresh());
    const epoch = this.ownerEpoch;
    try {
      const inspected = await inspection;
      if (epoch !== this.ownerEpoch) return;
      const loaded = inspected.loaded;
      perfMonitor.mark("saveLoaded");
      if (inspected.gate.mode === "blocked") return;
      if (loaded?.status === "loaded") {
        const profile = loaded.result.profile;
        if (!this.supportsProfile(profile)) {
          this.guard.block("profile");
          return;
        }
        this.cloud.resume(profile, loaded.result.envelope.checksum);
        this.bump({
          profile,
          save: { ...this.ui.save, loadedFrom: loaded.source, problems: loaded.problems },
        });
        await this.catchUp(Date.now(), "startup");
        if (epoch !== this.ownerEpoch) return;
        perfMonitor.mark("catchUpDone");
        this.startClock();
      } else if (inspected.gate.mode === "verified-empty") {
        this.bump({
          phase: "create",
          save: {
            ...this.ui.save,
            loadedFrom: "none",
            problems: [],
          },
        });
      }
    } catch (error) {
      if (epoch !== this.ownerEpoch) return;
      this.guard.block("profile");
      this.bump({ phase: "error", error: error instanceof Error ? error.message : String(error) });
    } finally {
      if (request === this.initRequest) {
        perfMonitor.markStartup();
        this.completeStartup(request);
      }
    }
  }

  async createCharacter(name: string, activeClassId: string, alternateClassId: string): Promise<ActionOutcome> {
    if (this.actionOwner !== null || this.catchingUp || this.ui.phase === "loading") return { status: "rejected", reason: "busy", message: "Another character operation is pending." };
    if (!this.guard.gate.canCreate) return this.guard.gate.mode === "writable"
      ? { status: "rejected", reason: "not-empty", message: "Existing saves cannot be replaced by character creation." } : this.blockedResult();
    const request = this.initRequest;
    const epoch = this.beginAction();
    try {
      const now = Date.now();
      const profile = createProfile(this.content, {
        name,
        activeClassId,
        alternateClassId,
        masterSeed: randomSeed(),
        nowWallMs: now,
      });
      startGearHistory(profile, this.content);
      applyCommand(profile, this.content, { type: "startPush", zoneId: "greenfields" }, { contentTimeMs: now });
      const receipt = await this.track(this.guard.write(() => serializeSave(profile, now), {
        emptyOnly: true, newOwner: true, isCurrent: () => epoch === this.ownerEpoch,
      }));
      if (receipt.status !== "saved") return receipt;
      if (epoch !== this.ownerEpoch) return { status: "skipped", reason: "stale-generation" };
      this.acknowledge(receipt);
      this.bump({ profile, phase: "playing", notice: null, error: null });
      this.completeStartup(request);
      return { status: "created", receipt };
    } catch (error) {
      return { status: "rejected", reason: "invalid", message: error instanceof Error ? error.message : String(error) };
    } finally {
      this.finishAction(epoch);
    }
  }

  /** App went to the background: stop the clock and persist immediately. */
  handleBackground(): void {
    if (!this.foreground) return;
    this.foreground = false;
    this.stopClock();
    perfMonitor.pause();
    const profile = this.profile;
    if (!profile || this.catchingUp || !this.canPlay()) return;
    // The last simulated frame owns the settlement timestamp. A late pause
    // notification can arrive after the WebView has already stopped rendering.
    void this.saveNow();
  }

  /** App returned: settle the time spent away with offline rules, then resume. */
  async handleForeground(): Promise<void> {
    this.foreground = true;
    if (this.savedActionTask) await this.savedActionTask;
    if (this.updateRequired || !this.profile || this.ui.phase === "create" || !this.canPlay()) return;
    // Capacitor and document visibility may report the same resume. Share the work;
    // a later background event still wins when the asynchronous worker resolves.
    // Even coalesced callers must register their return time with the settlement owner.
    const work = this.catchUp(Date.now(), "resume");
    if (!this.foregroundTask) {
      const epoch = this.ownerEpoch;
      const task = work.then(() => {
        if (epoch !== this.ownerEpoch) return;
        this.startClock();
        if (this.foreground && this.ui.phase === "playing") perfMonitor.start();
      }).finally(() => { if (this.foregroundTask === task) this.foregroundTask = null; });
      this.foregroundTask = task;
    }
    await this.foregroundTask;
  }

  private catchUp(nowWallMs: number, reason: "startup" | "resume"): Promise<void> {
    if (!this.canSettle()) return Promise.resolve();
    if (this.catchUpTask) {
      this.catchUpThroughWallMs = Math.max(this.catchUpThroughWallMs, nowWallMs);
      return this.catchUpTask;
    }
    // The DEV benchmark is a separate owner; never spin while it holds the profile.
    if (this.catchingUp) return Promise.resolve();
    this.catchUpThroughWallMs = nowWallMs;
    const epoch = this.ownerEpoch;
    const task = (async () => {
      do {
        const target = this.catchUpThroughWallMs;
        await this.settleCatchUp(target, reason);
        if (!this.profile || !this.canSettle() || epoch !== this.ownerEpoch) break;
        // A later return arrived while the worker was pending. Settle only the tail,
        // from the newly committed profile, before any caller resumes the live clock.
      } while (this.profile.clock.lastSettledWallMs < this.catchUpThroughWallMs);
    })().catch(error => {
      if (epoch !== this.ownerEpoch) return;
      this.guard.block("profile");
      this.bump({ phase: "error", busy: null, error: `Offline catch-up failed: ${String(error)}` });
    }).finally(() => { if (this.catchUpTask === task) this.catchUpTask = null; });
    this.catchUpTask = task;
    return task;
  }

  /** Publish local history only after accepting the replacement save. */
  private recordOfflinePush({ profile, summary, pushRecord }: OfflineRunResult, atWallMs: number): void {
    const push = summary.push;
    if (!pushRecord || !push.zoneId || push.status === "none") return;
    const stagesTotal = this.content.forFightVersion(pushRecord.contentVersion).zone(push.zoneId).stages.length;
    recordAttempt(
      profile,
      this.content,
      { zoneId: push.zoneId, cleared: push.status === "cleared", stage: push.stage, stagesTotal,
        enemyHp100: push.enemyHp100, enemyMaxHp100: push.enemyMaxHp100 },
      "offline",
      atWallMs,
      fightBuildState(pushRecord, this.content),
    );
  }

  private async settleCatchUp(nowWallMs: number, reason: "startup" | "resume"): Promise<void> {
    const profile = this.profile;
    if (!profile || this.catchingUp || !this.canSettle()) return;
    const epoch = this.ownerEpoch;
    const working = cloneProfile(profile);
    startGearHistory(working, this.content);
    upgradeClassGearIfSafe(working, this.content);
    const elapsed = Math.max(0, nowWallMs - profile.clock.lastSettledWallMs);
    // A character left standing after a defeat (e.g. the app was closed on the result
    // screen, or a save from the C1 playtest build) farms safely instead of idling.
    const failed = profile.adventure.lastResult;
    const at = Math.max(profile.clock.lastSettledWallMs, nowWallMs);
    if (!profile.gearHistory) this.cloud.record({ kind: "collection", at });
    this.cloud.record({ kind: "prepare", at });
    const resumed = resumeAfterDefeat(working, this.content, nowWallMs);
    if (resumed) this.cloud.record({ kind: "command", at, command: { type: "startFarm", zoneId: resumed.zoneId } });
    const resumedFrom =
      resumed && failed
        ? `${failed.mode} ${this.content.zone(failed.zoneId).name} failed at stage ${failed.stage}; started ${resumed.mode} ${this.content.zone(resumed.zoneId).name}`
        : null;
    const resumedRetry = resumed && failed?.mode === "push" ? { zoneId: failed.zoneId, stage: failed.stage } : null;
    if (elapsed === 0 || !activeBossAttempt(working) && !working.uniqueEncounters?.active && !working.uniqueEncounters?.preparation && (elapsed < 1_000 || working.adventure.activity === "idle")) {
      if (resumedRetry) setRetryTarget(working, resumedRetry);
      working.clock.lastSettledWallMs = Math.max(profile.clock.lastSettledWallMs, nowWallMs);
      settleLibrary(working,at);
      this.cloud.record({ kind: "resume", at });
      this.bump({ profile: working, phase: "playing" });
      return;
    }
    this.catchingUp = true;
    // Short absences settle in a few ms; skip the busy screen (one less full render, F6).
    if (elapsed > MAIN_THREAD_CATCH_UP_MS) {
      this.bump({ phase: "catching-up", busy: reason === "startup" ? "Returning to your adventure…" : "Catching up…" });
    }
    try {
      const result = await runOfflineCatchUp(working, elapsed, nowWallMs, {
        content: this.content,
        mainThreadUpToMs: MAIN_THREAD_CATCH_UP_MS,
      });
      if (this.profile !== profile || epoch !== this.ownerEpoch || !this.canSettle()) return;
      result.profile.clock.lastSettledWallMs = Math.max(profile.clock.lastSettledWallMs, nowWallMs);
      perfMonitor.recordCatchUp({
        kind: "return",
        simulatedMs: result.summary.simulatedMs,
        totalMs: Math.round(result.totalMs),
        computeMs: Math.round(result.computeMs),
        mode: result.mode,
      });
      this.cache.clearFights();
      this.lastFight = null;
      const telemetry = settlementTelemetry(this.content, profile, result.profile, result.summary, resumedFrom);
      // Keep the simulated replacement private until the actual main is read back.
      const receipt = await this.track(this.guard.write(() => serializeSave(result.profile, Date.now()), {
        isCurrent: () => epoch === this.ownerEpoch && this.profile === profile,
      }));
      if (receipt.status !== "saved" || epoch !== this.ownerEpoch || this.profile !== profile) return;
      this.cloud.record({ kind: "offline", at });
      this.cloud.checkpoint()?.(this.guard.observed("main"));
      this.acknowledge(receipt);
      this.lastSettlement = telemetry;
      if (resumedRetry) setRetryTarget(result.profile, resumedRetry);
      this.recordOfflinePush(result, profile.clock.lastSettledWallMs);
      const show = elapsed >= SHOW_OFFLINE_SUMMARY_MS || result.summary.push.status !== "none" || Boolean(result.summary.boss?.result || result.summary.uniqueResults?.length);
      this.bump({
        profile: result.profile,
        phase: "playing",
        busy: null,
        offline: show
          ? {
              summary: result.summary,
              computeMs: result.computeMs,
              totalMs: result.totalMs,
              mode: result.mode,
              kept: true,
              notable: notableFrom(result.profile, result.summary),
              telemetry,
              profileAfter: result.profile,
            }
          : this.ui.offline,
      });
      // Publication follows the receipt; a failed write leaves the old profile paused.
    } catch (error) {
      if (epoch !== this.ownerEpoch) return;
      this.guard.block("profile");
      this.bump({ phase: "error", busy: null, error: `Offline catch-up failed: ${String(error)}` });
    } finally {
      if (epoch === this.ownerEpoch) this.catchingUp = false;
    }
  }

  // ------------------------------------------------------------------ clock

  setUpdateRequired(required: boolean): void {
    if (this.updateRequired === required) return;
    this.updateRequired = required;
    if (required) {
      this.pauseLive();
      if (this.profile && this.canPlay() && !this.catchingUp) void this.saveNow();
    } else if (this.foreground && this.ui.phase === "playing") {
      void this.handleForeground();
    }
  }

  private startClock(): void {
    if (this.running || this.updateRequired || !this.profile || !this.foreground || this.catchingUp || this.ui.phase !== "playing" || !this.canPlay()) return;
    this.running = true;
    this.lastTick = performance.now();
    this.carryMs = 0;
    const loop = (now: number): void => {
      if (!this.running) return;
      this.tick(now);
      if (this.running) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stopClock(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private tick(now: number): void {
    const profile = this.profile;
    if (!profile || this.catchingUp || !this.canPlay()) return;
    let dt = now - this.lastTick;
    this.lastTick = now;
    if (dt > MAX_FRAME_STEP_MS) {
      // The page was frozen without a visibility event: settle by wall clock instead.
      this.stopClock();
      void this.catchUp(Date.now(), "resume").then(() => this.startClock());
      return;
    }
    if (dt < 0) dt = 0;
    this.carryMs += dt;
    const step = Math.floor(this.carryMs);
    this.carryMs -= step;

    const events: AdventureEvent[] = [];
    const wallNow = Date.now();
    if (step > 0) {
      const attempt = activeBossAttempt(profile);
      if (attempt) {
        const fight = prepareBossFight(this.content, attempt, true, this.bossCache);
        if (!fight || attempt.elapsedMs + step >= fight.summary.durationMs) {
          this.saveBossBoundary(step, wallNow, attempt.record.encounter.bossId);
          return;
        }
      }
      const unique = profile.uniqueEncounters?.active;
      if (unique) {
        const fight = prepareUniqueEncounter(this.content, unique, true, this.cache);
        if (unique.elapsedMs + step >= fight.summary.durationMs) {
          void this.saveProfileAction({
            name: "Unique encounter result", busy: "Saving encounter result…", preserveLiveTime: true,
            apply: candidate => {
              this.advanceLive(candidate, step, wallNow, events);
              return { ok: true, queued: false };
            },
            onSaved: () => this.handleEvents(events),
          });
          return;
        }
      }
      this.advanceLive(profile, step, wallNow, events);
    }
    if (events.length > 0) this.handleEvents(events);
    this.emitFrame(wallNow);
    if (now - this.lastAutosave > AUTOSAVE_MS) {
      this.lastAutosave = now;
      void this.saveNow();
    }
  }

  private advanceLive(profile: Profile, step: number, wallNow: number, events: AdventureEvent[]): void {
    advanceGame(profile, this.content, step, {
      worldRules:2,
      offline: false,
      contentTimeMs: wallNow,
      recordEvents: true,
      cache: this.cache,
      bossCache: this.bossCache,
      onEvent: (e) => events.push(e),
    });
    profile.clock.lastSettledWallMs = Math.max(profile.clock.lastSettledWallMs, wallNow);
    this.cloud.record({ kind: "live", ms: step, at: profile.clock.lastSettledWallMs }, events.length === 0);
  }

  private saveBossBoundary(step: number, wallNow: number, bossId: string): void {
    const events: AdventureEvent[] = [];
    const bossName = this.content.soloBosses.get(bossId)?.name ?? "Challenge";
    const target = this.profile && activeBossAttempt(this.profile)?.targetFarm;
    const copiesBefore = target && this.profile?.discoveries?.[target]?.copies;
    void this.saveProfileAction({
      name: `${bossName} result`,
      busy: `Saving ${bossName} result…`,
      preserveLiveTime: true,
      apply: (candidate) => {
        this.advanceLive(candidate, step, wallNow, events);
        return { ok: true, queued: false };
      },
      onSaved: (candidate) => {
        const result = bossProgress(candidate, bossId)?.lastResult;
        if (target) {
          const received = (candidate.discoveries?.[target]?.copies ?? 0) > (copiesBefore || 0);
          this.bump({ toast: this.makeToast(received ? this.content.item(target).name + " delivered to inventory." : "Target farm updated.", received ? "success" : "info") });
        } else if (result) {
          let text = result.outcome === "victory" ? `${bossName} tier ${result.tier} cleared!` : `${bossName} tier ${result.tier} attempt ended.`;
          const rift = this.content.hunts.get(bossId)?.rift;
          if (rift && result.huntRewardId !== undefined) {
            const drop = findInstance(candidate, result.huntRewardId);
            text = `+${rift.shards} Rift Shards · ${drop ? this.content.item(drop.baseId).name : bossName}`;
          }
          const toast = this.makeToast(text, result.outcome === "victory" ? "success" : "info");
          if (bossId === ASHEN_KING_ID) toast.kingNotice = true;
          this.bump({ toast });
        }
        if (events.length > 0) this.handleEvents(events);
      },
    });
  }

  private emitFrame(wallNow: number): void {
    const profile = this.profile;
    if (!profile || this.frameListeners.size === 0) return;
    const run = profile.adventure.run;
    const attempt = activeBossAttempt(profile);
    const unique = profile.uniqueEncounters?.active;
    let fight: CombatFrame["fight"] = null;
    if (attempt) {
      fight = prepareBossFight(this.content, attempt, true, this.bossCache);
    } else if (unique) {
      fight = prepareUniqueEncounter(this.content, unique, true, this.cache);
    } else if (!profile.uniqueEncounters?.preparation && run && run.phase === "fight" && profile.adventure.activity !== "idle") {
      fight = prepareFight(profile, this.content, run, { contentTimeMs: wallNow, recordEvents: true, cache: this.cache });
      if (fight.key !== this.currentFightKey) this.currentFightKey = fight.key;
    }
    const frame: CombatFrame = {
      activity: profile.adventure.activity,
      season:attempt||unique ? undefined : battleSeason(wallNow,run?.elapsedMs??0),
      run,
      fight,
      lastFight: this.lastFight,
      elapsedMs: attempt?.elapsedMs ?? unique?.elapsedMs ?? run?.elapsedMs ?? 0,
      heroMaxHp100: fight?.hero.maxHp100 ?? heroStatsFor(profile, this.content, this.cache).maxHp100,
      carriedHp100: run?.hp100 ?? null,
      frameId: (this.frameId += 1),
    };
    for (const l of this.frameListeners) l(frame);
  }

  private handleEvents(events: AdventureEvent[]): void {
    const profile = this.profile;
    if (!profile) return;
    let toast: Toast | null = null;
    let lootToast: Toast | null = null;
    let uniqueToast: Toast | null = null;
    let runResult: RunResult | null = this.ui.runResult;
    for (const e of events) {
      switch (e.type) {
        case "uniqueStarted":
          uniqueToast = this.makeToast(`Unique encounter · ${this.content.zone(e.zoneId).uniqueEncounter!.name} appeared!`, "info");
          break;
        case "uniqueSettled": {
          const name = this.content.zone(e.result.zoneId).uniqueEncounter!.name;
          const drop = e.result.reward && this.content.item(e.result.reward.baseId);
          uniqueToast = drop
            ? this.makeToast(`${name} defeated · ${drop.name} earned · ${drop.effect!.name}`, "loot")
            : this.makeToast(`${name} escaped.`, "info");
          break;
        }
        case "fightSettled": {
          const key = this.currentFightKey;
          const cached = key ? this.cache.peek(key) : undefined;
          if (cached) this.lastFight = cached;
          const copies = e.itemIds.flatMap(id => {
            const copy = findInstance(profile, id);
            return copy ? [copy] : [];
          });
          const kept = copies.map(copy => this.content.item(copy.baseId));
          const firstGear = kept.length > 0 && profile.stats.itemsFound === e.itemIds.length;
          const unlockedRifts = e.outcome === "victory" && e.mode === "push" && e.zoneId === "greenfields"
            && e.stageIndex === 4 && (profile.adventure.run?.bestAtStart ?? Infinity) < 6;
          if (cached && e.outcome === "victory" && cached.record.encounter.zoneId === e.zoneId && cached.record.encounter.stageIndex === e.stageIndex) {
            const reward: AdventureReward = {
              fight: cached, gold: e.gold, xp: e.xp, items: kept, levelsGained: e.levelsGained, firstGear,
            };
            for (const listener of this.rewardListeners) listener(reward);
          }
          const notable = kept.findIndex(item => this.content.rarity(item.rarity).notable);
          if (firstGear || notable >= 0) {
            const index = Math.max(0, notable);
            const item = kept[index]!;
            const label = firstGear ? "First gear" : this.content.rarity(item.rarity).name;
            const names = [item.name, ...kept.filter((other, i) => i !== index && this.content.rarity(other.rarity).notable).map(other => other.name)];
            lootToast = { ...this.makeToast(`${label} · ${names.join(", ")}`, "loot"), milestone: "find", findId: copies[index]!.id };
          }
          if (e.buildChanged) toast = this.makeToast("Queued build change applied", "info");
          if (e.levelsGained > 0) toast = {
            ...this.makeToast(`Level up! Character Level ${profile.character.level}`, "success"), milestone: "level",
          };
          if (unlockedRifts) {
            const text = firstGear || notable >= 0 ? `Rifts unlocked · ${kept[Math.max(0, notable)]!.name}` : "Stage 5 elite defeated · Rifts unlocked";
            lootToast = { ...this.makeToast(text, "success"), milestone: "rift" };
          }
          if (e.mode === "push" && e.outcome === "victory" && e.role !== "boss") {
            const history = attemptHistory(profile, e.zoneId);
            const previous = history[history.length - 1];
            if (previous?.outcome === "failed" && previous.stage === e.stageIndex + 1) {
              // Keep the crossing in the zone strip, away from Channel Mana.
              const notice = lootToast ?? (toast ??= this.makeToast("", "success"));
              notice.pastStage = previous.stage;
            }
          }
          break;
        }
        case "zoneCleared": {
          if (!e.firstClear && e.mode !== "push") break;
          const zone = this.content.zone(e.zoneId);
          const unlocked = e.unlockedZoneIds.map((id) => this.content.zone(id).name).join(", ");
          toast = this.makeToast(
            e.firstClear ? `${zone.name} cleared!${unlocked ? ` ${unlocked} unlocked.` : ""}` : `${zone.name} cleared again`,
            "success",
          );
          if (e.firstClear) {
            if (lootToast) {
              lootToast.milestone = "clear";
              lootToast.milestoneTitle = toast.text;
              delete lootToast.findId;
            } else toast.milestone = "clear";
            if (e.firstCache) (lootToast ?? toast).firstCache = { ...e.firstCache, zoneId: e.zoneId };
          }
          break;
        }
        case "runEnded":
          if (e.result.mode === "push") {
            const r = e.result;
            if (r.kind !== "cleared") runResult = r;
            recordAttempt(
              profile,
              this.content,
              { zoneId: r.zoneId, cleared: r.kind === "cleared", stage: r.stage, stagesTotal: r.stagesTotal, enemyHp100: r.enemyHp100, enemyMaxHp100: r.enemyMaxHp100 },
              "online",
              Date.now(),
              fightBuildState(e.record, this.content),
            );
          }
          break;
        default:
          break;
      }
    }
    if (profile.adventure.activity === "idle") {
      // Never stand still after a defeat: farm safe content while the player decides.
      const failedPush = profile.adventure.lastResult?.mode === "push";
      const resumed = resumeAfterDefeat(profile, this.content, Date.now());
      if (resumed) {
        this.cloud.record({ kind: "command", at: Math.max(Date.now(), profile.clock.lastSettledWallMs), command: { type: "startFarm", zoneId: resumed.zoneId } });
        if (failedPush) {
          const name = this.content.zone(resumed.zoneId).name;
          toast = this.makeToast(resumed.mode === "trail" ? `Farming the ${name} trail while you decide` : `Farming ${name} while you decide`, "info");
        }
      }
    }
    // A simultaneous level-up, queued equip or zone clear must not hide the actual drop.
    if (uniqueToast) uniqueToast.encounterNotice = true;
    this.bump({ toast: uniqueToast ?? lootToast ?? toast ?? this.ui.toast, runResult });
    if (events.some(e => e.type === "uniqueStarted")) void this.saveNow();
    else this.scheduleSave();
  }

  private makeToast(text: string, tone: Toast["tone"]): Toast {
    this.toastSeq += 1;
    return { id: this.toastSeq, text, tone };
  }

  // --------------------------------------------------------------- commands

  private playCommand(profile: Profile, command: Command, options: Parameters<typeof applyCommand>[3]) {
    if (command.type==="paths" || command.type==="claimFieldMission") {
      command={...command,specials:1};
      options={...options,contentTimeMs:Math.max(options.contentTimeMs,profile.clock.lastSettledWallMs)};
    }
    const result = applyCommand(profile, this.content, command, options);
    if (result.ok) this.cloud.record({ kind: "command", command, at: Math.max(options.contentTimeMs, profile.clock.lastSettledWallMs) });
    return result;
  }

  receiveDelivery(delivery: WorldDelivery): Promise<CommandResult> {
    return this.saveProfileAction({ name: "World reward", preserveLiveTime: true, apply: candidate => {
      if (!grantDelivery(candidate, this.content, delivery)) return {ok:false,error:"Unable to collect reward."};
      this.cloud.record({ kind:"delivery", id:delivery.id, at:candidate.clock.lastSettledWallMs });
      return {ok:true,queued:false};
    }});
  }

  receivePartyGold(gold: number): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Party reward", preserveLiveTime: true, apply: candidate => {
      if (!grantPartyGold(candidate, gold)) return { ok: false, error: "Invalid party reward." };
      this.cloud.record({ kind: "reward", gold, at: candidate.clock.lastSettledWallMs });
      return { ok: true, queued: false };
    } });
  }

  /** Stage the entire fusion; publish only after guarded main-file readback. */
  exchangeScrap(amount: number): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Scrap exchange", busy: "Exchanging scrap…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "exchangeScrap", amount }, { contentTimeMs: Date.now() }) });
  }

  saveLootRule(command: Extract<Command, { type: "setLootRule" | "applyLootCleanup" }>): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Loot rules", busy: "Saving loot rules…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, command, { contentTimeMs: Date.now() }) });
  }

  bulkForge(quote: ForgeBatch): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Bulk Forge", busy: "Forging…", preserveLiveTime: true,
      apply: candidate => {
        const result = forgeBatch(candidate, this.content, FORGE_V1, quote.selection, quote.key, DEV_TOOLS);
        if (result.ok) this.cloud.record({ kind: "batch", ...quote.selection, key: quote.key, at: candidate.clock.lastSettledWallMs });
        return result;
      } });
  }

  appearance(input: import("@emberbound/game-core").AppearanceInput): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Outfit", busy: "Saving outfit…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate,{type:"appearance",input:{...input}},{contentTimeMs:Date.now()}) });
  }

  temper(input: import("@emberbound/game-core").TemperInput): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Equipment change", busy: "Saving gear…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate,{type:"temper",input:{...input}},{contentTimeMs:Date.now()}) });
  }

  craftBramble(input: import("@emberbound/game-core").BrambleInput): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Briar Tempo Band", busy: "Crafting…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate,{type:"craftBramble",input:{...input}},{contentTimeMs:Date.now()}) });
  }

  forge(input: ForgeInput): Promise<CommandResult> {
    return this.saveItemCommand({ type: "forge", input: { ...input, instanceIds: Array.isArray(input.instanceIds) ? [...input.instanceIds] : input.instanceIds } });
  }

  /** The visible lock state is committed only after durable readback, like Forge. */
  setItemLock(instanceId: number, locked: boolean): Promise<CommandResult> {
    return this.saveItemCommand({ type: "setItemLock", instanceId, locked });
  }

  /** Removal and reward become visible together, only after durable main readback. */
  salvage(input: import("@emberbound/game-core").SalvageInput): Promise<CommandResult> {
    return this.saveItemCommand({ type: "salvage", input: { ...input } });
  }

  bulkSalvage(input: import("@emberbound/game-core").BulkSalvageInput): Promise<CommandResult> {
    // Capture confirmation before the deferred save task or caller can change it.
    return this.saveItemCommand({ type: "bulkSalvage", input: input && { ...input, copies: Array.isArray(input.copies) ? input.copies.map(c => c && { ...c }) : input.copies } });
  }

  saveLoadout(action: "save" | "equip" | "forget", slot = 1, name?: string): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Loadout", busy: "Saving loadout…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "loadout", action, slot, name }, {contentTimeMs:Date.now()}) });
  }

  selectTarget(source: string, itemId: string): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Reward target", busy: "Saving target…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "selectTarget", source, itemId }, { contentTimeMs: Date.now() }) });
  }

  channelMana(runIndex: number, stageIndex: number): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Channel Mana", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "channelMana", runIndex, stageIndex }, { contentTimeMs: Date.now() }) });
  }

  submitCrucible(input:import("@emberbound/game-core").CrucibleSubmission):Promise<CommandResult> {
    return this.saveProfileAction({name:"Crucible attempt",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"submitCrucible",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  openDailyChest(day: number, expectedOrders: readonly string[]): Promise<CommandResult> {
    const journal: Step[] = [];
    return this.saveProfileAction({ name: "Daily Chest", preserveLiveTime: true, journal,
      apply: candidate => {
        const at = Math.max(Date.now(), candidate.clock.lastSettledWallMs);
        const { ready, orderIds, view } = dailyChestPlan(candidate, at);
        if (!ready || view.day !== day || expectedOrders.length !== orderIds.length ||
            orderIds.some((id, i) => expectedOrders[i] !== id))
          return { ok:false, error:"Orders changed. Check the Daily Chest again." };
        const commands: Command[] = orderIds.map(id => ({ type:"claimFieldMission", specials:1, id }));
        commands.push({ type:"openDailyChest", day });
        for (const command of commands) {
          const result = applyCommand(candidate, this.content, command, { contentTimeMs:at });
          if (!result.ok) return result;
          journal.push({ kind:"command", command, at });
        }
        return {ok:true, queued:false};
      },
    });
  }

  town(input:import("@emberbound/game-core").TownOrder):Promise<CommandResult> {
    return this.saveProfileAction({name:"Village",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"town",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  relic(input:import("@emberbound/game-core").RelicOrder):Promise<CommandResult> {
    return this.saveProfileAction({name:"Runes & Relics",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"relic",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  ancient(input:import("@emberbound/game-core").AncientOrder):Promise<CommandResult> {
    return this.saveProfileAction({name:"Ancient Forge",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"ancient",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  legend(input:import("@emberbound/game-core").LegendChoice):Promise<CommandResult> {
    return this.saveProfileAction({name:"Legendary Encounter",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"legend",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  lab(build:import("@emberbound/game-core").LabBuild, action:"apply"|"save", slot?:number): Promise<CommandResult> {
    return this.saveProfileAction({ name:"Build Lab",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"lab",action,build,...(slot===undefined?{}:{slot})},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  elder(input: import("@emberbound/game-core").ElderCommand): Promise<CommandResult> {
    return this.saveProfileAction({ name:"Elder Arms",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"elder",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  research(input: import("@emberbound/game-core").ResearchCommand): Promise<CommandResult> {
    return this.saveProfileAction({ name:"Grand Library",preserveLiveTime:true,
      apply:candidate=>this.playCommand(candidate,{type:"research",input},
        {contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs)}) });
  }

  paths(input: import("@emberbound/game-core").PathCommand): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Four Paths", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate,{ type:"paths",input },
        { contentTimeMs:Math.max(Date.now(),candidate.clock.lastSettledWallMs) }) });
  }

  fieldMission(command: import("@emberbound/game-core").FieldCommand): Promise<CommandResult> {
    return this.saveProfileAction({ name: "Mission board", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, command, { contentTimeMs: Date.now() }) });
  }

  startBoss(tier: number, autoPush: boolean, bossId = ASHEN_KING_ID, targetFarm?: string): Promise<CommandResult> {
    const bossName = this.content.soloBosses.get(bossId)?.name ?? "Challenge";
    return this.saveProfileAction({
      name: `${bossName} attempt`,
      busy: `Preparing ${bossName} attempt…`,
      preserveLiveTime: false,
      apply: (candidate) => {
        const now = Date.now();
        const result = this.playCommand(candidate, { type: "startBoss", tier, autoPush, bossId, ...(targetFarm ? { targetFarm } : {}) }, { contentTimeMs: now });
        if (result.ok) candidate.clock.lastSettledWallMs = Math.max(candidate.clock.lastSettledWallMs, now);
        return result;
      },
      onSaved: () => {
        this.lastFight = null;
        this.currentFightKey = "";
        this.bump({ runResult: null });
      },
    });
  }

  saveTalents(classId: string, talentIds: string[], resetPath=false): Promise<CommandResult> {
    const selection = Array.isArray(talentIds) ? [...talentIds] : talentIds;
    return this.saveProfileAction({
      name: "Skill selection",
      busy: "Saving skills…",
      preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "setTalents", classId, talentIds: selection, ...(resetPath ? {resetPath:true as const} : {}) }, { contentTimeMs: Date.now() }),
    });
  }

  attuneRiftArt(artId: string, rank: number): Promise<CommandResult> {
    return this.saveProfileAction({
      name: "Rift Art", busy: "Saving Rift Art…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "attuneRiftArt", artId, rank }, { contentTimeMs: Date.now() }),
    });
  }

  changeActivity(type: "startPush" | "startFarm", zoneId: string): Promise<CommandResult> {
    if (!this.profile?.uniqueEncounters?.active && !this.profile?.uniqueEncounters?.preparation) return Promise.resolve(this.dispatch({ type, zoneId }));
    return this.saveProfileAction({
      name: "Activity change", busy: "Saving activity…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type, zoneId }, { contentTimeMs: Date.now() }),
      onSaved: candidate => {
        if (type === "startPush") setRetryTarget(candidate, null);
        this.bump({ runResult: null });
      },
    });
  }

  leaveUniqueEncounter(occurrenceId: number): Promise<CommandResult> {
    return this.saveProfileAction({
      name: "Leave encounter", busy: "Leaving encounter…", preserveLiveTime: true,
      apply: candidate => this.playCommand(candidate, { type: "leaveUniqueEncounter", occurrenceId }, { contentTimeMs: Date.now() }),
    });
  }

  private saveItemCommand(command: Extract<Command, { type: "forge" | "setItemLock" | "salvage" | "bulkSalvage" }>): Promise<CommandResult> {
    const forging = command.type === "forge";
    const salvaging = command.type === "salvage" || command.type === "bulkSalvage";
    return this.saveProfileAction({
      name: forging ? "Fusion" : salvaging ? "Salvage" : "Item lock",
      busy: forging ? "Forging…" : salvaging ? "Saving salvage…" : "Saving item lock…",
      preserveLiveTime: !forging,
      apply: (candidate) => this.playCommand(candidate, command, {
        contentTimeMs: Date.now(), forgeConfig: FORGE_V1, allowDevForge: DEV_TOOLS,
      }),
    });
  }

  private saveProfileAction(action: {
    name: string;
    busy?: string;
    preserveLiveTime: boolean;
    apply: (candidate: Profile) => CommandResult;
    /** Stage multi-command transactions until all steps and local readback succeed. */
    journal?: Step[];
    onSaved?: (candidate: Profile) => void;
  }): Promise<CommandResult> {
    if (this.updateRequired) return Promise.resolve({ ok: false, error: "Update Wyrdholt to continue." });
    if (this.savedActionTask || !this.canPlay() || this.catchingUp || !this.foreground || !this.profile) {
      return Promise.resolve({ ok: false, error: "Wait for the current activity or save recovery to finish." });
    }
    const profile = this.profile;
    const epoch = this.beginAction();
    const work = async (): Promise<CommandResult> => {
      try {
        const candidate = cloneProfile(profile);
        const result = action.apply(candidate);
        if (!result.ok) return result;
        if (action.busy) this.bump({ busy: action.busy });
        const receipt = await this.track(this.guard.write(() => serializeSave(candidate, Date.now()), {
          isCurrent: () => epoch === this.ownerEpoch && this.profile === profile,
        }));
        if (receipt.status !== "saved" || epoch !== this.ownerEpoch || this.profile !== profile) {
          return { ok: false, error: `${action.name} was not confirmed saved. Use save recovery before retrying.` };
        }
        if (action.journal) for (const step of action.journal) this.cloud.record(step);
        this.cloud.checkpoint()?.(this.guard.observed("main"));
        this.acknowledge(receipt);
        if (epoch !== this.ownerEpoch || this.profile !== profile) return { ok: false, error: "The save owner changed. Reload your saved adventure." };
        this.bump({ profile: candidate });
        action.onSaved?.(candidate);
        return result;
      } catch {
        if (epoch === this.ownerEpoch) this.guard.block("profile");
        return { ok: false, error: `${action.name} could not be saved. Use save recovery before retrying.` };
      } finally {
        if (epoch === this.ownerEpoch) this.bump({ busy: null });
        this.finishAction(epoch, action.preserveLiveTime);
      }
    };
    // Defer work until the ticket is installed: synchronous store subscribers
    // cannot start another saved action during the busy publication.
    const task = Promise.resolve().then(work).finally(() => {
      if (this.savedActionTask === task) this.savedActionTask = null;
    });
    this.savedActionTask = task;
    return task;
  }

  dispatch(command: Command): CommandResult {
    if (this.updateRequired) return { ok: false, error: "Update Wyrdholt to continue." };
    if (!DEV_TOOLS && (command.type.startsWith("dev") || command.type === "advance")) {
      return { ok: false, error: "Developer commands are disabled." };
    }
    if (command.type==="openDailyChest" || command.type==="submitCrucible") return {ok:false,error:"Save the event first."};
    if (command.type==="legend") return {ok:false,error:"Save the encounter first."};
    if (command.type==="lab") return {ok:false,error:"Save the build first."};
    if (command.type==="elder") return {ok:false,error:"Save the Elder Arm first."};
    if (command.type==="research") return {ok:false,error:"Save the research first."};
    if (command.type === "paths") return {ok:false,error:"Save the Path action first."};
    if (command.type === "appearance") return {ok:false,error:"Save the outfit from its preview."};
    if (command.type === "forge" || command.type === "craftBramble" || command.type === "temper") return { ok: false, error: "Use the saved Forge confirmation flow." };
    if (command.type === "salvage" || command.type === "bulkSalvage") return { ok: false, error: "Use the saved salvage confirmation flow." };
    if (command.type === "setItemLock") return { ok: false, error: "Use the saved item lock flow." };
    if (command.type === "startBoss") return { ok: false, error: "Use the saved challenge entry flow." };
    if (command.type === "channelMana") return { ok: false, error: "Channel Mana from the battlefield." };
    if (command.type === "wearStyle" || command.type === "claimFieldMission" || command.type === "claimFieldRewards" || command.type === "claimFieldChest" || command.type === "buyFieldOffer" || command.type === "supplyFieldCamp") return { ok: false, error: "Use the mission board for this action." };
    if (command.type === "leaveUniqueEncounter") return { ok: false, error: "Use the encounter scene to leave." };
    if (command.type === "setTalents") return { ok: false, error: "Use the saved skill selection flow." };
    if (command.type === "attuneRiftArt") return { ok: false, error: "Use the saved Rift Art flow." };
    if (command.type === "setLootRule" || command.type === "applyLootCleanup" || command.type === "exchangeScrap" || command.type === "loadout" || command.type === "selectTarget") return { ok: false, error: "Use the saved confirmation for this action." };
    if (!this.canPlay() || this.catchingUp) return { ok: false, error: "Save access or settlement is paused; no command was applied." };
    const profile = this.profile;
    if (!profile) return { ok: false, error: "No character." };
    if (command.type === "advance" && (activeBossAttempt(profile) || profile.uniqueEncounters?.active || profile.uniqueEncounters?.preparation)) return { ok: false, error: "The session clock advances timed encounters." };
    const result = this.playCommand(profile, command, { contentTimeMs: Date.now(), forgeConfig: FORGE_V1, allowDevForge: DEV_TOOLS });
    const patch: Partial<UiState> = {};
    if (!result.ok) {
      patch.toast = this.makeToast(result.error, "warning");
    } else {
      if (command.type === "startPush") setRetryTarget(profile, null);
      if (command.type === "startPush" || command.type === "startFarm") patch.runResult = null;
      if (result.queued) patch.toast = this.makeToast("Queued — applies when this fight ends", "info");
    }
    this.bump(patch);
    this.scheduleSave();
    return result;
  }

  dismissOffline(): void {
    this.bump({ offline: null });
  }

  dismissRunResult(): void {
    this.bump({ runResult: null });
  }

  clearToast(id: number): void {
    if (this.ui.toast?.id === id) this.bump({ toast: null });
  }

  // ---------------------------------------------------------------- saving

  private scheduleSave(delayMs = 1_500): void {
    if (this.saveTimer || !this.canPlay()) return;
    const epoch = this.ownerEpoch;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      if (epoch === this.ownerEpoch) void this.saveNow();
    }, delayMs);
  }

  saveNow(): Promise<SaveOutcome> {
    if (!this.canPlay()) return Promise.resolve(this.blockedResult());
    const profile = this.profile;
    if (!profile) return Promise.resolve({ status: "skipped", reason: "no-profile" });
    const epoch = this.ownerEpoch;
    const generation = this.guard.gate.generation;
    const now = Date.now();
    let copy: Profile;
    try { copy = cloneProfile(profile); }
    catch {
      this.guard.block("profile");
      return Promise.resolve({ status: "failed", stage: "serialize", storageMayHaveChanged: false });
    }
    const checkpoint = this.cloud.checkpoint();
    return this.track(this.guard.write(() => serializeSave(copy, now), { isCurrent: () => epoch === this.ownerEpoch }))
      .then(receipt => {
        if (receipt.status === "saved" && epoch === this.ownerEpoch) {
          checkpoint?.(this.guard.observed("main"), !this.foreground);
          this.acknowledge(receipt);
        }
        if (receipt.status === "failed") {
          // A queued action can take over while the old autosave is writing.
          // Only a verified readback can leave this same generation writable.
          // Keep the stale receipt for the caller, but let the new action report
          // its own result. Storage failures and lost ownership still surface.
          const superseded = receipt.stage === "stale-commit" && epoch !== this.ownerEpoch
            && profile === this.profile && generation === this.guard.gate.generation
            && this.guard.gate.mode === "writable";
          if (!superseded) this.bump({ toast: this.makeToast(`Save failed (${receipt.stage}).`, "warning") });
        }
        return receipt;
      });
  }

  // ------------------------------------------------------------ dev tools

  grantSampleGear(): void {
    const classId = this.profile?.character.activeClassId;
    if (!classId) return;
    this.dispatch({ type: "devGrant", baseIds: DEV_SAMPLE_ITEMS.filter(id => canUseItem(this.content.item(id), classId)) });
  }

  /** Visual checks of later zones. Spoils a pacing playtest (zones open early). */
  unlockAllZones(): void {
    this.dispatch({ type: "devUnlockZones" });
  }

  /** P3 benchmark. keep=false measures without changing the character. */
  async simulateOfflineReturn(hours: number, keep: boolean): Promise<void> {
    if (!DEV_TOOLS) return;
    const profile = this.profile;
    if (!profile || this.catchingUp || !this.canPlay()) return;
    const epoch = this.beginAction();
    this.catchingUp = true;
    this.bump({ busy: `Simulating ${hours}h offline…` });
    try {
      const copy = cloneProfile(profile);
      const result = await runOfflineCatchUp(copy, hours * 3_600_000, Date.now());
      if (epoch !== this.ownerEpoch || this.profile !== profile || this.guard.gate.mode !== "writable") return;
      perfMonitor.recordCatchUp({
        kind: "benchmark",
        simulatedMs: result.summary.simulatedMs,
        totalMs: Math.round(result.totalMs),
        computeMs: Math.round(result.computeMs),
        mode: result.mode,
      });
      const patch: Partial<UiState> = {
        busy: null,
        offline: {
          summary: result.summary,
          computeMs: result.computeMs,
          totalMs: result.totalMs,
          mode: result.mode,
          kept: keep,
          notable: notableFrom(result.profile, result.summary),
          telemetry: settlementTelemetry(this.content, profile, result.profile, result.summary, null),
          profileAfter: result.profile,
        },
      };
      if (keep) {
        result.profile.clock.lastSettledWallMs = Date.now();
        const receipt = await this.track(this.guard.write(() => serializeSave(result.profile, Date.now()), {
          newOwner: true, isCurrent: () => epoch === this.ownerEpoch,
        }));
        if (receipt.status !== "saved" || epoch !== this.ownerEpoch) return;
        this.acknowledge(receipt);
        this.lastSettlement = patch.offline!.telemetry;
        this.recordOfflinePush(result, profile.clock.lastSettledWallMs);
        patch.profile = result.profile;
        this.cache.clearFights();
        this.lastFight = null;
      }
      this.bump(patch);
    } catch (error) {
      if (epoch !== this.ownerEpoch) return;
      // Never leave the busy screen up if the benchmark fails.
      this.bump({ busy: null, toast: this.makeToast(`Catch-up benchmark failed: ${String(error)}`, "warning") });
    } finally {
      if (epoch === this.ownerEpoch) {
        this.catchingUp = false;
        this.lastTick = performance.now();
        this.finishAction(epoch);
      }
    }
  }

  currentFightRecord(): CombatRecord | null {
    const profile = this.profile;
    const attempt = profile && activeBossAttempt(profile);
    if (attempt) return attempt.record;
    if (profile?.uniqueEncounters?.active) return profile.uniqueEncounters.active.record;
    const run = profile?.adventure.run;
    if (!profile || !run) return this.lastFight?.record ?? null;
    return prepareFight(profile, this.content, run, { contentTimeMs: Date.now(), recordEvents: false, cache: this.cache }).record;
  }

  /**
   * Review a backup before replacing or creating a local adventure.
   * Time since the backup's last settlement is caught up when it is restored.
   */
  prepareImport(text: string): { status: "ready"; intent: SaveIntent; name: string; level: number } | Exclude<ActionOutcome, { status: "created" | "imported" | "reset" }> {
    if (!this.guard.gate.canImport) return this.blockedResult();
    try {
      const parsed = parseSave(text.trim());
      if (!parsed.ok || parsed.profile.rulesVersion !== RULES_VERSION) return { status: "rejected", reason: "invalid", message: "Import is not compatible with this build." };
      const intent = this.guard.prepareIntent("import", text);
      const { name, level } = parsed.profile.character;
      return intent ? { status: "ready", intent, name, level } : this.blockedResult();
    } catch { return { status: "rejected", reason: "invalid", message: "Import could not be decoded." }; }
  }

  async importSave(text: string, replaceIntent?: SaveIntent, cloud?: CloudPreview): Promise<ActionOutcome> {
    if (!this.guard.gate.canImport) return this.blockedResult();
    if (this.actionOwner !== null || this.catchingUp || this.ui.phase === "loading") return { status: "rejected", reason: "busy", message: "Another character operation is pending." };
    if (!this.guard.acceptsIntent(replaceIntent, "import", text)) return { status: "rejected", reason: "confirmation", message: "Preview and confirm this exact import first." };
    const epoch = this.beginAction();
    try {
      const parsed = parseSave(text.trim());
      if (!parsed.ok || parsed.profile.rulesVersion !== RULES_VERSION) return { status: "rejected", reason: "invalid", message: "Import is not compatible with this build." };
      const candidate = cloneProfile(parsed.profile);
      if (!uniqueEncounterContentValid(candidate, this.content)) return { status: "rejected", reason: "invalid", message: "This backup references an unavailable unique encounter or reward." };
      const now = Date.now();
      if (!relicContentValid(candidate,this.content)) return {status:"rejected",reason:"invalid",message:"This backup contains an invalid relic or rune."};
      if (!ancientContentValid(candidate,this.content)) return {status:"rejected",reason:"invalid",message:"This backup contains an invalid Ancient Forge order."};
      if (!bestiaryContentValid(candidate,this.content)) return {status:"rejected",reason:"invalid",message:"This backup contains an invalid Bestiary entry."};
      if (!pathsContentValid(candidate,this.content,now)) return {status:"rejected",reason:"invalid",message:"This backup contains an invalid Path or timestamp."};
      const failed = candidate.adventure.lastResult;
      startGearHistory(candidate, this.content);
      const resumed = resumeAfterDefeat(candidate, this.content, now);
      const elapsed = Math.max(0, now - candidate.clock.lastSettledWallMs);
      // Stage even a zero-duration simulation: consumer exceptions stop the import.
      // This delegates to existing simulation; it is not a new Profile validator.
      const result = await runOfflineCatchUp(candidate, elapsed, now, { content: this.content, mainThreadUpToMs: MAIN_THREAD_CATCH_UP_MS });
      if (epoch !== this.ownerEpoch) return { status: "skipped", reason: "stale-generation" };
      if (!this.supportsProfile(result.profile)) {
        return { status: "rejected", reason: "invalid", message: "This backup references unavailable character, equipment or zone data." };
      }
      result.profile.clock.lastSettledWallMs = Math.max(result.profile.clock.lastSettledWallMs, now);
      const receipt = await this.track(this.guard.write(() => serializeSave(result.profile, now), {
        intent: replaceIntent, importText: text, isCurrent: () => epoch === this.ownerEpoch,
      }));
      if (receipt.status !== "saved") return receipt;
      if (epoch !== this.ownerEpoch) return { status: "skipped", reason: "stale-generation" };
      this.cache.clearFights();
      this.lastFight = null;
      this.lastSettlement = null;
      this.acknowledge(receipt);
      if (cloud && cloud.save === text) {
        const at = result.profile.clock.lastSettledWallMs;
        const steps: Step[] = resumed ? [{ kind: "command", at, command: { type: "startFarm", zoneId: resumed.zoneId } }] : [];
        if (!parsed.profile.gearHistory) steps.unshift({ kind: "collection", at });
        steps.push({ kind: "offline", at });
        this.cloud.restored(cloud, steps, this.guard.observed("main")!);
      } else if (this.cloud.snapshot().linked) this.cloud.disconnect();
      if (resumed && failed?.mode === "push") setRetryTarget(result.profile, { zoneId: failed.zoneId, stage: failed.stage });
      this.recordOfflinePush(result, candidate.clock.lastSettledWallMs);
      this.bump({ profile: result.profile, phase: "playing", runResult: null, offline: null, notice: null, error: null });
      return { status: "imported", receipt };
    } catch {
      if (epoch !== this.ownerEpoch) return { status: "skipped", reason: "stale-generation" };
      this.guard.block("profile");
      return { status: "failed", stage: "profile", storageMayHaveChanged: false };
    } finally {
      this.finishAction(epoch);
    }
  }

  exportSave(): string {
    return this.profile && this.canPlay() ? serializeSave(this.profile, Date.now()) : "";
  }

  profileFingerprint(): string {
    return this.profile ? canonicalJson({ gold: this.profile.gold, xp: this.profile.character.xp }) : "";
  }

  prepareReset(): { status: "ready"; intent: SaveIntent } | Extract<ActionOutcome, { status: "blocked" }> {
    const intent = this.guard.prepareIntent("reset");
    return intent ? { status: "ready", intent } : this.blockedResult();
  }

  async resetSave(resetIntent?: SaveIntent): Promise<ActionOutcome> {
    if (!this.guard.gate.canReset) return this.blockedResult();
    if (this.actionOwner !== null || this.catchingUp || this.ui.phase === "loading") return { status: "rejected", reason: "busy", message: "Another character operation is pending." };
    if (!this.guard.acceptsIntent(resetIntent, "reset")) return { status: "rejected", reason: "confirmation", message: "Confirm this exact storage generation first." };
    // The check above narrows the runtime capability, not the optional TS parameter.
    if (!resetIntent) return { status: "rejected", reason: "confirmation", message: "Reset confirmation is required." };
    const epoch = this.beginAction();
    try {
      const result = await this.track(this.guard.reset(resetIntent, () => epoch === this.ownerEpoch));
      if (result.status !== "reset") return result;
      if (epoch !== this.ownerEpoch) return { status: "skipped", reason: "stale-generation" };
      this.cache.clearFights();
      this.lastFight = null;
      this.lastSettlement = null;
      if (this.cloud.snapshot().linked) this.cloud.disconnect();
      this.bump({ profile: null, phase: "create", offline: null, runResult: null, error: null, notice: null,
        save: { ...this.ui.save, lastSavedWallMs: null, bytes: 0, mainHash: null, loadedFrom: "none" } });
      return result;
    } finally { this.finishAction(epoch); }
  }

  /** No clock, catch-up or auto-save is started by this read-only retry. */
  async retryStorage(): Promise<GateInfo> {
    const request = ++this.initRequest;
    this.pauseLive();
    this.bump({ phase: "storage-blocked", busy: null });
    if (request !== this.initRequest) return this.guard.gate;
    const inspection = this.track(this.guard.refresh());
    const generation = this.guard.gate.generation;
    const epoch = this.ownerEpoch;
    const result = await inspection;
    // A completed refusal revokes its save owner once in the guard publication.
    const completedEpoch = epoch + (result.gate.mode === "blocked" ? 1 : 0);
    if (request !== this.initRequest || generation !== result.gate.generation
      || completedEpoch !== this.ownerEpoch) return this.guard.gate;
    if (result.gate.mode === "blocked") {
      this.completeStartup(request);
      return result.gate;
    }
    this.bump({
      phase: result.gate.mode === "verified-empty" ? "create" : "storage-blocked",
      error: null,
      notice: result.gate.mode === "writable" ? "Compatible saves verified. Continue explicitly to load and resume." : null,
    });
    // Showing a verified create screen completes initial startup; a compatible
    // paused retry still requires Continue, and a stale retry cannot finish it.
    if (result.gate.mode === "verified-empty") this.completeStartup(request);
    return result.gate;
  }
  readObservedSave(slot: SaveSlot): string | null {
    return this.guard.observed(slot);
  }
}

export const session = new GameSession();
