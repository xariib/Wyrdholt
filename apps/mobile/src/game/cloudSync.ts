import { parseSave, sha256Hex, type Command, type ForgeSelection, type Profile } from "@emberbound/game-core";
import { LEGACY_CATALOG_MARKERS } from "@emberbound/shared-types";
import { authorityRequest as request, loginKey, savedConnection, saveConnection, type OnlineAccount } from "../platform/onlineAccount";
import type { GameSession } from "./session";
import { localAndroid, onlinePlayEnabled } from "../platform/onlineMode";

export type Step = { at: number; worldRules?:1|2; catalog26?: true; catalog27?: true; catalog?: string } & (
  | { kind: "live"; ms: number }
  | { kind: "collection" | "prepare" | "offline" | "resume" }
  | { kind: "command"; command: Command }
  | { kind: "delivery"; id: string }
  | { kind: "reward"; gold: number }
  | ({ kind: "batch"; key: string } & ForgeSelection)
);
interface Receipt { profileId: string; cursor: string; revision: number; pendingGold: number; deliveries?: import("@emberbound/game-core").WorldDelivery[] }
export interface CloudPreview extends Receipt { account: OnlineAccount; save: string; profile: Profile }
interface Batch { requestId: string; end: number; checksum: string; firstDaysVersion?: 1 }
interface Journal {
  owner: string; login: string; receipt: Receipt; lastSync: number;
  start: number; end: number; steps: Step[]; checksum: string; pending?: Batch;
}
type Status = { account: OnlineAccount; linked: boolean; lastSync?: number; error?: string; syncing?: boolean };
const storage = "wyrdholt.cloud.journal.v1";
const owner = (p: Profile) => p.createdAtWallMs + "/" + p.masterSeed;
const login = (account: OnlineAccount) => sha256Hex(account.origin + "/" + account.key);
const describe = (e: unknown) => e instanceof Error ? e.message : "Could not sync. Your save is on this device.";

export async function previewCloud(account: OnlineAccount): Promise<CloudPreview> {
  const snapshot = await request<Receipt & { save: string }>(account, "cloud");
  const parsed = parseSave(snapshot.save);
  if (!parsed.ok) throw new Error("This save needs a different version of Wyrdholt.");
  return { ...snapshot, profile: parsed.profile, account };
}

export async function signIn(origin: string, username: string, password: string) {
  const { salt } = await request<{ salt: string }>({ origin, key: "" }, "cloud/salt", { username });
  const key = await loginKey(origin, username, password, salt);
  try { return await previewCloud({ origin, key, username }); }
  catch (error) {
    if (error instanceof Error && error.message === "A valid account key is required.") throw new Error("Check your username and password.");
    throw error;
  }
}

/** The local save remains playable without a connection. Only send inputs up to
 * a verified save receipt. Keep the same request ID across network failures. */
export class CloudSync {
  private journal?: Journal;
  private sending?: Promise<Receipt>;
  private linking = false;
  private merge = false;
  private nextAttempt = 0;
  private listeners = new Set<() => void>();
  private status: Status = { account: savedConnection(), linked: false };
  constructor(private game: GameSession) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  snapshot = () => this.status;
  private publish(patch: Partial<Status>) {
    this.status = { ...this.status, ...patch };
    for (const listener of this.listeners) listener();
  }

  resume(profile: Profile, checksum: string) {
    if (!onlinePlayEnabled && !localAndroid) return;
    this.journal = undefined;
    const account = savedConnection();
    this.publish({ account, linked: false, lastSync: undefined, error: undefined });
    if (!account.key) return;
    try {
      const j = JSON.parse(localStorage.getItem(storage) ?? "null") as Journal | null;
      if (!j || j.owner !== owner(profile) || j.login !== login(account)) return;
      if (j.checksum !== checksum || !Array.isArray(j.steps) || j.steps.length !== j.end - j.start) {
        throw new Error("Review your cloud save before syncing this device.");
      }
      this.journal = j;
      this.merge = false;
      this.publish({ linked: true, lastSync: j.lastSync });
    } catch (e) { this.publish({ error: describe(e) }); }
  }

