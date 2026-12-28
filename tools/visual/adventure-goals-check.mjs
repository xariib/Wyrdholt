import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, expect } from 'playwright/test';
import { CONTENT } from '@emberbound/game-content';
import { applyCommand, ContentIndex, createProfile, riftWindowAt } from '@emberbound/game-core';
import { adventureGoals } from '../../apps/mobile/src/ui/adventureModel.ts';
import { adventureTestSite, openFixtureSave } from '../fixtures/browser-save.mjs';

const now = Date.UTC(2026, 11, 11, 12);
const content = new ContentIndex(CONTENT);
const server = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const { base } = server;
const out = resolve('tools/smoke/out/adventure-goals'); mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [mode, width, height] of [['locked', 320, 568], ['hunts', 390, 844], ['rifts', 360, 640], ['trials', 640, 360]]) {
    const p = createProfile(content, { name: 'Tracker', activeClassId: 'mage', alternateClassId: 'monk', masterSeed: 17, nowWallMs: now });
    applyCommand(p, content, { type: 'devUnlockZones' }, { contentTimeMs: now });
    if (mode !== 'locked') Object.assign(p.adventure.zones.greenfields, { cleared: true, bestStage: 20, completions: 1 });
    if (mode === 'trials') {
      Object.assign(p.adventure.zones.ashen_mountains, { cleared: true, bestStage: 20, completions: 1 });
      p.character.level = 25; p.character.xp = content.levelTotals[24];
      p.character.masteryXp.mage = content.masteryTotals(content.classDef('mage').masteryTrackId)[19];
    }
    const goals = adventureGoals(p, content, now);
    const goal = mode === 'locked' ? goals[0] : goals.find(g => g.section === mode);
    assert(goal && goal.start === (mode !== 'locked'));
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    await openFixtureSave(page, base, p, now);
    const bar = page.getByRole('group', { name: 'Adventure goals and activities' });
    await expect(bar).toBeVisible();
    assert.equal(await bar.getByRole('button').count(), goals.length);
    const bounds = await bar.boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= width);
    await page.screenshot({ path: resolve(out, mode + '.png') });
    const action = bar.getByRole('button', { name: new RegExp('^' + (goal.start ? 'Enter ' : 'View ') + (goal.title ?? goal.boss.name)) });
    await action.tap();
    if (goal.start) {
      await expect(page.getByRole('region', { name: goal.boss.name + ' combat', exact: true })).toBeVisible();
      await page.reload();
      await page.getByRole('button', { name: /Watch Tier/ }).click();
      await expect(page.getByRole('region', { name: goal.boss.name + ' combat', exact: true })).toBeVisible();
    } else {
      await expect(page.getByRole('region', { name: 'Rift Hunt' })).toContainText('Defeat the Greenfields stage 5 elite.');
    }
    if (mode === 'rifts') {
      Object.assign(p.adventure.zones.ashen_mountains, { unlocked: true, cleared: true, bestStage: 20, completions: 1 });
      await openFixtureSave(page, base, p, now);
      const crown = page.getByRole('button', { name: 'View Ashen King challenge' });
      await expect(crown).toBeInViewport({ ratio: 1 });
      await crown.tap();
      await expect(page.getByRole('region', { name: 'Ashen King ladder' })).toBeVisible();
      p.longTerm = { version: 1, ladders: { [goal.boss.id]: { huntCompletedDay: riftWindowAt(now).index } } };
      assert(!adventureGoals(p, content, now).some(g => g.boss.id === goal.boss.id));
      const monday = adventureGoals(p, content, now + 3 * 86400000).find(g => g.section === 'rifts');
      assert(monday?.start && monday.boss.id !== goal.boss.id);
    }
    await page.close();
    console.log('PASS', mode, width, height);
  }
} finally { await browser?.close(); await server.close(); }
