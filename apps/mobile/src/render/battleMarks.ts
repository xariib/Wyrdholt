import { Graphics } from "pixi.js";
import type { Pose } from "../art/types";
import type { HeroAppearance } from "../art/gearSkins";

// All marks are local to the animated root. No clocks, emitters or texture allocations per hit.
const species = {
  slag_beetle: "coal",
  coal_hound: "claw",
  rivet_guard: "stone",
  anvil_warden: "bell",
  iron_colossus: "coal",
  brass_ram: "rush",
  reed_toad: "ooze",
  veil_moth: "silk",
  fen_lancer: "root",
  mire_knight: "tide",
  mire_queen: "soul",
  moon_heron: "tide",
  forgotten_watch_scout: "root", forgotten_watch_guard: "stone", forgotten_watch_boss: "root",
  silent_kiln_scout: "coal", silent_kiln_guard: "coal", silent_kiln_boss: "bell",
  drowned_lanterns_scout: "soul", drowned_lanterns_guard: "tide", drowned_lanterns_boss: "soul",
  broken_crown_scout: "claw", broken_crown_guard: "coal", broken_crown_boss: "rush",
  white_silence_scout: "claw", white_silence_guard: "ice", white_silence_boss: "ice",
  city_below_scout: "tide", city_below_guard: "stone", city_below_boss: "tide",
  mirror_kingdom_scout: "glass", mirror_kingdom_guard: "glass", mirror_kingdom_boss: "glass",
  first_root_scout: "root", first_root_guard: "stone", first_root_boss: "root",
  slime: "ooze",
  boar: "rush",
  boar_elite: "rush",
  wolf: "claw",
  sprout: "root",
  root_boss: "root",
  spider: "silk",
  wisp: "soul",
  brute: "rush",
  warden: "stone",
  matron: "silk",
  imp: "coal",
  hound: "claw",
  golem: "stone",
  warlord: "stone",
  drake: "coal",
  firn_wolf: "claw",
  rime_light: "soul",
  icebound: "stone",
  pass_guard: "ice",
  skadiir: "ice",
  harvest_hart: "root",
  shuttlewidow: "silk",
  kilnback: "coal",
  marsh_lantern: "soul",
  bell_keeper: "bell",
  aurora_stag: "ice",
  shardling: "glass", glass_fox: "claw", mirror_echo: "glass",
  thorn_rat: "claw", wake_crow: "soul", briar_squire: "root", gallows_knight: "stone", aldren: "root", golden_hare: "rush",
  veil_knight: "glass", orren: "glass", vesper_moth: "silk",
  reef_crab: "claw",
  shoal_ray: "tide",
  tide_lancer: "tide",
  reef_warden: "stone",
  vaelora: "tide",
  pearl_nautilus: "tide",
} as const;
type Style = (typeof species)[keyof typeof species];
const pigments: Record<Style, number> = {
  ooze: 0xb0de70,
  rush: 0xd9ae78,
  claw: 0xf4ddae,
  root: 0x9ac961,
  silk: 0xd9b7fc,
  soul: 0x7affe3,
  stone: 0xf5b86b,
  coal: 0xff763e,
  ice: 0x83f3ff,
  glass: 0xe7abff,
  tide: 0x70e2dd,
  bell: 0xffdf83,
};
const crests: Record<string, number> = {
  iron_colossus: 0xff9a41, brass_ram: 0xffdc83,
  mire_queen: 0x99fbe2, moon_heron: 0xffe6a4,
  forgotten_watch_boss: 0xb5ca65, silent_kiln_boss: 0xffa838, drowned_lanterns_boss: 0x79cfab,
  broken_crown_boss: 0xed8b41, white_silence_boss: 0x9de4ee, city_below_boss: 0x6cd4db,
  mirror_kingdom_boss: 0xfc9bdf, first_root_boss: 0xe6ae4b,
  root_boss: 0xc2dc72,
  matron: 0xf6bdff,
  drake: 0xff9767,
  skadiir: 0x87fbee,
  harvest_hart: 0xf9d25b,
  shuttlewidow: 0xd5a3ea,
  kilnback: 0xffb452,
  marsh_lantern: 0x61ffc5,
  bell_keeper: 0xfacc8a,
  aurora_stag: 0x75fff9,
  vaelora: 0x79ffee,
  aldren: 0xffae41, golden_hare: 0xffe994,
  orren: 0xffcf72, vesper_moth: 0xff98d9,
  pearl_nautilus: 0xffc7ba,
};

export function rankTrim(g: Graphics, name: string, x: number, y: number, width: number) {
  const pigment = crests[name];
  if (!pigment) return;
  for (const u of [x - 1, x + width]) {
    g.rect(u - 1, y, 3, 4)
      .rect(u, y - 1, 1, 6)
      .fill(0x171527);
    g.rect(u, y, 1, 4)
      .rect(u - 1, y + 1, 3, 2)
      .fill(pigment);
    g.rect(u, y + 1, 1, 1).fill(0xfffce4);
  }
}

