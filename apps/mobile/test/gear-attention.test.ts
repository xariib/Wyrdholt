import {it,expect} from "vitest";
import {CONTENT} from "@emberbound/game-content";
import {SLOT_ORDER} from "@emberbound/shared-types";
import {applyCommand, ContentIndex,createInstance,createProfile,heroStatsFor,parseSave,serializeSave} from "@emberbound/game-core";
import {gearAttention,groupsForSlot,slotViews} from "../src/ui/gearModel";

const content=new ContentIndex(CONTENT);
const profile=(activeClassId="mage")=>createProfile(content,{name:"Test",activeClassId,alternateClassId:activeClassId==="mage"?"monk":"mage",masterSeed:22,nowWallMs:0});
it("reviews exactly represented copies and compares retained unseen drops to both worn and queued rarity",()=>{
  const p=profile();
  const add=(id:string)=>createInstance(p,id,{isNew:true});
  const other=add("oath_of_embers_monk");
  const high=add("oath_of_embers_mage");
  high.isNew=false;
  const ring=add("glassfire_loop");
  const twin=add("glassfire_loop");
  const boots=add("ghostwalk_mage");
  const view=()=>slotViews(p,content).find(s=>s.slot==="ring")!;
  expect(gearAttention(p,content)?.mark).toBe("↑ Boots +1");
  expect(view().candidates).toEqual([ring,twin]);
  const ids=groupsForSlot(p,content,"ring").find(g=>g.ids.includes(ring.id))!.ids;
  const late=add("glassfire_loop");
  const review=(instanceIds:number[])=>applyCommand(p,content,{type:"markReviewed",instanceIds},{contentTimeMs:0});
  review(ids);
  expect(view().candidates).toEqual([late]);
  p.pending={equipment:{ring:high.id}};
  expect(view().candidates).toEqual([]);
  p.pending=null;
  p.equipment.ring=ring.id;
  expect(view().candidates).toEqual([]);
  delete p.equipment.ring;
  expect(view().candidates).toEqual([late]);
  review([late.id]);
  expect(gearAttention(p,content)?.mark).toBe("↑ Boots");
  p.inventory.instances=p.inventory.instances.filter(i=>i.id!==boots.id);
  const loaded=parseSave(serializeSave(p,0));
  if(!loaded.ok) throw Error(loaded.reason);
  expect(gearAttention(loaded.profile,content)?.kind).not.toBe("upgrade");
  expect(other.isNew).toBe(true);
  add("glassfire_loop");
  expect(gearAttention(p,content)?.mark).toBe("↑ Ring");
});

for(const set of CONTENT.gearSets!) it(set.name+" resolves all seven counts and rejects another class",()=>{
  const cls=CONTENT.items.find(i=>i.gearSetId===set.id)!.classId!;
  const p=profile(cls);
  const items=SLOT_ORDER.map(s=>CONTENT.items.find(i=>i.gearSetId===set.id&&i.classId===cls&&i.slot===s)!);
  const effects=()=>heroStatsFor(p,content).activeEffects.filter(e=>e.source==="item").map(e=>e.name);
  for(let n=0;n<=6;n++){
    const names=n<2 ? [] : items.slice(0,n).map(i=>i.effect!.name);
    if(n>=4)names.push(set.four.name);
    if(n===6)names.push(set.six.name,set.complete.name);
    expect(effects()).toEqual(names);
    const item=items[n];
    if(item)p.equipment[item.slot]=createInstance(p,item.id,{isNew:false}).id;
  }
  p.character.activeClassId=p.character.alternateClassId;
  expect(effects()).toEqual([]);
});
