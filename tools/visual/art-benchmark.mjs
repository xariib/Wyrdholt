// node --import tsx tools/visual/art-benchmark.mjs <review-directory> <qa-dist> [greenfields]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import { ContentIndex, createProfile, createInstance, applyCommand, serializeSave } from '@emberbound/game-core';
import { equippedAppearance } from '../../apps/mobile/src/art/gearSkins.ts';

const out = resolve(process.argv[2] ?? 'tools/smoke/out/art-benchmark');
mkdirSync(out, { recursive: true });
const index = new ContentIndex(CONTENT);
const green = process.argv[4] === 'greenfields';
const zone = green ? 'greenfields' : 'darkwood';
const ids = ['iron_vow', 'silkshroud_hood', 'broodveil_coat', 'shuttlegrips', 'spindlewalk_boots', 'loomstone_ring'];
const fixtureTime = Date.UTC(2026, 11, 2, 12);
const build = createProfile(index, { name: green ? 'Rowan' : 'Darkwood Watch', activeClassId: 'warrior', alternateClassId: 'monk',
  masterSeed: 1042, nowWallMs: fixtureTime });
for (const id of ids) {
  const item = index.item(id);
  build.equipment[item.slot] = createInstance(build, id, { isNew: false }).id;
}
build.character.level = 14;
build.character.xp = index.levelTotals[13];
applyCommand(build, index, { type: 'devUnlockZones' }, { contentTimeMs: fixtureTime });
applyCommand(build, index, { type: 'startPush', zoneId: zone }, { contentTimeMs: fixtureTime });
const look = equippedAppearance(build, index);
assert.equal(Object.keys(look.slots).length, ids.length);
const web = await preview({ root: resolve('apps/mobile'), configFile: false,
  build: { outDir: resolve(process.argv[3] ?? 'apps/mobile/dist') },
  preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [], report = [];
  let swingTimes;
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(fixtureTime);
    await page.goto('http://127.0.0.1:' + web.httpServer.address().port);
    await page.locator('.class-option').first().waitFor();
    const raw = serializeSave(build, fixtureTime);
    await page.evaluate(async save => {
      const db = await new Promise((ok, fail) => {
        const request = indexedDB.open('Disc', 1);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore('FileStorage', { keyPath: 'path' });
          store.createIndex('by_folder', 'folder');
        };
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
      });
      await new Promise((ok, fail) => {
        const tx = db.transaction('FileStorage', 'readwrite');
        tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves',
          type: 'file', content: save, size: save.length, ctime: 1, mtime: 1 });
        tx.oncomplete = ok;
        tx.onerror = () => fail(tx.error);
      });
      db.close();
    }, raw);
    // Keep the shell UI in the saved state while moving the Pixi clock explicitly.
    await page.addInitScript(() => Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' }));
    await page.reload();
    await page.waitForFunction(() => window.__emberRenderer);
    const shot = name => page.screenshot({ path: join(out, width + 'x' + height + '-' + name + '.png'), animations: 'disabled' });
    const scene = { hero: 'warrior', enemies: green ? ['boar', 'boar_elite'] : ['spider', 'shuttlewidow'], pose: 'idle', effect: 'none', timeMs: 200 };
    await page.evaluate(({scene, look, zone}) => {
      const r = window.__emberRenderer;
      r.onFrame = () => {};
      r.setHeroAppearance(look);
      r.setBackground(zone);
      r.renderPreview(scene);
    }, { scene, look, zone });
    await page.waitForFunction(zone => {
      const r = window.__emberRenderer;
      const painted = zone === 'greenfields' && r.sprites.resolveAsset('vfx/greenfields/slash');
      const impacts = painted ? ['greenfields/slash', 'greenfields/critical'] : ['warrior_impact', 'warrior_impact_crit'];
      return (!painted || !!r.environment.sails) && r.environment.back.children[0].children.length > 0 &&
        [...r.actors.values()].every(actor => actor.tex.asset) &&
        r.sprites.optional('characters/warrior/attack')?.asset &&
        impacts.every(name => r.sprites.optional('vfx/' + name)?.asset);
    }, zone);
    await page.evaluate(scene => window.__emberRenderer.renderPreview(scene), scene);
    await shot('combat-idle');
    if (width === 390) {
      // Same Pixi canvas, class, fixture, crop and sample times on each build.
      swingTimes = await page.evaluate(scene => {
        const r = window.__emberRenderer;
        r.renderPreview(scene);
        const hero = r.actors.get('hero');
        hero.targetId = 'preview-0';
        hero.motion.scheduledAttack(10000, 1500);
        let t = 0;
        const keys = hero.motion.attackTiming.flatMap(ms => {
          const times = [t + Math.round(ms * .25), t + Math.round(ms * .75)];
          t += ms;
          return times;
        });
        return [...keys, t + 80];
      }, scene);
      let previous = -1;
      const sampleTextures = [];
      for (const [i, timeMs] of swingTimes.entries()) {
        sampleTextures.push(await page.evaluate(({previous, timeMs}) => {
          const r = window.__emberRenderer;
          for (let t = previous + 1; t < timeMs; t += 8) r.animate(10000 + t);
          r.animate(10000 + timeMs);
          r.app.renderer.render(r.app.stage);
          return r.actors.get('hero').body.texture.frame.x;
        }, {previous, timeMs}));
        await page.locator('.combat-canvas').screenshot({ path: join(out, 'swing-' + String(i).padStart(2, '0') + '.png') });
        previous = timeMs;
      }
      assert.equal(new Set(sampleTextures.slice(0, -1)).size, 8, 'The review must sample each of the eight attack textures');
    }
    for (const interval of [1500, 340]) {
      const contactCount = interval === 340 ? 4 : 1;
      const snapshot = await page.evaluate(({scene, interval, contactCount}) => {
        const r = window.__emberRenderer;
        r.renderPreview(scene);
        const firstHit = 11500;
        const events = [];
        for (let i = 0; i < contactCount; i++) {
          const t = firstHit + i * interval;
          const common = { t, src: 'hero', tgt: 'preview-0' };
          events.push({ ...common, type: 'attack' }, { ...common, type: 'hit', amt: 290,
            hp: 6500 - 290 * (i + 1), eff: 290, via: 'basic', crit: Number(i === contactCount - 1), dmg: 'physical' });
        }
        r.events = events;
        r.cursor = 0;
        r.lastPlayback = 10400;
        for (let t = 10400; t < events.at(-1).t; t += 16) {
          r.play(t, t);
          r.animate(t);
        }
        const t = events.at(-1).t + 48;
        r.play(t, t);
        r.animate(t);
        r.app.renderer.render(r.app.stage);
        const plate = r.environment.back.children[0].children[0];
        return { cursor: r.cursor, hp: r.actors.get('preview-0').hp100, pose: r.actors.get('hero').motion.pose,
          decodedBytes: r.info().artDecodedBytes, effectCount: r.artEffects.length, frame: r.presentationSnapshot(),
          plateScale: plate.scale.x, plateNearest: plate.texture.source.scaleMode === 'nearest',
          plateCoversCanvas: plate.x <= 0 && plate.y <= 0 && plate.x + plate.width >= r.W && plate.y + plate.height >= r.H };
      }, { scene, interval, contactCount });
      assert.equal(snapshot.cursor, contactCount * 2);
      assert.equal(snapshot.hp, 6500 - 290 * contactCount);
      assert(snapshot.effectCount > 0);
      assert(snapshot.plateNearest && snapshot.plateCoversCanvas);
      assert(snapshot.decodedBytes < 32 * 1024 * 1024);
      report.push({ width, height, interval, ...snapshot });
      await shot('combat-' + interval);
    }
    await page.getByRole('navigation', { name: 'Game navigation' }).getByRole('button', { name: 'Gear', exact: true }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-gear-skin] img')].filter(img => img.complete && img.naturalWidth).length >= 6);
    await shot('gear');
    await page.getByRole('button', { name: /^Inventory ·/ }).click();
    await page.getByRole('button', { name: 'Close inventory' }).waitFor();
    await shot('inventory');
    await page.close();
  }
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'report.json'), JSON.stringify({ ids, swingTimes, report }, null, 2));
  console.log('Captured ' + report.length + ' timed Pixi cases, four phone widths in ' + out);
} finally {
  await browser?.close();
  await web.close();
}
