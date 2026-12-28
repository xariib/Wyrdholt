/// <reference lib="webworker" />
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createTraining, type Profile, type TrainingPlan, type TrainingResult } from "@emberbound/game-core";

export interface TrainingRequest { profileJson: string; plan: TrainingPlan }
export type TrainingReply = { completed: number } | { result: TrainingResult } | { error: string };

function reply(message: TrainingReply) {
  self.postMessage(message);
}

self.onmessage = ({ data: { profileJson, plan } }: MessageEvent<TrainingRequest>) => {
  try {
    const profile: Profile = JSON.parse(profileJson);
    const training = createTraining(profile, new ContentIndex(CONTENT), plan);
    for (let completed = 1; completed <= plan.trials; completed++) {
      training.step();
      if (completed % 5 === 0 || completed === plan.trials) reply({ completed });
    }
    reply({ result: training.result() });
  } catch (error) {
    reply({ error: error instanceof Error ? error.message : String(error) });
  }
};
