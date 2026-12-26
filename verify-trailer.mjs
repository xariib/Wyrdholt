import assert from 'node:assert/strict';
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { chromium, webkit } from 'playwright';

const revised = process.argv.includes('v2');
const mythic = process.argv.includes('v3');
const file = resolve(`../../trailer/Wyrdholt-Idle-Trailer${mythic ? '-v3' : revised ? '-v2' : ''}.mp4`);
const size = statSync(file).size;
const server = createServer((request, response) => {
  if (request.url !== '/trailer.mp4') {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end('<!doctype html><meta charset="utf-8"><video controls muted preload="auto" src="/trailer.mp4"></video>');
    return;
  }
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  const headers = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': end + 1 - start };
  if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  response.writeHead(range ? 206 : 200, headers);
  createReadStream(file, { start, end }).pipe(response);
});

await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
const browser = process.argv[2] === 'webkit' ? await webkit.launch() : await chromium.launch({
  executablePath: resolve('../../test-browsers/chromium-1194/chrome-win/chrome.exe'),
  args: ['--headless=new'],
});
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const media = await Promise.race([page.evaluate(async checkpoints => {
    const video = document.querySelector('video');
    if (video.error) throw new Error(video.error.message);
    if (video.readyState < 2) await new Promise((ok, fail) => {
      video.addEventListener('loadeddata', ok, { once: true });
      video.addEventListener('error', () => fail(new Error(video.error.message)), { once: true });
    });
    await video.play();
    await new Promise(ok => setTimeout(ok, 360));
    const secondsPlayed = video.currentTime;
    video.pause();
    const timings = [];
    for (const time of checkpoints) {
      video.currentTime = time;
      await new Promise(ok => video.addEventListener('seeked', ok, { once: true }));
      timings.push(video.currentTime);
    }
    return { width: video.videoWidth, height: video.videoHeight, duration: video.duration, secondsPlayed, timings };
  }, mythic ? [4, 8.2, 14.2, 18.3, 29.8, 35.2, 39.1, 42.6]
    : revised ? [3.7, 8.6, 14.5, 19.4, 25.0, 30.5, 33.8, 38.3] : [4.1, 9.7, 15.1, 24.9, 29.5, 35.8, 36.3, 41.2]),
  new Promise((_, fail) => setTimeout(() => fail(new Error('Browser media check timed out')), 12000).unref())]);
  assert.equal(media.width, 1920);
  assert.equal(media.height, 1080);
  assert(Math.abs(media.duration - (mythic ? 44.4 : revised ? 39.6 : 42.6)) < 0.05);
  assert(media.secondsPlayed > 0);
  assert.equal(media.timings.length, 8);
  console.log('Trailer playback and seeking verified', media);
} finally {
  await browser.close();
  server.close();
}