  private persist(j: Journal) {
    if (this.journal !== j || this.linking) return;
    // Do not store commands that are still in flight to local storage.
    localStorage.setItem(storage, JSON.stringify({ ...j, steps: j.steps.slice(0, j.end - j.start) }));
  }

  /** Stamp new input only. Stored entries may already be part of a pending request hash. */
  private markCatalog(step: Step) {
    if(step.kind==="live"||step.kind==="offline")step.worldRules=2;
    const version = this.game.content.snapshot.contentVersion;
    if (version === LEGACY_CATALOG_MARKERS.catalog26) step.catalog26 = true;
    else if (version === LEGACY_CATALOG_MARKERS.catalog27) step.catalog27 = true;
    else step.catalog = version;
  }

  record(step: Step, mergeLive = false) {
    const j = this.journal;
    if (!j) return;
    const last = j.steps.at(-1);
    this.markCatalog(step);
    if (this.merge && last?.kind === "live" && step.kind === "live" && last.ms + step.ms < 60_000 &&
      last.worldRules===step.worldRules && last.catalog === step.catalog && last.catalog26 === step.catalog26 && last.catalog27 === step.catalog27) {
      last.ms += step.ms;
      last.at = step.at;
    } else j.steps.push(step);
    this.merge = mergeLive;
  }

  checkpoint() {
    this.merge = false;
    const j = this.journal;
    if (!j) return;
    const end = j.start + j.steps.length;
    return (save: string | null, flush = false) => {
      if (!save || j !== this.journal || end < j.end) return;
      j.end = end;
      j.checksum = JSON.parse(save).checksum;
      try { this.persist(j); }
      catch { this.publish({ error: "Could not store sync progress on this device." }); return; }
      if (!localAndroid && !this.linking && !this.sending && (flush || Date.now() >= this.nextAttempt)) {
        this.nextAttempt = Date.now() + 20_000;
        void this.send(j).catch(() => undefined);
      }
    };
  }

  async link(origin: string, username: string, password: string) {
    if (localAndroid) throw new Error("Cloud sync is paused in this local test build.");
    if (this.linking || this.journal || this.status.account.key) throw new Error("Review your existing login first.");
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
    const key = await loginKey(origin, username, password, salt);
    const account = { origin, key, username };
    const save = this.game.exportSave();
    const profile = this.game.profile;
    if (!save || !profile || this.journal || this.status.account.key) throw new Error("Wait for your adventure to finish saving.");
    const j: Journal = { owner: owner(profile), login: login(account), start: 0, end: 0, steps: [],
      receipt: { cursor: "", revision: 0, profileId: "", pendingGold: 0 }, checksum: JSON.parse(save).checksum, lastSync: Date.now() };
    this.linking = true;
    this.journal = j;
    this.merge = false;
    try {
      j.receipt = await request<Receipt>(account, "cloud/link", { username, salt, save });
      if (this.journal !== j) throw new Error("Save changed. Log in to review the linked save.");
      this.linking = false;
      this.attach(account, j);
    } catch (error) {
      if (this.linking && this.journal === j) this.journal = undefined;
      throw error;
    } finally { this.linking = false; }
    await this.sync();
  }

  restored(preview: CloudPreview, steps: Step[], main: string) {
    if (localAndroid) return;
    const { account, profile, cursor, revision, profileId, pendingGold, deliveries } = preview;
    for (const step of steps) this.markCatalog(step);
    this.attach(account, { owner: owner(profile), login: login(account), receipt: { cursor, revision, profileId, pendingGold, deliveries },
      start: 0, end: steps.length, steps, checksum: JSON.parse(main).checksum, lastSync: Date.now() });
  }

