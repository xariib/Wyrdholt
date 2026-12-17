// Built browser, disposable saves: compact menus, paging and retained gear actions.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { chromium, expect } from 'playwright/test';
import { CONTENT } from '@emberbound/game-content';
import { applyCommand, dailyHuntsAt, ContentIndex, createInstance, createProfile, serializeSave, startRun } from '@emberbound/game-core';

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
    await page.mouse.move(0, 0);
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

async function openTree(page, hero, kind) {
  const name = hero + ' ' + kind + ' tree';
  await page.getByRole('button', { name, exact: true }).click();
  const dialog = page.getByRole('dialog', { name, exact: true });
  await expect(dialog.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^(Combat paths|Skill tree|Stat tree)$/i })).toHaveCount(0);
  await expect(dialog.getByRole('group', { name: 'Compare combat paths' })).toHaveCount(kind === 'skill' ? 1 : 0);
  await expect(dialog.getByRole('region', { name: 'Core stats' })).toHaveCount(kind === 'stat' ? 1 : 0);
  return dialog;
}

async function checkSkillTree(page, nav, width) {
  const characterNav = nav.getByRole('button', { name: 'Character', exact: true });
  const skillBadge = characterNav.locator('.nav-badge');
  await expect(skillBadge).toHaveText('1');
  await expect(characterNav).toHaveAccessibleDescription('1 skill ready to learn');
  const skills = await openTree(page, 'Monk', 'skill');
  const paths = skills.getByRole('group', { name: 'Compare combat paths' });
  const gale = paths.getByRole('button', { name: 'Gale Fist' });
  const stone = paths.getByRole('button', { name: 'Stone Form' });
  const combatStatus = skills.locator('header [aria-live]');
  await page.keyboard.press('Tab');
  assert(await skills.evaluate(el => el.contains(document.activeElement)), 'Keyboard focus left the skill tree');
  await expect(combatStatus).toHaveText('1 skill ready');
  await expect(gale).toHaveAccessibleDescription(/Fast combos and group damage.*Lv 30 · Wheel Kick/);
  await expect(stone).toHaveAccessibleDescription(/Healing, counters, and armor piercing.*Lv 30 · Stone Breaker/);
  const galeRoadmap = skills.getByRole('list', { name: 'Gale Fist skills in order' });
  const stoneRoadmap = skills.getByRole('list', { name: 'Stone Form skills in order' });
  const detail = skills.getByRole('region', { name: 'Skill details' });
  const galeStep = galeRoadmap.getByRole('button', { name: /^Gale Step, level 2/ });
  const mendingPalm = stoneRoadmap.getByRole('button', { name: /^Mending Palm, level 2/ });
  await expect(galeRoadmap.getByRole('listitem')).toHaveCount(7);
  await expect(stoneRoadmap.getByRole('listitem')).toHaveCount(7);
  await expect(galeStep).toBeInViewport({ ratio: 1 });
  await expect(mendingPalm).toBeInViewport({ ratio: 1 });
  await expect(skills.getByRole('button', { name: /Choose Gale Fist/ })).toBeInViewport({ ratio: 1 });
  assert(await skills.locator('.skill-map-scroll').evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal skill map overflow');
  await expect.poll(() => galeStep.or(mendingPalm).evaluateAll(([left, right]) =>
    Math.abs(left.getBoundingClientRect().top - right.getBoundingClientRect().top)), {
    message: 'Both paths show the same level on one row',
  }).toBeLessThan(1);
  await expect.poll(() => galeRoadmap.locator('img').evaluateAll(images => images.every(img => img.complete && img.naturalWidth > 0))).toBe(true);
  const lightHands = galeRoadmap.getByRole('button', { name: 'Light Hands, level 8', exact: true });
  await expect(detail).toContainText('Every fourth hit grants');
  await lightHands.click();
  await expect(detail).toContainText('Learn Gale Step first');
  await expect(detail.getByRole('button', { name: /Learn Light Hands/ })).toHaveCount(0);
  await detail.getByRole('button', { name: 'Go to Gale Step' }).click();
  await expect(detail.getByRole('button', { name: /Choose Gale Fist/ })).toBeFocused();
  await stone.focus();
  await page.keyboard.press('Enter');
  await expect(stone).toHaveAttribute('aria-pressed', 'true');
  await expect(detail).toContainText('Every third hit heals');
  await galeRoadmap.getByRole('button', { name: 'Wheel Kick, level 30, signature skill', exact: true }).click();
  await expect(detail).toContainText('Signature skill · Lv 30');
  await expect(detail).toContainText('Every sixth attack hits all surviving enemies');
  await galeRoadmap.getByRole('button', { name: 'Cross Palm IV, level 40' }).click();
  await expect(detail).toContainText('Learn Cross Palm III first');
  await expect(detail).toBeInViewport();
  if (width === 360) {
    await skills.getByRole('button', { name: 'How points work' }).tap();
    const rules = page.getByRole('dialog', { name: 'How points work' });
    await expect(rules).toContainText('levels 2, 5, 8, 16, 23, 30');
    await expect(rules).not.toContainText('stat point');
    await rules.getByRole('button', { name: 'Done' }).tap();
  }
  await gale.click();
  if (width === 390) await skills.screenshot({ path: resolve(out, 'compare-paths-390.png') });
  await skills.getByRole('button', { name: /Choose Gale Fist/ }).click();
  await expect(skills.getByRole('group', { name: 'Unsaved changes' })).toBeVisible();
  await expect(skills.getByRole('button', { name: 'Review changes' })).toBeInViewport({ ratio: 1 });
  await expect(combatStatus).toHaveText('Next at Lv 8');
  await expect(galeStep).toHaveAttribute('data-state', 'draft');
  await expect(skillBadge).toHaveText('1');
  if (width === 390) {
    await page.keyboard.press('Escape');
    const discard = page.getByRole('dialog', { name: 'Discard unsaved changes' });
    await discard.getByRole('button', { name: 'Keep editing' }).click();
    await expect(galeStep).toHaveAttribute('data-state', 'draft');
  }
  await skills.getByRole('button', { name: 'Save changes' }).click();
  await expect(skills.getByRole('status')).toHaveText('Build saved.');
  await expect(combatStatus).toHaveText('Next at Lv 8');
  await expect(galeStep).toHaveAttribute('data-state', 'learned');
  await expect(skillBadge).toHaveCount(0);
  await expect(gale).toHaveAccessibleDescription(/Chosen path/);
  await expect(stone).toHaveAccessibleDescription(/Preview only/);
  await mendingPalm.click();
  await expect(detail).toContainText('Reset the skill tree to leave Gale Fist.');
  await expect(skills.getByRole('button', { name: /Choose Stone Form/ })).toHaveCount(0);
  await gale.click();
  await expect(lightHands).toBeInViewport({ ratio: 1 });
  if (width === 640) await expect(galeStep).toBeInViewport({ ratio: 1 });
  await skills.screenshot({ path: resolve(out, `skills-${width}.png`) });
  await expect(lightHands).toHaveAttribute('aria-current', 'step');
  await expect(lightHands).toHaveAttribute('aria-pressed', 'true');
  await expect(detail).toContainText('Requires character level 8');
  await expect(detail.getByRole('button', { name: /Learn Light Hands/ })).toHaveCount(0);
  await skills.getByRole('button', { name: 'Close skill tree' }).click();
  await expect(page.getByRole('button', { name: 'Monk skill tree', exact: true })).toBeFocused();
  const stats = await openTree(page, 'Monk', 'stat');
  await expect(stats.getByRole('region', { name: 'Monk techniques' })).toContainText('Rhythm healing');
  const healthTrack = stats.getByRole('article', { name: 'Health', exact: true });
  const currentHealth = healthTrack.locator('.stat-current');
  const nextHealth = healthTrack.locator('.stat-next');
  const previousHp = Number((await currentHealth.innerText()).split(' ')[0]);
  await expect(nextHealth).toHaveText(`${previousHp + 15} HP`);
  for (const track of await stats.getByRole('article').all()) await expect(track).toBeInViewport({ ratio: 1 });
  await stats.getByRole('button', { name: 'Upgrade Health', exact: true }).click();
  await expect(healthTrack).toHaveAttribute('data-staged', 'true');
  await expect(currentHealth).toHaveText(`${previousHp + 15} HP`);
  await expect(nextHealth).toHaveText(`${previousHp + 30} HP`);
  for (const track of await stats.getByRole('article').all()) await expect(track).toBeInViewport({ ratio: 1 });
  await stats.getByRole('button', { name: 'Save changes' }).click();
  await expect(stats.getByRole('status')).toHaveText('Build saved.');
  await expect(healthTrack).toHaveAttribute('data-staged', 'false');
  await expect(stats.locator('header [aria-live]')).toHaveText('4 stat points');
  await expect(stats.getByRole('button', { name: 'Upgrade Armor', exact: true })).toBeEnabled();
  assert(await stats.locator('.skill-stats').evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal stat tree overflow');
  if (width === 360) {
    await stats.screenshot({ path: resolve(out, 'stat-tree-360.png') });
    await stats.getByRole('button', { name: 'Rhythm healing details' }).tap();
    const rhythm = page.getByRole('dialog', { name: 'Rhythm healing details' });
    await expect(rhythm).toContainText('Restoring Rhythm heals for an extra 5% of Attack per rank.');
    await rhythm.getByRole('button', { name: 'Done' }).tap();
    await expect(stats.getByRole('button', { name: 'Rhythm healing details' })).toBeFocused();
    await stats.getByRole('button', { name: 'How points work' }).tap();
    const rules = page.getByRole('dialog', { name: 'How points work' });
    await expect(rules).toContainText('one stat point per class');
    await expect(rules).not.toContainText('skill point');
    await rules.getByRole('button', { name: 'Done' }).tap();
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Monk stat tree', exact: true })).toBeFocused();
  if (width === 360) {
    await page.reload();
    const trainedHealth = await buildHealth(page, nav);
    await expect(page.locator('[data-class="monk"] .class-head')).toContainText('Gale Fist');
    await expect(page.getByRole('button', { name: 'Mage skill tree', exact: true })).toHaveCount(0);
    await expect(skillBadge).toHaveCount(0);
    await openTree(page, 'Monk', 'stat');
    await stats.getByRole('button', { name: 'Reset both trees' }).click();
    const reset = page.getByRole('dialog', { name: 'Reset both Monk trees' });
    await expect(reset).toContainText('Refund 1 skill point and 1 stat point');
    await reset.getByRole('button', { name: 'Keep build' }).click();
    await stats.getByRole('button', { name: 'Close stat tree' }).click();
    await openTree(page, 'Monk', 'skill');
    await expect(stone).toHaveAccessibleDescription(/Preview only/);
    await stone.click();
    await skills.getByRole('button', { name: 'Review reset' }).click();
    await reset.getByRole('button', { name: 'Confirm reset' }).click();
    await expect(combatStatus).toHaveText('1 skill ready');
    await expect(skillBadge).toHaveText('1');
    await skills.getByRole('button', { name: /Choose Stone Form/ }).click();
    await skills.getByRole('button', { name: 'Save changes' }).click();
    await expect(gale).toHaveAccessibleDescription(/Preview only/);
    await skills.getByRole('button', { name: 'Close skill tree' }).click();
    assert.equal(trainedHealth - await buildHealth(page, nav), 15, 'Refunding the Health rank updates the equipped build');
    await page.getByRole('button', { name: 'Switch to Mage', exact: true }).click();
    await expect(skillBadge).toHaveText('1');
    const mageSkills = await openTree(page, 'Mage', 'skill');
    await expect(mageSkills.locator('header [aria-live]')).toHaveText('1 skill ready');
    await mageSkills.getByRole('button', { name: 'Close skill tree' }).click();
    const mage = await openTree(page, 'Mage', 'stat');
    const ward = mage.getByRole('article', { name: 'Ward strength' });
    await expect(ward.locator('.stat-current')).toHaveText('7% Attack');
    await expect(ward.locator('.stat-next')).toHaveText('10% Attack');
    await mage.getByRole('button', { name: 'Upgrade Ward strength' }).click();
    await mage.getByRole('button', { name: 'Save changes' }).click();
    await expect(mage.getByRole('status')).toHaveText('Build saved.');
    await expect(mage.locator('.stat-track').filter({ hasText: 'Ward strength' })).toContainText('Rank 1/6');
    await mage.getByRole('button', { name: 'Close stat tree' }).click();
    await page.getByRole('button', { name: 'Switch to Monk', exact: true }).click();
  }
}

async function checkClassSwitch(page, nav) {
  const skills = page.getByRole('dialog', { name: 'Monk skill tree', exact: true });
  await nav.getByRole('button', { name: 'Adventure', exact: true }).click();
  await page.getByRole('button', { name: /^Push Greenfields$/ }).click();
  await page.clock.runFor(content.snapshot.config.restMs + 32);
  await nav.getByRole('button', { name: 'Character', exact: true }).click();
  await page.getByRole('button', { name: 'Switch to Mage', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Switch to Mage queued', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Monk skill tree', exact: true }).click();
  const stone = skills.getByRole('button', { name: 'Stone Form', exact: true });
  await stone.click();
  for (let seconds = 0; seconds < 60 && await page.locator('[data-role="Active"][data-class="monk"]').count(); seconds++)
    await page.clock.runFor(1000);
  await expect(page.locator('[data-role="Active"][data-class="mage"]')).toBeVisible();
  await expect(skills).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mage skill tree', exact: true })).toBeVisible();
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
    const monkTree = content.talentTrees.get('monk');
    const monkTalents = monkTree.branches[0].nodes.slice(0, level === 9 ? 2 : 3).map(node => node.id);
    assert.equal(applyCommand(profile, content, { type: 'setTalents', classId: 'monk', talentIds: monkTalents }, { contentTimeMs: Date.now() }).ok, true);
    await openFixture(page, profile);
    const characterNav = page.getByRole('navigation', { name: 'Game navigation' }).getByRole('button', { name: 'Character', exact: true });
    const skillBadge = characterNav.locator('.nav-badge');
    if (level === 9) {
      await expect(skillBadge).toHaveCount(0);
    } else {
      await expect(skillBadge).toHaveText('1');
      await expect(characterNav).toHaveAccessibleDescription('1 skill ready to learn');
      await page.screenshot({ path: resolve(out, 'nav-skill-ready-390.png') });
    }
    await characterNav.click();
    const card = page.getByRole('button', { name: 'Mage skill tree', exact: true });
    await expect(card).toHaveAccessibleDescription(level === 9 ? 'Fire Ring at Lv 16' : 'Combat skill ready');
    const stats = page.getByRole('button', { name: 'Mage stat tree', exact: true });
    await expect(stats).toHaveAccessibleDescription(level === 9 ? 'No upgrades available' : '7 stat points ready');
    const statTree = await openTree(page, 'Mage', 'stat');
    await expect(statTree.locator('header [aria-live]')).toHaveText(level === 9 ? 'Next point at Lv 10' : '7 stat points');
    if (level === 9) {
      await expect(statTree.getByRole('button', { name: /Upgrade/ })).toHaveCount(0);
      const attack = statTree.getByRole('article', { name: 'Attack', exact: true });
      await expect(attack).toContainText('Current');
      await expect(attack.locator('.stat-next')).toHaveCount(0);
      await statTree.screenshot({ path: resolve(out, 'mage-level-9-stat-tree.png') });
    }
    await statTree.getByRole('button', { name: 'Close stat tree' }).click();
    if (level === 9) await page.screenshot({ path: resolve(out, 'mage-level-9-card.png') });
    await card.tap();
    const mage = page.getByRole('dialog', { name: 'Mage skill tree', exact: true });
    const fireRing = mage.getByRole('button', { name: /^Fire Ring, level 16/ });
    const detail = mage.getByRole('region', { name: 'Skill details' });
    const combatStatus = mage.locator('header [aria-live]');
    await expect(fireRing).toHaveAttribute('aria-pressed', 'true');
    await expect(fireRing).toBeInViewport();
    const learn = detail.getByRole('button', { name: /Learn Fire Ring/ });
    if (level === 9) {
      await expect(combatStatus).toHaveText('Next at Lv 16');
      await expect(detail.getByText('Requires character level 16')).toBeInViewport();
      await expect(learn).toHaveCount(0);
      await mage.screenshot({ path: resolve(out, 'mage-level-9-combat-path.png') });
      const spark = mage.getByRole('button', { name: 'Cinder Spark, level 2, learned', exact: true });
      await spark.tap();
      await expect(detail).toContainText('40% chance to kindle an ember');
      await mage.getByRole('button', { name: 'Bellows, level 8, learned' }).tap();
      await detail.getByRole('button', { name: 'Refund Bellows' }).tap();
      await mage.getByRole('button', { name: 'Review changes' }).tap();
      const refundReview = page.getByRole('dialog', { name: 'Review build changes' });
      await expect(refundReview.getByRole('list', { name: 'Combat skill changes' })).toContainText('Bellows Refund');
      await expect(refundReview.getByRole('row', { name: /^Attack / })).toBeVisible();
      await refundReview.getByRole('button', { name: 'Back to tree' }).tap();
      await mage.getByRole('button', { name: 'Discard', exact: true }).tap();
      const finalRank = mage.getByRole('button', { name: 'Cinder Spark IV, level 40', exact: true });
      await finalRank.tap();
      await expect(detail).toContainText('Learn Cinder Spark III first');
      await mage.getByRole('button', { name: 'Mirrorcraft', exact: true }).tap();
      await expect(detail).toContainText('ward worth 8% of max HP');
      await expect(mage.getByText('Reset the skill tree to leave Cinderweaving.')).toBeVisible();
    } else {
      await expect(combatStatus).toHaveText('1 skill ready');
      await mage.getByRole('button', { name: 'Mirrorcraft', exact: true }).tap();
      await expect(detail.getByRole('button', { name: /Learn Mirror Veil/ })).toHaveCount(0);
      await detail.getByRole('button', { name: 'Go to Fire Ring' }).tap();
      await expect(fireRing).toHaveAttribute('aria-pressed', 'true');
      await expect(learn).toBeEnabled();
      await learn.tap();
      await expect(combatStatus).toHaveText('Next at Lv 30');
      await expect(skillBadge).toHaveText('1');
      await expect(mage.getByRole('button', { name: 'Flashover, level 30, signature skill', exact: true })).toHaveAttribute('aria-current', 'step');
      await mage.getByRole('button', { name: 'Discard', exact: true }).tap();
      await expect(combatStatus).toHaveText('1 skill ready');
      await expect(fireRing).toHaveAttribute('aria-current', 'step');
      await learn.tap();
      await mage.getByRole('button', { name: 'Close skill tree' }).tap();
      await page.getByRole('dialog', { name: 'Discard unsaved changes' }).getByRole('button', { name: 'Discard and close' }).tap();
      await expect(mage).toHaveCount(0);
      await expect(skillBadge).toHaveText('1');
      await card.tap();
      await expect(fireRing).toHaveAttribute('aria-current', 'step');
      await learn.tap();
      await mage.getByRole('button', { name: 'Review changes' }).tap();
      const review = page.getByRole('dialog', { name: 'Review build changes' });
      await expect(review.getByRole('list', { name: 'Combat skill changes' })).toContainText('Fire Ring Learn');
      await review.getByRole('button', { name: 'Save changes' }).tap();
      await expect(mage.getByRole('status')).toHaveText('Build saved.');
      await mage.getByRole('button', { name: 'Close skill tree' }).tap();
      await openTree(page, 'Mage', 'stat');
      const health = statTree.getByRole('article', { name: 'Health', exact: true });
      const before = await health.locator('.stat-current').innerText();
      const after = await health.locator('.stat-next').innerText();
      await statTree.getByRole('button', { name: 'Upgrade Health' }).tap();
      const openReview = statTree.getByRole('button', { name: 'Review changes' });
      await openReview.tap();
      await expect(review.getByRole('list', { name: 'Combat skill changes' })).toHaveCount(0);
      await expect(review.getByRole('row', { name: /^Health / }).getByRole('cell')).toHaveText([before, after]);
      await review.screenshot({ path: resolve(out, 'mage-build-review-390.png') });
      await review.getByRole('button', { name: 'Back to tree' }).tap();
      await expect(openReview).toBeFocused();
      await openReview.tap();
      await review.getByRole('button', { name: 'Save changes' }).tap();
      await expect(statTree.getByRole('status')).toHaveText('Build saved.');
      await expect(skillBadge).toHaveCount(0);
    }
    report.cases.push({ width: 390, height: 844, mageLevel: level });
    console.log(`PASS Mage level ${level}: combat unlock and separate stat points.`);
  } finally { await context.close(); }
}

async function checkSkillBadgeOnLevelUp(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 1000);
    const profile = createProfile(content, { name: 'Adventurer', activeClassId: 'monk', alternateClassId: 'mage', masterSeed: 42, nowWallMs: now });
    profile.character.level = 7;
    profile.character.xp = content.levelTotals[7] - 1;
    for (const classId of ['monk', 'mage']) {
      const talentIds = [content.talentTrees.get(classId).branches[0].nodes[0].id];
      assert.equal(applyCommand(profile, content, { type: 'setTalents', classId, talentIds }, { contentTimeMs: now }).ok, true);
    }
    await openFixture(page, profile);
    const nav = page.getByRole('navigation', { name: 'Game navigation' });
    const badge = nav.getByRole('button', { name: 'Character', exact: true }).locator('.nav-badge');
    await expect(badge).toHaveCount(0);
    await page.getByRole('button', { name: 'Push Greenfields', exact: true }).tap();
    for (let seconds = 0; seconds < 60 && !(await badge.count()); seconds++) await page.clock.runFor(1000);
    await expect(badge).toHaveText('1');
    report.cases.push({ width: 390, height: 844, skillBadgeLevelUp: 8 });
    console.log('PASS Level 8 unlock: Character badge appears after combat XP.');
  } finally { await context.close(); }
}

