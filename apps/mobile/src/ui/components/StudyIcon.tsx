import { ELDER_IDS, ELDER_RESEARCH, CLASS_PROJECT_IDS, MONSTER_IDS, type ElderResearchId, type ClassResearchId, type MonsterResearchId } from "@emberbound/game-core";

export type IllustratedStudy=ElderResearchId|ClassResearchId|MonsterResearchId;
const field:readonly IllustratedStudy[]=[...MONSTER_IDS,...CLASS_PROJECT_IDS];
const elder:readonly IllustratedStudy[]=ELDER_IDS.flatMap(id=>ELDER_RESEARCH[id]);

export function StudyIcon({id,small=false}:{id:IllustratedStudy;small?:boolean}){
  const projects=field.includes(id)?field:elder;
  const size=small?16:32;
  return <i aria-hidden="true" style={{
    display:"inline-block",width:size,height:size,flex:"none",imageRendering:"pixelated",
    backgroundImage:projects===field?"url('/art/library/field-studies.png')":"url('/art/library/elder-research.png')",
    backgroundSize:(size*projects.length)+"px "+size+"px",
    backgroundPositionX:-size*projects.indexOf(id),
  }}/>;
}