  private attach(account: OnlineAccount, j: Journal) {
    this.journal = j;
    this.merge = false;
    this.nextAttempt = Date.now() + 20_000;
    this.publish({ linked: true, account, error: undefined, lastSync: j.lastSync });
    try {
      if (!saveConnection(account)) throw new Error();
      this.persist(j);
    } catch { this.publish({ error: "Login could not be stored. Keep your recovery key." }); }
  }

  disconnect(origin = this.status.account.origin) {
    this.journal = undefined;
    this.merge = false;
    if (localAndroid) {
      // Detach a replaced local character without forgetting the original
      // login or discarding that character's outstanding cloud request.
      this.publish({ linked: false, lastSync: undefined, syncing: false });
      return;
    }
    const account = { origin, key: "" };
    const saved = saveConnection(account);
    try { localStorage.removeItem(storage); } catch { /* No matching login can use the journal. */ }
    this.publish({ account, linked: false, lastSync: undefined, syncing: false, error: saved ? undefined : "Could not forget the login. Check device storage." });
  }

  async sync(): Promise<Receipt> {
    if (localAndroid) throw new Error("Cloud sync is paused in this local test build.");
    const j = this.journal;
    if (!j || this.linking) throw new Error("Log in to sync your save.");
    if (this.sending) await this.sending;
    if (this.journal !== j || (await this.game.saveNow()).status !== "saved" || this.journal !== j) throw new Error("Wait for the local save to finish.");
    if (this.sending) await this.sending;
    if (this.journal !== j) throw new Error("Login changed.");
    return this.send(j);
  }

  private send(j: Journal) {
    if (this.sending) return this.sending;
    this.publish({ syncing: true });
    const task = this.upload(j).catch(error => {
      if (this.journal === j) this.publish({ error: describe(error) });
      throw error;
    }).finally(() => {
      this.sending = undefined;
      if (this.journal === j) this.publish({ syncing: false });
    });
    this.sending = task;
    return task;
  }

  private async upload(j: Journal): Promise<Receipt> {
    const account = this.status.account;
    const target = j.end;
    do {
      // The first request after upgrading can still be an older client's retry.
      // Only stamp the introduction capability on a newly prepared batch.
      const pending = j.pending ??= { requestId: crypto.randomUUID(), end: j.end, checksum: j.checksum, firstDaysVersion: 1 };
      this.persist(j);
      const steps = j.steps.slice(0, pending.end - j.start);
      const receipt = await request<Receipt>(account, "cloud/sync", {
        cursor: j.receipt.cursor, requestId: pending.requestId, checksum: pending.checksum, steps, historyVersion: 1, workshopVersion: 1, pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1, elderVersion: 1, labVersion: 1, studyVersion: 1, delveVersion: 1, worldVersion: 2, ancientVersion: 1, challengeVersion: 1, relicVersion: 1, townVersion: 1, forgottenVersion: 1, ascensionVersion: 1, temperVersion: 1,
        ...(pending.firstDaysVersion && { firstDaysVersion: pending.firstDaysVersion }),
      });
      if (j !== this.journal || receipt.profileId !== j.receipt.profileId || receipt.cursor !== pending.requestId) {
        throw new Error("Save changed during sync.");
      }
      j.steps.splice(0, steps.length);
      j.start = pending.end;
      j.pending = undefined;
      j.receipt = receipt;
      j.lastSync = Date.now();
      this.persist(j);
      this.publish({ lastSync: j.lastSync, error: undefined });
    } while (j.start < target);
    for (const delivery of j.receipt.deliveries ?? []) {
      if (j.steps.some(s => s.kind === "delivery" && s.id === delivery.id)) continue;
      const result = await this.game.receiveDelivery(delivery);
      if (!result.ok) throw new Error("Reward held on server. Sync again to collect it.");
    }
    const queued = j.steps.reduce((sum, step) => step.kind === "reward" ? sum + step.gold : sum, 0);
    const gold = j.receipt.pendingGold - queued;
    if (gold > 0) {
      const result = await this.game.receivePartyGold(gold);
      if (!result.ok) throw new Error("Party reward saved on server. Sync again to collect it.");
    }
    return j.receipt;
  }
}
