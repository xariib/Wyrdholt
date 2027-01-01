// node tools/art/greenfields-effects.mjs [--check]
// Original Greenfields impact cels painted with the bundled PixelFX toolkit.
// Reference studies: melee/sword-slash, impacts/crit-hit, nature/root-snare,
// arcane/star-fall and pickups/loot-beam. Toolkit license in .agents/skills/pixelfx/LICENSE.
// Gestures, blade tip, hit timing and reduced motion belong to the game renderer.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { band, ease, flare, ramp, sparkle, star } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";

const steel = ramp(["#252c3b", "#435574", "#7787a7", "#b9dbe9", "#efffff"]);
const brass = ramp(["#381e32", "#893d35", "#cd6838", "#ffba4a", "#ffe892", "#fff8dc"]);
const bark = ramp(["#201928", "#513231", "#97603e", "#d59649", "#ffc867"]);
const sky = ramp(["#1b183c", "#453568", "#7958c2", "#ac93ff", "#ffb48e", "#fff6df"]);
const blue = ramp(["#17182d", "#23376d", "#2168c1", "#43b6fe", "#9bedff", "#ecffff"]);

// A descending cut. The first cel meets the target socket, the second rolls past it.
// The critical throws long chips and a broken ring clear of the white flash.
// Keep the lowest streaks above the slime's footer (its chest is only 11 px up).
function blade(p, f, critical) {
  const c = critical ? brass : steel;
  const reach = critical ? 28 : 23;
  if (f < 5) {
    const tail = [-1.67, -1.55, -1.2, -.51, .06][f];
    const tip = [.14, .32, .43, .48, .5][f];
    const width = [6, 7, 5, 4, 2.5][f] * (critical ? 1.22 : 1);
    const profile = u => Math.sin(Math.PI * u ** 1.4) ** .5;
    p.arc(3 - reach, 0, reach, u => width * profile(u), tail, tip,
      (u, v) => c[v < .18 ? 0 : v < .4 ? 1 : v < .6 ? 2 : u < .25 || f > 2 ? 3 : c.length - 1]);
    if (f < 4)
      p.arc(3 - reach, 0, reach - width - 2, u => 2 * profile(u), tail + .18, tip - .14, c[f < 2 ? 3 : 2]);
    if (critical && f >= 1) {
      for (const a of [-1.05, .2, 2.1, 3.2, 4]) {
        const r = [0, 10, 13, 15, 16][f];
        p.arc(0, 0, r, 2.3 - f * .3, a, a + 1.14 - .22 * f, brass[5 - f]);
      }
    }
  }
  if (f < 4) {
    const r = [8, 10, 6, 3][f] * (critical ? 1.4 : .8);
    p.poly(star(0, 0, r * .41, r, 5, -.43), brass[1]);
    p.poly(star(0, 0, r * .33, r * .93, 5, -.43), brass[3]);
    p.poly(star(0, 0, r * .21, r * .72, 5, -.43), brass[f < 2 ? 5 : 4]);
    flare(p, 0, 0, r, 1, brass);
  }
  if (!f) return;
  const chips = [[19,-12,7], [14,3,6], [6,-19,8], [-9,-3,6], [22,-5,9], [9,-9,8], [-5,-16,7], [-13,1,6], [17,-17,10]];
  for (const [dx, dy, life] of chips.slice(0, critical ? 9 : 4)) {
    const age = f / life;
    if (age >= 1) continue;
    const u = ease.outCubic(age) * (critical ? 1.27 : 1);
    const x = Math.round(dx * u), y = Math.round(dy * u + 10 * age ** 2);
    const tail = Math.min(u, .55 * (1 - age) ** 2);
    p.line(x, y, x - dx * tail, y - dy * tail, brass[age > .5 ? 2 : 3]);
    if (age < .6) p.line(x, y - 1, x - dx * tail / 2, y - 1 - dy * tail / 2, brass[4]);
    p.px(x, y, brass[age < .6 ? 5 : 3]);
  }
  if (critical && f >= 2 && f < 7) sparkle(p, 12 + f, -9 - f, [4, 2, 1, 2, 1][f - 2], brass[5], brass[3], 0);
}

