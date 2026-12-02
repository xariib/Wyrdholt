import { Container, Sprite, Texture } from "pixi.js";
import { environments, asset } from "../art/manifest";
import { ArtScope, frameCanvas } from "../art/load";
import { ART_BUDGET } from "../art/types";

const weather = {
  greenfields: { count: 5, tint: 0xd7cf9f, dx: 26, dy: 8, period: 6800 },
  darkwood: { count: 5, tint: 0xb58a55, dx: 22, dy: 35, period: 5300 },
  ashen: { count: 6, tint: 0xbfb5ac, dx: -25, dy: 26, period: 7500 },
  wisp_fen: { count: 7, tint: 0x9edbc0, dx: 6, dy: -9, period: 4400 },
  cinder_spire: { count: 6, tint: 0xf0ac66, dx: 11, dy: -34, period: 4100 },
};

/** Windborne pixels live behind the actors and use the combat view's own clock. */
export class EnvironmentArt {
  readonly back = new Container();
  readonly front = new Container();
  private scope = new ArtScope();
  private textures: Texture[] = [];
  private closed = false;
  private readonly motes = new Container();
  private readonly wind: typeof weather.greenfields | undefined;
  private lastTick = -1;
  constructor(zone: string, private readonly width: number, height: number, private readonly ground: number, changed: () => void) {
    const layers = (environments[zone] ?? []).slice(0, ART_BUDGET.maxLayers);
    // Containers are inserted synchronously so network completion cannot reorder layers.
    for (const layer of layers) {
      const holder = new Container();
      (layer.plane === "foreground" || layer.plane === "atmosphere" ? this.front : this.back).addChild(holder);
      const a = asset(layer.asset);
      if (!a) continue;
      void this.scope.load(a).then(image => {
        if (this.closed) return;
        const tex = Texture.from({ resource: frameCanvas(a, image, a.clips.idle.frames[0]!), scaleMode: "nearest" });
        this.textures.push(tex);
        const s = new Sprite(tex);
        // Cover both sides of the trail without distorting the landmark or moving the actors.
        const cover = Math.max(width / a.width, ground / a.anchor.y, (height - ground) / (a.height - a.anchor.y));
        const scale = a.id === "backgrounds/darkwood_combat_plate" ? Math.ceil(cover) : cover;
        s.scale.set(scale);
        s.position.set(Math.round((width - a.width * scale) * a.anchor.x / a.width), Math.round(ground - a.anchor.y * scale));
        s.alpha = layer.opacity;
        holder.addChild(s);
        changed();
      }).catch(() => { /* Procedural zone remains visible underneath. */ });
    }
    this.wind = weather[zone as keyof typeof weather];
    if (this.wind) {
      this.back.addChild(this.motes);
      for (let i = 0; i < this.wind.count; i++) {
        const mote = this.motes.addChild(new Sprite(Texture.WHITE));
        mote.tint = this.wind.tint;
        mote.width = zone === "darkwood" && i % 2 === 0 ? 2 : 1;
        mote.height = 1;
      }
      this.motes.visible = false;
    }
  }
  animate(now: number, quiet: boolean): void {
    const wind = this.wind;
    this.motes.visible = !!wind && !quiet;
    const tick = Math.floor(now / 90);
    if (!wind || quiet || tick === this.lastTick) return;
    this.lastTick = tick;
    for (const [i, mote] of this.motes.children.entries()) {
      const age = (tick * 90 / wind.period + i * .38197) % 1;
      const x = (.11 + (i * .61803) % .78) * this.width;
      const y = (.19 + (i * .27183) % .47) * this.ground;
      mote.position.set(Math.round(x + age * wind.dx + 2 * Math.sin(age * 6.28 + i)), Math.round(y + age * wind.dy));
      mote.alpha = .56 * Math.sin(age * Math.PI) ** 2;
    }
  }
  dispose(): void {
    this.closed = true;
    this.scope.dispose();
    this.back.destroy({ children: true });
    this.front.destroy({ children: true });
    for (const texture of this.textures) texture.destroy(true);
  }
}
