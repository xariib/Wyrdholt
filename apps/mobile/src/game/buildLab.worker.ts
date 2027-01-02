/// <reference lib="webworker" />
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, runBuildLab, type LabRequest, type LabResult, type Profile } from "@emberbound/game-core";

export type LabComparison = [LabResult, LabResult];
export interface LabInput { profile: Profile; request: LabRequest }
export type LabReply = { comparing:true } | { results:LabComparison } | { error:string };

const content = new ContentIndex(CONTENT);
self.onmessage = ({ data }: MessageEvent<LabInput>) => {
  const { profile, request } = data;
  const reply = (result: LabReply) => self.postMessage(result);
  try {
    const current = runBuildLab(profile, content, { ...request, build:undefined });
    reply({ comparing:true });
    const plan = runBuildLab(profile, content, request);
    reply({ results:[current,plan] });
  } catch (error) {
    reply({ error:error instanceof Error ? error.message : "Could not simulate these builds." });
  }
};