// Two hooks of living bark erupt from opposite sides, catch, then subside.
// Offset growth keeps the hero's planted foot between the roots.
function thorn(p, base, dir, h, hot) {
  if (h < 2) return;
  const x = u => base + dir * Math.round(6 * Math.sin(4 * u) * h / 29);
  for (let i = 0; i < h; i++) {
    const u = i / h, w = Math.round((1 - u) ** .62 * 5);
    const a = x(u);
    p.rect(a - w - 1, -i, w * 2 + 3, 1, bark[0]);
    p.rect(a - w, -i, w * 2 + 1, 1, bark[1]);
    p.rect(a - w, -i, w + 1, 1, bark[2]);
    p.px(a - w, -i, bark[3]);
    if (w >= 2) {
      p.px(a - 1 + Math.round(Math.sin(i * .6)), -i, hot ? brass[4] : bark[3]);
      if (i % 7 > 2) p.px(a + w - 1, -i, bark[2]);
    }
    if (i === 9 || i === 17) {
      p.tri(a, -i + 5, a + 9 * dir, -i - 5, a + (w + 1) * dir, -i + 5, bark[0]);
      p.line(a + 3 * dir, -i + 1, a + 8 * dir, -i - 4, bark[3]);
    }
  }
  const a = x(1);
  p.tri(a - 2, -h + 3, a + 3, -h + 3, a - 5 * dir, -h - 4, bark[0]);
  p.line(a, -h + 1, a - 5 * dir, -h - 4, hot ? brass[5] : bark[3]);
}

function elderRoot(p, f) {
  const lift = [20, 29, 31, 28, 26, 24, 20, 16, 10, 4, 0, 0];
  if (f < 9) p.ellipse(0, 0, 16, 2, bark[0]);
  thorn(p, -8, -1, Math.round((lift[f - 1] ?? 0) * .76), f < 5);
  thorn(p, 11, 1, lift[f], f < 5);
  if (f < 7) {
    const at = [5, 0, -4, -6, -7, -5, -2][f];
    const y = [-24, -27, -29, -26, -24, -22, -19][f];
    const elbow = [11, 10, 9, 9, 9, 10, 11][f];
    p.poly([[elbow + 4, y + 10], [elbow - 1, y + 10], [at, y + 3], [at - 5, y],
      [elbow, y + 2], [elbow + 3, y + 6]], bark[0]);
    p.tri(elbow + 1, y + 4, at - 5, y, elbow + 2, y + 9, bark[2]);
    p.line(elbow, y + 3, at - 4, y, brass[f < 5 ? 4 : 3]);
    p.line(elbow, y + 3, elbow + 3, y + 9, bark[3]);
    if (f < 4) {
      const r = [9, 10, 6, 3][f];
      p.poly(star(at, y, r * .42, r, 4, .4), brass[1]);
      p.poly(star(at, y, r * .26, r * .9, 4, .4), brass[5]);
      flare(p, at, y, r, 1, brass);
    }
  }
  for (const [dx, dy, delay] of [[-11, 17, 0], [9, 24, 1], [-17, 12, 2], [16, 15, 0], [5, 8, 3]]) {
    const t = (f - delay) / 9;
    if (t <= 0 || t >= 1) continue;
    const x = Math.round(Math.sign(dx) * 10 + dx * t), y = -Math.round(4 * t * (1 - t) * dy);
    p.rect(x - 1, y - 1, 3, 3, bark[0]);
    p.line(x - 1, y - 1, x + 1, y, bark[2]);
    p.px(x - 1, y - 1, bark[4]);
  }
}

