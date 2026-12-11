import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { chromium, expect } from 'playwright/test';
import { CONTENT, FORGE_V1 } from '@emberbound/game-content';
import { cloneProfile, ContentIndex, createInstance, createProfile, previewForgeBatch, startRun } from '@emberbound/game-core';
import { gearAttention } from '../../apps/mobile/src/ui/gearModel.ts';
import { equipCommonGear } from '../fixtures/equipment.mjs';
import { openFixtureSave } from '../fixtures/browser-save.mjs';

const now = Date.UTC(2026, 11, 11, 12), content = new ContentIndex(CONTENT);
const make = () => equipCommonGear(createProfile(content, { name: 'Loot Watch', activeClassId: 'mage', alternateClassId: 'monk', masterSeed: 17, nowWallMs: now }), content);
const p = make();
const baseId = p.inventory.instances.find(copy => copy.id === p.equipment.weapon).baseId;
for (let i = 0; i < 104; i++) createInstance(p, baseId, { isNew: true });
assert.equal(gearAttention(p, content), null);
const rare = CONTENT.items.find(i => i.classId === 'mage' && i.slot === 'weapon' && i.rarity === 'rare');
const other = CONTENT.items.find(i => i.classId === 'monk' && i.slot === 'weapon' && i.rarity === 'rare');
createInstance(p, other.id, { isNew: true });
assert.equal(gearAttention(p, content), null);
const better = createInstance(p, rare.id, { isNew: false });
assert.equal(gearAttention(p, content).mark, '↑1');
p.equipment.weapon = better.id;
p.adventure.zones.greenfields.cleared = true;
p.gold = 99;
assert.equal(gearAttention(p, content), null);
p.gold = 100;
assert.equal(previewForgeBatch(p, content, FORGE_V1, { mode: 'step', tier: 'common' }).steps.length, 1);
assert.equal(gearAttention(p, content).kind, 'forge');
const locked = cloneProfile(p);
locked.itemLocks = { version: 1, lockedInstanceIds: locked.inventory.instances.filter(copy => copy.baseId === baseId).map(copy => copy.id) };
assert.equal(gearAttention(locked, content), null);

const out = resolve('tools/smoke/out/adventure-loot'); mkdirSync(out, { recursive: true });
const server = await preview({ root: resolve('apps/mobile'), configFile: false, preview: { host: '127.0.0.1', port: 0 } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const forge = await browser.newPage({ viewport: { width: 320, height: 568 } });
  await openFixtureSave(forge, base, p, now);
  await expect(forge.getByRole('button', { name: 'Gear', exact: true })).toHaveAccessibleDescription('Auto forge has a fusion ready');
  await forge.close();
  for (const quiet of [false, true]) {
    const hero = make();
    hero.character.level = 16; hero.character.xp = content.levelTotals[15];
    hero.character.masteryXp.mage = content.masteryTotals(content.classDef('mage').masteryTrackId)[6];
    const run = startRun(hero, content, 'greenfields', 'push', 0);
    run.stageIndex = 4; run.phase = 'fight';
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: quiet ? 'reduce' : 'no-preference' });
    await page.addInitScript(() => {
      window.paid = [];
      document.addEventListener('animationstart', event => {
        const node = event.target;
        if (!node.classList.contains('loot-flight')) return;
        const kind = [...node.classList].find(name => ['loot-gear','loot-xp','loot-gold'].includes(name)).slice(5);
        const target = document.querySelector('[data-loot-target="' + kind + '"]').getBoundingClientRect();
        window.paid.push({ kind, animation: event.animationName, from: [parseInt(node.style.left), parseInt(node.style.top)],
          to: [parseInt(node.style.left) + parseInt(node.style.getPropertyValue('--dx')), parseInt(node.style.top) + parseInt(node.style.getPropertyValue('--dy'))],
          target: [Math.round(target.left + target.width / 2), Math.round(target.top + target.height / 2)] });
      });
    });
    await openFixtureSave(page, base, hero, now);
    await page.waitForFunction(() => window.paid.some(f => f.kind === 'gear'), null, { timeout: 30000 });
    const flights = await page.evaluate(() => window.paid);
    assert.deepEqual(new Set(flights.map(f => f.kind)), new Set(['gold', 'xp', 'gear']));
    for (const f of flights) {
      assert.equal(f.animation, quiet ? 'loot-receipt' : 'loot-flight');
      assert(Math.abs(f.to[0] - f.target[0]) <= 4 && Math.abs(f.to[1] - f.target[1]) <= 4, JSON.stringify(f));
      assert(f.from[0] > 160 && f.from[1] < f.to[1]);
    }
    await page.screenshot({ path: resolve(out, quiet ? 'reduced-motion.png' : 'elite-payout.png') });
    await expect(page.locator('.loot-flight')).toHaveCount(0, { timeout: 2000 });
    await page.close();
  }
  console.log('PASS: upgrade and protected Auto forge readiness, real elite payout, three landing targets, reduced motion and cleanup.');
} finally { await browser?.close(); await server.close(); }
