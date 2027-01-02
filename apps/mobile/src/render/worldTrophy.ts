import { Sprite, type Container } from "pixi.js";
import { WORLD_EVENTS } from "@emberbound/game-core";
import type { EnemyMaterial } from "../art/monsterVariants";
import { isRefinedEnemy } from "../art/refinedEnemies";
import { crestSockets, trophyId } from "../art/worldTrophies";
import type { ArtId, Pose } from "../art/types";
import type { SpriteTextures, TextureBank } from "./textures";

// Shoulder travel in native texels, not a second movement of the actor.
// The wind-up leans back, then the shaft follows the leading shoulder.
const travel: Record<Pose, [number, number][]> = {
  idle: [[0,0], [1,-1], [2,-2], [0,-1]],
  attack: [[3,1], [-5,-1], [-3,2], [1,0]],
  hit: [[3,-2], [1,1]],
  death: [[3,-1], [2,6], [0,14], [-1,19]],
};

/** A single actor-owned child. Scene TextureBank owns the filmstrip. */
export class WorldTrophy {
  private readonly crest = new Sprite();
  private atlas?: SpriteTextures;

  static mount(name: string, variant: EnemyMaterial | undefined, bank: TextureBank, root: Container, aura: Sprite) {
    if (!variant || !isRefinedEnemy(name)) return;
    const theme = WORLD_EVENTS.find(event => event.id === variant);
    if (theme) return new WorldTrophy(trophyId(theme.id), crestSockets[name], bank, root, aura);
  }

  private constructor(private readonly id: ArtId, private readonly pivot: readonly [number, number],
    private readonly bank: TextureBank, root: Container, aura: Sprite) {
    this.crest.visible = false;
    // Inside the wings, behind the body. The wind-up and contact stay in front.
    root.addChildAt(this.crest, root.getChildIndex(aura));
    bank.optional(id);
  }

  sample(pose: Pose, key: number, now: number, quiet: boolean) {
    if (!this.atlas) {
      const atlas = this.bank.optional(this.id);
      if (!atlas?.asset) return;
      this.crest.anchor.set(atlas.anchorX / atlas.width, atlas.anchorY / atlas.height);
      this.crest.scale.set(atlas.scale);
      this.atlas = atlas;
    }
    const sheet = this.atlas;
    const tick = quiet ? 0 : Math.floor(now / sheet.asset!.frames[0]!.durationMs);
    const offset = travel[pose][key] ?? travel[pose][0]!;
    this.crest.texture = sheet.frames[tick % sheet.frames.length]!.normal;
    this.crest.position.set((this.pivot[0] + offset[0]) * sheet.scale, (this.pivot[1] + offset[1]) * sheet.scale);
    // Some final death poses leave only scattered fragments on the floor.
    this.crest.visible = pose !== "death" || key < 3;
    this.crest.alpha = pose === "death" && key === 2 ? .5 : 1;
  }
}
