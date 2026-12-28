import { brass, brick, brush, gilt, ink, light, places, scatter, timber, type Brush, type VillageScene } from "./ink";
import { twilight } from "../twilight";
import { foreground, paintForest } from "./forest";
import { residents } from "./residents";
import { paintPlace } from "./houses";

function lamp(p: Brush, x: number, y: number, spirit = false) {
  const { box, glow } = p;
  box(x, y, 2, 8, timber);
  box(x - 2, y - 4, 6, 6, ink);
  box(x - 1, y - 3, 4, 4, spirit ? "#43cae8" : "#fc8f36");
  box(x, y - 3, 2, 3, light);
  box(x - 1, y - 5, 4, 1, brass);
  glow(x, y - 2, 13, spirit ? "#5fd7ecb0" : "#ff9d4375");
}

function fire(p: Brush, x: number, y: number, tick: number) {
  const { box, glow } = p;
  for (let i = -3; i <= 3; i++) {
    const h = 3 + (17 + i * 7 + tick) % 4 + (3 - Math.abs(i));
    box(x + i, y - h + 1, 1, h, "#e14526");
    box(x + i, y - h + 3, 1, h - 2, "#ffaa30");
    if (Math.abs(i) < 2) box(x + i, y - 3, 1, 4, "#fff398");
  }
  for (let i = 0; i < 3; i++) {
    const d = (tick + i * 5) % 13;
    if (d < 10) box(x + Math.round(3 * Math.sin(d + i)), y - 6 - d, 1, 1, gilt);
  }
  glow(x, y - 2, 14 + (tick % 3), "#ff7d3378");
}

function cookpit(p: Brush, x: number, y: number) {
  const { oval, box, line } = p;
  oval(x, y + 1, 11, 3, "#543732");
  for (let i = 0; i < 11; i++) {
    const u = x + Math.round(8 * Math.cos(i * .571)), v = y + Math.round(3 * Math.sin(i * .571));
    oval(u, v, 2, 1, "#594753");
    box(u - 1, v - 1, 2, 1, "#b59978");
  }
  for (const s of [-1, 1]) {
    line(x + s * 4, y - 4, x - s * 4, y + 1, ink, 2);
    line(x + s * 5, y - 4, x - s * 5, y, brick);
  }
}

/** Cache the complete landscape on resize, time-of-day or chapter changes.
 * Fire, falls and weather share one low-frequency pass over the plate. */
