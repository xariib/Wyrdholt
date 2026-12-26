import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import {
  ContentIndex, Prng, advanceAdventure, applyCommand, createInstance, createProfile,
  prepareBossFight, prepareFight, prepareUniqueEncounter, serializeSave, startRun,
  uniqueEncounterSeed, UNIQUE_ENCOUNTER_SAVE_SCHEMA_VERSION,
} from '@emberbound/game-core';
import { mythicFixture } from './trailer-v3-kit.mjs';

const out = resolve('../footage-v2');
const content = new ContentIndex(CONTENT);
const web = await preview({ root: resolve('apps/mobile'), configFile: false, preview: { host: '127.0.0.1', port: 0 } });
const url = `http://127.0.0.1:${web.httpServer.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const fps = 60;
await mkdir(out, { recursive: true });

const selection = new Set(process.argv.slice(2));
const wanted = name => !selection.size || selection.has(name);

function staged(level) {
  const p = createProfile(content, { name: 'Alden', activeClassId: 'warrior', alternateClassId: 'monk', masterSeed: 1, nowWallMs: Date.now() });
  p.character.level = level;
  p.character.xp = content.levelTotals[level - 1];
  p.gold = level >= 30 ? 24560 : 8400;
  p.character.masteryXp.warrior = content.masteryTotals(content.classDef('warrior').masteryTrackId)[level >= 30 ? 19 : 8];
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
  p.clock.lastSettledWallMs = Date.now();
  const raw = serializeSave(p, p.clock.lastSettledWallMs);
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
      const transaction = db.transaction('FileStorage', 'readwrite');
      transaction.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves', type: 'file', content: data, size: data.length, ctime: 1, mtime: 1 });
      transaction.oncomplete = ok;
      transaction.onerror = () => fail(transaction.error);
    });
    db.close();
  }, raw);
}

async function take(name, p, enter, { seconds, preroll = 0.55, width = 480, folder = out } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => {
    const wallStart = Date.now();
    let time = 0;
    Date.now = () => wallStart + Math.floor(time);
    Object.defineProperty(performance, 'now', { value: () => time });
    let sequence = 0;
    const frames = new Map();
    window.requestAnimationFrame = callback => { frames.set(++sequence, callback); return sequence; };
    window.cancelAnimationFrame = id => frames.delete(id);
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, options) {
      const attributes = type === 'webgl' || type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options;
      return getContext.call(this, type, attributes);
    };
    window.trailerStep = (dt, capture = false) => {
      time += dt;
      for (const id of [...frames.keys()]) {
        const callback = frames.get(id);
        frames.delete(id);
        if (callback) callback(time);
      }
      if (capture) return document.querySelector('.combat-canvas')?.toDataURL('image/png').split(',')[1] ?? null;
    };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const dir = resolve(folder, name);
  await mkdir(dir, { recursive: true });
  try {
    if (p) await seed(page, p);
    await page.goto(url);
    await enter(page);
    await page.waitForFunction(() => !!document.querySelector('.combat-canvas'), null, { polling: 50 });
    await page.evaluate(() => window.trailerStep(17));
    await wait(550);
    for (let n = 0; n < Math.round(preroll * fps); n++) {
      await page.evaluate(dt => window.trailerStep(dt), 1000 / fps);
    }
    const size = await page.locator('.combat-canvas').evaluate(canvas => ({ width: canvas.width, height: canvas.height }));
    console.log(name, size, seconds);
    const length = Math.round(seconds * fps);
    let recorded = 0;
    for (let n = 0; n < length; n += 4) {
      const chunk = await page.evaluate(({ remain, dt }) => Array.from({ length: remain }, () => window.trailerStep(dt, true)), { remain: Math.min(4, length - n), dt: 1000 / fps });
      for (const [offset, png] of chunk.entries()) {
        if (!png) break;
        const number = String(n + offset + 1).padStart(5, '0');
        await writeFile(resolve(dir, `${number}.png`), Buffer.from(png, 'base64'));
        recorded++;
      }
      if (chunk.some(value => value === null)) break;
      if (n % 120 === 0) console.log(name, 'frames', recorded);
    }
    assert(recorded >= length - 9, `${name} only captured ${recorded} of ${length} frames`);
    if (name === 'king' && length - recorded < 9) {
      await page.waitForFunction(() => document.body.textContent.includes('Ashen Crown unlocked'), null, { polling: 50, timeout: 3500 }).catch(() => undefined);
    }
    await writeFile(resolve(dir, 'take.json'), JSON.stringify({ ...size, fps, recorded, preroll }));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function click(locator) {
  await locator.evaluate(el => el.click());
}

try {
  if (selection.has('spire')) {
    const mythic = mythicFixture();
    const { p, fight } = mythic;
    const folder = resolve('../footage-v3');
    const flight = fight.events.filter(event => (event.type === 'cast' || event.type === 'hit' && event.crit > 0) && event.t > 23000 && event.t < 29000);
    console.log('Cinder Spire stage 20', fight.setup.enemies.map(enemy => enemy.sprite), fight.summary.outcome, flight.map(event => [event.t, event.type, event.src, event.via]));
    p.adventure.run.elapsedMs = 23700;
    p.adventure.run.runElapsedMs = 23700;
    await take('spire', p, async page => {
      await page.getByRole('heading', { name: 'Cinder Spire', exact: true }).waitFor({ state: 'attached' });
    }, { seconds: 4.7, folder });
    const context = await browser.newContext({ viewport: { width: 480, height: 900 }, isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage();
      await seed(page, p);
      await page.goto(url);
      await page.getByRole('navigation', { name: 'Game navigation' }).getByRole('button', { name: 'Gear', exact: true }).tap();
      await page.getByText('6 / 6 slots equipped', { exact: true }).waitFor();
      assert.equal(await page.locator('.slot-card[aria-label*="Mythic"]').count(), 6);
      await page.evaluate(() => Promise.all(Array.from(document.images, image => image.decode().catch(() => undefined))));
      await page.screenshot({ path: resolve(folder, 'mythic-loadout.png') });
    } finally { await context.close(); }
  }
  if (wanted('field')) await take('field', null, async page => {
    await page.locator('.class-option').first().waitFor({ state: 'attached' });
    await page.evaluate(() => { const name = document.querySelector('#hero-name');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(name, 'Alden');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(page.locator('.class-option').filter({ hasText: 'Warrior' }));
    await click(page.getByRole('button', { name: 'Begin in Greenfields', exact: true }));
  }, { seconds: 7.5 });

  if (wanted('wood')) {
    const p = staged(24);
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
    const rare = prepareUniqueEncounter(content, p.uniqueEncounters.active, false);
    assert.equal(rare.summary.outcome, 'victory');
    p.uniqueEncounters.active.elapsedMs = 3700;
    await take('wood', p, async page => {
      await page.getByLabel('Active unique encounter').waitFor({ state: 'attached' });
    }, { seconds: 7.2 });
  }

  if (wanted('king') || wanted('teaser')) {
    const p = staged(30);
    clear(p, 'greenfields', 'darkwood', 'ashen_mountains');
    p.adventure.zones.wisp_fen.unlocked = true;
    equip(p, ['cinder_spire_sweep_warrior_legendary', 'cinder_crown_warrior', 'last_light_vest_warrior', 'hands_of_the_dawn_warrior', 'ghostwalk_warrior', 'oath_of_embers_warrior']);
    assert(applyCommand(p, content, { type: 'startBoss', tier: 1, autoPush: false }, { contentTimeMs: Date.now() }).ok);
    const fight = prepareBossFight(content, p.ashenKing.active, false);
    assert.equal(fight.summary.outcome, 'victory');
    const enter = async page => {
      const watch = page.getByRole('button', { name: 'Watch Tier 1 in Challenges', exact: true });
      await watch.waitFor({ state: 'attached' });
      await click(watch);
    };
    if (wanted('teaser')) {
      p.ashenKing.active.elapsedMs = 8100;
      await take('teaser', p, enter, { seconds: 3.8 });
    }
    if (wanted('king')) {
      p.ashenKing.active.elapsedMs = Math.max(0, fight.summary.durationMs - 6860);
      await take('king', p, enter, { seconds: 6.22 });
    }
  }
} finally {
  await browser.close();
  await web.close();
}
