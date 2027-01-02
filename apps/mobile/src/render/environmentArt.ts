import { Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import { windmill } from "../art/scenery";
import { isTrail, trailLight } from "./trailLight";
import { lightAndWeather } from "./sky";
import { environments, asset } from "../art/manifest";
import { ArtScope } from "../art/load";
import { ART_BUDGET } from "../art/types";

const weather = {
  greenfields: { count: 5, tint: 0xd7cf9f, dx: 26, dy: 8, period: 6800 },
  darkwood: { count: 5, tint: 0xb58a55, dx: 22, dy: 35, period: 5300 },
  buried_forge: { count: 8, tint: 0xffc763, dx: -10, dy: -45, period: 3800 },
  forgotten_watch: { count: 7, tint: 0xb5ca65, dx: 21, dy: 14, period: 6100 },
  silent_kiln: { count: 9, tint: 0xffa838, dx: -6, dy: -57, period: 3700 },
  drowned_lanterns: { count: 8, tint: 0x79cfab, dx: 6, dy: -14, period: 5000 },
  broken_crown: { count: 9, tint: 0xed8b41, dx: -18, dy: -30, period: 4050 },
  white_silence: { count: 12, tint: 0xd9ffff, dx: -30, dy: 43, period: 4700 },
  city_below: { count: 8, tint: 0x6cd4db, dx: 2, dy: -62, period: 3600 },
  mirror_kingdom: { count: 9, tint: 0xfc9bdf, dx: 8, dy: -20, period: 4400 },
  first_root: { count: 10, tint: 0xfff19c, dx: 20, dy: 42, period: 6300 },
  secret_path: { count: 6, tint: 0x9fe5ee, dx: 4, dy: 17, period: 5400 },
  secret_stand: { count: 5, tint: 0xffbb60, dx: -14, dy: -33, period: 4400 },
  secret_forge: { count: 10, tint: 0xffb05c, dx: 7, dy: -51, period: 3300 },
  secret_vault: { count: 7, tint: 0xff98ae, dx: -8, dy: -17, period: 5300 },
  ashen: { count: 6, tint: 0xbfb5ac, dx: -25, dy: 26, period: 7500 },
  wisp_fen: { count: 7, tint: 0x9edbc0, dx: 6, dy: -9, period: 4400 },
  cinder_spire: { count: 6, tint: 0xf0ac66, dx: 11, dy: -34, period: 4100 },
  worldtree: { count: 9, tint: 0xffb456, dx: -18, dy: 39, period: 5400 },
  hollow_realm: { count: 8, tint: 0xffc7fa, dx: -9, dy: -26, period: 4800 },
  sunken_kingdom: { count: 11, tint: 0xb9fff5, dx: 7, dy: -74, period: 4200 },
  frostveil_peaks: { count: 10, tint: 0xe6fcff, dx: -23, dy: 39, period: 5400 },
};

/** Windborne pixels live behind the actors and use the combat view's own clock. */
export class EnvironmentArt {
  readonly back = new Container();
  readonly front = new Container();
  private scope = new ArtScope();
  private textures: Texture[] = [];
  private sails?: Sprite;
  private sailFrames: Texture[] = [];
  get textureBytes() { return this.textures.reduce((bytes,t)=>bytes+t.width*t.height*4,0); }
  private closed = false;
  private readonly motes = new Container();
  private readonly wind: typeof weather.greenfields | undefined;
  private lastTick = -1;
  private readonly light = new Graphics();
  private readonly air = new Graphics();
  private sky: ReturnType<typeof lightAndWeather> | undefined;
  private nextReading = 0;
  constructor(private readonly zone: string, private readonly width: number, private readonly height: number, private readonly ground: number, changed: () => void) {
    const layers = (environments[zone] ?? []).slice(0, ART_BUDGET.maxLayers);
    // Containers are inserted synchronously so network completion cannot reorder layers.
    for (const layer of layers) {
      const holder = new Container();
      (layer.plane === "foreground" || layer.plane === "atmosphere" ? this.front : this.back).addChild(holder);
      const a = asset(layer.asset);
      if (!a) continue;
      void this.scope.load(a).then(image => {
        if (this.closed) return;
        const tex = Texture.from({ resource: image, scaleMode: "nearest" });
        this.textures.push(tex);
        const s = new Sprite(tex);
        // Cover both sides of the trail without distorting the landmark or moving the actors.
        const cover = Math.max(width / a.width, ground / a.anchor.y, (height - ground) / (a.height - a.anchor.y));
        const scale = Math.ceil(cover);
        s.scale.set(scale);
        s.position.set(Math.round((width - a.width * scale) * a.anchor.x / a.width), Math.round(ground - a.anchor.y * scale));
        s.alpha = layer.opacity;
        holder.addChild(s);
        if (zone === "greenfields") {
          void this.scope.load(windmill).then(strip => {
            if (this.closed) return;
            const atlas = Texture.from({ resource: strip, scaleMode: "nearest" });
            this.textures.push(atlas);
            this.sailFrames = windmill.frames.map(f => new Texture({ source: atlas.source,
              frame: new Rectangle(f.x, f.y, windmill.width, windmill.height) }));
            this.sails = holder.addChild(new Sprite(this.sailFrames[0]!));
            this.sails.scale.set(scale);
            this.sails.position.set(s.x + (132 - windmill.anchor.x) * scale, s.y + (246 - windmill.anchor.y) * scale);
            changed();
          }).catch(() => { /* Keep the painted mill in still air. */ });
        }
        changed();
      }).catch(() => { /* Procedural zone remains visible underneath. */ });
    }
    this.back.addChild(this.light);
    if (isTrail(zone)) {
      this.depth=trailLight(zone,width,height,ground);
      this.textures.push(this.depth.texture);
      this.back.addChild(this.depth.plate,this.depth.sparks);
    }
    this.back.addChild(this.air);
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
  private paintSky(now: number, quiet: boolean) {
    const w = this.width, g = this.ground;
    if (!this.sky || now >= this.nextReading) {
      this.nextReading = now + 30000;
      this.sky = lightAndWeather(this.zone, new Date());
      if (this.sky.cover === "clear") this.air.clear();
      const { night, dusk, cover } = this.sky;
      const tint = night ? 0x182350 : dusk ? 0xf38d5c : 0x243b52;
      const strength = night ? .34 : dusk ? .16 : cover === "rain" ? .13 : 0;
      this.light.clear();
      if (strength) this.light.rect(0, 0, w, this.height).fill({ color: tint, alpha: strength });
      if (night && this.zone === "greenfields") {
        for (let i = 0; i < 13; i++) this.light.rect((i * 73 + 22) % w, 2 + i * 31 % Math.max(1, Math.floor(g * .21)), 1, 1);
        this.light.fill({ color: 0xfff1cc, alpha: .68 });
      }
    }
    const kind = this.sky.cover;
    if (kind === "clear") return;
    const air = this.air.clear();
    const t = quiet ? 0 : now / 1000;
    if (kind === "fog") {
      for (let i = 0; i < 6; i++) {
        const x = Math.floor((i * 53 + t * (2 + i % 3)) % (w + 85)) - 85;
        const y = Math.floor(g * (.44 + (i * .079)));
        air.rect(x, y, 85, 2).rect(x + 13, y - 2, 60, 2).rect(x + 32, y - 3, 26, 1);
      }
      air.fill({ color: 0xc3ebda, alpha: .13 });
      return;
    }
    const rain = kind === "rain";
    for (let i = 0; i < 23; i++) {
      const y = Math.floor((i * .618 + t * (rain ? .88 : .087) * (1 + (i % 5) / 8)) % 1 * g);
      const x = Math.floor((w + i * 71 + (rain ? -y / 5 : 6 * Math.sin(i + t) + y / 12)) % w);
      air.rect(x, y, 1, rain ? 3 : 1);
      if (rain) air.rect(x - 1, y + 3, 1, 2);
      else if (i % 4 === 0) air.rect(x, y + 1, 2, 1);
    }
    air.fill({ color: rain ? 0x9dcbee : 0xe9fafa, alpha: rain ? .32 : .78 });
  }
  private depth?: ReturnType<typeof trailLight>;
  private still = false;
  animate(now: number, quiet: boolean): void {
    if (this.sails) {
      const cel = quiet ? 0 : Math.floor(now / windmill.frames[0]!.durationMs) % this.sailFrames.length;
      this.sails.texture = this.sailFrames[cel]!;
    }
    this.depth?.paint(now,quiet);
    const wind = this.wind;
    this.motes.visible = !!wind && !quiet;
    const tick = Math.floor(now / 90);
    if (!wind || tick === this.lastTick) return;
    this.lastTick = tick;
    if (!quiet || !this.still || now >= this.nextReading) this.paintSky(now, quiet);
    this.still = quiet;
    if (quiet) return;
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
    for (const frame of this.sailFrames) frame.destroy(false);
    for (const texture of this.textures) texture.destroy(true);
  }
}
