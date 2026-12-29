// node --import tsx tools/visual/enemy-art-check.mjs
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const out = resolve('tools/smoke/out/enemy-art'); mkdirSync(out, { recursive: true });
const web = await createServer({ root: resolve('apps/mobile'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await web.listen(); let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${web.httpServer.address().port}`);
  const pixels = await page.evaluate(async () => {
    const { ENEMY_DESIGNS } = await import('/src/art/refinedEnemies.ts');
    const { REGIONAL_ENEMY_CUTS } = await import('/src/art/regionalArt.ts');
    const { productionAssets } = await import('/src/art/manifest.ts');
    const { finishEnemy } = await import('/src/art/enemyFinish.ts');
    const { frameCanvas } = await import('/src/art/load.ts');
    const { TextureBank } = await import('/src/render/textures.ts');
    const { ART_BUDGET } = await import('/src/art/types.ts');
    const seen = new Set(), cases = [], masks = new Map();
    let contacts = 0;
    const names = [
      ...ENEMY_DESIGNS.map(design => design.name),
      ...Object.entries(REGIONAL_ENEMY_CUTS).flatMap(([region, names]) => names.map(name => region + '/' + name)),
    ];
    for (const name of names) {
      const id = 'enemies/' + name;
      const assets = productionAssets.filter(a => a.id === id || a.id.startsWith(id + '/'));
      if (assets.length !== 5) throw Error('Incomplete atlas ' + id);
      const image = new Image(); image.src = `/${assets[0].file}`; await image.decode();
      const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
      const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0);
      const hashes = {}, silhouettes = {};
      for (const a of assets) for (const [i, f] of a.frames.entries()) {
        const d = ctx.getImageData(f.x, f.y, a.width, a.height).data;
        let count = 0, hash = 2166136261, mask = 2166136261, top = a.height, foot = 0;
        for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
          const at = (y * a.width + x) * 4, alpha = d[at + 3];
          mask = Math.imul(mask ^ alpha, 16777619);
          if (alpha !== 0 && alpha !== 255) throw Error(`Nonpixel alpha: ${a.id}/${i}`);
          if (alpha) {
            count++;
            top = Math.min(top, y); foot = Math.max(foot, y);
            if (x < 2 || y < 2 || x >= a.width - 2 || y >= a.height - 2) throw Error(`Clipped art: ${a.id}/${i}`);
          }
          for (let k = 0; k < 4; k++) hash = Math.imul(hash ^ d[at + k], 16777619);
        }
        if (count < 100) throw Error(`Empty art: ${a.id}/${i}`);
        // The last hit lands on the upright death key. Later keys collapse away from the contact.
        if (a.id !== id + '/death' || i === 0) {
          const { x, y } = a.attachments.chest, unit = a.pixelsPerUnit;
          if (x % unit || y % unit) throw Error(`Off-grid impact: ${a.id}/${i}`);
          // Check a full logical pixel to each side so a stray edge cannot pass as a torso.
          for (let v = y - unit; v <= y + unit; v++) for (let u = x - unit; u <= x + unit; u++) {
            if (d[(v * a.width + u) * 4 + 3] !== 255) throw Error(`Detached impact: ${a.id}/${i} at (${x}, ${y})`);
          }
          contacts++;
        }
        hashes[`${a.id}/${i}`] = hash >>> 0; cases.push(`${a.id}/${i}`);
        if (a.id === id && i === 0) masks.set(name, mask >>> 0);
        if (a.id === id + '/flash' && name.includes('/') && masks.get(name) !== mask >>> 0)
          throw Error('Hit flash silhouette differs: ' + id);
        silhouettes[`${a.id}/${i}`] = { height: foot - top + 1, ground: foot - a.anchor.y };
      }
      const idle = hashes[id + '/0'], strike = hashes[id + '/attack/1'];
      if (name.includes('/') && masks.get(name) === masks.get(name.split('/')[1])) throw Error('Palette-only regional cut: ' + id);
      const stand = silhouettes[id + '/0'], fallen = silhouettes[id + '/death/3'];
      assertPose(new Set([0, 1, 2, 3].map(i => hashes[id + '/' + i])).size >= 3, 'Static idle');
      assertPose(fallen.height < stand.height && Math.abs(fallen.ground - stand.ground) <= 2, 'Ungrounded defeat');
      function assertPose(ok, message) { if (!ok) throw Error(message + ': ' + name); }
      if (idle === strike || seen.has(idle)) throw Error(`Duplicate art: ${name}`); seen.add(idle);
      const bank = new TextureBank(() => {});
      for (const a of assets) bank.optional(a.id);
      const deadline = performance.now() + 10000;
      while (!assets.every(a => bank.optional(a.id)?.asset)) {
        if (performance.now() > deadline) throw Error(`Texture timeout: ${name}`);
        await new Promise(r => setTimeout(r, 10));
      }
      const loaded = assets.map(a => bank.optional(a.id));
      if (new Set(loaded.flatMap(t => t.frames.map(f => f.normal.source))).size !== 1) throw Error('Pose atlases not shared');
      const sheet = loaded[0].normal.source.resource;
      assertPose(sheet instanceof HTMLCanvasElement, 'Missing enemy finish');
      const painted = sheet.getContext('2d', { willReadFrequently: true });
      for (const a of assets) for (const f of a.frames) {
        const source = ctx.getImageData(f.x, f.y, a.width, a.height).data;
        const target = painted.getImageData(f.x, f.y, a.width, a.height).data;
        let changed = false;
        for (let i = 0; i < source.length; i += 4) {
          if (source[i+3] !== target[i+3]) throw Error('Changed silhouette: ' + a.id);
          changed ||= source[i] !== target[i] || source[i+1] !== target[i+1] || source[i+2] !== target[i+2];
        }
        assertPose(changed === !a.id.endsWith('/flash'), 'Missing finish or altered flash on ' + a.id);
      }
      const idleFrame = assets[0];
      const icon = frameCanvas(idleFrame, image, idleFrame.clips.idle.frames[0]);
      finishEnemy(idleFrame, icon);
      const portrait = icon.getContext('2d').getImageData(0, 0, icon.width, icon.height).data;
      const combat = painted.getImageData(0, 0, icon.width, icon.height).data;
      assertPose(portrait.every((value, i) => value === combat[i]), 'Portrait differs from combat');
      if (loaded[0].normal.source.resolution !== 2 || loaded[0].width !== assets[0].width / 2) throw Error('Enemy grid differs from heroes');
      if (bank.decodedBytes > ART_BUDGET.maxDecodedBytes) throw Error('Texture budget exceeded');
      bank.dispose(); if (bank.decodedBytes !== 0) throw Error('Disposed bank retains bytes');
    }
    return { frames: cases.length, contacts, distinctEnemies: seen.size };
  });
  await page.getByText('Begin in Greenfields', { exact: true }).click();
  await page.waitForFunction(() => window.__emberRenderer?.actors.get('hero')?.tex.asset);
  await page.evaluate(() => { window.__emberRenderer.onFrame = () => {}; });
  const names = await page.evaluate(async () => (await import('/src/art/refinedEnemies.ts')).ENEMY_DESIGNS.map(d => d.name));
  const compositions = [];
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const count of [1, 2, 3]) {
    for (let index = 0; index < names.length; index++) {
      const hero = ['monk', 'warrior', 'mage', 'ranger'][index % 4];
      const enemies = [names[index], names[(index + 1) % names.length], names[(index + 2) % names.length]].slice(0, count);
      const scene = { hero, enemies, pose: 'idle', effect: 'none', timeMs: 200 };
      await page.evaluate(scene => window.__emberRenderer.renderPreview(scene), scene);
      await page.waitForFunction(() => [...window.__emberRenderer.actors.values()].every(a => a.tex.asset));
      await page.waitForFunction(() => [...window.__emberRenderer.actors.values()].every(a => ['attack', 'hit', 'death', 'flash'].every(p => window.__emberRenderer.sprites.optional(`${a.isHero ? 'characters' : 'enemies'}/${a.spriteName}/${p}`)?.asset)));
      for (const pose of ['idle', 'attack', 'hit', 'death']) {
        const state = await page.evaluate(({ scene, pose }) => {
          const r = window.__emberRenderer; r.renderPreview(scene);
          const now = 10200;
          for (const a of r.actors.values()) if (!a.isHero) {
            if (pose === 'attack') { a.motion.scheduledAttack(now - 180, 1000); a.targetId = 'hero'; }
            if (pose === 'hit') a.motion.hit(now - 60, false);
            if (pose === 'death') r.apply({ type: 'death', actor: a.id, t: 0 }, now - 300, false);
          }
          r.animate(now); r.app.renderer.render(r.app.stage);
          const dying = pose === 'death' ? [...r.actors.values()].filter(a => !a.isHero).map(a => ({
            alpha: a.root.alpha, hud: a.hud.visible, art: a.tex.asset.id,
          })) : [];
          const snapshot = r.presentationSnapshot();
          if (dying.length) r.animate(now + 1000);
          const cleared = dying.length ? [...r.actors.values()].filter(a => !a.isHero).map(a => a.root.alpha) : [];
          return { ...snapshot, memory: r.info().artDecodedBytes, dying, cleared };
        }, { scene, pose });
        for (const a of state.actors) {
          assert(a.production, `${a.name}: legacy art`); assert.deepEqual(a.scale, [1, 1]);
          assert(a.left >= 0 && a.right <= state.width, `${width}/${a.name}/${pose}: horizontal clipping`);
          assert(a.top >= 0 && a.top + a.frame[1] <= state.height, `${width}/${a.name}/${pose}: vertical clipping`);
          assert.equal(a.barY, state.ground + 8, `${width}/${a.name}/${pose}: health bar left its footer`);
          assert(a.barY + 6 <= state.height, `${width}/${a.name}: clipped HUD`);
          assert(a.barX - a.barWidth / 2 >= 0 && a.barX + a.barWidth / 2 <= state.width, `${width}/${a.name}: clipped health bar`);
          if (a.id !== 'hero') assert.equal(a.world[1], state.ground, `${width}/${a.name}/${pose}: floating enemy`);
        }
        for (const [i, a] of state.actors.entries()) for (const b of state.actors.slice(i + 1)) {
          assert(Math.abs(a.barX - b.barX) >= (a.barWidth + b.barWidth) / 2 + 2, `${width}/${count}/${a.name}/${b.name}: overlapping health bars`);
        }
        assert(state.memory <= 32 * 1024 * 1024);
        for (const dying of state.dying) {
          assert(dying.alpha > 0 && dying.alpha < 0.2, 'Defeated enemy should be fading away');
          assert.equal(dying.hud, false, 'Defeated enemy retained its health bar');
          assert(dying.art.endsWith('/death'), 'Defeated enemy skipped its grounded collapse');
        }
        assert(state.cleared.every(alpha => alpha === 0), 'Corpse remained after defeat');
        compositions.push({ width, hero, enemies, pose, decodedBytes: state.memory });
      }
      if (width === 390 && count === 3 && [0, 6, 11, 14].includes(index)) {
        // A live run can finish during the sweep. Capture the rendered actors before a result panel covers them.
        const png = await page.evaluate(scene => {
          const r = window.__emberRenderer;
          r.renderPreview(scene);
          return r.app.canvas.toDataURL('image/png').split(',')[1];
        }, scene);
        writeFileSync(resolve(out, `combat-${index}.png`), Buffer.from(png, 'base64'));
      }
    }
    }
  }
  // The reported three-enemy formation: recoil, fade, then no lingering corpses.
  const deaths = [];
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const scene = { hero: 'mage', enemies: ['wolf', 'boar_elite', 'wolf'], pose: 'idle', effect: 'none', timeMs: 0 };
    await page.evaluate(scene => window.__emberRenderer.renderPreview(scene), scene);
    // Texture-ready callbacks reconstruct DEV previews; settle every pending pose
    // before advancing a synthetic clock across separate browser calls.
    await page.waitForFunction(() => {
      const bank = window.__emberRenderer.sprites;
      return [...bank.pending].every(id => bank.optional(id)?.asset);
    });
    // Advance the same three enemies in a single turn of the synthetic clock.
    // An asynchronous texture-ready refresh must not replace the fixture mid-sequence.
    const sequence = await page.evaluate(width => {
        const r = window.__emberRenderer;
        for (const a of r.actors.values()) if (!a.isHero) {
          r.apply({ type: 'death', actor: a.id, t: 0 }, 10000, false);
        }
        return [0, 60, 120, 210, 300, 360, 1000].map(elapsed => {
          r.animate(10000 + elapsed); r.app.renderer.render(r.app.stage);
          const state = [...r.actors.values()].map(a => ({ id: a.id, alpha: a.root.alpha, hud: a.hud.visible,
            scale: [a.body.scale.x, a.body.scale.y], ground: a.root.y === r.ground(), art: a.tex.asset.id }));
          return { elapsed, state, png: width === 390 ? r.app.canvas.toDataURL('image/png').split(',')[1] : null };
        });
    }, width);
    for (const { elapsed, state, png } of sequence) {
      assert.equal(state[0].alpha, 1, 'Enemy defeat faded the hero');
      assert.equal(state[0].hud, true, 'Enemy defeat hid the hero HUD');
      for (const a of state.slice(1)) {
        assert.equal(a.hud, false, `${width}/${elapsed}/${a.id}: dead enemy health bar`);
        assert.equal(a.ground, true); assert.deepEqual(a.scale, [1, 1]);
        assert(a.art.endsWith('/death'));
        if (elapsed <= 60) assert.equal(a.alpha, 1);
        else if (elapsed < 360) assert(a.alpha > 0 && a.alpha < 1);
        else assert.equal(a.alpha, 0);
      }
      deaths.push({ width, elapsed, actors: state });
      if (png) writeFileSync(resolve(out, `defeat-${elapsed}ms.png`), Buffer.from(png, 'base64'));
    }
    // Reconstructed logs should settle historical deaths without replaying them.
    const settled = await page.evaluate(() => {
      const r = window.__emberRenderer;
      for (const a of r.actors.values()) if (!a.isHero) r.apply({ type: 'death', actor: a.id, t: 0 }, 11000, true);
      r.animate(11000);
      return [...r.actors.values()].filter(a => !a.isHero).every(a => a.root.alpha === 0 && !a.hud.visible);
    });
    assert(settled, 'Historical deaths replayed on renderer reconstruction');
    await page.evaluate(scene => window.__emberRenderer.renderPreview(scene), scene);
    assert(await page.evaluate(() => [...window.__emberRenderer.actors.values()].every(a => a.root.alpha === 1 && a.hud.visible)),
      'Next formation inherited faded sprites or hidden health bars');
  }
  assert.deepEqual(errors, []);
  writeFileSync(resolve(out, 'report.json'), JSON.stringify({ pixels, compositions, deaths }, null, 2));
  console.log(`PASS: ${pixels.distinctEnemies} distinct enemies, ${pixels.frames} pixel frames, ${pixels.contacts} impact sockets, ${compositions.length} native-scale combat compositions; clean enemy defeat, historical deaths, new formations, shared atlases and disposal verified.`);
} finally { await browser?.close(); await web.close(); }
