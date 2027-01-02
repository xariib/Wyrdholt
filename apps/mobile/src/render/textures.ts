import type { MonsterVariant } from "@emberbound/game-core";
import { Rectangle, Texture } from "pixi.js";
import { SPRITES, spriteCanvas } from "./pixelArt";
import { asset, actorId } from "../art/manifest";
import { regionalEnemyId } from "../art/regionalArt";
import { ArtScope, frameCanvas } from "../art/load";
import { finishEnemy } from "../art/enemyFinish";
import { ART_BUDGET, type ArtAsset, type ArtId } from "../art/types";
import { gearAtlas } from "../art/gearArt";
import { heroAnimationAsset } from "../art/heroAnimation";
import { bareAppearance, isHeroClass, type HeroAppearance } from "../art/gearSkins";
import { loadRefinedHero, refinedReady, refinedDecodedBytes, refinedLayerBytes, REFINED_PIXEL_SCALE } from "../art/refinedPixelArt";

export interface SpriteTextures {
  normal: Texture; flash: Texture;
  width: number; height: number; anchorX: number; anchorY: number;
  scale: number; facing: "left" | "right";
  frames: { normal: Texture; flash: Texture }[];
  asset?: ArtAsset;
}

/** Only the current composition is resident. Late loads cannot replace a disposed scene. */
export class TextureBank {
  private scope = new ArtScope<MonsterVariant>(finishEnemy);
  private textures = new Map<string, SpriteTextures>();
  private pending = new Set<string>();
  private owned = new Set<Texture>();
  private views = new Set<Texture>();
  private atlases = new Map<string, Texture>();
  private disposed = false;
  private frameBytes = 0;
  constructor(private readonly changed: () => void, private readonly resolveAsset: (id: ArtId) => ArtAsset | undefined = asset,
    private readonly appearance?: HeroAppearance, private readonly region = "") {}
  get decodedBytes(): number { return this.scope.decodedBytes + this.frameBytes + (this.disposed ? 0 : refinedDecodedBytes() + refinedLayerBytes()); }
  private texture(canvas: HTMLCanvasElement, resolution = 1): Texture {
    const t = Texture.from({ resource: canvas, scaleMode: "nearest", resolution });
    this.owned.add(t);
    this.frameBytes += canvas.width * canvas.height * 4;
    return t;
  }
  get(name: string, variant?: MonsterVariant): SpriteTextures {
    const id = actorId(name);
    const key = variant ? id + "#" + variant : id;
    let tex = this.textures.get(key);
    if (!tex) {
      const def = SPRITES[name] ?? SPRITES.slime!;
      const normal = this.texture(spriteCanvas(def));
      const flash = this.texture(spriteCanvas(def, "#ffffff"));
      tex = { normal, flash, width: def.rows[0]!.length, height: def.rows.length, anchorX: def.anchorX, anchorY: def.rows.length, scale: 1, facing: "right", frames: [{ normal, flash }] };
      this.textures.set(key, tex);
    }
    this.request(id, key, variant);
    return this.textures.get(key)!;
  }
  optional(id: ArtId, variant?: MonsterVariant): SpriteTextures | undefined {
    const key = variant ? id + "#" + variant : id;
    this.request(id, key, variant);
    return this.textures.get(key);
  }
  private request(id: ArtId, key: string, variant?: MonsterVariant): void {
    const base = this.resolveAsset(id);
    if (!base || this.pending.has(key) || this.disposed) return;
    const regionalId = regionalEnemyId(id, this.region);
    const a = regionalId === id ? base : this.resolveAsset(regionalId) ?? base;
    this.pending.add(key);
    const name = id.split("/")[1]!;
    if (id.startsWith("characters/") && isHeroClass(name) && this.resolveAsset === asset) {
      const publish = (notify = true) => {
        if (this.disposed) return;
        const resolution = refinedReady(name) ? REFINED_PIXEL_SCALE : 1;
        const visual = resolution === REFINED_PIXEL_SCALE ? heroAnimationAsset(a) : a;
        const bytes = visual.atlasWidth * visual.atlasHeight * 4 * resolution * resolution;
        if (this.decodedBytes + bytes > ART_BUDGET.maxDecodedBytes) return;
        const look = this.appearance?.classId === name ? this.appearance : bareAppearance(name);
        const atlas = this.texture(gearAtlas(visual, look), resolution);
        const frames = visual.frames.map(f => {
          const normal = new Texture({ source: atlas.source, frame: new Rectangle(f.x, f.y, visual.width, visual.height) });
          this.views.add(normal); return { normal, flash: normal };
        });
        const first = frames[a.clips.idle.frames[0]!]!;
        this.textures.set(key, { ...first, width: visual.width, height: visual.height, anchorX: visual.anchor.x, anchorY: visual.anchor.y,
          scale: 1, facing: a.facing, frames, asset: visual });
        if (notify) this.changed();
      };
      if (refinedReady(name)) publish(false);
      else void loadRefinedHero(name).then(() => publish()).catch(() => publish());
      return;
    }
    // Darkwood supplies its own flash poses. Read frames directly from the atlas:
    // no per-frame canvas copies, duplicate flash pixels, or per-frame GPU uploads.
    const nativeEnemy = a.file.startsWith("art/refined-pixel/enemies/");
    const separateFlash = !a.id.startsWith("vfx/") && !a.file.startsWith("art/darkwood/") && !nativeEnemy;
    const bytes = separateFlash ? a.frames.length * a.width * a.height * 8 : 0;
    if (this.decodedBytes + bytes + a.atlasWidth * a.atlasHeight * 4 > ART_BUDGET.maxDecodedBytes) return;
    const publishAtlas = (source: ArtAsset, image: HTMLImageElement | HTMLCanvasElement) => {
      if (this.disposed) return;
      if (this.decodedBytes + bytes > ART_BUDGET.maxDecodedBytes) return;
      let frames: SpriteTextures["frames"];
      if (separateFlash) {
        frames = a.frames.map((_, i) => ({ normal: this.texture(frameCanvas(a, image, i)), flash: this.texture(frameCanvas(a, image, i, true)) }));
      } else {
        const resolution = nativeEnemy ? a.pixelsPerUnit : 1;
        // All poses and effects cut from one file share one GPU upload.
        const file = variant ? source.file + "#" + variant : source.file;
        let atlas = this.atlases.get(file);
        if (!atlas) {
          atlas = Texture.from({ resource: image, scaleMode: "nearest", resolution });
          this.owned.add(atlas); // The image bytes are already counted by ArtScope.
          this.atlases.set(file, atlas);
        }
        frames = a.frames.map(f => {
          const normal = new Texture({ source: atlas.source, frame: new Rectangle(f.x / resolution, f.y / resolution, a.width / resolution, a.height / resolution) });
          this.views.add(normal);
          return { normal, flash: normal };
        });
      }
      const first = frames[a.clips.idle.frames[0]!]!;
      const unit = nativeEnemy ? a.pixelsPerUnit : 1;
      this.textures.set(key, { ...first, width: a.width / unit, height: a.height / unit, anchorX: a.anchor.x / unit, anchorY: a.anchor.y / unit, scale: nativeEnemy ? 1 : 1 / a.pixelsPerUnit, facing: a.facing, frames, asset: source });
      this.changed();
    };
    void this.scope.load(a, variant).then(image => publishAtlas(a, image), () => {
      if (a === base || this.disposed) return;
      return this.scope.load(base, variant).then(image => publishAtlas(base, image));
    }).catch(() => { /* Keep the available silhouette if both packaged atlases fail. */ });
  }
  dispose(): void {
    this.disposed = true;
    this.scope.dispose();
    // Frame views share an atlas source. Only its owning texture destroys it.
    for (const t of this.views) t.destroy(false);
    this.views.clear();
    this.atlases.clear();
    for (const t of this.owned) t.destroy(true);
    this.owned.clear();
    this.textures.clear();
    this.frameBytes = 0;
  }
}
