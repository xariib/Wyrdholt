// PixelFX studies for trail-wind.py. All coordinates refer to the centre of a
// 48px square on a specific combat illustration, before the crop and light pass.
// Catalog references: water/ripples, water/bubbles, weather/rain and fire/torch.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ease, ramp } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";

const amber = ramp(["#9a4930", "#ff8c43", "#ffc465", "#ffeda7"]);
const jade = ramp(["#274655", "#488582", "#6abcd1", "#b6ffe6"]);
const frost = ramp(["#384d74", "#6c99c5", "#7ee7ea", "#d9ffff"]);
const iris = ramp(["#452748", "#956884", "#e7a5b2", "#ffdfab"]);
const cycle = (f, delay) => ((f + 16 - delay) % 16) / 16;
const wave = turns => Math.sin(turns * 2 * Math.PI);
const pulse = turns => .5 + wave(turns) * .5;

function glint(p, x, y, f, c) {
  const k = pulse(f / 16);
  p.glow(x, y, 4, c[2], .32 * k);
  p.blend(x, y, c[3], k);
  if (k > .72) for (const d of [-1, 1]) {
    p.blend(x, y + d, c[3], 2 * (k - .72));
    p.blend(x + d, y, c[3], k - .65);
  }
}

function reflection(p, x, y, f, c, max, brightness) {
  for (let j = 0; j < max; j++) {
    const turn = f / 16 + j * .39;
    const width = Math.round(1 + pulse(turn) * (1 + j / 2));
    const offset = Math.round(wave(turn - .11) * (1 + j / 3));
    for (let i = -width; i <= width; i++) {
      p.blend(x + offset + i, y + j * 2, c[Math.abs(i) < width ? 3 : 2],
        brightness * (.4 + .6 * pulse(turn + .27)) * (1 - j / (max + 2)));
    }
  }
}

function cinders(p, f, x, y, wind) {
  for (const [j, dx, height] of [[0, 0, 18], [6, 3, 11], [10, -1, 15]]) {
    const u = cycle(f, j);
    const a = Math.round(x + dx + wave(.8 * u) * 2 + wind * u);
    const b = y - Math.round(ease.outQuad(u) * height);
    p.blend(a, b, amber[u < .34 ? 3 : 2], .92 * wave(.5 * u));
    p.glow(a, b, 3, amber[1], .23 * wave(.5 * u));
  }
}

