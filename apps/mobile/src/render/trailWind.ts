import { Rectangle, Sprite, Texture, type Graphics } from "pixi.js";
import sites from "../art/trailSites.json";
import type { SceneryId } from "../art/scenery";
import { animationFrame, type ArtAsset } from "../art/types";
import type { lightAndWeather } from "./sky";

/** One scene-owned texture. The distant row follows the illustration's crop.
 * The nearer plant stays rooted at the edge of the native trail on every phone. */
export class TrailWind {
  readonly lamp = new Sprite();
  readonly plant = new Sprite();
  private frames: Texture[] = [];
  private lastTick = -1;

  constructor(private readonly zone: SceneryId, private readonly asset: ArtAsset, ground: number) {
    this.plant.position.set(sites[zone].root - asset.anchor.x, ground - 2 - asset.anchor.y);
  }

  attach(atlas: Texture, plate: Sprite) {
    const { width, height, attachments } = this.asset;
    this.frames = this.asset.frames.map(frame => new Texture({
      source: atlas.source, frame: new Rectangle(frame.x, frame.y, width, height),
    }));
    const site = sites[this.zone], scale = plate.scale.x;
    this.lamp.scale.set(scale);
    this.lamp.position.set(plate.x + (site.x - attachments.chest.x) * scale, plate.y + (site.y - attachments.chest.y) * scale);
    this.paint(0, true);
  }

  paint(now: number, quiet: boolean) {
    if (!this.frames.length) return;
    const elapsed = quiet ? 0 : now;
    const tick = Math.floor(elapsed / 125);
    if (tick === this.lastTick) return;
    this.lastTick = tick;
    this.plant.texture = this.frames[animationFrame(this.asset, "idle", elapsed)]!;
    this.lamp.texture = this.frames[animationFrame(this.asset, "attack", elapsed)]!;
  }

  dispose() {
    for (const frame of this.frames) frame.destroy(false);
    this.frames.length = 0;
  }
}

type Cover = ReturnType<typeof lightAndWeather>["cover"];
const banks = [
  [[0, 0, 38], [15, -1, 40], [33, 0, 44], [45, 1, 20], [49, -2, 10]],
  [[0, 0, 15], [12, -1, 35], [6, 1, 26], [18, -2, 22], [28, 0, 41]],
  [[0, 0, 31], [20, 1, 36], [31, 0, 44], [29, -1, 19], [34, -2, 6]],
] as const;

/** Stepped at the existing sky cadence. Group paths by depth so each layer
 * has one fill. Weather lands on the native trail, behind actors and their HUD. */
export function trailWeather(air: Graphics, cover: Cover, w: number, ground: number, ms: number) {
  air.clear();
  if (cover === "clear") return;
  const t = ms / 1000;
  if (cover === "fog") {
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 4; i++) {
        const x = Math.floor((i * (w + 78) / 4 + t * (2 + 2 * layer) + 35 * layer) % (w + 78)) - 78;
        const y = Math.floor(ground * (.36 + .29 * layer + .06 * i) + 2 * Math.sin(i + t * .6));
        for (const [dx, dy, span] of banks[(i + 2 * layer) % 3]!) air.rect(x + dx, y + dy, span, 1);
      }
      air.fill({ color: layer ? 0xb9e8dc : 0x9fe0dd, alpha: layer ? .125 : .075 });
    }
    return;
  }
  const rain = cover === "rain";
  const gust = 4 * Math.sin(t * Math.PI / 2) + 1.4 * Math.sin(t * Math.PI);
  if (rain) {
    // The amber lamp at the trail entrance reflects in a broken wet rut.
    for (let j = 0; j < 5; j++) {
      const offset = Math.round(Math.sin(t * 3 + j * 2) * (1 + j / 2));
      air.rect(17 + offset - j, ground + 1 + j * 2, 4 + j, 1);
    }
    air.fill({ color: 0xfcbc74, alpha: .19 });
  }
  for (let layer = 0; layer < 2; layer++) {
    const near = layer === 1;
    for (let i = 0; i < (near ? 12 : 17); i++) {
      const speed = rain ? .68 : .071;
      const age = (i * .618 + t * speed * (1 + layer * .28 + (i % 5) / 10) + layer * .27) % 1;
      const floor = near ? ground - 2 + i % 6 : ground - 12 - i * 19 % 29;
      const fall = near ? .77 : 1;
      const y = Math.min(floor, Math.floor(age / fall * (floor + 4)) - 4);
      const end = (i * 71 + 17 + 27 * layer) % w;
      if (rain) {
        const x = (end + Math.round((floor - y) / 5)) % w;
        if (age < fall) {
          air.rect(x, y - 2, 1, 3);
          if (near) air.rect(x + 1, y - 5, 1, 3);
        } else {
          const r = Math.floor((age - fall) * 14);
          if (!r) air.rect(end - 1, floor, 3, 1);
          else {
            const lift = r === 1 ? 2 : 1;
            air.rect(end - r, floor - lift, 1, 1).rect(end + r, floor - lift, 1, 1);
            air.rect(end - r - 1, floor, 2, 1).rect(end + r, floor, 2, 1);
          }
        }
      } else {
        const drift = (Math.sin(t * 1.3 + i) * 4 + gust) * (near ? 1 : .45);
        const x = (w + end + Math.round((floor - y) / 9 + (age < fall ? drift * Math.min(1, (fall - age) * 9) : 0))) % w;
        if (age > .94) continue;
        air.rect(x, y, near && age > fall ? 2 : 1, 1);
        if (near && age < fall && i % 3 === 0) air.rect(x - 1, y + 1, 2, 1);
      }
    }
    air.fill({ color: rain ? 0xa2cde9 : 0xe9fafa, alpha: rain ? near ? .45 : .2 : near ? .83 : .44 });
  }
}
