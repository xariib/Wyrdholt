import { ELDER_IDS } from "@emberbound/game-core";
import type { ElderId } from "@emberbound/shared-types";

/** One native crest per Elder Arm, in the same order as the game catalogue. */
export function AscensionMark({ id, large }: { id:ElderId; large?:boolean }) {
  const size = large ? 40 : 20;
  return <i aria-hidden="true" style={{
    display:"inline-block", verticalAlign:"middle", flex:"none", imageRendering:"pixelated",
    width:size, height:size, backgroundImage:"url(/art/elder/crowns.png)",
    backgroundSize:size*ELDER_IDS.length + "px " + size + "px", backgroundPositionX:-size*ELDER_IDS.indexOf(id),
  }}/>;
}
