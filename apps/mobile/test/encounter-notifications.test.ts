import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { deliveredEncounterWarning, requestEncounterNotifications, setEncounterAlert, type EncounterAlert } from "../src/platform/encounterNotifications";

const api = vi.hoisted(() => ({
  schedule: vi.fn(), cancel: vi.fn(), removeDeliveredNotificationsById: vi.fn(), checkPermissions: vi.fn(),
  requestPermissions: vi.fn(), postedAt: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true }, registerPlugin: () => ({ postedAt: api.postedAt }) }));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: api }));

const alert: EncounterAlert = { owner: 91, occurrenceId: 14, zoneId: "darkwood", uniqueId: "shuttlewidow", name: "Shuttlewidow", atWallMs: 2000 };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  const local = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => local.get(key), setItem: (k: string, v: string) => local.set(k, v), removeItem: (k: string) => local.delete(k) });
  api.checkPermissions.mockResolvedValue({ display: "granted" });
  api.postedAt.mockResolvedValue({});
  api.schedule.mockResolvedValue(undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.resetAllMocks(); });

it("schedules one system warning and only trusts actual delivery for its own character", async () => {
  await setEncounterAlert(alert);
  await setEncounterAlert(alert);
  expect(api.schedule).toHaveBeenCalledTimes(1);
  expect(api.schedule).toHaveBeenCalledWith({ notifications: [expect.objectContaining({ title: "Shuttlewidow is approaching", schedule: { at: new Date(2000), allowWhileIdle: true } })] });
  vi.setSystemTime(20_000);
  expect(await deliveredEncounterWarning(91)).toBeUndefined();
  api.postedAt.mockResolvedValue({ atWallMs: 17_000 });
  expect(await deliveredEncounterWarning(92)).toBeUndefined();
  expect(await deliveredEncounterWarning(91)).toEqual({ occurrenceId: 14, zoneId: "darkwood", uniqueId: "shuttlewidow", atWallMs: 17_000 });
  await setEncounterAlert({ ...alert, atWallMs: 20_000 }, true);
  expect(api.schedule).toHaveBeenCalledTimes(1);
});

it("replaces a changed zone, cancels after departure and ignores a retired forecast", async () => {
  await setEncounterAlert(alert);
  const next = { ...alert, zoneId: "greenfields", uniqueId: "harvest_hart", name: "Harvest Hart" };
  await setEncounterAlert(next);
  await setEncounterAlert(alert, false, () => false);
  expect(api.schedule).toHaveBeenCalledTimes(2);
  expect(api.cancel).toHaveBeenCalledTimes(1);
  const [oldId, newId] = api.schedule.mock.calls.map(([request]) => request.notifications[0].id);
  expect(newId).not.toBe(oldId);
  expect(api.cancel).toHaveBeenCalledWith({ notifications: [{ id: oldId }] });
  await setEncounterAlert();
  expect(api.removeDeliveredNotificationsById).toHaveBeenCalledTimes(2);
  expect(await deliveredEncounterWarning(91)).toBeUndefined();
});

it("requests permission only through the opt-in action and can retry a failed schedule", async () => {
  api.checkPermissions.mockResolvedValue({ display: "prompt" });
  await setEncounterAlert(alert);
  expect(api.requestPermissions).not.toHaveBeenCalled();
  expect(api.schedule).not.toHaveBeenCalled();
  api.requestPermissions.mockImplementation(async () => { api.checkPermissions.mockResolvedValue({ display: "granted" }); });
  expect(await requestEncounterNotifications()).toBe("granted");
  api.schedule.mockRejectedValueOnce(new Error("device busy"));
  await setEncounterAlert(alert);
  await setEncounterAlert(alert);
  expect(api.schedule).toHaveBeenCalledTimes(2);
});
