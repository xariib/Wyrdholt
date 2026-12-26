import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import {
  ContentIndex, Prng, advanceAdventure, applyCommand, cloneProfile, createInstance,
  createProfile, parseSave, prepareBossFight, prepareFight, prepareUniqueEncounter,
  serializeSave, startRun, uniqueEncounterSeed, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION,
} from '@emberbound/game-core';

const out = resolve('../footage');
await mkdir(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const web = await preview({ root: resolve('apps/mobile'), configFile: false, preview: { host: '127.0.0.1', port: 0 } });
const url = `http://127.0.0.1:${web.httpServer.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const report = {};
const portrait = { width: 480, height: 900 };

function profile(level) {
  const p = createProfile(content, { name: 'Alden', activeClassId: 'warrior', alternateClassId: 'monk', masterSeed: 1, nowWallMs: Date.now() });
  p.character.level = level;
  p.character.xp = content.levelTotals[level - 1];
  p.gold = level >= 30 ? 24560 : level >= 20 ? 8400 : 680;
  if (level >= 20) p.character.masteryXp.warrior = content.masteryTotals(content.classDef('warrior').masteryTrackId)[level >= 30 ? 19 : 8];
  return p;
}

function equip(p, ids) {
  for (const id of ids) {
    const item = content.item(id);
    const copy = createInstance(p, id, { isNew: false });
    assert(applyCommand(p, content, { type: 'equip', slot: item.slot, instanceId: copy.id }, { contentTimeMs: Date.now() }).ok, id);
  }
}

function clear(p, ...ids) {
  for (const id of ids) Object.assign(p.adventure.zones[id], { unlocked: true, cleared: true, bestStage: content.zone(id).stages.length, completions: 1 });
}

async function seed(page, p) {
  const now = Date.now();
  p.clock.lastSettledWallMs = now;
  const raw = serializeSave(p, now);
  const checked = parseSave(raw);
  assert(checked.ok, checked.reason);
  await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Capture setup</title>' }));
  await page.goto(`${url}/fixture`);
  await page.evaluate(async data => {
    const db = await new Promise((ok, fail) => {
      const request = indexedDB.open('Disc', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('FileStorage', { keyPath: 'path' }).createIndex('by_folder', 'folder');
      request.onsuccess = () => ok(request.result);
      request.onerror = () => fail(request.error);
    });
    await new Promise((ok, fail) => {
      const tx = db.transaction('FileStorage', 'readwrite');
      tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves', type: 'file', content: data, size: data.length, ctime: 1, mtime: 1 });
      tx.oncomplete = ok;
      tx.onerror = () => fail(tx.error);
    });
    db.close();
  }, raw);
}

async function take(name, p, perform) {
  const start = performance.now();
  const context = await browser.newContext({ viewport: portrait, recordVideo: { dir: out, size: portrait }, isMobile: true, hasTouch: true });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  const marks = report[name] = {};
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const mark = async (label, selector) => {
    marks[label] = { t: +(0.001 * (performance.now() - start)).toFixed(3) };
    if (selector) marks[label].box = await page.locator(selector).first().boundingBox();
    console.log(name, label, marks[label]);
    await page.screenshot({ path: resolve(out, `${name}-${label}.png`), timeout: 10000 });
  };
  try {
    if (p) await seed(page, p);
    await page.goto(url);
    await perform(page, mark);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.log((await page.locator('body').innerText()).slice(0, 3600));
    await page.screenshot({ path: resolve(out, `${name}-failure.png`) }).catch(() => undefined);
    throw error;
  } finally {
    const video = page.video();
    await context.close();
    await video.saveAs(resolve(out, `${name}.webm`));
    await writeFile(resolve(out, `marks-${name}.json`), JSON.stringify(marks, null, 2));
  }
}

const nav = (page, name) => page.getByRole('navigation', { name: 'Game navigation' }).getByRole('button', { name, exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const selected = new Set(process.argv.slice(2));
const requested = name => !selected.size || selected.has(name);

try {
  if (requested('start')) await take('start', null, async (page, mark) => {
    await page.locator('.class-option').first().waitFor();
    await page.locator('#hero-name').fill('Alden');
    await page.locator('#hero-name').blur();
    await mark('create');
    await wait(1000);
    await page.locator('.class-option').filter({ hasText: 'Warrior' }).tap();
    await wait(3350);
    await button(page, 'Begin in Greenfields').tap();
    await page.locator('.adventure-screen .combat-host').waitFor();
    await mark('greenfields', '.adventure-screen .combat-host');
    await wait(10000);
  });

  if (requested('gear')) {
    const p = profile(8);
    const sword = 'wayfarer_blade';
    createInstance(p, sword, { isNew: true });
    equip(p, CONTENT.items.filter(i => i.classId === 'warrior' && i.rarity === 'common' && ['head', 'chest', 'boots'].includes(i.slot)).slice(0, 3).map(i => i.id));
    await take('gear', p, async (page, mark) => {
      await nav(page, 'Gear').tap();
      await page.locator('[data-slot="weapon"]').tap();
      await page.locator('.slot-inventory').getByRole('button', { name: /Wayfarer Blade/ }).first().tap();
      await button(page, 'Equip Wayfarer Blade').waitFor();
      await mark('compare');
      await wait(2400);
      await button(page, 'Equip Wayfarer Blade').tap();
      if (await button(page, 'Close equipment').isVisible()) await button(page, 'Close equipment').tap();
      const closeSlot = page.locator('.slot-inventory .sheet-close');
      if (await closeSlot.isVisible()) await closeSlot.tap();
      await mark('equipped');
      await wait(4800);
      await page.reload();
      await nav(page, 'Character').tap();
      await button(page, 'Warrior skill tree').tap();
      await button(page, /^Choose Red Blade/).waitFor();
      await mark('paths');
      await wait(2200);
      await button(page, /^Choose Red Blade/).tap();
      await button(page, 'Commit allocation').tap();
      await page.getByText('Build saved.', { exact: true }).waitFor();
      await mark('path-chosen');
      await wait(3700);
    });
  }

  if (requested('rare')) {
    const p = profile(24);
    const zone = content.zone('darkwood');
    equip(p, ['weapon', 'head', 'chest', 'gloves', 'boots', 'ring'].map(slot => CONTENT.items.find(i => i.slot === slot && i.classId === 'warrior' && i.rarity === 'epic' && !i.huntId && !i.signature && !i.promotionBase).id));
    clear(p, 'greenfields', 'darkwood');
    const run = startRun(p, content, zone.id, 'farm', 0);
    const { intervalMs, chanceBp } = CONTENT.config.uniqueEncounters;
    let roll = 1;
    while (!new Prng(uniqueEncounterSeed(p.masterSeed, roll, 'appearance')).rollBp(chanceBp)) roll++;
    p.schema = Math.max(p.schema, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION);
    p.uniqueEncounters = { rollIndex: roll - 1, eligibleMs: intervalMs - 1, active: null, lastResult: null };
    const opts = { contentTimeMs: Date.now(), offline: false, recordEvents: false };
    advanceAdventure(p, content, prepareFight(p, content, run, opts).summary.durationMs, opts);
    assert(p.uniqueEncounters.preparation);
    p.uniqueEncounters.preparation.remainingMs = 1;
    advanceAdventure(p, content, 2, opts);
    assert(p.uniqueEncounters.active);
    const summary = prepareUniqueEncounter(content, p.uniqueEncounters.active, false).summary;
    console.log('rare simulation', summary.outcome, summary.durationMs);
    await take('rare', p, async (page, mark) => {
      await page.getByLabel('Active unique encounter').getByText(zone.uniqueEncounter.name).waitFor();
      await page.locator('.combat-canvas').waitFor();
      await mark('battle', '.combat-host');
      await wait(8500);
    });
  }

  if (requested('boss') || requested('crown')) {
    const p = profile(30);
    clear(p, 'greenfields', 'darkwood', 'ashen_mountains');
    p.adventure.zones.wisp_fen.unlocked = true;
    equip(p, ['cinder_spire_sweep_warrior_legendary', 'cinder_crown_warrior', 'last_light_vest_warrior', 'hands_of_the_dawn_warrior', 'ghostwalk_warrior', 'oath_of_embers_warrior']);
    const active = cloneProfile(p);
    assert(applyCommand(active, content, { type: 'startBoss', tier: 1, autoPush: false }, { contentTimeMs: Date.now() }).ok);
    const summary = prepareBossFight(content, active.ashenKing.active, false).summary;
    console.log('boss simulation', summary.outcome, summary.durationMs);
    assert.equal(summary.outcome, 'victory');
    if (requested('boss')) await take('boss', p, async (page, mark) => {
      await nav(page, 'Challenges').tap();
      await button(page, 'Challenge Tier 1').tap();
      await page.locator('.boss-combat .combat-canvas').waitFor();
      await wait(450);
      await mark('battle', '.boss-combat .combat-host');
      await wait(Math.min(11000, summary.durationMs));
    });
    if (requested('crown')) {
      active.ashenKing.active.elapsedMs = Math.max(0, summary.durationMs - 6200);
      await take('crown', active, async (page, mark) => {
        await nav(page, 'Challenges').tap();
        if (await button(page, 'Watch Tier 1 in Challenges').isVisible()) await button(page, 'Watch Tier 1 in Challenges').tap();
        await page.getByText('Tier 1 cleared', { exact: true }).waitFor({ timeout: 20000 });
        await page.getByText('Rank 1 · +3% Attack', { exact: true }).waitFor();
        await page.getByLabel('Ashen Crown Artifact').scrollIntoViewIfNeeded();
        await mark('unlocked');
        await wait(4500);
      });
    }
  }
} finally {
  await browser.close();
  await web.close();
}
