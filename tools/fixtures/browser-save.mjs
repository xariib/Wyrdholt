import { serializeSave } from '@emberbound/game-core';
import { resolve } from 'node:path';
import { preview } from 'vite';

/** Run the same browser checks on an isolated local preview or the private published test Site. */
export async function adventureTestSite(outDir = 'dist') {
  const remote = process.env.WYRDHOLT_ADVENTURE_TEST_SITE;
  if (remote) {
    const url = new URL(remote);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.chatgpt.site') || url.origin + '/' !== url.href) {
      throw new Error('Use the HTTPS origin of the dedicated Adventure test Site.');
    }
    return { base: url.origin, close: async () => {} };
  }
  const site = await preview({ root: resolve('apps/mobile'), configFile: false, build: { outDir },
    preview: { host: '127.0.0.1', port: 0 } });
  return { base: 'http://127.0.0.1:' + site.httpServer.address().port, close: () => site.close() };
}

/** Install a generated character in the caller's disposable browser context before the app starts. */
export async function openFixtureSave(page, base, profile, now, liveClock = false) {
  if (liveClock === "paused") {
    // Fixture and bundle loading are not elapsed gameplay, even on a busy test machine.
    await page.clock.install({time:now-60000});
    await page.clock.pauseAt(now);
  } else if (liveClock) await page.clock.install({ time: now });
  else await page.clock.setFixedTime(now);
  const access = process.env.WYRDHOLT_ADVENTURE_SITE_ACCESS;
  if (access && process.env.WYRDHOLT_ADVENTURE_TEST_SITE && new URL(process.env.WYRDHOLT_ADVENTURE_TEST_SITE).origin === base) {
    await page.context().route(base + '/**', async route => {
      try {
        const response = await route.fetch({ maxRedirects: 0,
          headers: { ...route.request().headers(), 'OAI-Sites-Authorization': 'Bearer ' + access } });
        await route.fulfill({ response });
      } catch (error) {
        if (page.isClosed() || /target.*closed/i.test(String(error).split('\n')[0])) return;
        throw new Error('Could not load the test Site resource ' + new URL(route.request().url()).pathname);
      }
    });
  }
  await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Disposable save</title>' }));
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
  }, serializeSave(profile, now));
  await page.goto(base);
}
