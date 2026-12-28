import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, createTraining, type Profile, type TrainingPlan, type TrainingResult,
} from "@emberbound/game-core";
import type { TrainingReply, TrainingRequest } from "./training.worker";

let fallbackContent: ContentIndex | undefined;

/** Every job owns its worker. Cancel stops even a long fight without touching offline settlement. */
export async function runTraining(
  profile: Profile, plan: TrainingPlan, signal: AbortSignal, progress: (completed: number) => void,
  content?: ContentIndex,
): Promise<TrainingResult> {
  const cancelled = () => new DOMException("Training cancelled.", "AbortError");
  if (signal.aborted) throw cancelled();
  // Adventure can keep advancing during worker startup. A fallback must use
  // exactly the same profile and choices, even if the player edits a build.
  // Profiles are plain JSON. Transfer the snapshot as text so the worker pays
  // the cost of rebuilding thousands of individual inventory objects.
  const request: TrainingRequest = { profileJson: JSON.stringify(profile), plan: JSON.parse(JSON.stringify(plan)) };
  return new Promise((resolve, reject) => {
    let worker: Worker | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let reported = 0;
    function retire() {
      clearTimeout(timer);
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
        worker = undefined;
      }
    }
    function cleanup() {
      signal.removeEventListener("abort", abort);
      retire();
    }
    function abort() { cleanup(); reject(cancelled()); }
    function report(completed: number) {
      if (completed <= reported) return; // A transport failure can restart the batch.
      reported = completed;
      progress(completed);
    }
    function fallback() {
      retire();
      let completed = 0;
      let training: ReturnType<typeof createTraining>;
      function batch() {
        try {
          if (!training) {
            const profile: Profile = JSON.parse(request.profileJson);
            training = createTraining(profile, content ?? (fallbackContent ??= new ContentIndex(CONTENT)), request.plan);
            timer = setTimeout(batch, 0);
            return;
          }
          const started = performance.now();
          do {
            training.step();
            completed++;
          } while (completed < request.plan.trials && completed % 5 !== 0 && performance.now() - started < 6);
          report(completed);
          if (signal.aborted) return;
          if (completed === request.plan.trials) {
            cleanup();
            resolve(training.result());
          } else timer = setTimeout(batch, 0);
        } catch (error) { cleanup(); reject(error); }
      }
      timer = setTimeout(batch, 0);
    }

    signal.addEventListener("abort", abort);
    try {
      worker = new Worker(new URL("./training.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<TrainingReply>) => {
        try {
          if ("completed" in data) report(data.completed);
          else {
            cleanup();
            if ("error" in data) reject(new Error(data.error));
            else resolve(data.result);
          }
        } catch (error) { cleanup(); reject(error); }
      };
      worker.onerror = event => { event.preventDefault(); fallback(); };
      worker.onmessageerror = fallback;
      timer = setTimeout(fallback, 60_000);
      worker.postMessage(request);
    } catch { fallback(); }
  });
}
