/** Check exact Forge result equipment and saved Legendary-to-Mythic promotions.
 * node --import tsx tools/smoke/forge-result-check.mjs webDir output.json
 * Controlled valid saves, real IndexedDB and built React UI in both browsers.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { chromium, webkit } from 'playwright';
import { CONTENT } from '@emberbound/game-content';
import { ContentIndex, createProfile, createInstance, serializeSave, parseSave, setItemLock } from '@emberbound/game-core';

const [web, output] = process.argv.slice(2).map(p => resolve(p));
const content = new ContentIndex(CONTENT);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/observer') { res.end('<!doctype html><title>Fixture observer</title>'); return; }
  const file = resolve(web, '.' + (path === '/' ? '/index.html' : path));
  try { assert(file.startsWith(web + sep) && statSync(file).isFile()); res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream'); res.end(readFileSync(file)); }
  catch { res.writeHead(404); res.end(); }
});
const profile = page => page.evaluate(() => JSON.parse(JSON.parse(window.__ember.exportSave()).payload));
const checks = [], errors = [];

async function openForge(page, fixture) {
  const seed = serializeSave(fixture, fixture.clock.lastSettledWallMs);
  const validated = parseSave(seed);
  assert(validated.ok, validated.reason);
  const url = `http://127.0.0.1:${server.address().port}`;
  await page.goto(url + '/observer');
  await page.evaluate(async raw => {
    const db = await new Promise((ok, fail) => {
      const r = indexedDB.open('Disc', 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore('FileStorage', { keyPath: 'path' }); s.createIndex('by_folder', 'folder'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
    });
    try { await new Promise((ok, fail) => {
      const tx = db.transaction('FileStorage', 'readwrite');
      tx.objectStore('FileStorage').put({ path: '/DATA/saves/profile.json', folder: '/DATA/saves', type: 'file', content: raw, size: raw.length, ctime: 1, mtime: 1 });
      tx.oncomplete = ok; tx.onerror = () => fail(tx.error);
    }); } finally { db.close(); }
  }, seed);
  await page.goto(url); await page.locator('.header').waitFor();
  await page.getByRole('button', { name: /^Gear/ }).last().click();
  await page.getByRole('button', { name: 'Forge', exact: true }).click();
  return page.getByRole('dialog', { name: 'Forge', exact: true });
}

async function checkMythic(browser, engine, mode) {
  const p = createProfile(content, { name: 'Mythic result', activeClassId: 'warrior', alternateClassId: 'ranger', masterSeed: 1042, nowWallMs: Date.now() });
  p.character.level = 40;
  p.character.xp = content.levelTotals[39];
  for (const id of ['greenfields', 'darkwood', 'ashen_mountains']) {
    Object.assign(p.adventure.zones[id], { unlocked: true, cleared: true, completions: 1, bestStage: 20, milestone: 15 });
  }
  p.gold = 50_000;
  const material = content.item('kingsfall');
  const add = baseId => createInstance(p, baseId, { isNew: true }).id;
  const [equipped, queued, saved, locked, ...eligible] = Array.from({ length: 8 }, () => add(material.id));
  const otherClass = add('venomstring');
  p.equipment.weapon = equipped;
  p.pending = { equipment: { weapon: queued } };
  p.savedLoadouts = { warrior: { weapon: saved } };
  assert.equal(setItemLock(p, locked, true), null);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  try {
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    const sheet = await openForge(page, p);
    await sheet.getByLabel('Forge rarity').selectOption('legendary');
    if (mode === 'single') {
      await sheet.getByRole('button', { name: `Fill with ${material.name}`, exact: true }).click();
      await sheet.getByTestId('forge-review').click();
      await sheet.getByTestId('forge-submit').click();
      await sheet.getByTestId('forge-result').waitFor();
    } else {
      if (mode === 'target') {
        await sheet.getByLabel('Target rarity').selectOption('mythic');
        await sheet.getByRole('button', { name: 'Forge Up To Mythic', exact: true }).click();
      } else {
        await sheet.getByRole('button', { name: 'Forge All Legendary → Mythic', exact: true }).click();
      }
      await sheet.getByRole('button', { name: 'Confirm batch', exact: true }).click();
      await sheet.getByText('1 fusion saved.', { exact: true }).waitFor();
    }
    const beforeReload = await profile(page);
    await page.reload(); await page.locator('.header').waitFor();
    const raw = await page.evaluate(() => window.__ember.exportSave());
    const loaded = parseSave(raw);
    assert(loaded.ok, loaded.reason);
    const after = loaded.profile;
    const receipt = after.forge.lastReceipt;
    assert.deepEqual(receipt, beforeReload.forge.lastReceipt);
    assert.equal(after.forge.nextTransactionId, 2);
    assert.equal(receipt.slot, 'weapon');
    assert.equal(receipt.rarity, 'legendary');
    assert.equal(receipt.outputRarity, 'mythic');
    assert.equal(receipt.critical, false);
    assert.equal(receipt.gold, 50_000);
    assert.equal(after.gold, 0);
    assert.deepEqual(receipt.consumedIds, eligible);
    assert.equal(receipt.outputBaseId, 'kingsfall_mythic');
    const output = content.item(receipt.outputBaseId);
    assert.equal(output.classId, 'warrior');
    assert.deepEqual(output.effect, material.effect);
    const ids = after.inventory.instances.map(copy => copy.id);
    assert.equal(ids.filter(id => id === receipt.outputInstanceId).length, 1);
    for (const id of eligible) assert(!ids.includes(id), `Consumed copy ${id} remains`);
    for (const id of [equipped, queued, saved, locked, otherClass]) assert(ids.includes(id), `Protected copy ${id} was consumed`);
    assert(after.itemLocks.lockedInstanceIds.includes(locked));
    assert.equal(after.savedLoadouts.warrior.weapon, saved);
    checks.push({ engine, promotion: 'legendary-to-mythic', mode, receiptReloaded: true });
  } finally { await context.close(); }
}

const selected = (process.env.FORGE_RESULT_ENGINES ?? "chromium,webkit").split(",");
assert(selected.length && selected.every(e => ["chromium", "webkit"].includes(e)));
await new Promise(r => server.listen(0, '127.0.0.1', r));
try {
  for (const engine of [chromium, webkit].filter(e => selected.includes(e.name()))) {
    const browser = await engine.launch(engine === chromium && process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {});
    try {
      for (const olderState of ['inventory', 'equipped', 'queued']) {
        const p = createProfile(content, { name: 'Exact result', activeClassId: 'warrior', alternateClassId: 'mage', masterSeed: 1042, nowWallMs: Date.now() });
        const base = 'briar_edge'; // Warrior's seeded result from five Wayfarer Blades.
        const older = createInstance(p, base, { isNew: false }).id;
        createInstance(p, base, { isNew: true }); // Another new copy must not cause a review loop.
        for (let i = 0; i < 5; i++) createInstance(p, 'wayfarer_blade', { isNew: true });
        p.gold = 500; p.adventure.zones.greenfields.cleared = true;
        if (olderState === 'equipped') p.equipment.weapon = older;
        if (olderState === 'queued') p.pending = { equipment: { weapon: older } };
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        try {
          const page = await context.newPage(); page.on('pageerror', e => errors.push(String(e)));
          const sheet = await openForge(page, p);
          await sheet.locator('.forge-dev summary').click();
          await sheet.getByLabel('Forge DEV outcome').selectOption('normal');
          await sheet.getByRole('button', { name: /^Fill with / }).click();
          await sheet.getByTestId('forge-review').click(); await sheet.getByTestId('forge-submit').click();
          await sheet.getByTestId('forge-result').waitFor();
          const fused = await profile(page), receipt = fused.forge.lastReceipt;
          assert.equal(receipt.outputBaseId, base);
          if (olderState === 'equipped') assert.equal(fused.equipment.weapon, older);
          if (olderState === 'queued') assert.equal(fused.pending.equipment.weapon, older);
          await sheet.getByRole('button', { name: 'Compare result' }).click();
          await page.getByRole('button', { name: `Equip ${content.item(base).name}`, exact: true }).click();
          assert.equal((await profile(page)).equipment.weapon, receipt.outputInstanceId, `${engine.name()}/${olderState}: equip the forged copy`);
          // Equip uses the existing delayed save; poll real stored bytes in Node.
          const deadline = Date.now() + 10_000;
          let savedWeapon;
          do {
            savedWeapon = await page.evaluate(async () => {
              const db = await new Promise((ok, fail) => { const r = indexedDB.open('Disc', 1); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
              try { return await new Promise((ok, fail) => {
                const r = db.transaction('FileStorage', 'readonly').objectStore('FileStorage').get('/DATA/saves/profile.json');
                r.onsuccess = () => ok(r.result?.content ? JSON.parse(JSON.parse(r.result.content).payload).equipment.weapon : null); r.onerror = () => fail(r.error);
              }); } finally { db.close(); }
            });
            if (savedWeapon !== receipt.outputInstanceId) await new Promise(r => setTimeout(r, 100));
          } while (savedWeapon !== receipt.outputInstanceId && Date.now() < deadline);
          assert.equal(savedWeapon, receipt.outputInstanceId);
          await page.reload(); await page.locator('.header').waitFor();
          const restored = await profile(page);
          assert.equal(restored.equipment.weapon, receipt.outputInstanceId);
          checks.push({ engine: engine.name(), olderState, olderId: older, outputId: receipt.outputInstanceId, exactEquipAndReload: true });
        } finally { await context.close(); }
      }
      for (const mode of ['single', 'step', 'target']) await checkMythic(browser, engine.name(), mode);
    } finally { await browser.close(); }
  }
  assert.deepEqual(errors, []);
  writeFileSync(output, JSON.stringify({ pass: true, web, checks, errors, notRun: ["chromium", "webkit"].filter(e => !selected.includes(e)) }, null, 2) + '\n');
  console.log('PASS exact Forge result and Mythic promotion', checks);
} finally { server.close(); }