export function villagePlate(scene: VillageScene) {
  const { width: w, height: h, night, weather, level, clan } = scene;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const p = brush(canvas.getContext("2d", { alpha: false })!);
  paintForest(p, scene);
  const x = Math.round(w / 2), foot = Math.round(h * .30), y = Math.round(h * .78);
  const bridgeX = Math.round(w * .425), bridgeY = Math.round(h * .369);
  const locations = places.map(([id,,, u, v]) => ({ id, x: Math.round(u * w), y: Math.round(v * h) }));
  for (const site of locations) paintPlace(p, site.id, site.x, site.y, level, h > 235 && w > 172);
  cookpit(p, x, y);
  foreground(p, scene);
  twilight(canvas, "village", h);
  if (weather === "rain") p.box(0, 0, w, h, "#34365540");
  if (night) p.box(0, 0, w, h, "#110e2a56");
  for (const site of locations) {
    if (site.id === "clan" && !clan) continue;
    if (site.id === "clan" || site.id === "tavern") {
      for (const dx of [-13, 1, 10]) {
        p.box(site.x + dx - 1, site.y - 7, 2, 2, "#ffe09d");
        p.glow(site.x + dx, site.y - 6, 9, "#ff9c3170");
      }
    }
    if (site.id === "alchemy") p.glow(site.x - 4, site.y - 6, 10, "#6effa86b");
    if (night) {
      const x = site.x + (site.x > w / 2 ? -17 : 17);
      p.glow(site.x, site.y - 5, 23, "#ff934522");
      if (site.id !== "smith" && site.id !== "tavern") lamp(p, x, site.y - 6);
    }
  }
  lamp(p, x - 23, Math.round(h * .54));
  lamp(p, x + 15, Math.round(h * .84));
  if (level >= 4) {
    lamp(p, bridgeX - 7, bridgeY - 5, true);
    lamp(p, bridgeX + 6, bridgeY + 6, true);
  }
  if (level >= 5) {
    lamp(p, x - 12, Math.round(h * .155));
    p.glow(x, Math.round(h * .147), 16, "#68ffe74f");
  }
  const smith = locations.find(site => site.id === "smith")!;
  const tavern = locations.find(site => site.id === "tavern")!;
  const mouth = Math.round(h * .175);
  const rand = scatter(891);
  const dust = Array.from({ length: weather === "rain" ? 64 : 14 }, () => ({
    x: rand(w), y: rand(h), phase: rand(20),
  }));
  function draw(target: Brush, tick: number) {
    const { ctx, box, oval, line } = target;
    ctx.drawImage(canvas, 0, 0);
    residents(target, scene, tick);
    fire(target, x, y, tick);
    if (level > 0) fire(target, smith.x + 7, smith.y - 3, tick + 3);
    for (let n = 0; n < 8; n++) {
      const t = (tick + n * 3) % 25;
      const chimney = level > 0 && n % 2 ? smith : tavern;
      oval(chimney.x + 9 + Math.round(t / 4 + Math.sin(t / 3)), chimney.y - 28 - t,
        1 + Math.floor(t / 8), 1, t < 10 ? "#fbdebc6c" : "#ecdcc03b");
    }
    for (let i = 0; i < 8; i++) {
      const u = x + (i * 3 % 12) - 6, v = mouth + (tick * 2 + i * 9) % (foot - mouth);
      box(u, v, 1, Math.min(4, foot - v), "#adf3e5a0");
      box(x + ((tick + i * 7) % 19) - 10, foot + 1 + (i * 3 % 5), 3, 1, "#ecfff8a0");
    }
    if (level >= 5) {
      const gateY = Math.round(h * .175);
      if (level >= 8) {
        const u=x-17,v=gateY+10;
        target.glow(u,v-8,13,"#ffab578c");
        oval(u,v+6,10,3,"#1d2131");
        oval(u,v+5,8,2,"#5b6356");
        line(u-6,v+5,u+2,v+4,"#9f855e");
        line(u,v+3,u,v-10,"#673839",3);
        line(u,v+2,u,v-9,"#f2ad50");
        for (const d of [-1,1]) {
          line(u,v-2,u+d*5,v-8,"#f5c070");
          oval(u+d*5,v-9,3,2,"#e88d46");
          oval(u+d*6,v-10,2,1,"#fff495");
          oval(u+d*2,v-13,2,3,"#f4b24f");
          if (level >= 9) {
            line(u,v-8,u+d*7,v-15,"#ffcd68",2);
            for (const [a,b] of [[8,13],[5,17],[2,19],[10,10]] as const) {
              oval(u+d*a,v-b,4,3,"#a33234");
              oval(u+d*a,v-b-1,3,2,"#f57635");
              oval(u+d*a-1,v-b-2,2,1,"#fff692");
            }
          }
        }
        oval(u,v-14,2,2,"#fff2a1");
      }
      if (level >= 7) {
        const u = x+13, v = gateY+8;
        line(u-4,v-8,u,v-8,"#e3ac6f");
        line(u,v-8,u,v,"#e3ac6f");
        target.glow(u,v,14,"#52ffed98");
        oval(u,v,5,5,"#33233e");
        oval(u,v,4,4,"#be7760");
        oval(u,v,3,3,"#6ee9cd");
        oval(u-1,v-1,2,2,"#fff8d8");
      }
      if (level >= 6) {
        const cy = gateY - 15;
        const ray = 5 + (tick % 12 < 3 ? 2 : 0);
        target.glow(x, cy, 13, "#80d9ff82");
        line(x - ray, cy, x + ray, cy, "#8ad7ed");
        line(x, cy - ray, x, cy + ray, "#8ad7ed");
        for (const dx of [-1, 1]) line(x - dx * 3, cy - 3, x + dx * 3, cy + 3, "#a9f6ff");
        oval(x, cy, 2, 2, "#f6ffff");
      }
      for (let j = 0; j < 5; j++) box(x - 5 + j * 2, gateY - (tick + j * 7) % 11, 1, 1, "#c8fff3");
    }
    for (const d of dust) {
      if (weather === "rain") {
        const u = (w + d.x - tick * 2 % w) % w, v = (d.y + tick * 7) % h;
        line(u, v, u - 1, v + 3, "#beebef60");
      } else if (night) {
        const t = tick / 5 + d.phase;
        if (Math.sin(t) > -.2) box(d.x + 5 * Math.sin(t), d.y + 3 * Math.cos(t), 1, 1, "#fff4a8");
      } else if (weather === "leaves") {
        const u = (d.x + tick + Math.round(Math.sin(tick / 4 + d.phase) * 4)) % w;
        box(u, (d.y + tick) % h, 1 + (d.phase + tick) % 2, 1, d.phase % 2 ? "#ed924bf0" : "#f7e08dbf");
      }
    }
  }
  return draw;
}
