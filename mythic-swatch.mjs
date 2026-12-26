import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import { kit } from './trailer-v3-kit.mjs';

const out = resolve('../footage-v3');
await mkdir(out, { recursive: true });
const slots = ['weapon', 'head', 'chest', 'gloves', 'boots', 'ring'];
const suit = (style, sword, chest) => [sword,
  `${style}cinder_crown_warrior_mythic`, chest ?? `${style}last_light_vest_warrior_mythic`,
  `${style}hands_of_the_dawn_warrior_mythic`, `${style}ghostwalk_warrior_mythic`, `${style}oath_of_embers_warrior_mythic`];

const suits = {
  common: ['wayfarer_blade', ...slots.slice(1).map(slot => CONTENT.items.find(item => item.classId === 'warrior' && item.slot === slot && item.rarity === 'common').id)],
  king: ['cinder_spire_sweep_warrior_legendary', 'cinder_crown_warrior', 'last_light_vest_warrior', 'hands_of_the_dawn_warrior', 'ghostwalk_warrior', 'oath_of_embers_warrior'],
  blazing: suit('', 'kingsfall_mythic'),
  precision: suit('precision_', 'precision_kingsfall_mythic'),
  tempo: suit('tempo_', 'tempo_kingsfall_mythic'),
  bulwark: suit('bulwark_', 'bulwark_kingsfall_mythic'),
  spire: suit('precision_', 'cinder_spire_rend_warrior_mythic', 'bulwark_last_light_vest_warrior_mythic'),
  rift: suit('bulwark_', 'ashen_king_rend_warrior_mythic', 'hunt_rift_ironroot_warrior_mythic'),
  final: kit,
};

const browser = await chromium.launch();
const server = await createServer({ root: resolve('apps/mobile'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{ name: 'trailer-art-fixture', configureServer(s) { s.middlewares.use('/trailer-art', (_request, response) => {
    response.setHeader('content-type', 'text/html');
    response.end('<!doctype html><meta charset="utf-8"><title>Mythic wardrobe review</title>');
  }); } }] });
await server.listen();
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 864 } });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/trailer-art`);
  const result = await page.evaluate(async ({ looks, items }) => {
    const [{ gearSkin, GEAR_SLOTS }, { portraitAtlas, gearIcon }, { loadRefinedHero, REFINED_PIXEL_SCALE }, { asset }] = await Promise.all([
      import('/src/art/gearSkins.ts'), import('/src/art/gearArt.ts'), import('/src/art/refinedPixelArt.ts'), import('/src/art/manifest.ts'),
    ]);
    const classId = 'warrior';
    await loadRefinedHero(classId);
    const pose = asset(`characters/${classId}`);
    const nativeWidth = pose.width * REFINED_PIXEL_SCALE;
    const nativeHeight = pose.height * REFINED_PIXEL_SCALE;
    document.body.style.cssText = 'background:#121c25;color:#fae3c9;margin:24px;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:16px;font:18px system-ui';
    return Object.entries(looks).map(([name, ids]) => {
      const skins = Object.fromEntries(ids.map((id, index) => [GEAR_SLOTS[index], gearSkin(items.find(item => item.id === id), classId)]));
      const atlas = portraitAtlas(classId, { classId, key: name, slots: skins });
      const review = document.createElement('section');
      review.style.cssText = 'background:radial-gradient(ellipse at center,#363b45,#18222e);text-align:center;padding:10px 0;border:1px solid #6e6058';
      review.innerHTML = `<b>${name}</b>`;
      document.body.append(review);
      const frames = pose.frames.map(({ x, y }, index) => {
        const canvas = document.createElement('canvas');
        canvas.width = nativeWidth;
        canvas.height = nativeHeight;
        canvas.getContext('2d').drawImage(atlas, x * REFINED_PIXEL_SCALE, y * REFINED_PIXEL_SCALE, nativeWidth, nativeHeight, 0, 0, nativeWidth, nativeHeight);
        if (!index) {
          canvas.style.cssText = 'width:250px;height:304px;object-fit:contain;display:block;margin:auto;image-rendering:pixelated';
          review.append(canvas);
        }
        return canvas.toDataURL('image/png').split(',')[1];
      });
      const icons = GEAR_SLOTS.map(slot => gearIcon(skins[slot]).toDataURL('image/png').split(',')[1]);
      return { name, frames, icons, ids, width: nativeWidth, height: nativeHeight, duration: pose.frames.map(f => f.ms ?? 175) };
    });
  }, { looks: suits, items: CONTENT.items.filter(item => Object.values(suits).some(ids => ids.includes(item.id))) });
  await page.screenshot({ path: resolve(out, 'mythic-review.png'), fullPage: true });
  for (const look of result) {
    const dir = resolve(out, look.name);
    await mkdir(dir, { recursive: true });
    for (const [index, frame] of look.frames.entries()) await writeFile(resolve(dir, `idle-${index}.png`), Buffer.from(frame, 'base64'));
    for (const [index, icon] of look.icons.entries()) await writeFile(resolve(dir, `icon-${slots[index]}.png`), Buffer.from(icon, 'base64'));
    await writeFile(resolve(dir, 'kit.json'), JSON.stringify({ ids: look.ids, width: look.width, height: look.height, duration: look.duration, frames: look.frames.length }));
  }
} finally {
  await server.close();
  await browser.close();
}
