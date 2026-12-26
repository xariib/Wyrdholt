import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const source = resolve('../footage-v3');
const out = resolve('../plates-v3');
const motion = resolve(out, 'mythic-motion');
await mkdir(motion, { recursive: true });
const assets = resolve('apps/mobile/dist/assets');
const fontName = (await readdir(assets)).find(name => /^cinzel-latin-700.*\.woff2$/.test(name));
const data = async (path, type = 'image/png') => `data:${type};base64,${(await readFile(path)).toString('base64')}`;

const font = await data(resolve(assets, fontName), 'font/woff2');
const background = await data(resolve('apps/mobile/public/art/scenery/cinder_spire.png'));
const proof = await data(resolve(source, 'mythic-loadout.png'));
const loadout = JSON.parse(await readFile(resolve(source, 'final/kit.json')));
const poses = await Promise.all(Array.from({ length: loadout.frames }, (_, index) => data(resolve(source, `final/idle-${index}.png`))));
const stylesheet = `
  @font-face { font-family: Cinzel; src: url('${font}'); font-weight:700; }
  * { box-sizing:border-box; }
  body { margin:0; color:#f9eedb; }
  main { position:relative; width:1920px; height:1080px; overflow:hidden; }
  .land { background:url('${background}') 58% 64% / cover no-repeat; image-rendering:pixelated; }
  .shade { position:absolute; inset:0; background:linear-gradient(90deg,#0d101bf7 0%,#101324d8 39%,#1d162658 68%,#130e2299),linear-gradient(0deg,#090b1bd9 3%,transparent 34%,transparent 65%,#0d0e1988); }
  .hairline { position:absolute; inset:39px; border:1px solid #d487b448; }
  .copy { position:absolute; left:107px; top:122px; width:860px; }
  .eyebrow { color:#ff95c6; margin:0 0 24px; font:700 22px/1 'Segoe UI', sans-serif; letter-spacing:.19em; }
  .eyebrow:before { content:''; display:inline-block; width:8px; height:8px; margin:0 16px 3px 1px; background:#ff8fc1; transform:rotate(45deg); box-shadow:0 0 17px #e353b3ad; }
  h1 { margin:0; color:#ffefd8; font:700 91px/.99 Cinzel, Georgia, serif; text-shadow:0 4px 27px #0f0b20; letter-spacing:-.043em; }
  .line { color:#f5e1e9; margin:22px 0 0; font:400 29px/1.26 'Segoe UI',sans-serif; }
  .trim { position:absolute; left:107px; top:479px; width:638px; height:452px; overflow:hidden; outline:1px solid #df84b87f; box-shadow:0 13px 53px #0a0a17bb; }
  .trim img { position:absolute; left:-27px; top:-711px; width:690px; max-width:none; }
  .spire .shade { bottom:auto; height:520px; background:radial-gradient(ellipse at left top,#0a0f1dce 8%,#121123aa 40%,#1e16304a 64%,transparent 82%); }
  .spire .copy { top:84px; left:97px; width:1500px; }
  .spire .eyebrow { color:#ffb6a7; margin-bottom:15px; }
  .spire .eyebrow:before { background:#ffad98; }
  .spire h1 { font-size:72px; }
`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const plate = async (filename, markup) => {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${stylesheet}</style>${markup}`);
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images, image => image.decode())); });
    await page.screenshot({ path: resolve(out, filename), omitBackground: true });
  };
  await plate('mythic-bg.png', '<main class="land"></main>');
  await plate('mythic-overlay.png', `<main><div class="shade"></div><div class="hairline"></div><div class="copy">
    <p class="eyebrow">LEVEL 40 · WARRIOR</p><h1>Full Mythic<br>gear</h1><p class="line">All six slots equipped.</p>
    </div><div class="trim"><img src="${proof}" alt="The equipped Mythic weapon, helm, armor, gloves, boots and ring"></div></main>`);
  await plate('spire-overlay.png', `<main class="spire"><div class="shade"></div><div class="copy">
    <p class="eyebrow">CINDER SPIRE · STAGE 20</p><h1>Face the Caldera Drake</h1>
    </div></main>`);

  await page.evaluate(async sources => {
    const images = await Promise.all(sources.map(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    }));
    const canvas = document.createElement('canvas');
    canvas.width = 968;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    const particles = Array.from({ length: 44 }, (_, index) => ({
      x: (53.73 * index ** 2 + 117.27 * index) % 941,
      y: (91.23 * index + 34.7 * index ** 2) % 830,
      size: 2 + index % 4, velocity: 37 + index % 9 * 6,
      shift: index % 5 * 9, phase: index * 1.65,
    }));

    window.spotlightFrame = t => {
      const ease = 1 - Math.pow(1 - Math.min(1, t / 0.68), 3);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const halo = ctx.createRadialGradient(485, 510, 45, 490, 530, 538);
      const pulse = 0.65 + 0.35 * Math.sin(t * 1.9);
      halo.addColorStop(0, `rgba(208,107,133,${0.27 + 0.09 * pulse})`);
      halo.addColorStop(0.44, 'rgba(144,70,133,0.22)');
      halo.addColorStop(1, 'rgba(94,53,113,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const ground = ctx.createRadialGradient(480, 938, 16, 480, 938, 380);
      ground.addColorStop(0, '#140b25cb');
      ground.addColorStop(0.50, '#24102b79');
      ground.addColorStop(1, '#28163100');
      ctx.save();
      ctx.translate(0, 938);
      ctx.scale(1, .24);
      ctx.translate(0, -938);
      ctx.fillStyle = ground;
      ctx.fillRect(0, 532, canvas.width, 860);
      ctx.restore();

      const pattern = [0, 1, 2, 3, 2, 1];
      const image = images[pattern[Math.floor(t / 0.18) % pattern.length]];
      const scale = 7.05 + ease * 0.44 + 0.08 * Math.sin(t * 1.3);
      const x = Math.round(472 - 68 * scale);
      const y = Math.round(948 - 119 * scale + (1 - ease) * 28);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.min(1, 0.17 + ease);
      ctx.drawImage(image, x, y, Math.round(image.width * scale), Math.round(image.height * scale));
      ctx.globalAlpha = 1;

      for (const [index, ember] of particles.entries()) {
        const x = Math.round(ember.x + Math.sin(t * 0.9 + ember.phase) * (18 + ember.shift));
        const y = Math.round(1000 - ((ember.y + ember.velocity * t) % 875));
        const edge = Math.min(1, Math.max(0, x) / 152, (968 - Math.min(968, x)) / 112);
        const flicker = 0.52 + 0.42 * Math.sin(t * (2 + index % 6) + ember.phase);
        const strength = edge * flicker * Math.sin((1000 - y) / 875 * Math.PI) * ease * 0.7;
        ctx.fillStyle = `rgba(${index % 4 === 0 ? '251,160,210' : '255,174,121'},${strength})`;
        ctx.fillRect(x, y, ember.size, ember.size);
        ctx.fillStyle = `rgba(255,215,166,${strength * 0.22})`;
        ctx.fillRect(x - 2, y - 2, ember.size + 4, ember.size + 4);
      }
      return canvas.toDataURL('image/png').split(',')[1];
    };
  }, poses);

  const count = 252;
  for (let frame = 0; frame < count; frame += 4) {
    const images = await page.evaluate(({ frame, count }) => Array.from({ length: Math.min(4, count - frame) }, (_, index) => window.spotlightFrame((frame + index) / 60)), { frame, count });
    await Promise.all(images.map((png, index) => writeFile(resolve(motion, `${String(frame + index + 1).padStart(5, '0')}.png`), Buffer.from(png, 'base64'))));
  }
  console.log('Rendered plates and 252 frames for the Mythic spotlight.');
} finally {
  await browser.close();
}
