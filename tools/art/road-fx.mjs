// PixelFX. Two hand-keyed 48px sources on the 384×416 combat landscape.
// The hanging votive echoes fire/spirit-flame and water/ripples.
// The forge vent uses fire/brazier and fire/torch as movement studies.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ease, ramp } from "../../.agents/skills/pixelfx/src/core/index.js";
import { renderFrames } from "../../.agents/skills/pixelfx/tools/lib/fxlib.mjs";
import { encodePNG } from "../../.agents/skills/pixelfx/tools/lib/png.mjs";


const arc = n => Math.sin(2 * Math.PI * n / 16);
const mint = ramp(["#269891", "#68e5c7", "#adffd7", "#fffbc2"]);
const flame = ramp(["#eb4c2b", "#ff9238", "#ffc24b", "#fff18f"]);

const scenes = {
  moonveil_marsh(p, f) {
    // Suspended pearl inside the hanging iron cage. The reflections skip every other row.
    const pulse = .68 + .27 * arc(f);
    p.glow(0, -6, 14, mint[0], pulse * .53);
    p.glow(0, -6, 7, mint[1], pulse * .92);
    for (let i = 0; i < 7; i++) {
      const w = i === 6 ? 1 : Math.round(2 * Math.sin(Math.PI * i / 7));
      for (let x = -w; x <= w; x++) p.blend(x, -10 + i, mint[Math.min(3, Math.floor(i / 2))], pulse);
      const dx = Math.round(arc(f - i) * i * .54);
      for (let x = -i; x <= i; x++) {
        p.blend(dx + x, 8 + i * 2, mint[Math.abs(x) < 3 ? 2 : 1], (.39 + .27 * arc(f - i * 2)) * (1 - i * .1));
      }
    }
    for (const phase of [0, 6, 11]) {
      const a = f + phase;
      const x = Math.round(arc(a) * 13);
      const y = Math.round(arc(a + 5) * 8) - 6;
      p.blend(x, y, mint[3], .68 + .25 * arc(a));
      p.glow(x, y, 4, mint[1], .23);
    }
  },
  ironroot_pass(p, f) {
    // Two pressure jets escaping from the ironworks. The grate stays dark.
    for (const side of [-1, 1]) {
      const h = Math.round(4 + 2 * arc(f + side * 4));
      for (let i = 0; i < h; i++) {
        const x = side * 7 + Math.round(arc(i - f) * i / 4);
        p.blend(x, -2 - i, flame[i < 2 ? 3 : 1], .85 - i * .08);
        p.blend(x + side, -2 - i, flame[0], .56 - i * .06);
      }
      for (const shift of [2, 8, 13]) {
        const t = ((f + shift + side) % 16) / 16;
        const x = side * (7 + Math.round(arc(shift + f) * 3 * t));
        const y = -2 - Math.round(ease.outQuad(t) * 17);
        p.blend(x, y, flame[2], .88 * Math.sin(Math.PI * t));
      }
      p.glow(side * 7, -3, 8, flame[1], .55 + .3 * arc(f + side * 3));
    }
    p.glow(0, 8, 15, flame[0], .32 + .15 * arc(f));
    for (let i = -2; i <= 2; i++) {
      for (let j = 0; j < 5; j++) p.blend(i * 3, 7 + j, flame[j < 3 ? 2 : 3], .43 + .26 * arc(f + i * 2));
    }
  },
};

const out = process.argv[2] ?? "artifacts/road-art/lamps";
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
