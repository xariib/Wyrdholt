import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CONTENT } from '@emberbound/game-content';
const server = await createServer({ root: resolve('apps/mobile'), logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
  const data = await page.evaluate(async items => {
    const { gearAtlas, gearIcon } = await import('/src/art/gearArt.ts');
    const { bareAppearance, gearSkin, GEAR_SLOTS } = await import('/src/art/gearSkins.ts');
    const { asset } = await import('/src/art/manifest.ts');
    const result = {};
    for (const cls of ['monk', 'warrior', 'mage', 'ranger']) {
      result[cls] = [];
      for (let mix = 0; mix < 8; mix++) {
        const look = bareAppearance(cls), gear = [];
        for (const [offset, slot] of GEAR_SLOTS.entries()) {
          const choices = items.filter(i => i.classId === cls && i.slot === slot);
          const item = choices[(mix + offset * 2) % choices.length];
          const skin = gearSkin(item, cls); look.slots[slot] = skin;
          gear.push({ slot, name: item.name, image: gearIcon(skin).toDataURL() });
        }
        const images = ['idle', 'attack'].map(pose => {
          const a = asset(`characters/${cls}${pose === 'idle' ? '' : '/attack'}`);
          const atlas = gearAtlas(a, look), f = a.frames[pose === 'idle' ? 0 : 1];
          const canvas = document.createElement('canvas'); canvas.width = 72; canvas.height = 64;
          const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
          ctx.drawImage(atlas, f.x, f.y, a.width, a.height, 36 - a.anchor.x, 60 - a.anchor.y, a.width, a.height);
          return canvas.toDataURL();
        });
        result[cls].push({ gear, images });
      }
    }
    return result;
  }, CONTENT.items);
  writeFileSync('artifacts/pixel-preview-data.json', JSON.stringify(data));
  console.log('Exported 32 mixed outfits, standing and attacking, using the actual game artwork.');
} finally { await browser?.close(); await server.close(); }
