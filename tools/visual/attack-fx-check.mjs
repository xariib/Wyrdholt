// node --import tsx tools/visual/attack-fx-check.mjs [qa-dist] [--baseline] [--frames]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import { bareAppearance, gearSkin, GEAR_SLOTS } from '../../apps/mobile/src/art/gearSkins.ts';

const args = process.argv.slice(2);
const baseline = args.includes('--baseline');
const out = resolve('artifacts/pixel-impact', baseline ? 'fx-before' : 'fx-after');
mkdirSync(out, { recursive: true });
const looks = ['warrior', 'monk', 'mage', 'ranger'].map(classId => {
  const slots = {};
  for (const slot of GEAR_SLOTS) {
    const item = CONTENT.items.find(i => i.classId === classId && i.slot === slot && i.rarity === 'common');
    slots[slot] = gearSkin(item, classId);
  }
  return { classId, key: classId + ':common', slots };
});
looks.push(bareAppearance('warrior'));

const web = await preview({
  root: resolve('apps/mobile'), configFile: false,
  build: { outDir: resolve(args.find(arg => !arg.startsWith('--')) ?? 'apps/mobile/dist') },
  preview: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, timezoneId: 'UTC' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Keep the stage's weather and light identical across both builds.
  await page.clock.setFixedTime(Date.UTC(2026, 11, 2, 12));
  await page.addInitScript(() => Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' }));
  await page.goto('http://127.0.0.1:' + web.httpServer.address().port);
  await page.getByLabel('Character name', { exact: true }).fill('Sparring');
  await page.getByRole('button', { name: 'Begin in Greenfields' }).click();
  await page.waitForFunction(() => window.__emberRenderer);
  await page.evaluate(() => { window.__emberRenderer.onFrame = () => {}; });

  const modes = ['normal', 'critical', 'quiet'];
  if (args.includes('--frames')) modes.push('animation');
  for (const mode of modes) {
    await page.emulateMedia({ reducedMotion: mode === 'quiet' ? 'reduce' : 'no-preference' });
    const png = await page.evaluate(async ({ looks, mode, baseline }) => {
      const r = window.__emberRenderer;
      const quiet = mode === 'quiet', movie = mode === 'animation';
      const sheet = document.createElement('canvas');
      const width = 256, height = 172;
      const columns = movie ? Array.from({ length: 42 }, (_, i) => i * 50 - 900) :
        ['Wind-up', 'Approach / flight', 40, 105, 180, 270];
      sheet.width = columns.length * width;
      sheet.height = looks.length * height + (movie ? 0 : 24);
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#171820';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.fillStyle = '#ffefd4';
      ctx.font = 'bold 13px system-ui';
      if (!movie) columns.forEach((v, i) => ctx.fillText(typeof v === 'string' ? v : 'Hit +' + v + ' ms', width * i + 8, 17));

      for (const [row, look] of looks.entries()) {
        const equipped = !!look.slots.weapon;
        const scene = { hero: look.classId, enemies: [equipped ? 'spider' : 'slime'], pose: 'idle', effect: 'none', timeMs: 200 };
        r.setHeroAppearance(look);
        r.setBackground(equipped ? 'darkwood' : 'greenfields');
        r.renderPreview(scene);
        const deadline = performance.now() + 15000;
        while (!r.environment.back.children[0].children.length || [...r.sprites.pending].some(id => !r.sprites.textures.get(id)?.asset)) {
          if (performance.now() > deadline) throw new Error('Missing art for ' + look.key);
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        r.renderPreview(scene);
        const hero = r.actors.get('hero'), target = r.actors.get('preview-0');
        const shot = hero.attackName === 'mage' || hero.attackName === 'ranger';
        const samples = movie ? columns : [shot ? -465 : -165, shot ? -155 : -28, ...columns.slice(2)];
        const hit = { t: 11500, src: 'hero', tgt: target.id };
        r.events = [{ ...hit, type: 'attack' }, { ...hit, type: 'hit', via: 'basic', crit: Number(mode !== 'normal'),
          amt: 290, eff: 290, hp: 6210, dmg: hero.attackName === 'mage' ? 'magic' : 'physical' }];
        r.cursor = 0;
        r.lastPlayback = hit.t - 1100;
        // Step across HIT exactly, including its preceding millisecond. Render only sampled keys.
        const times = new Set([...samples, -1, 0, 239, 240, 339, 340, 1200]);
        const strip = { monk: 0, ranger: 2, mage: 4 }[look.classId];
        let quietShape;
        for (let t = -1100; t < 1200; t += 16) times.add(t);
        for (const t of [...times].sort((a, b) => a - b)) {
          r.play(hit.t + t, hit.t + t);
          r.animate(hit.t + t);
          const check = (ok, message) => { if (!ok) throw new Error(look.key + ' ' + mode + ' at ' + t + ' ms: ' + message); };
          check(target.hp100 === (t < 0 ? 6500 : 6210), 'HP out of sync');
          const count = r.effects.length + r.artEffects.length;
          if (t < 0) check([...r.effects, ...r.artEffects].every(e => e.owner === hero.id), 'impact before HIT');
          if (t === 0) check(count > 0, 'missing impact');
          if (t === 1200) check(count === 0, 'lingering effect');
          if (!baseline && equipped && strip !== undefined) {
            const impacts = r.artEffects.filter(e => e.tex.asset?.file === 'art/refined-pixel/vfx/hero-impacts.png');
            const crit = mode !== 'normal';
            const active = !quiet && t >= 0 && t < (crit ? 340 : 240);
            check(impacts.length === Number(active), 'mistimed or duplicate class impact');
            if (active) {
              const { node, target: victim, tex } = impacts[0];
              const [x, y] = r.actorContact(target).map(Math.round);
              check(victim === target.id && node.x === x && node.y === y, 'impact missed moving chest');
              const frame = node.texture.frame;
              check(frame.y === (strip + Number(crit)) * tex.height, 'wrong class or critical row');
              check(frame.x === Math.floor(t / (crit ? 34 : 30)) * tex.width, 'wrong frame at HIT');
              check(node.texture.source.scaleMode === 'nearest', 'filtered pixels');
            }
          }
          if (quiet && !baseline) {
            check(!hero.charge?.visible && !r.artEffects.length && (t >= 0 || !count), 'moving effect under reduced motion');
            if (count) {
              const { width, height } = r.effects[0].node.getLocalBounds();
              quietShape ??= [width, height];
              check(count === 1 && width > 0 && height > 0 && width === quietShape[0] && height === quietShape[1], 'unstable contact');
            }
          } else if (!quiet && shot && t === -155) check(count > 0, 'missing projectile');
          const col = samples.indexOf(t);
          if (col < 0) continue;
          r.app.renderer.render(r.app.stage);
          ctx.drawImage(r.app.canvas, 32, r.ground() * 2 - 140, width, height, col * width, row * height + (movie ? 0 : 24), width, height);
        }
        if (r.info().artDecodedBytes >= 32 * 1024 * 1024) throw new Error(look.key + ' exceeded texture budget');
      }
      return sheet.toDataURL().split(',')[1];
    }, { looks, mode, baseline });
    writeFileSync(resolve(out, mode + '.png'), Buffer.from(png, 'base64'));
  }
  assert.deepEqual(errors, []);
  console.log('PASS: attack timing, effect cleanup and texture budget. Sheets in ' + out);
} finally {
  await browser?.close();
  await web.close();
}