export class BattleMarks {
  readonly ink = new Graphics();
  private previous = "";
  private readonly style: Style | undefined;
  private readonly tier: number;
  private readonly tint: number;
  constructor(readonly name: string, look?: HeroAppearance, private readonly light?: number) {
    this.style = species[name as keyof typeof species];
    this.tier = Math.max(0, ...Object.values(look?.slots ?? {}).map((item) => item.tier));
    this.tint = this.tier === 5 ? 0x87ffeb : 0xffdf89;
  }
  draw(pose: Pose, index: number, now: number, since: number, quiet: boolean,
    body?: readonly [number, number], aurora?: readonly [number, number]) {
    const g = this.ink;
    const style = this.style;
    const clock = Math.floor(now / 85);
    const pulse = clock % 32;
    const shine = !style && this.tier >= 4 && pose === "idle" && pulse < 5 && body;
    const awaken = style && (this.light ?? crests[this.name]) && pose === "idle";
    const attack = style && pose === "attack" && index <= 2;
    const hit = pose === "hit" && since < 155;
    const crumble = style && pose === "death" && since < 240;
    if (quiet || !(shine || awaken || attack || hit || crumble || aurora)) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const tick = hit || crumble ? Math.floor(since / 38) : clock;
    const key = pose + "/" + index + "/" + tick;
    if (this.previous === key) return;
    this.previous = key;
    g.clear();
    const dot = (x: number, y: number, c: number, n = 1) => g.rect(Math.round(x), Math.round(y), n, n).fill(c);
    const color = this.light ?? (style ? pigments[style] : this.tint);
    if (aurora) {
      // One short gold pulse, two quieter motes drifting away from the socket.
      const x = Math.round(aurora[0]), y = Math.round(aurora[1]);
      const size = [1, 2, 1, 1][clock % 15];
      if (size) {
        g.rect(x - size, y, 2 * size + 1, 1).rect(x, y - size, 1, 2 * size + 1).fill(0xffcb66);
        dot(x, y, 0xfffdda);
      }
      for (const dir of [-1, 1]) {
        const t = (clock + dir * 4) % 12;
        if (t >= 0 && t < 8) dot(x + dir * (2 + Math.floor(t / 4)), y - t, t < 4 ? 0x7affdd : 0xfed475);
      }
    }
    if (shine) {
      // The clasp follows the actual shoulder instead of a fixed place in screen space.
      const u = Math.round(shine[0]) - 5,
        v = Math.round(shine[1]) - 3;
      const n = 2 - Math.abs(2 - pulse);
      g.rect(u - n, v, n * 2 + 1, 1)
        .rect(u, v - n, 1, n * 2 + 1)
        .fill(this.tint);
      dot(u, v, 0xfffdef);
      if (this.tier === 5) for (const d of [-1, 1]) dot(u + d * 3, v + 2 - pulse, 0x68daca);
    } else if (hit || crumble) {
      const t = Math.max(0, tick);
      for (let j = 0; j < (crumble ? 8 : 4); j++) {
        const d = j % 2 ? 1 : -1;
        const x = d * (4 + (j % 4) * 2 + t * (1 + (j % 2)));
        const y = crumble ? -2 - ((j % 3) + 2) * t + t * t * 0.6 : -20 - 3 * j - t * 2;
        if (y < 0) dot(x, y, j % 2 ? color : 0xffedb5, j % 3 === 0 ? 2 : 1);
      }
    } else if (awaken) {
      // A restrained signature flanking each rare creature and campaign boss.
      const tint = this.light ?? crests[this.name]!;
      for (let j = 0; j < 4; j++) {
        const f = (clock + 11 * j) % 27;
        const x = (j % 2 ? 1 : -1) * (20 + 3 * Math.sin(f * 0.14 + j));
        const y = -3 - f;
        if (f < 4 || f > 23) continue;
        dot(x, y, tint);
        if (f === 11 || f === 12) {
          if (style === "silk" || style === "ice")
            g.rect(Math.round(x) - 1, y, 3, 1)
              .rect(Math.round(x), y - 2, 1, 5)
              .fill(tint);
          else dot(x + 1, y - 1, tint);
        }
      }
    } else if (attack) {
      const f = clock % 3;
      const reach = index === 0 ? 0 : index === 1 ? 4 : 8;
      if (style === "glass") {
        for (const d of [-1,1]) {
          const u=-14-reach+d*6, v=-21+d*(5+f);
          g.rect(u-2,v,5,1).rect(u,v-3,1,7).fill(color);
          dot(u,v,0xfffcf4);
        }
      } else if (style === "tide") {
        for (let i=0; i<6; i++) dot(-11-reach-2*i,-17-4*Math.sin((i+f)*.8),i===5?0xffffff:color,i%2+1);
      } else if (style === "silk" || style === "bell" || style === "soul") {
        for (let i = 0; i < 6; i++) {
          const a = ((i * 2 + f) * Math.PI) / 6;
          dot(-15 - reach + Math.cos(a) * (4 + reach), -20 + Math.sin(a) * (5 + reach), color);
        }
        if (style === "bell") for (const d of [-1, 1]) g.rect(d * (18 + reach), -15, 1, 10).fill(color);
      } else if (style === "claw" || style === "ice") {
        for (let i = 0; i < 3; i++) {
          const x = -13 - reach + i * 4;
          for (let j = 0; j < 4; j++) dot(x + j, -7 - j * 2 - i - f, color, 2);
        }
      } else if (style === "root" || style === "coal" || style === "ooze") {
        for (let i = 0; i < 7; i++) {
          const x = -16 + 5 * i,
            y = -2 - ((i * 3 + f * 2 + reach) % 9);
          dot(x, y, color, 2);
          if (style === "root") g.rect(x + 1, y + 2, 1, -1 - y).fill(0x76834e);
          if (style === "coal") dot(x + 1, y - 4, 0xffc15c);
        }
      } else
        for (let i = 0; i < 6; i++) {
          const x = 6 + 3 * i + reach,
            y = -1 - ((i + f) % 4);
          g.rect(x, y, 2 + (i % 3), 1).fill(color);
          if (style === "stone") dot(x - 16, y - 1, 0x926f5d, 2);
        }
    }
  }
}
