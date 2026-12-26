import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const out = resolve('../plates');
const publicRoot = resolve('apps/mobile/public');
const assets = resolve('apps/mobile/dist/assets');
const fontFile = (await readdir(assets)).find(name => /^cinzel-latin-700.*\.woff2$/.test(name));
const asUrl = async (path, type = 'image/png') => `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const font = await asUrl(resolve(assets, fontFile), 'font/woff2');
const logo = await asUrl(resolve(publicRoot, 'brand/A3_3x.png'));

// Slot is the final viewport rectangle and the source rectangle inside a browser recording.
const media = (file, start, x, y, w, h, crop, speed = 1) => ({ file, start, x, y, w, h, crop, speed });
const arena = (file, start, crop, { x = 840, y = 124, w = 1008, h = 806 } = {}) => media(file, start, x, y, w, h, crop);
const bossArena = [0, 174, 480, 378];

const scenes = [
  { id: 'prologue', length: 4.2, art: 'scenery/ashen', tint: 'e19464', style: 'intro',
    eyebrow: 'A PIXEL-ART IDLE RPG', title: 'From bare hands<br>to the Ashen King', logo: true,
    footage: [arena('boss', 30.4, bossArena, { x: 846, y: 121, w: 1002, h: 790 })] },
  { id: 'classes', length: 5.4, art: 'scenery/greenfields', tint: 'dec47e', style: 'phone',
    eyebrow: 'CREATE YOUR CHARACTER', title: 'Choose your<br>two classes', line: 'Warrior · Monk · Mage · Ranger',
    note: 'Pick an active class and an alternate.',
    footage: [media('start', 0.64, 1128, 80, 556, 926, [10, 10, 460, 766])] },
  { id: 'greenfields', length: 5.4, art: 'scenery/greenfields', tint: 'e4c686', style: 'arena',
    eyebrow: 'GREENFIELDS · LEVEL 1', title: 'Start with<br>bare hands', line: 'Your first fights run automatically.',
    footage: [arena('start', 10.1, [0, 204, 480, 398], { x: 840, y: 124, w: 1008, h: 836 })] },
  { id: 'gear', length: 5.4, art: 'interiors/armory', tint: 'e0ad74', style: 'gear',
    eyebrow: 'LOOT & EQUIPMENT', title: 'Gear up<br>for the road', line: 'Your first blade changes how you fight.',
    footage: [media('gear', 5.8, 816, 204, 470, 676, [0, 212, 480, 688], 0.46),
      media('gear', 9.35, 1314, 256, 506, 570, [10, 91, 460, 518], 0.70)] },
  { id: 'skills', length: 4.8, art: 'interiors/archive', tint: 'c6b5ea', style: 'phone',
    eyebrow: 'SKILLS & STATS', title: 'Shape<br>your build', line: 'Spend points on a combat path and train your stats.',
    footage: [media('gear', 17.02, 1138, 70, 526, 936, [0, 34, 480, 854])] },
  { id: 'rare', length: 5.4, art: 'scenery/darkwood', tint: 'b6cba8', style: 'reverse',
    eyebrow: 'DARKWOOD · UNIQUE ENCOUNTER', title: 'Take on<br>rare foes', line: 'Defeat Shuttlewidow before it flees to earn exclusive gear.',
    footage: [arena('rare', 8.25, [12, 255, 456, 450], { x: 72, y: 100, w: 888, h: 876 })] },
  { id: 'boss', length: 5.4, art: 'scenery/ashen', tint: 'f0a575', style: 'arena',
    eyebrow: 'ASHEN MOUNTAINS · SOLO BOSS', title: 'Face the<br>Ashen King', line: 'Clear Ashen Mountains to unlock the solo boss ladder.',
    footage: [arena('crown', 2.55, bossArena, { x: 840, y: 136, w: 1008, h: 794 })] },
  { id: 'crown', length: 2.4, art: 'scenery/ashen', tint: 'f0c881', style: 'crown',
    eyebrow: 'TIER 1 CLEARED', title: 'Ashen Crown<br>unlocked', line: 'A permanent Attack bonus for both classes.',
    footage: [media('crown', 8.25, 1040, 161, 744, 746, [12, 353, 456, 458])] },
  { id: 'outro', length: 4.2, art: 'scenery/greenfields', tint: 'e3c484', style: 'outro',
    eyebrow: 'PIXEL-ART IDLE RPG', title: 'Begin in Greenfields', logo: true, line: 'Play on Android', footage: [] },
];

await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'edit.json'), JSON.stringify(scenes, null, 2));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const scene of scenes) {
    const world = await asUrl(resolve(publicRoot, `art/${scene.art}.png`));
    const grain = [];
    for (let n = 0; n < 36; n++) {
      const x = (n * 203.51 + n ** 2 * 11.31) % 1920;
      const y = (n * 129.87 + n ** 2 * 8.64) % 1080;
      grain.push(`<i style="left:${x}px;top:${y}px;opacity:${0.12 + n % 6 * 0.05};width:${1 + (n % 3)}px;height:${1 + (n % 3)}px"></i>`);
    }
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      @font-face { font-family: Cinzel; src: url('${font}'); font-weight: 700; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #f7edd6; background: #10191c; }
      .stage { position: relative; width: 1920px; height: 1080px; overflow: hidden; --accent: #${scene.tint}; --world: url('${world}'); }
      .landscape, .shade, .dust { position: absolute; inset: 0; }
      .landscape { background: var(--world) 55% 61% / cover no-repeat; image-rendering: pixelated; }
      .shade { background: linear-gradient(90deg, #0b1518f4 0%, #0c1519ef 28%, #101a20b6 52%, #0e171c50 100%), linear-gradient(0deg,#080e12a6,transparent 36%,transparent 65%,#080e1280); }
      .intro .shade { background: linear-gradient(90deg,#12171bed 0%,#17191de9 30%,#2c2125ad 61%,#171b228c 100%),linear-gradient(0deg,#101318a8,transparent 65%); }
      .reverse .shade { background: linear-gradient(270deg,#0b1618f4 0%,#101b1bed 31%,#18201e8c 63%,#11191e45 100%),linear-gradient(0deg,#091415a6,transparent 44%); }
      .outro .landscape { background-position: 50% 63%; }
      .outro .shade { background: radial-gradient(ellipse at 50% 45%,#10201cec 0%,#121d1ed6 22%,#17222250 70%), linear-gradient(0deg,#0a1519cb,transparent 39%,transparent 65%,#0a161c44); }
      .dust i { position:absolute; background:var(--accent); box-shadow:0 0 10px 1px var(--accent); transform: rotate(45deg); }
      .border { position: absolute; inset: 38px; border: 1px solid #d5b68b36; }
      .corner { position: absolute; width: 19px; height: 19px; border-style:solid; border-color: var(--accent); opacity: .73; }
      .c1 { top: 37px; left:37px; border-width: 2px 0 0 2px; }
      .c2 { top: 37px; right:37px; border-width: 2px 2px 0 0; }
      .c3 { bottom: 37px; left:37px; border-width: 0 0 2px 2px; }
      .c4 { bottom: 37px; right:37px; border-width: 0 2px 2px 0; }
      .copy { position: absolute; left: 111px; top: 50%; width: 715px; transform:translateY(-50%); }
      .reverse .copy { left: 1041px; width: 746px; }
      .phone .copy { left: 155px; width: 790px; }
      .intro .copy { left: 112px; width: 711px; }
      .gear .copy { width: 650px; }
      .crown .copy { left: 126px; width: 840px; }
      .eyebrow { color:var(--accent); font: 700 22px/1.1 'Segoe UI', sans-serif; letter-spacing: .16em; margin:0 0 28px; }
      h1 { font: 700 82px/1.06 Cinzel, Georgia, serif; margin: 0; letter-spacing: -.037em; color:#f8ecd5; text-shadow: 0 5px 45px #060e15a6; }
      .intro h1 { font-size: 59px; line-height: 1.12; }
      .phone h1 { font-size: 95px; }
      .crown h1 { font-size: 82px; }
      .divider { display: flex; align-items:center; gap:9px; margin:30px 0 25px; width:115px; }
      .divider:before { content:''; width: 86px; height: 1px; background:linear-gradient(90deg,var(--accent),#d4af6970); }
      .divider:after { content:''; width: 7px; height: 7px; border:1px solid var(--accent); transform: rotate(45deg); }
      .line, .note { max-width: 575px; font: 400 33px/1.36 'Segoe UI', sans-serif; margin: 0; color:#e4e6d9; text-shadow:0 2px 13px #050c12; }
      .note { margin-top:14px; color:#c0cbc1; font-size:25px; }
      .frame { position:absolute; border:1px solid var(--accent); outline:1px solid #050a0d; box-shadow:0 12px 54px 7px #080c12ae, 0 0 20px #0005; background: #10181c; }
      .intro .brand { display:block; image-rendering:pixelated; width:552px; margin:0 0 40px -10px; }
      .intro .eyebrow { margin-bottom:18px; }
      .outro .copy { width: 1300px; left:310px; top:49%; text-align:center; }
      .outro .brand { width: 720px; margin: 0 auto 32px; image-rendering:pixelated; display:block; filter: drop-shadow(0 13px 22px #080c119e); }
      .outro .eyebrow { margin:0 0 30px; color:#f8d8a1; }
      .outro h1 { font-size:60px; }
      .outro .line { display:inline-block; background:#0b1a1bdc; color:#f8ddad; border:1px solid #e3c4848a; font-size:26px; letter-spacing: .065em; padding: 9px 27px 12px; margin:24px auto 0; }
      </style><main class="stage ${scene.style}">
        <div class="landscape"></div><div class="shade"></div><div class="dust">${grain.join('')}</div>
        <div class="border"></div><div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div>
        ${scene.footage.map(slot => `<div class="frame" style="left:${slot.x - 2}px;top:${slot.y - 2}px;width:${slot.w + 4}px;height:${slot.h + 4}px"></div>`).join('')}
        <div class="copy">
          ${scene.logo ? `<img class="brand" src="${logo}">` : ''}
          <div class="eyebrow">${scene.eyebrow}</div>
          <h1>${scene.title}</h1>
          ${scene.line && scene.style !== 'outro' ? '<div class="divider"></div>' : ''}
          ${scene.line ? `<p class="line">${scene.line}</p>` : ''}
          ${scene.note ? `<p class="note">${scene.note}</p>` : ''}
        </div></main>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve(out, `${scene.id}.png`), animations: 'disabled' });
  }
} finally {
  await browser.close();
}
