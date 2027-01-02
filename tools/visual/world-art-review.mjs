// node --import tsx tools/visual/world-art-review.mjs <review-directory> [dist-directory] [--baseline] [--brood]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import { regionalEnemyId } from '../../apps/mobile/src/art/regionalArt.ts';
import { asset } from '../../apps/mobile/src/art/manifest.ts';
import { zoneScenery, windmill } from '../../apps/mobile/src/art/scenery.ts';
import { bareAppearance, gearSkin, GEAR_SLOTS } from '../../apps/mobile/src/art/gearSkins.ts';

const out = resolve(process.argv[2] ?? 'tools/smoke/out/world-art');
mkdirSync(out, { recursive: true });
// A custom QA output directory still needs every check. Only recorded older builds use --baseline.
const compareBaseline = process.argv.includes('--baseline');
const broodOnly = process.argv.includes('--brood');
const dist = process.argv.slice(3).find(arg => !arg.startsWith('--')) ?? 'apps/mobile/dist';
const web = await preview({ root: resolve('apps/mobile'), configFile: false,
  build: { outDir: resolve(dist) },
  preview: { host: '127.0.0.1', port: 0 } });
const classes = ['ranger', 'warrior', 'mage', 'monk', 'warrior'];
const zones = CONTENT.zones.filter(z => z.implemented && !z.hidden && (!broodOnly || ['darkwood', 'wisp_fen'].includes(z.id)));
const sprites = new Map(CONTENT.enemies.map(enemy => [enemy.id, enemy.sprite]));
function encounters(zone, background) {
  const stages = zone.stages.map(stage => ({ role: stage.role, enemies: stage.enemies.map(id => sprites.get(id)) }));
  const pairs = stages.filter(s => s.role === 'normal' && s.enemies.length === 2 && new Set(s.enemies).size === 2);
  // Prefer a pair showing the local cut (e.g. Greenfields boar) over a shared atlas.
  const pack = pairs.find(s => s.enemies.some(name => regionalEnemyId('enemies/' + name, background) !== 'enemies/' + name)) ?? pairs[0];
  const elite = stages.find(s => s.role === 'elite');
  const boss = stages.find(s => s.role === 'boss');
  assert(pack && elite && boss && zone.uniqueEncounter?.sprite, 'Missing review encounter in ' + zone.id);
  if (broodOnly) return [['boss', boss.enemies]];
  return [['pack', pack.enemies], ['elite', elite.enemies], ['boss', boss.enemies], ['unique', [zone.uniqueEncounter.sprite]]];
}
// Inspect the painted texels, not the transparent margins on opposite sides of the trail.
function checkBrood() {
  const renderer = window.__emberRenderer;
  const actors = [...renderer.actors.values()];
  const floor = renderer.ground();
  const occupied = new Int16Array(floor * 2).fill(-1);
  const gaps = [];
  let end = -1;
  for (const actor of actors) {
    const { body, root, hud, spriteName } = actor;
    const fail = why => { throw Error(spriteName + ': ' + why); };
    if (root.y !== floor || hud.y + actor.barOffset !== floor + 8) fail('floating feet or bar');
    if (body.scale.x !== 1 || body.scale.y !== 1 || body.texture.source.resolution !== 2) fail('resampled actor');
    const half = actor.isHero ? 14 : spriteName === 'matron' ? 12 : 10;
    if (hud.x - half <= end || hud.x + half > renderer.W) fail('overlapping or clipped bar');
    end = hud.x + half;
    let gap = Infinity;
    // Keep each idle envelope separately so independent breathing cannot hide edge contacts.
    const right = occupied.slice();
    for (const pose of ['idle','attack','hit','death','flash']) {
      const id = (actor.isHero ? 'characters/' : 'enemies/') + spriteName + (pose === 'idle' ? '' : '/' + pose);
      const atlas = renderer.sprites.textures.get(id);
      const ctx = atlas.normal.source.resource.getContext('2d', { willReadFrequently: true });
      for (const { normal } of atlas.frames) {
        const f = normal.frame;
        const { data, width } = ctx.getImageData(2*f.x, 2*f.y, 2*f.width, 2*f.height);
        const left = 2 * (root.x - atlas.anchorX), top = 2 * (root.y - atlas.anchorY);
        for (let k=3; k<data.length; k+=4) {
          if (!data[k]) continue;
          const x = left + (k >> 2) % width, y = top + Math.floor((k >> 2) / width);
          if (x < 0 || x >= 2*renderer.W || y < 0 || y >= 2*renderer.H) fail('clipped ' + pose);
          if (pose !== 'idle' || y >= occupied.length) continue;
          gap = Math.min(gap, x - occupied[y] - 1);
          right[y] = Math.max(right[y], x);
        }
      }
    }
    occupied.set(right);
    if (gap < 2) fail('idle silhouettes too close (' + gap + ' px)');
    gaps.push(gap);
  }
  return gaps;
}
let browser;
const report = [], errors = [];
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(Date.UTC(2026, 11, 2, 12));
    await page.goto('http://127.0.0.1:' + web.httpServer.address().port);
    await page.getByText('Begin in Greenfields', { exact: true }).click();
    await page.waitForFunction(() => window.__emberRenderer?.actors.size > 1);
    await page.evaluate(() => {
      window.__emberRenderer.onFrame = () => {};
      Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    for (const [i, zone] of zones.entries()) for (const cls of broodOnly ? [...new Set(classes)] : [classes[i % classes.length]]) {
      const look = bareAppearance(cls);
      const rarity = CONTENT.rarities[Math.min(i + 1, CONTENT.rarities.length - 1)].id;
      for (const slot of GEAR_SLOTS) {
        const item = CONTENT.items.find(item => item.classId === cls && item.slot === slot && item.rarity === rarity);
        assert(item, cls + ' ' + slot + ' ' + rarity);
        look.slots[slot] = gearSkin(item, cls);
      }
      look.key += ':' + GEAR_SLOTS.map(slot => look.slots[slot].id).join('|');

      const background = zoneScenery(zone);
      const hasMill = background === 'greenfields';
      for (const [encounter, enemies] of encounters(zone, background)) {
        const scene = { hero: cls, enemies, pose: 'idle', timeMs: 200, effect: cls === 'mage' ? 'ward' : 'none' };
        await page.evaluate(({ background, scene, look }) => {
          document.querySelector('.combat-frame').dataset.background = background;
          const renderer = window.__emberRenderer;
          renderer.setBackground(background);
          renderer.setHeroAppearance(look);
          renderer.renderPreview(scene);
        }, { background, scene, look });
        await page.waitForFunction(({ count, baseline }) => {
          const renderer = window.__emberRenderer;
          const env = renderer.environment;
          const layers = env?.back.children[0]?.children;
          return !!layers?.length && (baseline || (layers.length === count &&
            env.trail?.lamp.texture.width === 48 && env.trail.plant.texture.width === 48)) &&
            [...renderer.actors.values()].every(actor => actor.tex.asset &&
              ['attack', 'hit', 'death', 'flash'].every(pose => renderer.sprites.optional(
                (actor.isHero ? 'characters/' : 'enemies/') + actor.spriteName + '/' + pose)?.asset));
        }, { count:hasMill ? 2 : 1, baseline:compareBaseline });
        const observed = await page.evaluate(scene => {
          const renderer = window.__emberRenderer;
          renderer.renderPreview(scene);
          const layers = renderer.environment.back.children[0].children;
          const [plate, sails] = layers;
          const bounds = { width: renderer.W, height: renderer.H };
          return {
            scale: plate.scale.x, nearest: plate.texture.source.scaleMode === 'nearest',
            covers: plate.x <= 0.5 && plate.y <= 0.5 && plate.x + plate.width >= bounds.width - 0.5 &&
              plate.y + plate.height >= bounds.height - 0.5,
            artwork: [...renderer.actors.values()].filter(actor => !actor.isHero).map(actor => actor.tex.asset.file),
            layers: layers.length,
            wind: renderer.environment.trail && [renderer.environment.trail.lamp,renderer.environment.trail.plant].every(s =>
              s.parent === renderer.environment.back && s.texture.source.scaleMode === 'nearest' &&
              Number.isInteger(s.x) && Number.isInteger(s.y)),
            mill: sails && { attached: sails === renderer.environment.sails, frames: renderer.environment.sailFrames.length,
              nearest: sails.texture.source.scaleMode === 'nearest', scale: sails.scale.x },
            memory: renderer.info().artDecodedBytes,
          };
        }, scene);
        assert(observed.nearest && observed.covers);

        assert(observed.memory < 32 * 1024 * 1024);
        if (!compareBaseline) {
          assert.equal(observed.layers, hasMill ? 2 : 1);
          assert(observed.wind, 'Wind and light must share the native pixel grid');
          if (hasMill) assert.deepEqual(observed.mill, { attached: true, frames: windmill.frames.length, nearest: true, scale: observed.scale });
          assert.equal(observed.scale, 1, 'phone terrain should display at the actor grid');
          const brood = encounter === 'boss' && ['darkwood', 'wisp_fen'].includes(background);
          if (brood) observed.gaps = await page.evaluate(checkBrood);
          assert.deepEqual(observed.artwork, enemies.map(name => asset(regionalEnemyId('enemies/' + name, brood ? 'brood' : background)).file));
        }
        report.push({ width, height, zone: zone.id, cls, encounter, ...observed });
        const png = await page.evaluate(() => {
          const r = window.__emberRenderer;
          return r.app.renderer.extract.canvas({ target: r.app.stage, frame: r.app.screen, resolution: 2 }).toDataURL().split(',')[1];
        });
        const suffix = broodOnly ? '-' + cls : '';
        writeFileSync(join(out, width + '-' + zone.id + '-' + encounter + suffix + '.png'), Buffer.from(png, 'base64'));
      }
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log('Captured ' + report.length + ' equipped phone scenes across ' + zones.length + ' playable regions.',
    compareBaseline ? 'Baseline.' : 'Current build.', 'Peak decoded bytes:', Math.max(...report.map(scene => scene.memory)));
} finally {
  await browser?.close();
  await web.close();
}
