import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, expect } from 'playwright/test';
import { CONTENT } from '@emberbound/game-content';
import { applyCommand, ContentIndex, createProfile, MANA_SURGE, startRun } from '@emberbound/game-core';
import { equipCommonGear } from '../fixtures/equipment.mjs';
import { adventureTestSite, openFixtureSave } from '../fixtures/browser-save.mjs';

const now = Date.UTC(2026, 11, 11, 12);
const content = new ContentIndex(CONTENT);
const folder = resolve('tools/smoke/out/adventure-surge');
mkdirSync(folder, { recursive: true });
const server = await adventureTestSite();
const { base } = server;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [index, width, height, quiet] of [[0, 390, 844, false], [1, 320, 568, true]]) {
    const hero = equipCommonGear(createProfile(content, { activeClassId: 'mage', alternateClassId: 'monk', name: 'Channel Watch', masterSeed: 17, nowWallMs: now }), content);
    hero.character.level = 16;
    hero.character.xp = content.levelTotals[15];
    hero.character.masteryXp.mage = content.masteryTotals(content.classDef('mage').masteryTrackId)[6];
    const path = content.talentTrees.get('mage').branches[index];
    assert(applyCommand(hero, content, { type: 'setTalents', classId: 'mage', talentIds: path.nodes.slice(0, 3).map(n => n.id) }, { contentTimeMs: now }).ok);
    assert(applyCommand(hero, content, { type: 'devUnlockZones' }, { contentTimeMs: now }).ok);
    const run = startRun(hero, content, 'darkwood', 'push', 0);
    run.stageIndex = 9; run.phase = 'fight';
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: quiet ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await openFixtureSave(page, base, hero, now, true);
    const channel = page.getByRole('button', { name: /^Channel Mana/ });
    await expect(channel).toBeEnabled({ timeout: 15000 });
    const combat = await page.locator('.combat-host').boundingBox();
    const button = await channel.boundingBox();
    assert(button.y >= combat.y + combat.height - 1 && button.x + button.width <= width);
    await page.waitForFunction(() => window.__emberRenderer?.actors.get('hero')?.tex.asset);
    const original = await page.evaluate(() => {
      const renderer = window.__emberRenderer;
      window.surgeEnemy = renderer.actors.get('e0');
      return renderer.lastFrame.fight.events.filter(e => e.type === 'attack' && e.src === 'hero').map(e => e.t);
    });
    await page.screenshot({ path: resolve(folder, path.name + '-ready.png') });
    await channel.tap();
    await expect(channel).toHaveAccessibleName(/Surge · [1-4]s/);
    await expect(channel).toBeDisabled();
    const receipt = await page.evaluate(() => {
      const r = window.__emberRenderer;
      const f = r.lastFrame.fight;
      return { times: f.events.filter(e => e.type === 'attack' && e.src === 'hero').map(e => e.t),
        at: f.record.surgeAtMs, sameEnemy: window.surgeEnemy === r.actors.get('e0'),
        applications: f.events.filter(e => e.type === 'status' && e.status === 'mana_surge').length };
    });
    assert(receipt.sameEnemy && receipt.applications === 1 && receipt.at >= MANA_SURGE.chargeMs);
    assert.deepEqual(receipt.times.filter(t => t <= receipt.at), original.filter(t => t <= receipt.at));
    assert(receipt.times.find(t => t > receipt.at) < original.find(t => t > receipt.at));
    await page.waitForFunction(index => {
      const r = window.__emberRenderer;
      return index === 1 ? r.actors.get('hero')?.crystalSurge : [...r.actors.values()].some(a => a.cinders?.visible && a.cinderPose >= 12);
    }, index);
    await page.screenshot({ path: resolve(folder, path.name + '-surge.png') });
    await page.reload();
    await expect(channel).toHaveAccessibleName(/Surge · [1-4]s/);
    await expect(channel).toBeDisabled();
    await page.waitForFunction(at => window.__emberRenderer?.lastFrame?.fight?.record.surgeAtMs === at, receipt.at);
    await expect(channel).toHaveAccessibleName(/Spent/, { timeout: 9000 });
    await expect(channel).toBeDisabled();
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('PASS: one-tap Surge, both Mage paths, real attack intervals, retained actors, save/reload, expiry and reduced motion.');
} finally { await browser?.close(); await server.close(); }
