import { ELDER_IDS, ELDER_RESEARCH, type ElderResearchId } from "@emberbound/game-core";

const projects=ELDER_IDS.flatMap(id=>ELDER_RESEARCH[id]);

export function StudyIcon({id,small=false}:{id:ElderResearchId;small?:boolean}){
  const size=small?16:32;
  return <i aria-hidden="true" style={{
    display:"inline-block",width:size,height:size,flex:"none",imageRendering:"pixelated",
    backgroundImage:"url('/art/library/elder-research.png')",
    backgroundSize:(size*projects.length)+"px "+size+"px",
    backgroundPositionX:-size*projects.indexOf(id),
  }}/>;
}
