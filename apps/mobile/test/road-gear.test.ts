import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex } from "@emberbound/game-core";
import { withIronrootBastion, withMoonveilRegalia } from "../../../packages/game-content/src/roadGear";
import { gearSkin, GEAR_SLOTS } from "../src/art/gearSkins";
import { ROAD_ATLAS } from "../src/art/roadGear";
import { setTrait } from "../src/ui/components/SetCrest";

describe("regional outfits",()=>{
  it("uses a separate native atlas with one icon per class and slot",()=>{
    const png=readFileSync(new URL("../public/"+ROAD_ATLAS.file,import.meta.url));
    expect(png.readUInt32BE(16)).toBe(ROAD_ATLAS.columns*ROAD_ATLAS.size);
    expect(png.readUInt32BE(20)).toBe(ROAD_ATLAS.size);
    const original = new ContentIndex(CONTENT).forFightVersion("emberbound-content/0.34.0-ancient-forge");
    const complete = withIronrootBastion(withMoonveilRegalia(original.snapshot));
    let index=0;
    for(const set of ["moonveil","ironroot"]) {
      expect(setTrait(set)).toBeTruthy();
      for(const cls of ["warrior","mage","ranger","monk"] as const) for(const slot of GEAR_SLOTS){
        const item=complete.items.find(i=>i.gearSetId===set && i.classId===cls && i.slot===slot)!;
        const skin=gearSkin(item,cls);
        expect(skin.roadTile).toBe(index++);
        expect(skin.ancientTile).toBeUndefined();
        expect(skin.design.cut).toBe(cls);
        expect(skin.dyed).toBe(true);
        expect(skin.quarryMark).toBeDefined();
        expect(skin.weaponForm).toBe(item.weaponForm);
        expect(gearSkin({...item,huntId:"hunt_mossfang"},cls)).toEqual(skin);
      }
    }
    expect(index).toBe(ROAD_ATLAS.columns);
  });
});