// A brass star leads a violet, bifurcated trail. Its imprint is only a preview.
function starfall(p, f) {
  for (const [dx, delay, scale] of [[-8, 0, .66], [12, 1, .78], [0, 2, 1]]) {
    const i = f - delay;
    if (i < 0 || i > 8) continue;
    if (i < 4) {
      const y = [-43, -35, -24, -11][i], x = dx + Math.round(y * .34);
      const trail = Math.min(32, 50 + y);
      for (let j = 0; j < trail; j++) {
        const u = Math.round(x - j * .34), w = Math.floor(5 * scale * (1 - j / trail));
        p.rect(u - w, y - j, 2 * w + 1, 1, sky[1]);
        if (w > 0) p.rect(u - w + 1, y - j, 2 * w - 1, 1, sky[2]);
        if (w > 1) p.rect(u - 1, y - j, 3, 1, sky[3]);
        if (w) p.px(u, y - j, sky[j < 12 ? 5 : 3]);
        if (j > 6 && j < trail * .77) p.px(u + 6, y - j, sky[j < 12 ? 4 : 3]);
      }
      p.poly(star(x, y, 5 * scale, 9 * scale, 4, -.23), sky[1]);
      p.poly(star(x, y, 4 * scale, 8 * scale, 4, -.23), brass[3]);
      sparkle(p, x, y, Math.round(5 * scale), sky[5], brass[4], 0);
    } else {
      const k = i - 4;
      if (dx === 0) band(p, 0, 0, [10, 21, 25, 27, 28][k], .18, 2, 1, sky.slice(0, k > 2 ? 4 : 6),
        a => Math.sin(4 * a + k * .5) > -1 + k * .39);
      for (const side of [-1, 1]) {
        const x = dx + side * (4 + 3 * k);
        const y = -4 - k * 4 + side * k;
        p.line(x, y, x - side * (4 - k), y + 6 - k, sky[3]);
        sparkle(p, x, y, k < 2 ? 2 : 1, sky[5], brass[4], 0);
      }
      if (k < 3) flare(p, dx, -4, [14, 8, 4][k] * scale, 1, brass);
    }
  }
  if (f >= 6) {
    const r = [2, 7, 9, 8, 6, 3][f - 6];
    if (r >= 6) {
      for (const side of [-1, 1]) {
        p.polyline([[0, -26], [9 * side, -13], [0, 0]], sky[1]);
        p.polyline([[0, -24], [8 * side, -13], [0, -2]], sky[3]);
        p.polyline([[6 * side, -17], [12 * side, -18], [9 * side, -13]], brass[4]);
        p.px(12 * side, -18, brass[5]);
      }
    }
    p.poly(star(0, -13, r * .4, r + 1, 4), sky[1]);
    p.poly(star(0, -13, r * .3, r, 4), sky[4]);
    sparkle(p, 0, -13, Math.round(r * .5), sky[5], brass[4], 0);
  }
}

const lid = [
  "..#############..",
  ".#eggwwwwwwwggg#.",
  "#egbgrrrrrrrgbgg#",
  "#ggbgrrrrrrrgbgb#",
  "#gbbgsssssssgbbb#",
  "#################",
];
const coffer = [
  "#geegwwwgwwwgeeg#",
  "#gbrg##ggg##grbg#",
  "#gbrg##gag##grbg#",
  "#gbrgrr###rrgrbg#",
  "#gbsgsssssssgsbg#",
  "#bgggbbbbbbbgggb#",
  ".###############.",
];
const fittings = { "#": bark[0], e: brass[5], g: brass[3], b: brass[1], r: bark[2], s: bark[1], w: brass[4], a: blue[4] };

function loot(p, f) {
  const lift = [5, 10, 11, 8, 3, 0, 2, 0, 0, 0, 0, 0][f];
  const y = -lift - 12;
  p.ellipse(0, 0, 10 - lift / 3, 2, bark[0]);
  const opened = [0, 0, 0, 0, 1, 3, 5, 4, 4, 3, 2, 1][f];
  if (f > 4 && f < 10) band(p, 0, 0, 4 + (f - 4) * 4, .19, 1.6, 1, blue,
    a => Math.sin(5 * a + f * .4) > -1 + (f - 5) * .38);
  p.sprite(lid, fittings, -8, y - opened);
  p.rect(-7, y + 6 - opened, 15, opened, blue[3]);
  if (f >= 4) {
    const h = [10, 25, 37, 39, 34, 24, 11, 0][f - 4];
    for (let j = 0; j < h; j++) {
      const v = y + 5 - j;
      p.rect(-1, v, 3, 1, blue[3]);
      if (j < h - 4) p.px(0, v, blue[5]);
      if (j < h * .77) p.px(-4, v, blue[4]);
      if (j < h * .55) p.px(5, v, blue[3]);
      if (j < h * .42) p.px(-3, v, blue[3]);
      if (j > 4 && j < h * .89) p.px(3, v, blue[4]);
    }
    for (const dir of [-1, 1]) {
      const x = dir * (11 + Math.round(4 * Math.sin((f - 4) * .48)));
      const v = -10 - (f - 4) * 5 + dir * 4;
      sparkle(p, x, v, 2 + dir * Math.sin(f), blue[5], blue[3], 0);
      if (f > 5 && f < 11) p.line(x + 2 * dir, v + 6, x + 2 * dir, v + 9, blue[4]);
    }
    if (h >= 20) sparkle(p, 0, y + 10 - h, 4, blue[5], blue[3], 0);
  }
  p.sprite(coffer, fittings, -8, y + 6);
  if (f > 3 && f < 10) flare(p, 0, y + 5, [7, 13, 16, 10, 6, 3][f - 4], 1, blue);
  if (f < 4) sparkle(p, -5 + f * 3, y + 1, [1, 3, 2, 1][f], brass[5], brass[3], 0);
}

