import { settleLibrary } from "./library/profile";
import { advanceAdventure, type AdvanceOptions } from "./adventure/run";
import { advanceBoss, type BossFightCache } from "./boss/ladder";
import { activeBossAttempt } from "./boss/progress";
import type { ContentIndex } from "./content";
import type { BossResult, Profile } from "./profile/types";

export interface AdvanceGameOptions extends AdvanceOptions {
  bossCache?: BossFightCache;
  libraryThroughMs?:number;
  onBossResult?: (result: BossResult) => void;
}

/** Advance the current activity, returning the time spent fighting Solo Bosses. */
export function advanceGame(profile: Profile, content: ContentIndex, deltaMs: number, options: AdvanceGameOptions): number {
  if (!Number.isSafeInteger(deltaMs) || deltaMs < 0) throw new Error(`Invalid delta ${deltaMs}`);
  const end=options.libraryThroughMs??options.contentTimeMs;
  let cursor=end-deltaMs;
  const advanceClock=(ms:number)=>settleLibrary(profile,cursor+=ms);
  // Consume each fight's wall time before awarding Gold. Auto Research can
  // therefore start a waiting job at precisely the same instant offline.
  const hooks=profile.library ? { ...options, onBossTime:advanceClock,
    onTime: (mode:Parameters<NonNullable<AdvanceOptions["onTime"]>>[0],zone:string,ms:number)=>{
      advanceClock(ms);
      options.onTime?.(mode,zone,ms);
    },
  } : options;
  const remaining = activeBossAttempt(profile) ? advanceBoss(profile, content, deltaMs, hooks) : deltaMs;
  if (remaining > 0) advanceAdventure(profile, content, remaining, hooks);
  if (profile.library) settleLibrary(profile,end);
  return deltaMs - remaining;
}
