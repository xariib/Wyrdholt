export const CLAN_GOALS = [
  {name:"Quartermaster",key:"orders",label:"Daily orders",goals:[3,8,16]},
  {name:"Trailkeeper",key:"wins",label:"Adventure wins",goals:[20,80,200]},
  {name:"Camp Steward",key:"duties",label:"Daily duties",goals:[1,3,5]},
  {name:"Beast Warden",key:"hunts",label:"Hunts or Rifts",goals:[1,3,5],alternate:{key:"elites",label:"Elites",goals:[2,6,12]}},
  {name:"Expedition",key:"party",label:"Dungeon or raid",goals:[1,2,3],alternate:{key:"bosses",label:"Adventure bosses",goals:[1,3,5]}},
] as const;
export type ClanWork = Partial<Record<"orders"|"wins"|"duties"|"hunts"|"elites"|"party"|"bosses",number>>;
export const CHESTS = [
  {target:10,tokens:5,gold:40,scrap:0},{target:25,tokens:10,gold:0,scrap:4},
  {target:45,tokens:15,gold:80,scrap:0},{target:70,tokens:20,gold:0,scrap:8},
] as const;
export function contribution(work:ClanWork) {
  const tracks = CLAN_GOALS.map(track=>{
    const route = (key:keyof ClanWork,label:string,goals:readonly number[])=>{
      const value=work[key]??0;
      return {label,value,goals,tier:goals.filter(goal=>value>=goal).length};
    };
    const routes=[route(track.key,track.label,track.goals)];
    if ("alternate" in track) routes.push(route(track.alternate.key,track.alternate.label,track.alternate.goals));
    return {name:track.name,routes,tier:Math.max(...routes.map(r=>r.tier))};
  });
  return {tracks,score:tracks.reduce((sum,t)=>sum+[0,5,12,20][t.tier]!,0),tokens:tracks.reduce((sum,t)=>sum+t.tier*2,0)};
}
export interface ClanWeekView {
  week:number; resets:number; tokens:number; n:number; score:number; total:number; ready:number; claimed:number;
  locked:boolean; partial:boolean; work:ClanWork; members:{name:string;score:number}[];
  purchases:Record<string,number>; owned:string[]; serial:number;
}
