// Run after build:web:qa. The baseline option captures the same fights from the preceding QA build.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, expect } from 'playwright/test';
import { preview } from 'vite';
import { applyCommand, ContentIndex, createProfile, FightCache, prepareFight, serializeSave, startRun } from '@emberbound/game-core';
import { CONTENT } from '@emberbound/game-content';
import { equipCommonGear } from '../fixtures/equipment.mjs';

const baseline = process.argv.includes('--baseline');
const out = resolve('tools/smoke/out/spell-charge', baseline ? 'before' : 'after');
mkdirSync(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const date = Date.UTC(2026, 11, 11, 12);
const server = await preview({ root: resolve('apps/mobile'), configFile: false,
  build: { outDir: baseline ? resolve('tools/smoke/out/spell-charge/baseline') : 'dist' },
  preview: { host: '127.0.0.1', port: 0 } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const [width, height, rank, pathIndex, quiet] of [
    [390, 844, 7, 0, false], [390, 844, 7, 1, false],
    [320, 568, 20, 0, true], [360, 640, 25, 1, false], [640, 360, 1, -1, false],
  ]) {
    const profile = createProfile(content, { name: 'Rune Watch', activeClassId: 'mage', alternateClassId: 'monk', masterSeed: 17, nowWallMs: date });
    equipCommonGear(profile, content);
    profile.character.level = 16;
    profile.character.xp = content.levelTotals[15];
    profile.character.masteryXp.mage = content.masteryTotals(content.classDef('mage').masteryTrackId)[rank - 1];
    const path = content.talentTrees.get('mage').branches[pathIndex];
    if (path) assert(applyCommand(profile, content, { type: 'setTalents', classId: 'mage',
      talentIds: path.nodes.slice(0, 3).map(node => node.id) }, { contentTimeMs: date }).ok);
    assert(applyCommand(profile, content, { type: 'devUnlockZones' }, { contentTimeMs: date }).ok);
    const run = startRun(profile, content, 'darkwood', 'push', 0);
    run.stageIndex = 8;
    run.phase = 'fight';
    const fight = prepareFight(profile, content, run, { contentTimeMs: date, recordEvents: true, cache: new FightCache() });
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: quiet ? 'reduce' : 'no-preference' });
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(date);
    await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Disposable fight</title>' }));
    await page.goto(base + '/fixture');
    await page.evaluate(async raw => {
      const db = await new Promise((ok, fail) => {
        const request = indexedDB.open('Disc', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('FileStorage', { keyPath: 'path' }).createIndex('by_folder', 'folder');
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
      });
      await new Promise((ok, fail) => {
        const tx = db.transaction('FileStorage', 'readwrite');
        tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves', type: 'file', content: raw, size: raw.length, ctime: 1, mtime: 1 });
        tx.oncomplete = ok; tx.onerror = () => fail(tx.error);
      });
      db.close();
    }, serializeSave(profile, date));
    await page.goto(base);
    await page.waitForFunction(() => window.__emberRenderer?.actors.get('hero')?.tex.asset);
    const button = page.getByRole('button', { name: /^Spell Charge/ });
    if (!baseline) await expect(button).toBeVisible();
    // Sample the frame consumed by Adventure at precise log times. The real session still drives its HUD.
    await page.evaluate(fight => {
      const r = window.__emberRenderer, draw = r.onFrame.bind(r);
      const frame = { ...r.lastFrame, fight, lastFight: null, elapsedMs: 0 };
      r.fightKey = '';
      r.onFrame = () => {
        const original = performance.now;
        performance.now = () => 10000 + frame.elapsedMs;
        try { draw(frame); } finally { performance.now = original; }
      };
      window.sampleSpell = (t, rebuild = false) => {
        if (rebuild) r.fightKey = '';
        frame.elapsedMs = t; r.onFrame();
      };
      window.finishSpell = () => { frame.fight = null; frame.lastFight = fight; r.onFrame(); };
      r.onFrame();
    }, fight);
    await page.waitForFunction(() => [...window.__emberRenderer.actors.values()].every(a => a.tex.asset));
    await page.waitForLoadState('networkidle');
    const seek = t => page.evaluate(t => window.sampleSpell(t), t);
    const attacks = fight.events.filter(e => e.type === 'attack' && e.src === 'hero');
    const wildfire = fight.hero.mechanics.find(m => m.id === 'wildfire')?.every ?? 0;
    const label = path?.name ?? 'untrained';
    assert(attacks.length >= 5);
    for (let i = 0; i < 5; i++) {
      const t = attacks[i].t;
      await seek(t - 1); await seek(t); await seek(t + 90);
      if (!baseline) {
        const filled = i % 4 + 1;
        await expect(button).toHaveAccessibleName(new RegExp(`${filled} of 4$`));
        assert.equal(await button.locator('[data-lit="true"]').count(), filled);
        const start = i + 1 - filled;
        const expected = [1, 2, 3, 4].map(step => wildfire > 0 && (start + step) % wildfire === 0);
        assert.deepEqual(await button.locator('span').evaluateAll(nodes => nodes.map(n => n.dataset.wildfire === 'true')), expected);
        const actors = await page.evaluate(() => [...window.__emberRenderer.actors.values()].map(a =>
          ({ hero: a.isHero, ward: a.ward100, alive: a.alive, crystal: !!a.crystalWard?.visible,
            cinders: !!a.cinders?.visible, statuses: [...a.statuses] })));
        for (const a of actors) {
          assert.equal(a.crystal, a.hero && a.alive && a.ward > 0 && pathIndex === 1);
          assert.equal(a.cinders, !a.hero && a.alive && pathIndex === 0 && a.statuses.some(s => ['burn','talent_ember_burn'].includes(s.split(':')[0])));
        }
      }
      if (i === 0 && pathIndex === 1) {
        await page.locator('.combat-host').screenshot({ path: resolve(out, `${label}-${width}-glint.png`) });
      }
      if (i === 3) {
        await page.locator('.combat-host').screenshot({ path: resolve(out, `${label}-${width}-four.png`) });
        if (!baseline) {
          const b = await button.boundingBox(), host = await page.locator('.combat-host').boundingBox();
          assert(b.x >= host.x && b.y >= host.y && b.x + b.width <= host.x + host.width && b.y + b.height <= host.y + host.height, 'runestones clipped');
          await seek(t + 380); await expect(button).toHaveAccessibleName(/0 of 4$/);
        }
      }
    }
    if (!baseline) {
      await button.tap();
      const details = page.getByRole('dialog', { name: 'Spell Charge' });
      await expect(details.getByText('Arcane Ward', { exact: true })).toBeVisible();
      await expect(details.getByText('Fire Ring', { exact: true })).toHaveCount(pathIndex === 0 ? 1 : 0);
      await expect(details.getByText('Refraction', { exact: true })).toHaveCount(pathIndex === 1 ? 1 : 0);
      await details.getByRole('button', { name: 'Close' }).click();
      const tick = fight.events.find(e => e.type === 'tick' && e.status === 'burn');
      if (pathIndex === 0 && tick) {
        await page.evaluate(() => window.sampleSpell(0, true));
        await seek(tick.t - 1);
        await seek(tick.t); await seek(tick.t + 40);
        assert(await page.evaluate(() => [...window.__emberRenderer.actors.values()].some(a => a.cinderTickAt > 0)));
        await page.locator('.combat-host').screenshot({ path: resolve(out, `${label}-${width}-tick.png`) });
      }
      await page.evaluate(t => window.sampleSpell(t, true), attacks[2].t + 20);
      await expect(button).toHaveAccessibleName(/3 of 4$/);
      assert.equal(await page.evaluate(() => window.__emberRenderer.floaters.length), 0);
      await page.evaluate(() => window.finishSpell());
      await expect(button).toHaveCount(0);
    }
    await page.close();
    console.log(`PASS ${label} · Mastery ${rank} · ${width} × ${height}${quiet ? ' · reduced motion' : ''}`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close(); await server.close();
}
