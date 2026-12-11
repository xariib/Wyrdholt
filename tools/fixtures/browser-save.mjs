import { serializeSave } from '@emberbound/game-core';

/** Install a generated character in the caller's disposable browser context before the app starts. */
export async function openFixtureSave(page, base, profile, now) {
  await page.clock.setFixedTime(now);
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