const scenes = {
  greenfields(p, f) {
    // Narrow, broken path of light on the millpond under the sun.
    reflection(p, 0, -3, f, amber, 5, .76);
    for (const [x, y, delay] of [[-12, 0, 5], [9, 3, 11], [14, -2, 0]]) {
      const reach = Math.round(3 * pulse((f + delay) / 16));
      for (let i = 0; i < reach; i++) p.blend(x + i, y, amber[3], .53);
    }
  },
  darkwood(p, f) {
    // A bead gathers on the last silk thread before its weight releases it.
    const x = f < 6 ? 0 : -1;
    const y = f < 6 ? -9 + Math.floor(f / 3) : -8 + Math.round(26 * ((f - 6) / 9) ** 2);
    for (let i = 0; i < 13; i++) p.blend(0, -22 + i, jade[3], .32);
    if (f < 6) p.blend(0, -9, jade[2], .5);
    const a = Math.min(1, (f + 1) / 5, (16 - f) / 4);
    p.blend(x, y, frost[3], .94 * a);
    p.blend(x, y - 1, jade[2], .75 * a);
    if (f > 6) p.blend(x, y - 2, jade[2], .55 * a);
    p.glow(x, y, 3, jade[2], .42 * a);
    glint(p, 0, -17, f - 6, jade);
  },
  ashen(p, f) {
    // The hoist carries a shallow pot of banked coals.
    const k = .44 + .48 * pulse(f / 16) + .08 * wave(3 * f / 16);
    p.glow(0, 1, 11, amber[1], .66 * k);
    for (let x = -4; x < 5; x++) p.blend(x, 0, amber[x === -2 ? 3 : 1], .33 + k * .5);
    p.blend(1, 1, amber[2], k);
    cinders(p, f, 0, 0, -8);
  },
  wisp_fen(p, f) {
    // A lantern-wisp hovers next to the last jetty pile. Its light catches the
    // far rim of each small wave before the near one.
    const x = Math.round(wave(f / 16) * 2);
    const y = -9 + Math.round(wave(f / 16 - .1) * 2);
    p.glow(x, y, 12, jade[2], .38);
    p.glow(x, y, 5, jade[3], .58);
    p.rect(x - 1, y - 1, 3, 3, jade[2]);
    p.rect(x, y - 2, 1, 3, jade[3]);
    p.px(x - 1, y, jade[3]);
    reflection(p, x, 3, f, jade, 6, .9);
    for (const delay of [0, 9]) {
      const u = cycle(f, delay);
      const radius = 3 + 15 * ease.outQuad(u);
      for (let j = 0; j < 80; j++) {
        if (j % 17 < 3) continue;
        const dx = Math.round(wave(j / 80) * radius);
        const dy = Math.round(wave(j / 80 + .25) * radius / 5);
        p.blend(dx, 6 + dy, jade[dy < 0 ? 2 : 1], wave(.5 * u) * .56);
      }
    }
  },
  cinder_spire(p, f) {
    // A slit in the cliff opens in separate steps, with dark basalt across it.
    const k = pulse(f / 16);
    p.glow(-1, 1, 13, amber[1], .24 * k);
    for (let j = 0; j < 23; j++) {
      if (j === 8 || j === 9 || j === 17) continue;
      const x = Math.floor(j / 6) - 2;
      const y = j - 11, flow = pulse(f / 16 - j * .055);
      p.blend(x - 1, y, amber[0], flow * .8);
      p.blend(x, y, amber[1], .27 + flow * .7);
      if (flow > .82) p.blend(x + 1, y, amber[2], flow * .82);
    }
    cinders(p, f, 0, 6, 6);
  },
  frostveil_peaks(p, f) {
    // Pale threshold light crawls over the carved steps.
    const k = pulse(f / 16);
    p.glow(0, -6, 16, frost[2], .38 * k);
    for (let i = 0; i < 4; i++) {
      const a = pulse(f / 16 - i * .12);
      const w = Math.round(3 + 8 * a + i);
      for (let j = -w; j <= w; j++) p.blend(j, 6 + 4 * i, frost[3], .61 * a * (1 - Math.abs(j) / (w + 1)));
    }
    glint(p, -10, 14, f - 4, frost);
  },
  sunken_kingdom(p, f) {
    // Refraction travels up each air pocket. No light crosses the bell lip.
    for (const [delay, dx] of [[3, -6], [7, 5], [14, 2]]) {
      const u = cycle(f, delay), k = wave(.5 * u);
      const x = dx + Math.round(2 * wave(u + delay / 16));
      const y = Math.round(12 - u * 31);
      p.glow(x, y, 4, jade[2], .22 * k);
      p.blend(x, y - 1, jade[3], k);
      p.blend(x - 1, y, jade[2], k);
      p.blend(x + 1, y, jade[2], .55 * k);
      p.blend(x, y + 1, jade[1], .74 * k);
    }
    p.glow(0, -18, 5, jade[3], .32 + .18 * wave(f / 16));
  },
  hollow_realm(p, f) {
    // Moonlight fractures along lines inside the mirror.
    const k = pulse(f / 16);
    p.glow(0, -4, 16, iris[2], .28 * k);
    for (const [x, y, lag] of [[-7, 5, 1], [-2, 10, 5], [4, 5, 10], [11, -1, 13]]) {
      glint(p, x, y, f - lag, iris);
    }
    for (let j = 0; j < 13; j++) p.blend(j - 6, -8 + Math.floor(j / 2), iris[3], .32 * pulse(f / 16 - j / 12));
  },
  worldtree(p, f) {
    // The heart brightens from root to crown. The amber vein follows, one beat late.
    const k = pulse(f / 16);
    p.glow(0, 0, 18, amber[1], .4 * k);
    for (let j = -16; j <= 16; j++) {
      const width = Math.floor(4 * (1 - Math.abs(j) / 17));
      const a = pulse((f + j * .47) / 16);
      for (let x = -width; x <= width; x++) p.blend(x, j, amber[3], .69 * a);
    }
    glint(p, 0, 12, f + 2, amber);
    glint(p, 0, -9, f - 6, amber);
  },
};

const out = process.argv[2] ?? "artifacts/trail-wind/lamps";
mkdirSync(out, { recursive: true });
for (const [name, draw] of Object.entries(scenes)) {
  const meta = { size: [48, 48], origin: [24, 24], fps: 8, duration: 2, loop: true };
  const mod = { meta, draw(p, t) { draw(p, Math.round(t * 8) % 16); } };
  const margin = 8;
  const sheet = renderFrames({ meta, mod }, { margin, bg: "none", actor: false });
  assert.equal(sheet.n, 16);
  const rgba = Buffer.alloc(768 * 48 * 4);
  for (const [f, { clear }] of sheet.frames.entries()) {
    assert(clear.some((value, i) => i % 4 === 3 && value), name + " empty frame " + f);
    for (let i = 0; i < clear.length; i += 4) {
      if (!clear[i + 3]) continue;
      const x = (i / 4) % sheet.w - margin, y = Math.floor(i / 4 / sheet.w) - margin;
      assert(x > 0 && x < 47 && y > 0 && y < 47, name + " clipped at " + [f, x, y]);
      rgba.set(clear.subarray(i, i + 4), (y * 768 + f * 48 + x) * 4);
    }
  }
  writeFileSync(join(out, name + ".png"), encodePNG(768, 48, rgba));
}
