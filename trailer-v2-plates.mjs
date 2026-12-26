import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const out = resolve('../plates-v2');
const publicRoot = resolve('apps/mobile/public');
const art = resolve(publicRoot, 'art');
const builtAssets = resolve('apps/mobile/dist/assets');
const fontPath = (await readdir(builtAssets)).find(name => /^cinzel-latin-700.*\.woff2$/.test(name));
const data = async (path, type = 'image/png') => `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const font = await data(resolve(builtAssets, fontPath), 'font/woff2');
const logo = await data(resolve(publicRoot, 'brand/A3_3x.png'));

const edit = [
  { id: 'teaser', length: 3.6, accent: '#f4b280', frames: 'teaser', start: 5, crop: [0, 94, 480, 270],
    eyebrow: 'GAMEPLAY TRAILER', logo: true, style: 'opening' },
  { id: 'classes', length: 4.8, accent: '#e8c07f', art: 'scenery/greenfields',
    eyebrow: 'CREATE YOUR CHARACTER', title: 'Choose your<br>two classes', line: 'Warrior · Monk · Mage · Ranger', detail: 'Start with an active class and an alternate.',
    media: [{ source: 'start', start: '0.65', crop: [10, 10, 460, 766], box: [1118, 84, 548, 912] }] },
  { id: 'field', length: 4.8, accent: '#ffce88', frames: 'field', start: 29, crop: [0, 104, 480, 270],
    eyebrow: 'GREENFIELDS · LEVEL 1', title: 'Fight bare-handed', line: 'Combat runs automatically.' },
  { id: 'gear', length: 4.8, accent: '#ffc987', art: 'interiors/armory',
    eyebrow: 'LOOT & EQUIPMENT', title: 'Find your<br>first blade', line: 'Equip what you earn. Change how you fight.',
    media: [
      { source: 'gear-compare.png', crop: [0, 216, 480, 684], box: [827, 169, 442, 630] },
      { source: 'gear-equipped.png', crop: [16, 217, 448, 394], box: [1318, 260, 468, 412], appear: 1.65 },
    ] },
  { id: 'skills', length: 4.2, accent: '#d9c3f6', art: 'interiors/archive',
    eyebrow: 'SKILLS & STATS', title: 'Make the<br>build yours', line: 'Choose a combat path and train your stats.',
    media: [{ source: 'gear', start: '17.35', crop: [0, 34, 480, 854], box: [1116, 74, 524, 932] }] },
  { id: 'wood', length: 5.4, accent: '#e0edb8', frames: 'wood', start: 30, crop: [4, 190, 448, 252],
    eyebrow: 'DARKWOOD · RARE ENCOUNTER', title: 'Hunt the Shuttlewidow', line: 'Beat the clock to win exclusive gear.' },
  { id: 'king', length: 6.0, accent: '#ffc398', frames: 'king', start: 11, crop: [0, 93, 480, 270],
    eyebrow: 'ASHEN MOUNTAINS · TIER 1', title: 'Face the Ashen King' },
  { id: 'crown', length: 2.4, accent: '#ffe0a2', art: 'scenery/ashen',
    eyebrow: 'TIER 1 CLEARED', title: 'Earn the<br>Ashen Crown', line: 'A permanent Attack bonus for both classes.',
    media: [{ source: 'crown-unlocked.png', crop: [13, 648, 454, 115], box: [987, 439, 795, 201] }] },
  { id: 'outro', length: 3.6, accent: '#f5cb92', art: 'scenery/greenfields', style: 'outro',
    eyebrow: 'A PIXEL-ART IDLE RPG', title: 'Begin in Greenfields', line: 'Play on Android', logo: true },
];

function html(scene, world, layer) {
  const { id, accent, style = scene.frames ? 'combat' : 'feature' } = scene;
  const background = layer === 'bg';
  return `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Cinzel; src: url('${font}'); font-weight: 700; }
    * { box-sizing:border-box; }
    body { margin:0; color:#f9eedb; }
    .stage { position:relative; width:1920px; height:1080px; overflow:hidden; --accent:${accent}; }
    .world, .shade { position:absolute; inset:0; }
    .world { background:url('${world || ''}') 55% 61% / cover no-repeat; image-rendering:pixelated; }
    .feature .shade { background:linear-gradient(90deg,#080e14ef 2%,#0d151acb 36%,#09111a59 72%,#09111a87),linear-gradient(0deg,#070e1577,transparent 65%); }
    .outro .shade { background:radial-gradient(ellipse at 50% 49%, #091419de, #14221f80 52%,transparent 90%), linear-gradient(0deg,#08131bbf,transparent 45%,transparent 73%,#0b151857); }
    .combat .shade { bottom:auto; height:530px; background:radial-gradient(ellipse at left top,#090e15e0 2%,#12191ea1 34%,#131e2418 68%,transparent 82%); }
    .opening .shade { bottom:auto; height:460px; background:radial-gradient(ellipse at left top,#0a1219dc 3%,#121b208e 30%,transparent 75%); }
    .copy { position:absolute; }
    .feature .copy { left:105px; top:50%; transform:translateY(-50%); width:725px; }
    .feature.classes .copy, .feature.skills .copy { left:150px; width:870px; }
    .eyebrow { margin:0 0 25px; padding-left:21px; position:relative; color:var(--accent); font:700 22px/1 'Segoe UI',sans-serif; letter-spacing:.15em; }
    .eyebrow:before { content:''; position:absolute; width:7px; height:7px; background:var(--accent); top:7px; left:1px; transform:rotate(45deg); box-shadow:0 0 14px #f0c58f66; }
    h1 { margin:0; font:700 85px/1.03 Cinzel, Georgia, serif; color:#fbefd8; text-shadow:0 2px 6px #0e131e91, 0 6px 26px #0b1118a8; letter-spacing:-.043em; }
    .classes h1, .skills h1 { font-size:95px; }
    .line, .detail { max-width:540px; margin:21px 0 0; color:#f5eedb; font:400 33px/1.3 'Segoe UI', sans-serif; text-shadow:0 2px 8px #111622; }
    .detail { color:#bfcfc4; font-size:25px; margin:16px 0 0; }
    .feature .line { padding-top:21px; background:linear-gradient(90deg,var(--accent),#bb99634f) left top/94px 1px no-repeat; }
    .combat .copy { top:84px; left:97px; width:1550px; }
    .combat h1 { font-size:73px; }
    .combat .eyebrow { margin-bottom:16px; }
    .combat .line { margin-top:12px; color:#fff1d9; font-size:29px; max-width:650px; }
    .opening .copy { top:73px; left:89px; }
    .opening .brand { display:block; image-rendering:pixelated; width:492px; margin:0 0 22px -8px; }
    .opening .eyebrow { font-size:19px; margin-left:6px; }
    .outro .copy { top:46%; left:260px; width:1400px; transform:translateY(-50%); text-align:center; }
    .outro .brand { display:block; width:691px; margin:0 auto 34px; image-rendering:pixelated; filter: drop-shadow(0px 14px 20px #111827b8); }
    .outro .eyebrow { color:#ffe4b9; padding:0; margin-bottom:27px; }
    .outro .eyebrow:before { display:none; }
    .outro h1 { font-size:63px; }
    .outro .line { display:inline-block; padding:9px 28px 11px; margin:25px auto 0; border:1px solid #e8c58a87; background:#0b131bc9; font-size:29px; }
    .frame { position:absolute; border:1px solid #f1d8a586; box-shadow:0 17px 58px 12px #070d166a; }
    .plate-edge { position:absolute; inset:37px; border:1px solid #e1c08835; }
    .crown .copy { width:850px; }
    .crown .frame { outline:8px solid #14202499; box-shadow:0 0 85px 15px #e4a95728,0 12px 50px #100f17cf; }
    .callout { position:absolute; top:399px; left:993px; color:#ffd89f; font:600 19px/1 'Segoe UI',sans-serif; letter-spacing:.14em; }
  </style><main class="stage ${style} ${id}">
    ${background ? '<div class="world"></div>' : ''}
    ${background && scene.style !== 'outro' ? '' : '<div class="shade"></div>'}
    ${!background && !scene.frames ? '<div class="plate-edge"></div>' : ''}
    ${!background ? (scene.media || []).filter(slot => !slot.appear).map(slot => `<div class="frame" style="left:${slot.box[0] - 2}px;top:${slot.box[1] - 2}px;width:${slot.box[2] + 4}px;height:${slot.box[3] + 4}px"></div>`).join('') : ''}
    ${background ? '' : `<div class="copy">
      ${scene.logo ? `<img class="brand" src="${logo}">` : ''}
      <p class="eyebrow">${scene.eyebrow}</p>
      ${scene.title ? `<h1>${scene.title}</h1>` : ''}
      ${scene.line ? `<p class="line">${scene.line}</p>` : ''}
      ${scene.detail ? `<p class="detail">${scene.detail}</p>` : ''}
    </div>`}
  </main>`;
}

await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'edit.json'), JSON.stringify(edit, null, 2));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const scene of edit) {
    if (scene.art) {
      const world = await data(resolve(art, `${scene.art}.png`));
      await page.setContent(html(scene, world, 'bg'));
      await page.screenshot({ path: resolve(out, `${scene.id}-bg.png`), omitBackground: true });
    }
    await page.setContent(html(scene, null, 'overlay'));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve(out, `${scene.id}-overlay.png`), omitBackground: true });
  }
} finally { await browser.close(); }
