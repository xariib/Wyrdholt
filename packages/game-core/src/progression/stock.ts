export const collections = ["Lamplight","Wayfarer","Stillwater","Briar","Ashen","Reed","Iron"] as const;
export const styles = ["flare","archive","outfit","backdrop","frame","title","music","familiar","banner"] as const;
export type Style = typeof styles[number];
export const styleName:Record<Style,string> = {
  flare:"Victory sparks",archive:"Heirloom brooch",outfit:"Expedition outfit",backdrop:"Camp backdrop",frame:"Portrait border",
  title:"Herald title",music:"Camp music",familiar:"Lantern spirit",banner:"Personal banner",
};
export interface Stock {
  id:string; name:string; costs:number[]; style?:Style; theme?:number; gold?:number; scrap?:number; tonic?:number;
}
function appearance(style:Style,theme:number,cost:number):Stock {
  return {id:style+"_"+theme,name:collections[theme]+" "+styleName[style],style,theme,costs:[cost]};
}
export function eventStock(event:number):Stock[] {
  const theme = event%3;
  return [
    {id:"purse",name:"120 Gold",costs:[12,20,32],gold:120},
    {id:"smith",name:"12 Forge Scrap",costs:[16,24,36],scrap:12},
    appearance("flare",theme,64),appearance("archive",(theme+2)%3,120),
    appearance("outfit",theme,160),appearance("backdrop",theme,180),appearance("frame",theme,64),
    appearance("title",theme,48),appearance("music",theme,100),appearance("familiar",theme,140),
  ];
}
export function clanStock(week:number):Stock[] {
  const theme = 3 + Math.floor(week/8)%4;
  return [
    {id:"gold",name:"100 Gold",costs:[6,10],gold:100},
    {id:"scrap",name:"10 Forge Scrap",costs:[8,14],scrap:10},
    {id:"tonic",name:"Pathfinder’s Tonic",costs:[12],tonic:10},
    appearance("frame",theme,40),appearance("title",theme,60),appearance("banner",theme,80),
    appearance("backdrop",theme,110),appearance("outfit",theme,150),appearance("familiar",theme,160),
    appearance("archive",3+(theme-3+3)%4,100),
  ];
}
export const wardrobe = [...Array.from({length:3},(_,n)=>eventStock(n)),...Array.from({length:4},(_,n)=>clanStock(n*8))]
  .flat().filter(offer=>offer.style);
export const styleFor = (id:string) => wardrobe.find(s=>s.id===id);
