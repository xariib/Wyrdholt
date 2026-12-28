import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createProfile, createTraining, type TrainingPlan } from "@emberbound/game-core";
import { runTraining } from "../src/game/training";
import type { TrainingReply, TrainingRequest } from "../src/game/training.worker";

const content = new ContentIndex(CONTENT);
const hero = () => createProfile(content, {
  name: "Scout", activeClassId: "monk", alternateClassId: "mage", masterSeed: 15, nowWallMs: 0,
});
const plan = (trials: 1 | 100): TrainingPlan => ({
  target: { zoneId: "greenfields", stageIndex: 0 }, builds: [{ kind: "current" }], trials,
});
function reference(trials: 1 | 100) {
  const training = createTraining(hero(), content, plan(trials));
  for (let i = 0; i < trials; i++) training.step();
  return training.result();
}

class FixtureWorker {
  static jobs: FixtureWorker[] = [];
  onmessage?: (event: MessageEvent<TrainingReply>) => void;
  onmessageerror?: () => void;
  terminate = vi.fn();
  postMessage = vi.fn<(request: TrainingRequest) => void>();
  constructor() { FixtureWorker.jobs.push(this); }
  reply(data: TrainingReply) { this.onmessage?.(new MessageEvent("message", { data })); }
}

beforeEach(() => {
  vi.useFakeTimers();
  FixtureWorker.jobs = [];
  vi.stubGlobal("Worker", FixtureWorker);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("runs the worker entry with an isolated request and cleans up on success", async () => {
  const controller = new AbortController();
  const original = hero(), choices = plan(1), progress = vi.fn();
  const result = runTraining(original, choices, controller.signal, progress);
  const worker = FixtureWorker.jobs[0]!;
  const [request] = worker.postMessage.mock.calls[0]!;
  expect(JSON.parse(request.profileJson)).toEqual(original);
  expect(request.plan.builds).not.toBe(choices.builds);
  const scope = { onmessage: vi.fn(), postMessage: (data: TrainingReply) => worker.reply(data) };
  vi.stubGlobal("self", scope);
  await import("../src/game/training.worker");
  scope.onmessage(new MessageEvent("message", { data: request }));
  expect(await result).toEqual(reference(1));
  expect(progress).toHaveBeenCalledWith(1);
  expect(original).toEqual(hero());
  controller.abort();
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(worker.onmessage).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels just the selected job and ignores all late messages", async () => {
  const controller = new AbortController(), progress = vi.fn();
  const cancelled = runTraining(hero(), plan(100), controller.signal, progress);
  const other = runTraining(hero(), plan(1), new AbortController().signal, vi.fn());
  const worker = FixtureWorker.jobs[0]!, otherWorker = FixtureWorker.jobs[1]!;
  worker.reply({ completed: 5 });
  controller.abort();
  worker.reply({ completed: 10 });
  await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
  await expect(runTraining(hero(), plan(100), controller.signal, progress)).rejects.toMatchObject({ name: "AbortError" });
  expect(FixtureWorker.jobs).toHaveLength(2);
  expect(progress.mock.calls).toEqual([[5]]);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(otherWorker.terminate).not.toHaveBeenCalled();
  otherWorker.reply({ error: "Unreached target" });
  await expect(other).rejects.toThrow("Unreached target");
  expect(otherWorker.terminate).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it("yields between fallback batches and cancels without scheduling more work", async () => {
  vi.stubGlobal("Worker", undefined);
  const controller = new AbortController(), progress = vi.fn();
  const job = runTraining(hero(), plan(100), controller.signal, progress);
  expect(progress).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(progress).toHaveBeenCalledOnce();
  expect(progress.mock.calls[0]![0]).toBeLessThan(100);
  controller.abort();
  await expect(job).rejects.toMatchObject({ name: "AbortError" });
  expect(vi.getTimerCount()).toBe(0);
});

it.each(["timeout", "messageerror"])("falls back after %s with the original snapshot and monotonic progress", async reason => {
  const original = hero(), choices = plan(100), counts: number[] = [];
  const job = runTraining(original, choices, new AbortController().signal, done => counts.push(done));
  const worker = FixtureWorker.jobs[0]!;
  worker.reply({ completed: 10 });
  original.masterSeed++;
  choices.trials = 1;
  if (reason === "messageerror") worker.onmessageerror!();
  await vi.runAllTimersAsync();
  expect(await job).toEqual(reference(100));
  expect(counts[0]).toBe(10);
  expect(counts.at(-1)).toBe(100);
  expect(counts.every((n, i) => !i || n > counts[i - 1]!)).toBe(true);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
