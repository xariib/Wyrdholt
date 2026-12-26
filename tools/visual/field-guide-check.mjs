// node --import tsx tools/visual/field-guide-check.mjs [output] [dist] [--baseline]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, expect } from 'playwright/test';
import { preview } from 'vite';
import { CONTENT, FORGE_V1 } from '@emberbound/game-content';
import { ContentIndex, createProfile, serializeSave } from '@emberbound/game-core';

const out = resolve(process.argv[2] ?? 'tools/smoke/out/field-guide');
const baseline = process.argv.includes('--baseline');
mkdirSync(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const now = Date.UTC(2026, 11, 8, 12);
const profile = createProfile(content, { name: 'Field Guide', activeClassId: 'mage', alternateClassId: 'monk', masterSeed: 1042, nowWallMs: now });
Object.assign(profile.adventure.zones.greenfields, { unlocked: true, cleared: true, bestStage: 20, completions: 1 });
Object.assign(profile.adventure.zones.darkwood, { unlocked: true, bestStage: 6 });
const web = await preview({
  root: resolve('apps/mobile'), configFile: false, build: { outDir: resolve(process.argv[3] ?? 'apps/mobile/dist') },
  preview: { host: '127.0.0.1', port: 0 },
});
const url = 'http://127.0.0.1:' + web.httpServer.address().port;
const report = [];
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  for (const [width, height] of [[320, 568], [390, 844], [640, 360]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(now);
    await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Disposable field guide fixture</title>' }));
    await page.goto(url + '/fixture');
    await page.evaluate(async raw => {
      const db = await new Promise((ok, fail) => {
        const request = indexedDB.open('Disc', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('FileStorage', { keyPath: 'path' }).createIndex('by_folder', 'folder');
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
      });
      await new Promise((ok, fail) => {
        const tx = db.transaction('FileStorage', 'readwrite');
        tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves',
          type: 'file', content: raw, size: raw.length, ctime: 1, mtime: 1 });
        tx.oncomplete = ok;
        tx.onerror = () => fail(tx.error);
      });
      db.close();
    }, serializeSave(profile, now));
    await page.goto(url);
    await page.getByRole('navigation', { name: 'Game navigation' }).getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: /Encyclopedia/ }).click();
    const categories = page.getByRole('group', { name: 'Encyclopedia categories' });
    const select = name => categories.getByRole('button', { name, exact: true }).click();
    const entry = name => page.locator('.encyclopedia-entry').filter({ has: page.getByText(name, { exact: true }) });
    const capture = async name => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].filter(img => img.getClientRects().length).map(img => img.decode()));
      });
      const overflow = await page.evaluate(() => {
        const host = document.querySelector('.sheet') ?? document.querySelector('.encyclopedia-screen');
        return host.scrollWidth > host.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth;
      });
      assert(!overflow, width + ' ' + name + ' overflow');
      await page.screenshot({ path: join(out, width + '-' + name + '.png'), animations: 'disabled' });
      report.push({ width, height, name });
    };
    const close = async dialog => {
      await dialog.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(dialog).toHaveCount(0);
    };

    await capture('index');
    await select('Guide');
    await entry('Push and farm').click();
    const push = page.getByRole('dialog', { name: 'Push and farm' });
    if (!baseline) {
      await expect(push.getByRole('list', { name: 'Push route' }).getByRole('listitem')).toHaveCount(3);
      await expect(push.getByText('Enter manually')).toBeVisible();
      await expect(push.getByText('Earned rewards are kept on defeat.')).toBeVisible();
    }
    await capture('push-and-farm');
    await close(push);

    const search = page.getByRole('searchbox');
    await search.fill('same slot and rarity');
    await entry('Fusion recipes').click();
    const forge = page.getByRole('dialog', { name: 'Fusion recipes' });
    if (!baseline) {
      const firstRarity = FORGE_V1.rarities[0];
      await expect(forge.getByRole('list', { name: 'Fusion recipes by rarity' }).getByRole('listitem')).toHaveCount(FORGE_V1.rarities.length - 1);
      const first = FORGE_V1.recipes[firstRarity];
      await expect(forge.getByText(new RegExp(first.count + ' ' + content.rarity(firstRarity).name + ' copies'))).toBeVisible();
      await expect(forge.getByText(first.gold.toLocaleString() + ' Gold', { exact: true })).toBeVisible();
    }
    await capture('forge');
    await close(forge);

    await select('Classes');
    await entry('Mage').click();
    const mage = page.getByRole('dialog', { name: 'Mage' });
    if (!baseline) {
      const track = content.track(content.classDef('mage').masteryTrackId);
      const mastery = mage.getByRole('list', { name: 'Mastery techniques' });
      await expect(mastery.getByRole('listitem')).toHaveCount(track.techniques.length + 1);
      const technique = track.techniques[0];
      await mastery.getByText(technique.name, { exact: true }).click();
      await expect(mastery.getByText(technique.description, { exact: true })).toBeVisible();
      await mastery.getByText(technique.name, { exact: true }).click();
    }
    await capture('class-mastery');
    const branch = content.talentTrees.get('mage').branches[0];
    await mage.getByRole('combobox').selectOption(branch.name);
    if (!baseline) {
      const path = mage.getByRole('list', { name: branch.name + ' skills' });
      await expect(path.getByRole('listitem')).toHaveCount(branch.nodes.length);
      const first = path.getByText(branch.nodes[0].name, { exact: true });
      const details = path.getByText(branch.nodes[0].description, { exact: true }).first();
      await first.click();
      await expect(details).toBeVisible();
      await first.click();
    }
    await capture('class-path');
    await close(mage);

    await select('Regions');
    await entry('Darkwood').click();
    const region = page.getByRole('dialog', { name: 'Darkwood' });
    if (!baseline) {
      const stages = content.zone('darkwood').stages.length;
      await expect(region.getByRole('progressbar', { name: 'Furthest stage reached' })).toHaveAttribute('value', '6');
      await expect(region.getByRole('progressbar', { name: 'Furthest stage reached' })).toHaveAttribute('max', String(stages));
      await expect(region.getByRole('list', { name: 'Region milestones' }).getByRole('listitem')).toHaveCount(4);
      await expect(region.getByText(content.zone('darkwood').uniqueEncounter.name, { exact: true })).toBeVisible();
    }
    await capture('region');
    await close(region);

    await select('Bestiary');
    await search.fill('Shuttlewidow');
    await entry('Shuttlewidow').click();
    const quarry = page.getByRole('dialog', { name: 'Shuttlewidow' });
    await expect(quarry.getByRole('button', { name: 'Farm Darkwood' })).toBeVisible();
    await close(quarry);
    await select('Challenges');
    const hunt = [...content.hunts.values()].find(hunt => hunt.boss.name === 'Brambleback');
    await search.fill(hunt.boss.name);
    await entry(hunt.boss.name).click();
    const weekly = page.getByRole('dialog', { name: hunt.boss.name });
    if (!baseline) {
      await expect(weekly.getByRole('list', { name: 'Hunt schedule and gear' })).toContainText(content.item(hunt.rewards.mage).name);
      await expect(weekly.getByRole('list', { name: 'Other hunt rewards' })).toContainText(hunt.gold.toLocaleString() + ' Gold');
    }
    await capture('weekly-hunt');
    await close(weekly);
    assert.deepEqual(errors, []);
    await page.close();
  }
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log('Captured ' + report.length + ' Field Guide screens in isolated Chromium contexts.');
} finally {
  await browser?.close();
  await web.close();
}