async function checkComparisonFit(page, sheet, name) {
  for (const [width, height] of [[320,568], [568,320], [640,360], [320,720], [360,640], [390,844]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => sheet.evaluate(el => {
      const box = selector => el.querySelector(selector).getBoundingClientRect();
      const table = box('.comparison-numbers'), effects = box('.comparison-effects'), actions = box('.comparison-actions');
      el.scrollTop = 100;
      return {
        fits: el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1 && el.scrollTop === 0,
        overlap: table.bottom > effects.top + 1 && table.right > effects.left + 1,
        clearOfActions: Math.max(table.bottom, effects.bottom) <= actions.top + 1 || Math.min(table.top, effects.top) >= actions.bottom - 1,
        insideSheet: Math.max(table.bottom, effects.bottom, actions.bottom) <= el.getBoundingClientRect().bottom + 1,
        belowHeader: Math.min(table.top, effects.top) >= box('.row.spread').bottom - 1,
        readable: parseFloat(getComputedStyle(el.querySelector('.comparison-effects button span')).fontSize) * table.width / el.querySelector('.comparison-numbers').offsetWidth >= 11.9,
      };
    }), { message: `${name} at ${width}×${height}` }).toEqual({ fits:true, overlap:false, clearOfActions:true, insideSheet:true, belowHeader:true, readable:true });
    await expect(sheet.locator('.equip-cta')).toBeInViewport({ ratio: 1 });
    await expect(sheet.getByRole('button', { name: 'Manage copies', exact: true })).toBeInViewport({ ratio: 1 });
  }
}

