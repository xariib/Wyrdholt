import { brass, gilt, ink, light, timber, type Brush, type VillageScene } from "./ink";

// The village paints at eight ticks per second. Paths include a short stop
// at either destination, leaving the central hero and companion lane free.
function commute(time: number, steps: number) {
  const turn = steps + 18;
  const n = time % (2 * turn);
  const local = n % turn;
  const t = Math.min(1, local / steps);
  return {
    t: n < turn ? t : 1 - t,
    dir: n < turn ? 1 : -1,
    stride: local >= steps ? 0 : [-1, 0, 1, 0][Math.floor(time / 2) % 4]!,
  };
}
function traveller(
  p: Brush,
  x: number,
  y: number,
  dir: number,
  step: number,
  apron: string,
  hood: string,
  lantern: boolean
) {
  const { box, oval, line, glow } = p;
  const bob = step === 0 ? 0 : 1;
  oval(x, y + 1, 5, 1, "#20142780");
  for (const d of [-1, 1]) {
    const u = x + d * (1 + Math.abs(step));
    line(x + d, y - 4, u, y - (step === d ? 1 : 0), ink, 2);
    box(u, y - (step === d ? 1 : 0), 2, 1, "#aa7352");
  }
  y -= bob;
  box(x - 3, y - 10, 7, 8, ink);
  box(x - 2, y - 9, 5, 6, apron);
  box(x - 2, y - 5, 5, 1, timber);
  box(x + dir, y - 5, 1, 1, gilt);
  oval(x, y - 12, 4, 4, ink);
  oval(x, y - 13, 3, 3, hood);
  box(x - 2, y - 15, 4, 1, apron);
  box(x - 1 + dir, y - 12, 3, 3, "#d99465");
  box(x + dir * 2, y - 12, 1, 1, ink);
  box(x + dir, y - 10, 1, 1, "#f7bf83");
  box(x - 3, y - 9, 6, 1, brass);
  const pack = x - 4 * dir;
  box(pack - 1, y - 9, 3, 6, ink);
  box(pack - 1, y - 8, 3, 3, timber);
  box(pack - 1, y - 8, 3, 1, brass);
  const hand = x + dir * 4;
  line(x + dir * 2, y - 8, hand, y - 6, hood, 2);
  box(hand, y - 6, 2, 2, "#f1ae72");
  if (lantern) {
    const u = hand + dir * 2;
    box(u - 1, y - 6, 3, 5, ink);
    box(u, y - 5, 1, 3, light);
    glow(u, y - 4, 9, "#ffa63ba0");
  } else {
    line(hand, y - 6, hand + dir, y - 12, timber);
    box(hand + dir - 1, y - 13, 4, 2, "#b8e3c9");
    box(hand + dir - 2, y - 14, 3, 1, "#80b480");
  }
}

export function residents(p: Brush, scene: VillageScene, tick: number) {
  const { width: w, height: h, level, night, weather } = scene;
  const watch = commute(tick + 12, 68);
  const crossing = watch.t;
  traveller(
    p,
    w * (0.5 + 0.155 * crossing),
    h * (0.42 - 0.097 * crossing) + 3 * Math.sin(crossing * Math.PI),
    watch.dir,
    watch.stride,
    "#8cb2ba",
    "#3e586c",
    true
  );
  if (level > 0) {
    const cook = commute(tick + 47, 82);
    traveller(
      p,
      w * (0.39 + 0.22 * cook.t),
      h * (0.935 + 0.009 * cook.t) + 2 * Math.sin(cook.t * Math.PI),
      cook.dir,
      cook.stride,
      "#ce8252",
      "#803f40",
      night || weather === "rain"
    );
  }
  if (level >= 3 && h >= 210) {
    const herbalist = commute(tick + 24, 56);
    traveller(
      p,
      w * (0.49 + 0.165 * herbalist.t),
      h * 0.498 + 3 + 3 * Math.sin(herbalist.t * Math.PI),
      herbalist.dir,
      herbalist.stride,
      "#8aaf6a",
      "#275851",
      night
    );
  }
  if (level >= 2) {
    // The smith strikes, pauses and strikes twice. Sparks fall back onto the stone.
    const beat = tick % 37,
      t = beat % 9;
    const x = Math.round(w * 0.806),
      y = Math.round(h * 0.71);
    if (beat < 27 && t < 5)
      for (let i = 0; i < 4; i++) {
        const u = x + 6 + (i - 1) * t,
          v = y - 7 - t * (3 + (i % 2)) + Math.floor(0.55 * t * t);
        p.box(u, v, 1, 1, i % 2 ? light : gilt);
      }
    if (beat < 27 && t < 3) p.glow(x + 7, y - 5, 12, "#ffa44080");
  }
}
