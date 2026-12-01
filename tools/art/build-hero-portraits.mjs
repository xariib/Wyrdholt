// Package the same bare idle strips used in combat for the first paint of the class picker.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const directory = resolve('apps/mobile/public/art/refined-pixel/portraits');
const web = await createServer({ root: resolve('apps/mobile'), logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
await web.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + web.httpServer.address().port + '/brand/A3_native.png');
  const files = await page.evaluate(async () => {
    const { HERO_CLASSES, bareAppearance } = await import('/src/art/gearSkins.ts');
    const { portraitAtlas } = await import('/src/art/gearArt.ts');
    const { actorPack } = await import('/src/art/darkwood.ts');
    const { loadRefinedHero } = await import('/src/art/refinedPixelArt.ts');
    const files = [];
    for (const name of HERO_CLASSES) {
      await loadRefinedHero(name);
      const strip = portraitAtlas(name, bareAppearance(name));
      const still = document.createElement('canvas');
      still.width = strip.width / actorPack[name].animations.idle.ms.length;
      still.height = strip.height;
      still.getContext('2d').drawImage(strip, 0, 0);
      for (const [file, image] of [[name, still], [name + '-idle', strip]]) {
        files.push({ name: file + '.png', png: image.toDataURL('image/png').split(',')[1] });
      }
    }
    return files;
  });
  mkdirSync(directory, { recursive: true });
  for (const file of files) writeFileSync(resolve(directory, file.name), Buffer.from(file.png, 'base64'));
  console.log('Packaged ' + files.length + ' class portrait stills and idle strips.');
} finally { await browser?.close(); await web.close(); }