async function checkLongComparison(browser) {
  const page = await browser.newPage({ viewport: { width:390, height:844 }, isMobile:true, hasTouch:true });
  try {
    const profile = createProfile(content, { name:'Compare', activeClassId:'warrior', alternateClassId:'mage', masterSeed:42, nowWallMs:Date.now() });
    profile.equipment.weapon = createInstance(profile, 'bulwark_kingsfall_mythic', { isNew:false }).id;
    const item = content.item('unique_cinder_spire_warrior_tongue');
    createInstance(profile, item.id, { isNew:true });
    await openFixture(page, profile);
    await page.getByRole('navigation').getByRole('button', { name:/^Gear/ }).tap();
    await page.locator('[data-slot="weapon"]').tap();
    const sheet = page.getByRole('dialog', { name:'Equipment', exact:true });
    await sheet.locator('.slot-inventory .list-item').filter({ hasText:item.name }).tap();
    await sheet.locator('.comparison-effects button').last().tap();
    await expect(page.getByRole('dialog', { name:'Compare effects' }).getByText(item.effect.description, { exact:true })).toBeVisible();
    await page.getByRole('button', { name:'Done', exact:true }).tap();
    await checkComparisonFit(page, sheet, item.name);
  } finally { await page.close(); }
}

async function checkLiveComparison(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 1000);
    const profile = createProfile(content, { name: 'Compare', activeClassId: 'monk', alternateClassId: 'mage', masterSeed: 42, nowWallMs: now });
    const worn = content.item('bulwark_cinderweave_monk');
    const candidate = content.item('unique_darkwood_monk_hush');
    // Two pieces activate Bulwark. A lone chest is correctly marked as an unlinked trait.
    profile.equipment.boots = createInstance(profile, 'bulwark_huntsmans_stride_monk', { isNew: false }).id;
    profile.equipment.chest = createInstance(profile, worn.id, { isNew: false }).id;
    createInstance(profile, candidate.id, { isNew: true });
    const stronger = content.item('bulwark_last_light_vest_monk');
    createInstance(profile, stronger.id, { isNew: false });
    startRun(profile, content, 'greenfields', 'farm', 0);
    await openFixture(page, profile);
    await page.clock.runFor(1750);
    await page.getByRole('navigation').getByRole('button', { name: /^Gear/ }).tap();
    await page.locator('[data-slot="chest"]').tap();
    const sheet = page.getByRole('dialog', { name: 'Equipment', exact: true });
    await sheet.locator('.slot-inventory .list-item').filter({ hasText: candidate.name }).tap();
    const table = sheet.getByRole('table', { name: 'Item stat comparison' });
    const headers = table.getByRole('columnheader');
    await expect(headers.nth(0)).toContainText(worn.name);
    await expect(headers.nth(1)).toHaveText('Change');
    await expect(headers.nth(2)).toContainText(candidate.name);
    for (const [label, before, change, after] of [
      ['Health', '75', '−27', '48'], ['Armor', '16', '−8', '8'], ['Crit chance', '0%', '+2.02 pp', '2.02%'],
    ]) {
      const row = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(label) }) });
      await expect(row.getByRole('cell')).toHaveText([before, after]);
      await expect(row.getByRole('rowheader')).toContainText(change);
    }
    const effects = page.getByRole('dialog', { name:'Compare effects' });
    await sheet.locator('.comparison-effects button').first().tap();
    const leftEffect = effects.getByRole('region', { name: 'Effect lost' });
    const rightEffect = effects.getByRole('region', { name: 'Effect gained' });
    await expect(leftEffect.getByText(worn.effect.description)).toBeInViewport({ ratio: 1 });
    await expect(rightEffect.getByText(candidate.effect.description)).toBeInViewport({ ratio: 1 });
    await effects.getByRole('button', { name:'Done' }).tap();
    await checkComparisonFit(page, sheet, candidate.name);
    await expect(sheet.locator('details')).toHaveCount(0);
    await expect(sheet.locator('.equip-cta')).toBeInViewport({ ratio: 1 });
    await page.clock.runFor(500);
    await page.screenshot({ path: resolve(out, 'compare-hushsilk.png') });

    async function checkAcrossFights() {
      const phases = [];
      let first;
      for (let tick = 0; tick < 160 && phases.length < 3; tick++) {
        await page.clock.runFor(250);
        const { phase, geometry } = await sheet.evaluate(el => {
          const phase = JSON.parse(JSON.parse(window.__ember.exportSave()).payload).adventure.run.phase;
          const top = node => node.getBoundingClientRect().top;
          return { phase, geometry: [el.scrollTop, top(el), top(el.querySelector('.equip-cta')), top(el.querySelector('table'))] };
        });
        if (phase !== phases.at(-1)) phases.push(phase);
        first ??= geometry;
        assert.deepEqual(geometry, first, 'Combat moved the comparison or its reading position');
      }
      assert.equal(phases.length, 3, 'Expected two live fight/rest transitions');
    }
    await checkAcrossFights();
    await sheet.getByRole('button', { name:'Manage copies', exact:true }).tap();
    await expect(sheet.getByRole('region', { name:'Item copies' })).toBeVisible();
    await sheet.getByRole('button', { name:'Back to comparison' }).tap();
    await sheet.locator('.comparison-effects button').last().tap();
    await expect(rightEffect.getByText(candidate.effect.description)).toBeVisible();
    assert.equal(await page.evaluate(() => window.__ember.back()), true);
    await sheet.getByRole('button', { name: 'Back to Chest', exact: true }).tap();
    await sheet.locator('.slot-inventory .list-item').filter({ hasText: stronger.name }).tap();
    await sheet.locator('.comparison-effects button').first().tap();
    const changes = effects;
    await expect(changes.getByRole('region', { name: 'Current effect' })).toContainText(worn.effect.description);
    await expect(changes.getByRole('region', { name: 'Updated effect' })).toContainText(stronger.effect.description);
    console.log('PASS Hushsilk Vest gains, losses and detailed reading position across live fights.');
  } finally { await page.close(); }
}

