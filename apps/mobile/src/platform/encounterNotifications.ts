import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { deriveSeed, type DeliveredUniqueWarning } from "@emberbound/game-core";

export type EncounterNotificationStatus = "granted" | "denied" | "prompt" | "unavailable";
export interface EncounterAlert {
  owner: number;
  occurrenceId: number;
  zoneId: string;
  uniqueId: string;
  name: string;
  atWallMs: number;
}

// Only one plan is retained. An OS receipt from a canceled or replaced
// notification must not start another character's or zone's preparation.
const storageKey = "wyrdholt.encounter-alert.v1";
const ReceiptClock = registerPlugin<{ postedAt(options: { id: number }): Promise<{ atWallMs?: number }> }>("EncounterReceiptClock");
const native = () => Capacitor.isNativePlatform();
type Plan = EncounterAlert & { postedMs?: number };

function notificationId(alert: EncounterAlert): number {
  return (deriveSeed(alert.owner, `system-alert/${alert.occurrenceId}/${alert.zoneId}/${alert.uniqueId}`) & 0x7fffffff) || 1;
}

async function nativePostedAt(alert: EncounterAlert): Promise<number | undefined> {
  try { return (await ReceiptClock.postedAt({ id: notificationId(alert) })).atWallMs; }
  catch { return undefined; }
}

function stored(): Plan | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Plan | null;
    return value && Number.isSafeInteger(value.owner) && Number.isSafeInteger(value.occurrenceId)
      && Number.isSafeInteger(value.atWallMs) && typeof value.zoneId === "string" && typeof value.uniqueId === "string" ? value : undefined;
  } catch { return undefined; }
}

function store(plan?: Plan): void {
  if (plan) localStorage.setItem(storageKey, JSON.stringify(plan));
  else localStorage.removeItem(storageKey);
}

export async function notificationStatus(): Promise<EncounterNotificationStatus> {
  try {
    if (native()) {
      const { display } = await LocalNotifications.checkPermissions();
      return display === "granted" || display === "denied" ? display : "prompt";
    }
    if (!globalThis.isSecureContext || typeof Notification === "undefined") return "unavailable";
    try {
      const state = await navigator.permissions?.query({ name: "notifications" });
      if (state) return state.state;
    } catch { /* Some WebViews expose Permissions without this descriptor. */ }
    return Notification.permission === "default" ? "prompt" : Notification.permission;
  } catch { return "unavailable"; }
}

export async function requestEncounterNotifications(): Promise<EncounterNotificationStatus> {
  if (!native()) {
    if (!globalThis.isSecureContext || typeof Notification === "undefined") return "unavailable";
    try {
      // Keep the permission request inside the button's user-activation event.
      const response = await Notification.requestPermission();
      return response === "default" ? "prompt" : response;
    } catch { return "unavailable"; }
  }
  const state = await notificationStatus();
  if (state !== "prompt") return state;
  try {
    await LocalNotifications.requestPermissions();
  } catch { return "unavailable"; }
  return notificationStatus();
}

function sameOccurrence(a: EncounterAlert, b: EncounterAlert): boolean {
  return a.owner === b.owner && a.zoneId === b.zoneId && a.uniqueId === b.uniqueId && a.occurrenceId === b.occurrenceId;
}

const title = (alert: EncounterAlert) => alert.name + " is approaching";
const body = "Battle begins in five minutes. Open Wyrdholt to review your gear and skills.";
let webTimer: ReturnType<typeof setTimeout> | undefined;
let webNotification: Notification | undefined;
let pendingChange = Promise.resolve();

async function postWeb(plan: Plan): Promise<void> {
  if (await notificationStatus() !== "granted") return;
  const current = stored();
  if (!current || !sameOccurrence(plan, current) || current.postedMs !== undefined) return;
  const options = { body, tag: "wyrdholt-unique" };
  try {
    if ("serviceWorker" in navigator) {
      await navigator.serviceWorker.register(new URL("./encounter-notification-worker.js", document.baseURI));
      const registration = await navigator.serviceWorker.ready;
      const latest = stored();
      if (!latest || !sameOccurrence(latest, plan)) return;
      await registration.showNotification(title(plan), options);
    } else {
      webNotification = new Notification(title(plan), options);
      webNotification.onclick = () => { window.focus(); webNotification?.close(); };
    }
    const latest = stored();
    if (latest && sameOccurrence(latest, plan)) store({ ...latest, postedMs: Date.now() });
  } catch { /* The in-game warning still supplies the preparation window. */ }
}

async function clearSlot(plan: Plan): Promise<void> {
  clearTimeout(webTimer);
  webNotification?.close();
  if (native()) {
    const id = notificationId(plan);
    await LocalNotifications.cancel({ notifications: [{ id }] });
    await LocalNotifications.removeDeliveredNotificationsById({ ids: [id] });
  } else if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.getRegistration(document.baseURI);
    for (const note of await registration?.getNotifications({ tag: "wyrdholt-unique" }) ?? []) note.close();
  }
  store();
}

/** Serialize replacements so a slow schedule/cancel cannot overwrite a newer forecast. */
export function setEncounterAlert(alert?: EncounterAlert, live = false, current: () => boolean = () => true): Promise<void> {
  pendingChange = pendingChange.then(async () => {
    if (!current()) return;
    const prev = stored();
    if (!alert) { if (prev) await clearSlot(prev); return; }
    if (await notificationStatus() !== "granted" || !current()) return;
    if (prev && sameOccurrence(prev, alert)) {
      if (prev.postedMs !== undefined) return;
      if (native() && live && await nativePostedAt(alert)) return;
      if (!live && Math.abs(prev.atWallMs - alert.atWallMs) < 1000 && (native() || webTimer !== undefined)) return;
    }
    if (prev) await clearSlot(prev);
    if (!current()) return;
    store(alert);
    if (native()) {
      try {
        await LocalNotifications.schedule({ notifications: [{
          id: notificationId(alert), title: title(alert), body, autoCancel: false,
          isExactNotification: false, extra: { occurrenceId: alert.occurrenceId },
          ...(alert.atWallMs > Date.now() ? { schedule: { at: new Date(alert.atWallMs), allowWhileIdle: true } } : {}),
        }] });
      } catch { store(); }
    } else if (live || alert.atWallMs <= Date.now()) {
      await postWeb(alert);
    } else {
      webTimer = setTimeout(() => {
        webTimer = undefined;
        if (document.visibilityState !== "visible") void postWeb(alert);
      }, alert.atWallMs - Date.now());
    }
  }).catch(() => { /* OS delivery is optional. The simulation requires a receipt. */ });
  return pendingChange;
}

/** Never treat a scheduled alert or its requested date as proof of delivery. */
export function deliveredEncounterWarning(owner: number): Promise<DeliveredUniqueWarning | undefined> | undefined {
  const plan = stored();
  if (!plan || plan.owner !== owner) return;
  return (async () => {
    const at = plan.postedMs ?? (native() ? await nativePostedAt(plan) : undefined);
    if (at === undefined || !Number.isSafeInteger(at) || at <= 0 || at > Date.now()) return;
    return { occurrenceId: plan.occurrenceId, zoneId: plan.zoneId, uniqueId: plan.uniqueId, atWallMs: at };
  })();
}