const size = 64;
const clips = {
  slash: { row: 0, frames: 8, frameMs: 30, pivotX: 32, pivotY: 32 },
  critical: { row: 1, frames: 10, frameMs: 34, pivotX: 32, pivotY: 32 },
  boss: { row: 2, frames: 12, frameMs: 40, pivotX: 32, pivotY: 54 },
  starfall: { row: 3, frames: 12, frameMs: 60, pivotX: 32, pivotY: 54 },
  loot: { row: 4, frames: 12, frameMs: 80, pivotX: 32, pivotY: 54 },
};
const paint = { slash: (p, f) => blade(p, f, false), critical: (p, f) => blade(p, f, true), boss: elderRoot, starfall, loot };
const width = size * Math.max(...Object.values(clips).map(clip => clip.frames));
const height = size * Object.keys(clips).length;
const rgba = Buffer.alloc(width * height * 4);
assert(rgba.length < 1024 ** 2, "Effect atlas exceeds 1 MiB decoded");

// PixelFX's margin disables its edge fade and lets us reject clipped frames.
for (const [name, { row, frames, frameMs, pivotX, pivotY }] of Object.entries(clips)) {
  const meta = { size: [size, size], origin: [pivotX, pivotY], fps: 1000 / frameMs, duration: frameMs * frames / 1000 };
  const mod = { meta, draw(p, t) {
    const f = Math.round(t * meta.fps);
    if (f < frames) paint[name](p, f);
  } };
  const margin = 16;
  const rendered = renderFrames({ meta, mod }, { margin, bg: "none", actor: false });
  assert.equal(rendered.n, frames + 1);
  for (const [f, { clear }] of rendered.frames.entries()) {
    let pixels = 0;
    for (let i = 0; i < clear.length; i += 4) {
      if (!clear[i + 3]) continue;
      const x = i / 4 % rendered.w - margin, y = Math.floor(i / 4 / rendered.w) - margin;
      assert.equal(clear[i + 3], 255, `${name} ${f}: translucent pixel`);
      assert(x > 0 && x < size - 1 && y > 0 && y < size - 1, `${name} ${f} clips at ${x},${y}`);
      rgba.set(clear.subarray(i, i + 4), ((row * size + y) * width + f * size + x) * 4);
      pixels++;
    }
    assert.equal(pixels > 0, f < frames, `${name} ${f}: unexpected occupancy`);
  }
}
const atlas = "apps/mobile/public/art/greenfields-reference";
const metadata = "apps/mobile/src/render/greenfieldsClips.ts";
const ts = `// Generated by node tools/art/greenfields-effects.mjs
export const greenfieldsClips = {
  size: ${size},
  clips: {
${Object.entries(clips).map(([name, clip]) => `    ${name}: { ${Object.entries(clip).map(([k, v]) => k + ": " + v).join(", ")} },`).join("\n")}
  },
} as const;
`;
const png = encodePNG(width, height, rgba);
if (process.argv.includes("--check")) {
  assert.deepEqual(readFileSync(`${atlas}/effects.png`), png);
  assert.equal(readFileSync(metadata, "utf8").replaceAll("\r\n", "\n"), ts);
} else {
  mkdirSync(atlas, {recursive: true});
  writeFileSync(`${atlas}/effects.png`, png);
  writeFileSync(metadata, ts);
}
console.log(`Greenfields effects ${width}×${height}, ${rgba.length / 1024} KiB decoded`);