async function checkRareMonkFusion(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const profile = createProfile(content, { name: 'Forge', activeClassId: 'monk', alternateClassId: 'mage', masterSeed: 123, nowWallMs: Date.now() });
    profile.gold = 1200;
    profile.adventure.zones.darkwood = { ...profile.adventure.zones.greenfields, cleared: true };
    const wraps = ['precision_iron_palm_wraps', 'stillbell_wraps', 'bulwark_iron_palm_wraps',
      'tempo_iron_palm_wraps', 'tempo_iron_palm_wraps', 'iron_palm_wraps'];
    const ids = wraps.map(base => createInstance(profile, base, { isNew: false }).id);
    await openFixture(page, profile);
    await page.getByRole('navigation').getByRole('button', { name: /^Gear/ }).click();
    await page.getByRole('button', { name: 'Forge', exact: true }).click();
    const forge = page.getByRole('dialog', { name: 'Forge', exact: true });
    await forge.getByRole('button', { name: 'Filter equipment' }).click();
    await forge.getByLabel('Forge rarity').selectOption('rare');
    for (const id of wraps) await forge.getByRole('button', { name: 'Add ' + content.item(id).name, exact: true }).click();
    await forge.getByTestId('forge-review').click();
    await expect(forge.getByRole('note')).toContainText('Quickening');
    await forge.getByTestId('forge-submit').click();
    await expect(forge.getByTestId('forge-result')).toBeVisible();
    await expect(forge.getByRole('heading', { name: 'Fusion complete' })).toBeVisible();
    await page.reload();
    await page.locator('.header').waitFor();
    const receipt = await page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload).forge.lastReceipt);
    assert.deepEqual(receipt.consumedIds, ids);
    assert.equal(receipt.gold, 1200);
    assert.equal(receipt.outputRarity, 'epic');
    console.log('PASS six Rare Monk wraps reviewed and forged into one Epic weapon, receipt retained after reload.');
  } finally { await page.close(); }
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  if (!skillsOnly) {
    await checkLongComparison(browser);
    await checkLiveComparison(browser);
    await checkRareMonkFusion(browser);
  }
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
      await summary.getByRole('button', { name: 'Effects', exact: true }).click();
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
      if (height >= 568) await expect(inventory.locator('.inventory-item').first().getByRole('button', { name: /^Compare / })).toBeInViewport({ ratio: 1 });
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
      await expect(equipment.getByRole('region', { name:'Effect gained' })).toContainText('None');
      await expect(equipment.getByRole('button', { name: `Equip ${duplicate.name}`, exact: true })).toBeEnabled();
      await equipment.getByRole('button', { name: `Equip ${duplicate.name}`, exact: true }).click();
      await expect(inventory.getByRole('searchbox')).toHaveValue(duplicate.name);
      await expect(outfit).toHaveAttribute('data-appearance', new RegExp(duplicate.id));
      await inventory.getByRole('button', { name: 'Close inventory', exact: true }).click();
      await expect(page.locator('[data-slot="weapon"]')).toContainText(duplicate.name);

      await page.getByRole('button', { name: 'Forge', exact: true }).click();
      const forge = page.getByRole('dialog', { name: 'Forge', exact: true });
      await expect(forge.getByLabel('Forge rarity')).toHaveCount(0);
      await expect(forge.getByTestId('forge-review')).toHaveCount(0);
      if (height >= 568) await expect(forge.getByRole('button', { name: 'Auto forge' })).toBeInViewport();
      await forge.getByRole('button', { name: 'Close Forge', exact: true }).click();
      await nav.getByRole('button', { name: 'Character', exact: true }).click();
      await expect(page.locator('.character-screen .class-card')).toHaveCount(1);
      await page.screenshot({ path: resolve(out, `character-${width}.png`) });
      if (height >= 568) await expect(page.getByRole('button', { name: 'Switch to Mage', exact: true })).toBeInViewport();
      await checkSkillTree(page, nav, width);
      const characterScreen = page.locator('.character-screen');
      assert(await characterScreen.evaluate(el => el.scrollHeight <= el.clientHeight + 1), `Character overflows at ${width} × ${height}`);
      assert(await characterScreen.getByRole('button', { name: /^Switch to / }).evaluate(el =>
        el.getBoundingClientRect().bottom <= document.querySelector('.nav').getBoundingClientRect().top + 1), 'Switch class is behind navigation');
      const techniques = characterScreen.getByRole('region', { name: 'Mastery techniques' });
      await expect(techniques.locator('.technique').last()).toBeInViewport();
      assert.equal(await characterScreen.evaluate(el => { el.scrollTop = 100; return el.scrollTop; }), 0);
      await nav.getByRole('button', { name: 'Challenges', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Ashen King ladder', exact: true })).toBeVisible();
      await page.getByRole('group', { name: 'Challenge categories' }).getByRole('button', { name: 'Hunts', exact: true }).click();
      const hunts = page.getByRole('region', { name: 'Daily Hunts', exact: true });
      await expect(hunts).toContainText('Clear Greenfields.');
      await expect(hunts).not.toContainText('Brambleback Signet');
      const categories = page.getByRole('group', { name: 'Challenge categories' });
      assert.equal(await categories.locator('button').evaluateAll(buttons => new Set(buttons.map(b => b.offsetTop)).size), 1);
      await expect(hunts.getByRole('button', { name: 'Start Hunt', exact: true })).toHaveCount(0);
      for (const name of ['Solo boss', 'Rifts', 'Trials', 'Hunts']) {
        await categories.getByRole('button', { name, exact: true }).click();
        await expect(page.locator('main:visible .challenge-lock').first()).toBeVisible();
        await expect(page.locator('main:visible .enemy-portrait, main:visible .combat-host, .encounter-heading img:not(.menu-backdrop)')).toHaveCount(0);
      }
      await page.getByRole('group', { name: 'Challenge categories' }).getByRole('button', { name: 'Trials', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Promotion trials', exact: true })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Ashen King ladder', exact: true })).toHaveCount(0);
      await page.getByRole('group', { name: 'Challenge categories' }).getByRole('button', { name: 'Seasons', exact: true }).click();
      await expect(page.getByText('Seasonal boss ladder', { exact: true })).toBeVisible();
      if (!await page.locator('.season-ladder').evaluate(el => el.open)) await page.locator('.season-ladder > summary').click();
      await expect(page.getByRole('region', { name: 'Seasons', exact: true })).toBeVisible();
      await nav.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Reset save', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: /save management|back up save|restore backup|restart save/i })).toHaveCount(0);
      await page.locator('.menu-encyclopedia').click();
      const guide = page.getByRole('group', { name: 'Encyclopedia categories' });
      await page.locator('.encyclopedia-entry').filter({ hasText: 'Warrior' }).click();
      const classGuide = page.getByRole('dialog', { name: 'Warrior', exact: true });
      const chapters = classGuide.getByLabel('Read about');
      await chapters.selectOption('Red Blade');
      const sever = classGuide.getByRole('button', { name: 'Sever, level 30', exact: true });
      await sever.click();
      await expect(sever).toHaveAttribute('aria-pressed', 'true');
      await expect(classGuide.locator('.guide-skill-effect')).toContainText('At two Open Wound stacks');
      await chapters.selectOption('Shieldwall');
      await expect(classGuide.getByRole('button', { name: 'Shield Riposte, level 2' })).toHaveAttribute('aria-pressed', 'true');
      await classGuide.getByRole('button', { name: 'Back', exact: true }).click();
      await guide.getByRole('button', { name: 'Guide', exact: true }).click();
      await page.getByRole('searchbox').fill('fusion recipes');
      await page.getByRole('button', { name: /Fusion recipes/ }).click();
      const recipes = page.getByRole('dialog', { name: 'Fusion recipes' });
      await expect(recipes).toContainText('Mythic');
      await recipes.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(page.getByRole('searchbox')).toHaveValue('fusion recipes');
      for (const name of ['Bestiary', 'Challenges']) {
        await guide.getByRole('button', { name, exact: true }).click();
        if (name === 'Challenges') {
          await expect(page.locator('.encyclopedia-screen .challenge-lock').first()).toBeVisible();
          continue;
        }
        const portraits = page.locator('.entry-art .enemy-portrait img');
        await expect(portraits.first()).toBeVisible();
        assert(await portraits.evaluateAll(images => images.every(img => img.getAnimations().length === 0)));
      }
      await page.getByRole('group', { name: 'Encyclopedia categories' }).getByRole('button', { name: 'Gear', exact: true }).click();
      await expect(page.locator('.encyclopedia-entry')).toHaveCount(4);
      await page.getByRole('button', { name: 'Next entries', exact: true }).click();
      await page.getByRole('searchbox').fill(duplicate.name);
      await expect(page.locator('.encyclopedia-entry')).toHaveCount(1);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal page overflow');
      assert(await page.locator('.encyclopedia-screen').evaluate(el => el.scrollWidth <= el.clientWidth), 'Horizontal menu overflow');
      if (width === 390) {
        await checkClassSwitch(page, nav);
        await nav.getByRole('button', { name: 'Menu', exact: true }).click();
        const reset = page.getByRole('button', { name: 'Reset save', exact: true });
        const confirmation = page.getByRole('dialog', { name: 'Reset local save', exact: true });
        await reset.click();
        await expect(confirmation).toContainText('Menus');
        await page.screenshot({ path: resolve(out, 'reset-390.png') });
        await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(nav).toBeVisible();
        await reset.click();
        await confirmation.getByRole('button', { name: 'Delete character and save', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Begin in Greenfields', exact: true })).toBeVisible();
        await page.reload();
        await expect(page.getByRole('button', { name: 'Begin in Greenfields', exact: true })).toBeVisible();
        profile.character.level = 40;
        profile.character.xp = content.levelTotals[39];
        profile.character.masteryXp.monk = content.masteryTotals(content.classDef('monk').masteryTrackId)[24];
        for (const zone of Object.values(profile.adventure.zones)) {
          Object.assign(zone, { unlocked: true, cleared: true, bestStage: 20, milestone: 15 });
        }
        await openFixture(page, profile);
        await nav.getByRole('button', { name: 'Challenges', exact: true }).click();
        await expect(page.getByRole('region', { name: 'Ashen Crown Artifact' })).toBeVisible();
        const ladder = page.getByRole('region', { name: 'Ashen King ladder' });
        await expect(page.getByRole('button', { name: 'Challenge Tier 1' })).toBeInViewport({ ratio: 1 });
        await ladder.locator('.reward-target summary').click();
        await expect(ladder.locator('.target-info')).toContainText('Guaranteed');
        await ladder.locator('.reward-target summary').click();
        await categories.getByRole('button', { name: 'Hunts', exact: true }).click();
        const huntTime = await page.evaluate(() => Date.now());
        const greenfieldsHunt = dailyHuntsAt(content, Math.max(huntTime, profile.clock.lastSettledWallMs)).find(h => !h.rift && h.boss.unlockZoneId === 'greenfields');
        await expect(hunts).toContainText(content.item(greenfieldsHunt.rewards[profile.character.activeClassId]).name);
        await categories.getByRole('button', { name: 'Rifts', exact: true }).click();
        const rift = page.getByRole('region', { name: 'Rift Hunt' });
        await expect(rift.getByRole('button', { name: 'Enter Rift Hunt' })).toBeInViewport({ ratio: 1 });
        const info = rift.getByRole('button', { name: 'Fight details' });
        await expect(info).toBeInViewport({ ratio: 1 });
        await info.click();
        const fight = page.getByRole('dialog', { name: 'Fight details' });
        await expect(fight).toContainText('Scales to character level');
        await fight.getByRole('button', { name: 'Back' }).click();
        await rift.getByRole('button', { name: /opens next/ }).click();
        await expect(rift.getByRole('button', { name: 'Enter Rift Hunt' })).toHaveCount(0);
        await rift.getByRole('button', { name: /open now/ }).click();
        await rift.getByRole('button', { name: /Rift Arts/ }).click();
        const arts = page.getByRole('dialog', { name: 'Rift Arts' });
        await expect(arts.getByLabel('Rift Arts class')).toBeVisible();
        await arts.getByRole('button', { name: 'Back' }).click();
        await categories.getByRole('button', { name: 'Trials', exact: true }).click();
        await expect(page.getByRole('region', { name: 'Promotion trials' }).getByRole('button', { name: /^Enter / })).toBeEnabled();
      }
      report.cases.push({ width, height, gearScroll: scroll, gearActions: true, retainedSelectionAndFilters: true, classes: true, challengeCategories: true, encyclopedia: true });
      console.log(`PASS ${width}×${height}: gear ${scroll}px scroll, inventory/copy pages, equip, classes, challenges and encyclopedia.`);
    } finally { await context.close(); }
  }
  if (skillsOnly) {
    for (const level of [9, 16]) await checkBankedMage(browser, level);
    await checkSkillBadgeOnLevelUp(browser);
  }
  assert.deepEqual(report.errors, []);
} finally {
  writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2));
  await browser?.close(); await server.httpServer.close();
}
