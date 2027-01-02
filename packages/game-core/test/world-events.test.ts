import { expect,it } from "vitest";
import { battleSeason, FIRST_FIELD_EVENT, PATH_DAY, seasonalFoe, WORLD_EVENTS, worldEventAt } from "../src";
it("holds six world events on a separate visual cycle and keeps a fight across a deadline",()=>{
  expect(worldEventAt(FIRST_FIELD_EVENT-1)).toBeUndefined();
  for(const [i,world] of WORLD_EVENTS.entries()){
    const start=FIRST_FIELD_EVENT+i*14*PATH_DAY;
    const boundary=start+14*PATH_DAY;
    expect(worldEventAt(start)).toBe(world);
    expect(battleSeason(boundary+72,73)).toBe(world);
    expect(battleSeason(boundary+72,72)).toBe(WORLD_EVENTS[(i+1)%6]);
    const sample=Array.from({length:100},(_,seed)=>seasonalFoe(world,seed,0,0));
    expect(sample.some(Boolean)&&!sample.every(Boolean)).toBe(true);
    for(let i=0;i<20;i++){
      if(i%5===4)expect(seasonalFoe(world,3,i,0)).toBe(true);
      expect(seasonalFoe(world,3,i,1)).toBe(false);
    }
  }
});
