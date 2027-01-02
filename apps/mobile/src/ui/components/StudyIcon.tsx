import { GENERAL_IDS, generalProject, type GeneralResearchId, CHALLENGE_IDS, type ChallengeResearchId, ELDER_IDS, ELDER_RESEARCH, CLASS_PROJECT_IDS, MONSTER_IDS, type ElderResearchId, type ClassResearchId, type MonsterResearchId } from "@emberbound/game-core";

export type IllustratedStudy=ElderResearchId|ClassResearchId|MonsterResearchId|ChallengeResearchId|GeneralResearchId;
const field:readonly IllustratedStudy[]=[...MONSTER_IDS,...CLASS_PROJECT_IDS];
const elder:readonly IllustratedStudy[]=ELDER_IDS.flatMap(id=>ELDER_RESEARCH[id]);

export function StudyIcon({id,small=false}:{id:IllustratedStudy;small?:boolean}){
  const projects:readonly IllustratedStudy[]=generalProject(id)?GENERAL_IDS:field.includes(id)?field:elder.includes(id)?elder:CHALLENGE_IDS;
  const size=small?16:32;
  return <i aria-hidden="true" style={{
    display:"inline-block",width:size,height:size,flex:"none",imageRendering:"pixelated",
    backgroundImage:projects===GENERAL_IDS?"url('/art/library/general-studies.png')":projects===CHALLENGE_IDS?"url('/art/library/challenge-studies.png')":projects===field?"url('/art/library/field-studies.png')":"url('/art/library/elder-research.png')",
    backgroundSize:(size*projects.length)+"px "+size+"px",
    backgroundPositionX:-size*projects.indexOf(id),
  }}/>;
}
