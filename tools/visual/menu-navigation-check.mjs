// Built browser, disposable saves: compact menus, paging and retained gear actions.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { chromium, expect } from 'playwright/test';
import { CONTENT } from '@emberbound/game-content';
import { applyCommand, ContentIndex, createInstance, createProfile, serializeSave } from '@emberbound/game-core';

const skillsOnly = process.argv.includes('--skills');
const out = resolve(skillsOnly ? 'tools/smoke/out/skill-trees' : 'tools/smoke/out/menu-navigation');
mkdirSync(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const server = await preview({ root: resolve('apps/mobile'), configFile: false, build: {outDir: process.env.EMBERBOUND_QA_DIST ?? 'dist'}, preview: { host: '127.0.0.1', port: 0 } });
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
const report = { cases: [], errors: [] };

async function openFixture(page, profile) {
  await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Disposable fixture</title>' }));
  await page.goto(`${base}/fixture`);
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
      tx.oncomplete = ok;
      tx.onerror = () => fail(tx.error);
    });
    db.close();
  }, serializeSave(profile, Date.now()));
  await page.goto(base);
}

async function checkItemInspection(page, inventory, item, touch, width) {
  const search = inventory.getByRole('searchbox');
  await search.fill(item.name);
  const row = inventory.locator(`[data-base-id="${item.id}"]`);
  const inspect = row.getByRole('button', { name: `Inspect ${item.name}`, exact: true });
  const tooltip = page.getByRole('tooltip');
  const gear = () => page.evaluate(() => {
    const { equipment, pending, inventory } = JSON.parse(JSON.parse(window.__ember.exportSave()).payload);
    return { equipment, pending, inventory };
  });
  const before = await gear();
  if (touch) {
    await inspect.tap();
    await expect(tooltip).toHaveCount(0);
  } else {
    await inspect.hover();
    await expect(tooltip.getByText(item.effect.description, { exact: true })).toBeVisible();
    await expect(inspect).toHaveAttribute('aria-describedby', await tooltip.getAttribute('id'));
    await tooltip.hover();
    await expect(tooltip).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: resolve(out, 'inspection-hover.png') });
    await page.keyboard.press('Escape');
    await expect(tooltip).toHaveCount(0);
    await expect(inventory).toBeVisible();
    await row.getByRole('button', { name: `Compare ${item.name}`, exact: true }).focus();
    await page.keyboard.press('Shift+Tab');
    await expect(inspect).toBeFocused();
    await expect(tooltip.getByRole('list', { name: 'Item stats' })).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(inspect).toHaveAttribute('aria-expanded', 'true');
  await expect(row.getByText(item.effect.description, { exact: true })).toBeVisible();
  await expect(row.getByText('Same stats and effects', { exact: true })).toBeVisible();
  await expect(row.getByRole('list', { name: 'Item stats' }).getByRole('listitem')).toHaveCount(Object.values(item.stats).filter(Boolean).length);
  await expect(row.getByText(item.tags.join(' · '), { exact: true })).toBeVisible();
  if (width === 360) await row.screenshot({ path: resolve(out, 'inspection-touch.png') });
  if (touch) assert.equal(await page.evaluate(() => window.__ember.back()), true);
  else await inspect.click();
  await expect(inspect).toHaveAttribute('aria-expanded', 'false');
  assert.deepEqual(await gear(), before, 'Inspecting and dismissing must preserve gear, the queue and NEW flags');
  await search.fill('');
}

async function buildHealth(page, nav) {
  await nav.getByRole('button', { name: 'Gear', exact: true }).click();
  await page.getByRole('button', { name: 'Build summary', exact: true }).click();
  const summary = page.getByRole('dialog', { name: 'Build summary', exact: true });
  const health = await summary.locator('.stat').filter({ has: page.getByText('Health', { exact: true }) }).locator('.value').innerText();
  await summary.getByRole('button', { name: 'Close build summary' }).click();
  await nav.getByRole('button', { name: 'Character', exact: true }).click();
  return Number(health.replaceAll(',', ''));
}

