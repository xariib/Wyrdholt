import type { ElderClock } from "@emberbound/shared-types";
import { effectiveElderClock } from "./research";
import { applyBp, BP } from "../math/fixed";
const DEFAULT_WINDOW_MS = 15 * 60_000;
const MAX_WINDOW_MS = 8 * 60 * 60_000;

function gcd(a:number,b:number):number {while(b){const t=a%b;a=b;b=t;}return a;}

/** Intersect half-open effect windows, including active effects at t=0. Only
 * the current window per Arm is needed, even for an eight-hour forecast. */
function overlapDuration(clocks: readonly ElderClock[], until: number) {
  if (!clocks.length || clocks.some(c => c.durationMs === 0)) return 0;
  const starts = clocks.map(c => c.fresh ? c.nextMs : c.nextMs - c.periodMs);
  let total = 0;
  for (;;) {
    let start = 0, end = until;
    for (let i = 0; i < clocks.length; i++) {
      start = Math.max(start, starts[i]!);
      end = Math.min(end, starts[i]! + clocks[i]!.durationMs);
    }
    if (start >= until) return total;
    if (start < end) total += end - start;
    if (end === until) return total;
    // Drop every expired window at the same instant, including tied ends.
    for (let i = 0; i < clocks.length; i++) {
      const clock = clocks[i]!;
      if (starts[i]! + clock.durationMs === end) starts[i] = starts[i]! + clock.periodMs;
    }
  }
}

/** Match the next clock against repeats of all previously matched clocks.
 * The first meeting and cycle are unbounded by the forecast. Count starts
 * through the final millisecond, which contributes no additional duration. */
export function syncPreview(clocks: readonly ElderClock[], windowMs = DEFAULT_WINDOW_MS) {
  if (!Number.isSafeInteger(windowMs) || windowMs < 1 || windowMs > MAX_WINDOW_MS || clocks.length > 10) {
    throw Error("Invalid Elder timeline");
  }
  clocks = clocks.map(effectiveElderClock);
  if (clocks.some(c => !Number.isSafeInteger(c.periodMs) || c.periodMs < 1000 || c.periodMs > 100_000 ||
      !Number.isSafeInteger(c.nextMs) || c.nextMs < 0 || c.nextMs > c.periodMs ||
      !Number.isSafeInteger(c.durationMs) || c.durationMs < 0 || c.durationMs > c.periodMs)) {
    throw Error("Invalid Elder timeline");
  }
  const timeline=clocks.map(c=>{
    const times:number[]=[];
    for(let t=c.nextMs;t<=windowMs;t+=c.periodMs)times.push(t);
    return {id:c.id,times};
  });
  let firstMs:number|null=clocks[0]?.nextMs??null,intervalMs=clocks[0]?.periodMs??0;
  for(const clock of clocks.slice(1)){
    const factor=gcd(intervalMs,clock.periodMs);
    const cycle = intervalMs / factor * clock.periodMs;
    if (!Number.isSafeInteger(cycle)) throw Error("Invalid Elder timeline");
    if(firstMs!==null){
      if((firstMs-clock.nextMs)%factor!==0)firstMs=null;
      else {
        while(firstMs<clock.nextMs || (firstMs-clock.nextMs)%clock.periodMs!==0)firstMs+=intervalMs;
      }
    }
    intervalMs=cycle;
  }
  const jointStarts = firstMs === null || firstMs > windowMs ? 0 : 1 + Math.floor((windowMs - firstMs) / intervalMs);
  return { firstMs, intervalMs, jointStarts, overlapMs: overlapDuration(clocks, windowMs), timeline };
}

/** Multipliers on ordinary Adventure rewards only, evaluated at the kill.
 * Stacks and mark each multiply the active bonus, never the base reward. */
export function economyAt(clocks: readonly ElderClock[] | undefined, durationMs: number) {
  let xp = 0, loot = 0, markBp = 0, stackBp = 0, discoveryBp = 0;
  let goldBp = 0, gateBp = 0;
  for (const raw of clocks ?? []) {
    const clock = effectiveElderClock(raw);
    const elapsed = durationMs - clock.nextMs;
    if ((elapsed < 0 && clock.fresh) || (elapsed + clock.periodMs) % clock.periodMs >= clock.durationMs) continue;
    if (clock.id === "worldtree") {
      xp = clock.powerBp;
      goldBp = (clock.ascension ?? 0) * 400;
      stackBp = (clock.study?.[2] ?? 0) * 300;
    } else if (clock.id === "treasure") {
      loot = clock.powerBp;
      gateBp = (clock.ascension ?? 0) * 300;
      discoveryBp = (clock.study?.[1] ?? 0) * 50;
    } else if (clock.id === "starfall") {
      markBp = 2500 + (clock.study?.[0] ?? 0) * 200;
    }
  }
  if (stackBp) xp = applyBp(xp, BP + stackBp * (Number(loot > 0) + Number(markBp > 0)));
  return { xp: BP + applyBp(xp, BP + markBp) + (markBp ? gateBp : 0), loot: BP + applyBp(loot, BP + markBp),
    ...(goldBp ? { goldBp } : {}),
    ...(discoveryBp ? { discoveryBp } : {}) };
}
