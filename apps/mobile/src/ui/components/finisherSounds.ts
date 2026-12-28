import type { CombatEvent } from "@emberbound/shared-types";
import { isFinisher, type FinisherId } from "../../art/finisherGlyphs";

// Synthesized strikes. Three parameters describe a changing frequency, a
// duration, then an optional start offset. Time is in seconds.
type Sweep = readonly [number, number, number, number?, OscillatorType?];
const impact: Record<FinisherId, readonly Sweep[]> = {
  finisher_crimson_harvest: [[1280, 157, .14, 0, "triangle"], [590, 92, .18, .04]],
  finisher_living_fortress: [[265, 165, .32], [843, 734, .34], [1375, 1207, .14]],
  finisher_anvil_heart: [[129, 49, .29, 0, "triangle"], [1310, 1073, .11], [958, 763, .35, .02]],
  finisher_earthshatter: [[118, 51, .42, 0, "triangle"], [236, 70, .12, .09], [530, 90, .1, .14]],
  finisher_wildfire: [[90, 445, .29, 0, "triangle"], [280, 82, .2, .08], [1100, 253, .12, .12]],
  finisher_mirror_army: [[1710, 1160, .17], [1621, 1080, .18, .11], [778, 675, .28, .18]],
  finisher_tempest: [[2180, 357, .075, 0, "triangle"], [1837, 217, .095, .065], [569, 79, .19, .13]],
  finisher_absolute_zero: [[2500, 1900, .09], [1147, 1320, .24, .025], [1742, 2201, .27, .07]],
  finisher_briar_volley: [[380, 1000, .09], [460, 1100, .095, .04], [212, 75, .16, .125, "triangle"]],
  finisher_venom_nova: [[640, 101, .26, 0, "triangle"], [291, 725, .11, .13], [417, 640, .12, .19]],
  finisher_execution: [[1420, 132, .09, 0, "triangle"], [218, 48, .23, .046]],
  finisher_wild_hunt: [[255, 1180, .27], [138, 73, .14, .04], [156, 56, .12, .157]],
  finisher_thousand_palms: [[350, 60, .084], [437, 85, .075, .053], [250, 47, .156, .11, "triangle"]],
  finisher_mountain_stance: [[160, 59, .25, 0, "triangle"], [108, 57, .33, .08]],
  finisher_ascension: [[189, 650, .29], [440, 971, .3, .047], [830, 1320, .18, .15]],
  finisher_final_resonance: [[198, 185, .54], [422, 396, .48], [1017, 998, .32, .03]],
};
export type FinisherCue = `${"prime" | "fire"}:${FinisherId}`;

export function finisherCue(event: CombatEvent): FinisherCue | undefined {
  if (event.tgt !== "hero" || !isFinisher(event.status)) return;
  if (event.type === "status") return `prime:${event.status}`;
  if (event.type === "status_end" && event.reason === "release") return `fire:${event.status}`;
}
export function playFinisher(cue: FinisherCue, pulse: (hz: number, endHz: number, duration: number,
  volume: number, delay?: number, type?: OscillatorType) => void) {
  const [phase, id] = cue.split(":");
  if (!isFinisher(id)) return;
  const sweeps = impact[id];
  if (phase === "prime") {
    const [high, low] = sweeps[0]!;
    pulse(95 + low / 2, 180 + high / 2, .145, .018, 0, "triangle");
  } else if (phase === "fire") {
    for (const [from, to, duration, offset, wave] of sweeps) {
      pulse(from, to, duration, from < 250 ? .049 : .022, offset, wave);
    }
  }
}