async function checkSkillTree(page, nav, width) {
  await page.getByRole('button', { name: 'Monk skill tree', exact: true }).click();
  const skills = page.getByRole('dialog', { name: 'Monk skill tree', exact: true });
  const paths = skills.getByRole('group', { name: 'Skill paths' });
  const combatTab = skills.getByRole('button', { name: 'Combat paths', exact: true });
  const statTab = skills.getByRole('button', { name: 'Stat tree', exact: true });
  const selected = skills.getByRole('region', { name: 'Selected skill' });
  await page.keyboard.press('Shift+Tab');
  assert(await skills.evaluate(el => el.contains(document.activeElement)), 'Keyboard focus left the skill tree');
  await expect(combatTab).toHaveAccessibleDescription('2 skill points');
  const galeMap = skills.getByRole('list', { name: 'Gale Fist skills in order' });
  await expect(galeMap.getByRole('button')).toHaveCount(7);
  assert(await galeMap.evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal skill map overflow');
  await expect.poll(() => galeMap.locator('img').evaluateAll(images => images.every(img => img.complete && img.naturalWidth > 0))).toBe(true);
  const lightHands = galeMap.getByRole('button', { name: /^Light Hands, level 8, Locked$/ });
  await lightHands.focus();
  await page.keyboard.press('Enter');
  await expect(lightHands).toHaveAttribute('aria-pressed', 'true');
  await expect(selected.getByText('Requires character level 8.')).toBeVisible();
  await expect(selected.getByRole('button')).toHaveCount(0);
  await skills.getByRole('button', { name: 'Next · Gale Step' }).click();
  await expect(selected.getByRole('heading', { name: 'Gale Step' })).toBeVisible();
  await paths.getByRole('button', { name: /Stone Form/ }).click();
  await expect(selected).toContainText('Every third hit heals');
  await paths.getByRole('button', { name: /Gale Fist/ }).click();
  await skills.getByRole('button', { name: /Choose Gale Fist/ }).click();
  await expect(skills.getByText('Unsaved changes')).toBeVisible();
  await skills.getByRole('button', { name: 'Save changes' }).click();
  await expect(skills.getByRole('status')).toHaveText('Build saved.');
  await expect(paths.getByRole('button', { name: 'Gale Fist Chosen path' })).toBeEnabled();
  await paths.getByRole('button', { name: 'Stone Form Preview only' }).click();
  await expect(selected).toContainText('Reset the skill tree to leave Gale Fist.');
  await expect(skills.getByRole('button', { name: /Choose Stone Form/ })).toHaveCount(0);
  await paths.getByRole('button', { name: 'Gale Fist Chosen path' }).click();
  await skills.screenshot({ path: resolve(out, `skills-${width}.png`) });
  await statTab.click();
  await expect(skills.getByRole('region', { name: 'Monk stats' })).toContainText('Rhythm healing');
  await skills.getByRole('button', { name: 'Upgrade Health', exact: true }).click();
  await skills.getByRole('button', { name: 'Save changes' }).click();
  await expect(skills.getByRole('status')).toHaveText('Build saved.');
  await expect(statTab).toHaveAccessibleDescription('4 stat points');
  await expect(skills.getByRole('button', { name: 'Upgrade Armor', exact: true })).toBeEnabled();
  assert(await skills.locator('.skill-body').evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal stat tree overflow');
  if (width === 360) await skills.screenshot({ path: resolve(out, 'stat-tree-360.png') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Monk skill tree', exact: true })).toBeFocused();
  if (width === 360) {
    await page.reload();
    const trainedHealth = await buildHealth(page, nav);
    await expect(page.locator('[data-class="monk"]')).toContainText('Chosen path · Gale Fist');
    await page.getByRole('button', { name: 'Mage skill tree', exact: true }).click();
    const mage = page.getByRole('dialog', { name: 'Mage skill tree', exact: true });
    await expect(mage.getByRole('button', { name: 'Combat paths', exact: true })).toHaveAccessibleDescription('2 skill points');
    await mage.getByRole('button', { name: 'Stat tree', exact: true }).click();
    await mage.getByRole('button', { name: 'Upgrade Ward strength' }).click();
    await mage.getByRole('button', { name: 'Save changes' }).click();
    await expect(mage.getByRole('status')).toHaveText('Build saved.');
    await mage.getByRole('button', { name: 'Close skill tree' }).click();
    await page.getByRole('button', { name: 'Monk skill tree', exact: true }).click();
    await expect(statTab).toHaveAttribute('aria-pressed', 'true');
    await skills.getByRole('button', { name: 'Reset skill tree' }).click();
    const reset = page.getByRole('dialog', { name: 'Reset Monk skill tree' });
    await expect(reset).toContainText('Refund 1 skill point and 1 stat point');
    await reset.getByRole('button', { name: 'Keep build' }).click();
    await combatTab.click();
    await expect(paths.getByRole('button', { name: 'Stone Form Preview only' })).toBeVisible();
    await skills.getByRole('button', { name: 'Reset skill tree' }).click();
    await reset.getByRole('button', { name: 'Confirm reset' }).click();
    await expect(combatTab).toHaveAccessibleDescription('2 skill points');
    await paths.getByRole('button', { name: /Stone Form/ }).click();
    await skills.getByRole('button', { name: /Choose Stone Form/ }).click();
    await skills.getByRole('button', { name: 'Save changes' }).click();
    await expect(paths.getByRole('button', { name: 'Gale Fist Preview only' })).toBeVisible();
    await skills.getByRole('button', { name: 'Close skill tree' }).click();
    assert.equal(trainedHealth - await buildHealth(page, nav), 15, 'Refunding the Health rank updates the equipped build');
    await page.getByRole('button', { name: 'Mage skill tree', exact: true }).click();
    await mage.getByRole('button', { name: 'Stat tree', exact: true }).click();
    await expect(mage.locator('.stat-track').filter({ hasText: 'Ward strength' })).toContainText('Rank 1/6');
    await mage.getByRole('button', { name: 'Close skill tree' }).click();
  }
}

async function checkClassSwitch(page, nav) {
  const skills = page.getByRole('dialog', { name: 'Monk skill tree', exact: true });
  await nav.getByRole('button', { name: 'Adventure', exact: true }).click();
  await page.getByRole('button', { name: /^Push Greenfields$/ }).click();
  await page.clock.runFor(content.snapshot.config.restMs + 32);
  await nav.getByRole('button', { name: 'Character', exact: true }).click();
  await page.getByRole('button', { name: 'Make Mage active', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Switch queued', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Monk skill tree', exact: true }).click();
  await skills.getByRole('button', { name: 'Combat paths', exact: true }).click();
  const crossPalm = skills.getByRole('button', { name: /^Cross Palm,/ });
  await crossPalm.click();
  for (let seconds = 0; seconds < 60 && await page.locator('[data-role="Active"][data-class="monk"]').count(); seconds++)
    await page.clock.runFor(1000);
  await expect(page.locator('[data-role="Active"][data-class="mage"]')).toBeVisible();
  await expect(crossPalm).toHaveAttribute('aria-pressed', 'true');
}

async function checkBankedMage(browser, level) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    const profile = createProfile(content, { name: 'Adventurer', activeClassId: 'mage', alternateClassId: 'monk', masterSeed: 42, nowWallMs: Date.now() });
    profile.character.level = level;
    profile.character.xp = content.levelTotals[level - 1];
    profile.character.masteryXp.mage = content.masteryTotals(content.classDef('mage').masteryTrackId)[5];
    profile.character.huntTalentClasses = ['mage'];
    const tree = content.talentTrees.get('mage');
    const talentIds = [
      ...tree.branches[0].nodes.slice(0, 2).map(node => node.id),
      ...tree.statTracks.flatMap(track => track.ranks.slice(0, { Attack: 5, 'Burn damage': 2, 'Ward strength': 2 }[track.name] ?? 0).map(rank => rank.id)),
    ];
    assert.equal(applyCommand(profile, content, { type: 'setTalents', classId: 'mage', talentIds }, { contentTimeMs: Date.now() }).ok, true);
    await openFixture(page, profile);
    await page.getByRole('button', { name: 'Character', exact: true }).click();
    const card = page.getByRole('button', { name: 'Mage skill tree', exact: true });
    await expect(card).toHaveAccessibleDescription(level === 9 ? 'Fire Ring at Lv 16 0 stat points' : 'Combat skill ready 7 stat points ready');
    if (level === 9) await page.screenshot({ path: resolve(out, 'mage-level-9-card.png') });
    await card.tap();
    const mage = page.getByRole('dialog', { name: 'Mage skill tree', exact: true });
    const selected = mage.getByRole('region', { name: 'Selected skill' });
    const paths = mage.getByRole('group', { name: 'Skill paths' });
    const combatTab = mage.getByRole('button', { name: 'Combat paths', exact: true });
    const statTab = mage.getByRole('button', { name: 'Stat tree', exact: true });
    await expect(selected.getByRole('heading', { name: 'Fire Ring' })).toBeInViewport();
    const learn = selected.getByRole('button', { name: /Learn Fire Ring/ });
    if (level === 9) {
      await expect(combatTab).toHaveAccessibleDescription('2 skill points');
      await expect(statTab).toHaveAccessibleDescription('0 stat points');
      await expect(mage.getByText('2 skill points banked for future skills.')).toBeInViewport();
      await expect(selected.getByText('Requires character level 16.')).toBeInViewport();
      await expect(learn).toHaveCount(0);
      await mage.screenshot({ path: resolve(out, 'mage-level-9-combat-path.png') });
      const spark = mage.getByRole('button', { name: 'Cinder Spark, level 2, Learned', exact: true });
      await spark.tap();
      await expect(spark).toHaveAttribute('aria-pressed', 'true');
      await expect(selected.getByText(/40% chance to kindle an ember/)).toBeInViewport();
      await mage.getByRole('button', { name: 'Cinder Spark IV, level 40, Locked', exact: true }).tap();
      await expect(selected.getByText('Requires character level 40.')).toBeVisible();
      await paths.getByRole('button', { name: 'Mirrorcraft Preview only' }).tap();
      await expect(selected.getByRole('heading', { name: 'Mirror Veil' })).toBeVisible();
      await expect(selected.getByText(/ward worth 8% of max HP/)).toBeVisible();
      await expect(selected.getByText('Reset the skill tree to leave Cinderweaving.')).toBeVisible();
      await statTab.tap();
      await expect(mage.getByText('Next stat point at level 10')).toBeInViewport();
      await expect(mage.getByRole('button', { name: /Upgrade/ })).toHaveCount(0);
      await mage.screenshot({ path: resolve(out, 'mage-level-9-stat-tree.png') });
    } else {
      await expect(combatTab).toHaveAccessibleDescription('3 skill points');
      await expect(learn).toBeEnabled();
      await learn.tap();
      await expect(combatTab).toHaveAccessibleDescription('2 skill points');
      await expect(selected.getByRole('heading', { name: 'Flashover' })).toBeVisible();
      await mage.getByRole('button', { name: 'Discard', exact: true }).tap();
      await expect(selected.getByRole('heading', { name: 'Fire Ring' })).toBeVisible();
      await learn.tap();
      await mage.getByRole('button', { name: 'Save changes' }).tap();
      await expect(mage.getByRole('status')).toHaveText('Build saved.');
    }
    report.cases.push({ width: 390, height: 844, mageLevel: level });
    console.log(`PASS Mage level ${level}: combat unlock and separate stat points.`);
  } finally { await context.close(); }
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [width, height] of [[1280, 800], [320, 568], [360, 640], [390, 844], [640, 360]]) {
    const touch = width < 1280;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    try {
      const page = await context.newPage();
      if (width === 390) {
        const now = Date.now();
        await page.clock.install({ time: now });
        await page.clock.pauseAt(now + 1000);
      }
      page.on('pageerror', error => report.errors.push(error.message));
      const profile = createProfile(content, { name: 'Menus', activeClassId: 'monk', alternateClassId: 'mage', masterSeed: 42, nowWallMs: Date.now() });
      profile.character.level = 5;
      profile.character.xp = content.levelTotals[4];
      profile.character.masteryXp.monk = content.masteryTotals(content.classDef('monk').masteryTrackId)[5];
      const items = CONTENT.items.filter(item => item.classId === 'monk');
      for (const item of items) {
        const copy = createInstance(profile, item.id, { isNew: true });
        if (item.rarity === 'legendary' && !profile.equipment[item.slot]) profile.equipment[item.slot] = copy.id;
      }
      const duplicate = items.find(item => item.slot === 'weapon' && item.rarity === 'common');
      for (let n = 0; n < 20; n++) createInstance(profile, duplicate.id, { isNew: false });
      await openFixture(page, profile);
      const nav = page.getByRole('navigation', { name: 'Game navigation', exact: true });
      if (skillsOnly) {
        await nav.getByRole('button', { name: 'Character', exact: true }).click();
        await checkSkillTree(page, nav, width);
        if (width === 390) await checkClassSwitch(page, nav);
        report.cases.push({ width, height, skills: true });
        console.log(`PASS ${width}×${height}: skill paths and stat training.`);
        continue;
      }
      await nav.getByRole('button', { name: 'Gear', exact: true }).click();
      await expect(page.locator('.slot-card')).toHaveCount(6);
      const crowded = await page.locator('.slot-card').evaluateAll(cards => cards.flatMap(card => {
        const bounds = card.getBoundingClientRect();
        const fields = [...card.querySelectorAll('.slot-label,.badge-dot,.item-icon,.item-name,.slot-effect,.queued-slot,.tag.locked')];
        const rects = fields.map(field => field.getBoundingClientRect());
        return fields.flatMap((field, i) => {
          const box = rects[i];
          const outside = box.left < bounds.left - .5 || box.right > bounds.right + .5
            || box.top < bounds.top - .5 || box.bottom > bounds.bottom + .5;
          const overlap = rects.slice(i + 1).some(other => Math.min(box.right, other.right) - Math.max(box.left, other.left) > .5
            && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > .5);
          return outside || overlap || field.scrollWidth > field.clientWidth + 1 ? [card.dataset.slot + '/' + field.className] : [];
        });
      }));
      assert.deepEqual(crowded, [], `Overlapping or clipped loadout fields at ${width}×${height}`);
      const scroll = await page.locator('.gear-screen').evaluate(el => el.scrollHeight - el.clientHeight);
      await page.screenshot({ path: resolve(out, `gear-${width}.png`) });
      if (height >= 568) {
        assert(scroll <= 2, `${width}×${height}: gear overview requires ${scroll}px scrolling`);
        const board = await page.locator('.compact-loadout').boundingBox();
        const bar = await nav.boundingBox();
        const gap = bar.y - board.y - board.height;
        assert(gap >= 0 && gap <= 20, `Unused space below Loadout at ${width}×${height}: ${gap}px`);
      }
      await page.getByRole('button', { name: 'Build summary', exact: true }).click();
      const summary = page.getByRole('dialog', { name: 'Build summary', exact: true });
      await expect(summary.locator('.stat')).toHaveCount(6);
      await expect(summary.locator('details[open]')).toHaveCount(0);
      await summary.getByText(/^Gear effects ·/).click();
      await expect(summary.getByRole('list', { name: 'Gear effects' }).locator('li')).toHaveCount(6);
      await summary.getByRole('button', { name: /^Inspect / }).first().click();
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await page.getByRole('button', { name: 'Close equipment', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Appearance', exact: true })).toHaveCount(0);
      const back = () => page.evaluate(() => window.__ember.back());
      const equipment = page.getByRole('dialog', { name: 'Equipment', exact: true });
      await page.locator('[data-slot="weapon"]').click();
      await equipment.getByLabel('Only NEW').check();
      await equipment.getByRole('button', { name: 'Next items' }).click();
      const slotPage = await equipment.locator('.menu-pages > span').innerText();
      await equipment.locator('.slot-inventory .list-item:not(.equipped)').first().click();
      await expect(equipment.locator('.equip-cta')).toBeVisible();
      assert.equal(await back(), true);
      await expect(equipment.getByRole('heading', { name: 'Weapon', exact: true })).toBeVisible();
      await expect(equipment.getByLabel('Only NEW')).toBeChecked();
      await expect(equipment.locator('.menu-pages > span')).toHaveText(slotPage);
      assert.equal(await back(), true);
      await expect(equipment).toHaveCount(0);

      await page.locator('.inventory-entry').click();
      const inventory = page.getByRole('dialog', { name: 'Gear inventory', exact: true });
      const outfit = inventory.getByRole('figure', { name: 'Current outfit' }).locator('[data-appearance]');
      await expect(outfit).toBeInViewport();
      await expect(outfit).toHaveAttribute('data-appearance', await page.locator('.header [data-appearance]').getAttribute('data-appearance'));
      await expect(inventory.locator('.inventory-item')).toHaveCount(6);
      const chest = profile.inventory.instances.find(copy => copy.id === profile.equipment.chest);
      await checkItemInspection(page, inventory, content.item(chest.baseId), touch, width);
      await expect(inventory.getByRole('button', { name: 'Next items', exact: true })).toBeInViewport();
      const firstPage = await inventory.locator('[data-base-id]').evaluateAll(nodes => nodes.map(n => n.dataset.baseId));
      await inventory.getByRole('button', { name: 'Next items', exact: true }).click();
      assert.notDeepEqual(await inventory.locator('[data-base-id]').evaluateAll(nodes => nodes.map(n => n.dataset.baseId)), firstPage);
      await inventory.getByRole('searchbox').fill(duplicate.name);
      await inventory.getByRole('button', { name: `Manage copies of ${duplicate.name}`, exact: true }).click();
      await expect(inventory.locator('.gear-copy')).toHaveCount(4);
      const firstChoice = inventory.getByRole('checkbox', { name: /^Select for salvage copy/ }).first();
      const selectedName = await firstChoice.getAttribute('aria-label');
      await firstChoice.check();
      await inventory.getByRole('button', { name: 'Next copies', exact: true }).click();
      await inventory.getByRole('checkbox', { name: /^Select for salvage copy/ }).first().check();
      await inventory.getByRole('button', { name: 'Previous copies', exact: true }).click();
      await expect(inventory.getByRole('checkbox', { name: selectedName, exact: true })).toBeChecked();
      await expect(inventory.getByRole('region', { name: 'Inventory salvage selection' })).toContainText('2 copies selected');
      await inventory.getByRole('button', { name: 'Clear selection', exact: true }).click();
      assert.equal(await back(), true);
      await inventory.getByRole('button', { name: `Compare ${duplicate.name}`, exact: true }).click();
      assert.equal(await back(), true);
      await expect(inventory.getByRole('searchbox')).toHaveValue(duplicate.name);
      await inventory.getByRole('button', { name: `Compare ${duplicate.name}`, exact: true }).click();
      await expect(equipment.getByText('No special effect', { exact: true })).toBeVisible();
      await expect(equipment.getByRole('button', { name: `Equip ${duplicate.name}`, exact: true })).toBeEnabled();
      await equipment.getByRole('button', { name: `Equip ${duplicate.name}`, exact: true }).click();
      await expect(inventory.getByRole('searchbox')).toHaveValue(duplicate.name);
      await expect(outfit).toHaveAttribute('data-appearance', new RegExp(duplicate.id));
      await inventory.getByRole('button', { name: 'Close inventory', exact: true }).click();
      await expect(page.locator('[data-slot="weapon"]')).toContainText(duplicate.name);

      await page.getByRole('button', { name: 'Forge', exact: true }).click();
      const forge = page.getByRole('dialog', { name: 'Forge', exact: true });
      if (height >= 568) await expect(forge.getByTestId('forge-review')).toBeInViewport();
      assert(await forge.evaluate(el => el.querySelector('[data-testid="forge-review"]').compareDocumentPosition(el.querySelector('.forge-items')) & Node.DOCUMENT_POSITION_FOLLOWING));
      await forge.getByRole('button', { name: 'Close Forge', exact: true }).click();
      await nav.getByRole('button', { name: 'Character', exact: true }).click();
      await expect(page.locator('.character-screen details[open]')).toHaveCount(0);
      await page.screenshot({ path: resolve(out, `character-${width}.png`) });
      if (height >= 568) await expect(page.getByRole('button', { name: 'Make Mage active', exact: true })).toBeInViewport();
      await checkSkillTree(page, nav, width);
      await page.locator('.class-card').first().getByText('Techniques & combat effects', { exact: true }).click();
      await expect(page.locator('.class-card').first().locator('.technique').first()).toBeVisible();
      await nav.getByRole('button', { name: 'Challenges', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Ashen King ladder', exact: true })).toBeVisible();
      await page.getByRole('group', { name: 'Challenge categories' }).getByRole('button', { name: 'Hunts', exact: true }).click();
      const hunts = page.getByRole('region', { name: 'Weekly Hunts', exact: true });
      await expect(hunts).toContainText('Brambleback Signet');
      const categories = page.getByRole('group', { name: 'Challenge categories' });
      assert.equal(await categories.locator('button').evaluateAll(buttons => new Set(buttons.map(b => b.offsetTop)).size), 1);
      if (width === 390) {
        await expect(hunts.locator('.encounter-heading .menu-backdrop').first()).toBeVisible();
        const scroll = await hunts.evaluate(el => { const main = el.closest('main'); main.scrollTop = 90; return main.scrollTop; });
        assert(scroll > 0);
        await nav.getByRole('button', { name: 'Character', exact: true }).click();
        await nav.getByRole('button', { name: 'Challenges', exact: true }).click();
        assert.equal(await hunts.evaluate(el => el.closest('main').scrollTop), scroll);
        await nav.getByRole('button', { name: 'Challenges', exact: true }).click();
        assert.equal(await hunts.evaluate(el => el.closest('main').scrollTop), 0);
      }
      await expect(hunts.getByRole('button', { name: 'Clear Greenfields', exact: true })).toBeDisabled();
      for (const name of ['Solo boss', 'Rifts', 'Trials', 'Seasons', 'Hunts']) {
        await categories.getByRole('button', { name, exact: true }).click();
        await expect(page.locator('main:visible .enemy-portrait, main:visible .combat-host, .encounter-heading img:not(.menu-backdrop)')).toHaveCount(0);
      }
      await page.getByRole('group', { name: 'Challenge categories' }).getByRole('button', { name: 'Trials', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Promotion trials', exact: true })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Ashen King ladder', exact: true })).toHaveCount(0);
      await page.getByRole('group', { name: 'Challenge categories' }).getByRole('button', { name: 'Seasons', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Seasons', exact: true })).toBeVisible();
      await nav.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('button', { name: /save management|back up save|restore backup|restart save/i })).toHaveCount(0);
      await page.locator('.menu-encyclopedia').click();
      const guide = page.getByRole('group', { name: 'Encyclopedia categories' });
      for (const name of ['Bestiary', 'Challenges']) {
        await guide.getByRole('button', { name, exact: true }).click();
        const portraits = page.locator('.entry-art .enemy-portrait img');
        await expect(portraits.first()).toBeVisible();
        assert(await portraits.evaluateAll(images => images.every(img => img.getAnimations().length === 0)));
      }
      await page.getByRole('group', { name: 'Encyclopedia categories' }).getByRole('button', { name: 'Gear', exact: true }).click();
      await expect(page.locator('.encyclopedia-entry')).toHaveCount(8);
      await page.getByRole('button', { name: 'Next entries', exact: true }).click();
      await page.getByRole('searchbox').fill(duplicate.name);
      await expect(page.locator('.encyclopedia-entry')).toHaveCount(1);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal page overflow');
      assert(await page.locator('.encyclopedia-screen').evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal menu overflow');
      if (width === 390) await checkClassSwitch(page, nav);
      report.cases.push({ width, height, gearScroll: scroll, gearActions: true, retainedSelectionAndFilters: true, classes: true, challengeCategories: true, encyclopedia: true });
      console.log(`PASS ${width}×${height}: gear ${scroll}px scroll, inventory/copy pages, equip, classes, challenges and encyclopedia.`);
    } finally { await context.close(); }
  }
  if (skillsOnly) for (const level of [9, 16]) await checkBankedMage(browser, level);
  assert.deepEqual(report.errors, []);
} finally {
  writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2));
  await browser?.close(); await server.httpServer.close();
}
