import { describe, expect, it } from "vitest";
import { CHAMBERS, guardianMaterial } from "../src/art/chambers";
import { asset, environments } from "../src/art/manifest";
import { PATH_SCENES, pathBackground } from "../src/art/pathBackground";
import { regionalEnemyId } from "../src/art/regionalArt";
import { animationFrame, type ArtId } from "../src/art/types";

const trials = [
  ["path", 0, "wandering_path", ["wolf","boar_elite"]],
  ["stand", 0, "last_stand", ["root_boss"]],
  ["forge", 0, "forge_anvil", ["wolf"]],
  ["forge", 1, "forge_furnace", ["boar_elite"]],
  ["forge", 2, "forge_foundry", ["root_boss"]],
  ["vault", 0, "cursed_vault", ["root_boss"]],
] as const;

describe("Path plate and guardian contracts", () => {
  it("uses the same default workshop in Lab and Paths", () => {
    expect(pathBackground("forge")).toBe(pathBackground("forge",false,0));
    expect(new Set(PATH_SCENES).size).toBe(6);
    expect(CHAMBERS).toHaveLength(4);
  });
  for (const [id,room,site,guardians] of trials) {
    it(site+" preserves attacks and foot contact in every pose", () => {
      expect(pathBackground(id,false,room)).toBe(site);
      expect(pathBackground(id,true,room)).toBe("secret_"+id);
      expect(asset(environments[site]![0]!.asset)?.file).toBe("art/four-paths/"+site+".png");
      const strip = asset(`backgrounds/${site}_landmark`)!;
      expect(strip.frames).toHaveLength(8);
      expect([0,149,150,1199,1200].map(t=>animationFrame(strip,"idle",t))).toEqual([0,0,1,7,0]);
      for (const foe of guardians) for (const suffix of ["","/attack","/hit","/death","/flash"]) {
        const base: ArtId = `enemies/${foe}${suffix}`;
        const key = regionalEnemyId(base,site);
        const file = "art/refined-pixel/enemies/"+site+"-"+foe+".png";
        expect(asset(key)).toEqual({...asset(base),id:key,file});
      }
    });
  }
  it("keeps the Ashbinder in the hidden workshop", () => {
    expect(guardianMaterial(pathBackground("forge",true,1),"basalt_golem")).toBe("secret_forge");
    expect(guardianMaterial(pathBackground("forge",false,1),"basalt_golem")).toBeUndefined();
  });
});
