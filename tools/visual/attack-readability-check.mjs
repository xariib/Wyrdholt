// node --import tsx tools/visual/attack-readability-check.mjs
// Disposable browser fixtures. Review all eight visual keys and the real Pixi renderer.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CONTENT } from '@emberbound/game-content';
import { bareAppearance, gearSkin } from '../../apps/mobile/src/art/gearSkins.ts';

const forge = process.argv.includes('--forge');
const out = resolve(forge ? 'artifacts/finish/strikes/playback' : 'tools/smoke/out/attack-readability');
mkdirSync(out, { recursive: true });
const families = { warrior: 'molten', monk: 'thornbound', mage: 'crimson', ranger: 'wayfarer' };
const signatureWeapons = CONTENT.items.filter(i => i.ancient && i.slot === 'weapon' && !i.gearSetId);
if (forge) {
  assert.deepEqual(new Set(signatureWeapons.map(i => i.artworkBase)),
    new Set(['oathbreaker', 'starweaver', 'moonpiercer', 'hands_of_eternity']));
  for (const i of CONTENT.items.filter(i => i.slot === 'weapon' && i.classId))
    assert.equal(!!gearSkin(i, i.classId).classWeapon, signatureWeapons.includes(i), i.id);
}
const dawnRanger = ['precision_venomstring', 'bulwark_cinder_crown_ranger', 'bulwark_last_light_vest_ranger',
  'bulwark_hands_of_the_dawn_ranger', 'ghostwalk_ranger', 'precision_oath_of_embers_ranger'];
const looks = ['warrior', 'monk', 'mage', 'ranger'].map(cls => {
  const look = bareAppearance(cls);
  for (const slot of ['weapon', 'head', 'chest', 'gloves', 'boots', 'ring']) {
    const item = CONTENT.items.find(i => i.classId === cls && i.slot === slot &&
      (forge ? i.ancient && (slot === 'weapon' ? !i.gearSetId : i.gearSetId === families[cls])
        : cls === 'ranger' ? dawnRanger.includes(i.id) : i.rarity === 'common'));
    look.slots[slot] = gearSkin(item, cls);
  }
  return look;
});
const server = await createServer({ root: resolve('apps/mobile'), cacheDir: resolve(out, '.vite'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{ name: 'attack-review', configureServer(s) { s.middlewares.use('/attack-review', (_req, res) => {
    res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><title>Attack animation review</title><body></body>');
  }); } }] });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1320, height: 1040 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/attack-review`);
  const frames = await page.evaluate(async ({ looks, items }) => {
    const { refinedAtlas, loadRefinedHero, refinedReleasePoint, refinedBodySocket } = await import('/src/art/refinedPixelArt.ts');
    const { gearSkin } = await import('/src/art/gearSkins.ts');
    const { heroAnimationAsset } = await import('/src/art/heroAnimation.ts');
    const { asset } = await import('/src/art/manifest.ts');
    await Promise.all(looks.map(l => loadRefinedHero(l.classId)));
    document.body.style.cssText = 'margin:24px;background:#101d23;color:#e9e4d3;font:14px system-ui';
    const result = { clipped: [], faceOverlap: [], duplicateFrames: [], weapons: 0, grips: 0, releasePoints: [] };
    const headline = document.createElement('h1'); headline.textContent = 'Wyrdholt · attack animation keys'; document.body.append(headline);
    for (const look of looks) {
      const a = heroAnimationAsset(asset(`characters/${look.classId}/attack`));
      const title = document.createElement('h2'); title.textContent = look.classId; document.body.append(title);
      const strip = refinedAtlas(a, look); strip.style.cssText = 'display:block;image-rendering:pixelated;background:#20333a'; document.body.append(strip);
      if (look.slots.weapon.classWeapon) {
        const standard = { ...look, slots: { ...look.slots, weapon: { ...look.slots.weapon, classWeapon: undefined } } };
        const sockets = (l, k) => JSON.stringify(['near', 'far'].map(hand => refinedBodySocket(l, 'attack', k, hand)));
        for (const k of [1, 2, 3, 4, 5]) {
          if (sockets(look, k) === sockets(standard, k)) throw new Error(`${look.classId} lost its unique grip on key ${k}`);
        }
        if (sockets(look, 7) !== sockets(standard, 7)) throw new Error(`${look.classId} did not return to guard`);
      }
      const legend = document.createElement('p'); legend.textContent = 'Gather → wind-up → release → contact hold → follow-through → settle → return → ready'; document.body.append(legend);
      // Use the glyph's lowest opaque row on each side, independent of its rig.
      // A whole-sprite hop or a sliding ranged stance should fail here even if
      // the hand, weapon and clothing still line up with one another.
      const body = refinedAtlas(a, look, 'body');
      const idle = asset(`characters/${look.classId}`);
      const idleBody = refinedAtlas(idle, look, 'body');
      const contacts = (canvas, atlas, frame) => {
        const cx = atlas.anchor.x * 2, floor = atlas.anchor.y * 2;
        const width = atlas.width * 2;
        const pixels = canvas.getContext('2d').getImageData(frame.x * 2, frame.y * 2, width, atlas.height * 2).data;
        return [[cx - 34, cx - 6], [cx + 11, cx + 34]].map(([left, right]) => {
          for (let y = floor; y >= floor - 8; y--) {
            const xs = [];
            for (let x = left; x <= right; x++) if (pixels[(y * width + x) * 4 + 3]) xs.push(x - cx);
            if (xs.length) return { x: (xs[0] + xs.at(-1)) / 2, y: y - floor };
          }
          throw new Error(`${look.classId}: missing foot contact`);
        });
      };
      const rest = contacts(idleBody, idle, idle.frames[0]);
      for (const [index, frame] of a.frames.entries()) {
        const feet = contacts(body, a, frame);
        if (look.classId === 'ranger' || look.classId === 'mage') {
          if (feet.some((foot, side) => foot.y !== rest[side].y || Math.abs(foot.x - rest[side].x) > 1.5))
            throw new Error(`${look.classId}: foot slid during attack key ${index}`);
        } else {
          if (!feet.some((foot, side) => foot.y === rest[side].y))
            throw new Error(`${look.classId}: both feet lifted during attack key ${index}`);
          if (index === 1 && feet[1].y >= rest[1].y)
            throw new Error(`${look.classId}: lead foot did not step into contact`);
        }
      }
      const hashes = new Set();
      for (const f of a.frames) {
        const data = strip.getContext('2d').getImageData(f.x * 2, 0, a.width * 2, a.height * 2).data;
        let hash = 2166136261; for (const value of data) hash = Math.imul(hash ^ value, 16777619);
        if (hashes.has(hash)) result.duplicateFrames.push(look.classId); hashes.add(hash);
      }
      for (const item of items.filter(i => i.classId === look.classId && i.slot === 'weapon')) {
        result.weapons++;
        const dressed = { ...look, slots: { ...look.slots, weapon: gearSkin(item, look.classId) } };
        const atlas = refinedAtlas(a, dressed), weapon = refinedAtlas(a, dressed, 'weapon');
        const twoHands = ['greatsword', 'greataxe', 'quarterstaff'].includes(item.weaponForm);
        if (look.classId === 'monk' && dressed.slots.weapon.classWeapon) {
          // Both wraps are painted right on the hands, without a separate shaft.
          for (const [k, f] of a.frames.entries()) for (const socket of ['near', 'far']) {
            const [x, y] = refinedBodySocket(dressed, 'attack', k, socket);
            const left = Math.round((f.x + a.anchor.x + x) * 2) - 2;
            const top = Math.round((f.y + a.anchor.y + y) * 2) - 2;
            const plate = weapon.getContext('2d').getImageData(left, top, 5, 5).data;
            let covered = 0;
            for (let i = 3; i < plate.length; i += 4) if (plate[i]) covered++;
            if (covered < 5) throw new Error(`${item.id}/${k}/${socket}: knuckle plate missed the palm`);
          }
        }
        if (look.classId !== 'monk' || twoHands) {
          // Read back the actual painted pixels. An icon merely touching the
          // body also overlaps this region, but cannot pass the finger test.
          const bare = { ...look, slots: { weapon: dressed.slots.weapon } };
          for (const pose of ['idle', 'attack']) {
            const meta = pose === 'idle' ? idle : a;
            const pixels = c => new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
            const held = pixels(refinedAtlas(meta, bare)), skin = pixels(refinedAtlas(meta, bare, 'body'));
            const steel = pixels(refinedAtlas(meta, bare, 'weapon'));
            // The ring sits on the supporting hand. Isolate glove pixels here so a
            // legitimately visible ring setting cannot count as a missing glove.
            const gloved = pixels(refinedAtlas(meta, { ...bare, slots: { ...bare.slots, gloves: dressed.slots.gloves } }));
            const glove = pixels(refinedAtlas(meta, dressed, 'gloves'));
            for (const [key, f] of meta.frames.entries()) {
              for (const socket of twoHands ? ['near', 'far'] : [look.classId === 'warrior' ? 'near' : 'far']) {
                const grip = refinedBodySocket(bare, pose, key, socket);
                const cx = Math.round((f.x + meta.anchor.x + grip[0]) * 2), cy = Math.round((f.y + meta.anchor.y + grip[1]) * 2);
                let fingers = 0, leather = 0;
                for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
                  const at = y * meta.atlasWidth * 2 + x;
                  if (steel[at] && held[at] && held[at] === skin[at] && held[at] !== steel[at]) fingers++;
                  if (steel[at] && glove[at] && gloved[at] === glove[at] && gloved[at] !== steel[at]) leather++;
                }
                if (fingers < 2 || leather < 2) throw new Error(`${item.id}/${pose}/${key}/${socket}: grip covers fingers (${fingers}) or glove (${leather})`);
                result.grips++;
                if (look.classId === 'ranger' && item.weaponForm !== 'crossbow' && pose === 'attack' && key <= 1) {
                  const nock = refinedBodySocket(bare, pose, key, 'near');
                  const brow = refinedBodySocket(bare, pose, key, 'head');
                  const nx = Math.round((f.x + meta.anchor.x + nock[0]) * 2);
                  const ny = Math.round((f.y + meta.anchor.y + nock[1]) * 2);
                  let stringInHand = false;
                  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    const at = (ny + dy) * meta.atlasWidth * 2 + nx + dx;
                    if (steel[at] && skin[at] && held[at] === skin[at]) stringInHand = true;
                  }
                  if (key === 0 && stringInHand) throw new Error(`${item.id}: string drawn during the gather`);
                  if (key === 1 && (!stringInHand || brow[0] - nock[0] > 8 || nock[1] - brow[1] > 6))
                    throw new Error(`${item.id}: nock missed the draw hand at the cheek`);
                }
                if (look.classId === 'warrior' && !twoHands) {
                  // The open left hand hangs at the belt even through contact.
                  const free = refinedBodySocket(bare, pose, key, 'far');
                  if (free[0] < 7 || free[1] < -22) throw new Error(`Warrior swapped arms in ${pose}/${key}`);
                } else if (pose === 'idle' && look.classId === 'ranger') {
                  // Keep the bow hand outside the original torso silhouette.
                  if (grip[0] < 16) throw new Error(`${item.id}: bow carried against the torso`);
                  for (let y = -41; y <= -20; y++) for (let x = -5; x <= 5; x++) {
                    const at = 2 * (f.y + meta.anchor.y + y) * meta.atlasWidth * 2 + 2 * (f.x + meta.anchor.x + x);
                    if (steel[at]) throw new Error(`${item.id}: idle bow crosses the center of the outfit`);
                  }
                }
              }
            }
          }
        }
        for (const [index, f] of a.frames.entries()) {
          const width = a.width * 2, height = a.height * 2;
          const data = atlas.getContext('2d').getImageData(f.x * 2, 0, width, height).data;
          for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
            if (x !== 0 && x !== width - 1 && y !== 0 && y !== height - 1) continue;
            if (data[(y * width + x) * 4 + 3]) result.clipped.push(`${item.id}/${index}`);
          }
          if (look.classId === 'mage') {
            const wd = weapon.getContext('2d').getImageData(f.x * 2, 0, width, height).data;
            // Eye/cheek area, inside the illustrated face in either body pose.
            for (let y = -44; y < -39; y += .5) for (let x = 2; x < 6; x += .5) {
              const px = Math.round((a.anchor.x + x) * 2), py = Math.round((a.anchor.y + y) * 2);
              if (wd[(py * width + px) * 4 + 3]) result.faceOverlap.push(`${item.id}/${index}`);
            }
          }
        }
      }
      const release = refinedReleasePoint(look); if (release) result.releasePoints.push({ classId: look.classId, release });
    }
    return result;
  }, { looks, items: forge ? signatureWeapons : process.argv.includes('--armory') ? CONTENT.items.filter(item => item.weaponForm) : CONTENT.items });
  await page.screenshot({ path: resolve(out, 'attack-keys.png'), fullPage: true });
  writeFileSync(resolve(out, 'frames.json'), JSON.stringify(frames, null, 2));
  frames.clipped = [...new Set(frames.clipped)]; frames.faceOverlap = [...new Set(frames.faceOverlap)];
  assert.deepEqual(frames.clipped, [], 'clipped attack art');
  assert.deepEqual(frames.faceOverlap, [], 'mage staff covers face');
  assert.deepEqual(frames.duplicateFrames, [], 'attack keys must differ');

  const movie = await browser.newPage({ viewport: { width: 960, height: 720 },
    recordVideo: { dir: out, size: { width: 960, height: 720 } } });
  movie.on('pageerror', e => errors.push(e.message));
  await movie.goto(`http://127.0.0.1:${server.httpServer.address().port}/attack-review`);
  const playback = await movie.evaluate(async looks => {
    const { CombatRenderer } = await import('/src/render/CombatRenderer.ts');
    const { loadRefinedHero, refinedBodySocket } = await import('/src/art/refinedPixelArt.ts');
    await Promise.all(looks.map(l => loadRefinedHero(l.classId)));
    document.body.replaceChildren(); document.body.style.display = 'grid'; document.body.style.gridTemplateColumns = 'repeat(2, 1fr)';
    const results = [];
    for (const look of looks) {
      const host = document.createElement('div'); host.style.cssText = 'width:448px;height:320px;position:relative'; document.body.append(host);
      const renderer = await CombatRenderer.create(host); renderer.setHeroAppearance(look);
      renderer.renderPreview({ hero: look.classId, enemies: ['wolf'], pose: 'idle', effect: 'none', timeMs: 0 });
      const deadline = performance.now() + 15000;
      while ([...renderer.sprites.pending].some(id => !renderer.sprites.textures.get(id)?.asset)) {
        if (performance.now() >= deadline) throw new Error('Combat textures did not load for ' + look.classId);
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      const seen = new Set();
      for (let t = 0; t <= 1800; t += 10) {
        // A fresh preview samples impact once; step the same actor across its full clip instead.
        if (t === 0) renderer.renderPreview({ hero: look.classId, enemies: ['wolf'], pose: 'attack', effect: 'none', timeMs: 0 });
        renderer.animate(10000 + t);
        const hero = renderer.actors.get('hero');
        if (hero.motion.pose === 'attack') seen.add(hero.tex.frames.findIndex(f => f.normal === hero.body.texture));
      }
      renderer.renderPreview({ hero: look.classId, enemies: ['wolf'], pose: 'attack', effect: 'none', timeMs: 0 });
      const release = renderer.actors.get('hero').motion.windupMs;
      renderer.animate(10000); renderer.animate(10000 + release); renderer.animate(10000 + release + 40);
      renderer.app.renderer.render(renderer.app.stage);
      const bladeOverlap = [];
      if (look.classId === 'warrior') {
        const frame = renderer.app.screen.clone();
        frame.width = renderer.W; frame.height = renderer.H;
        const capture = () => renderer.app.renderer.extract.pixels({ target: renderer.actorLayer,
          frame, resolution: 2, clearColor: [0, 0, 0, 0] });
        const colors = image => new Uint32Array(image.pixels.buffer, image.pixels.byteOffset, image.pixels.byteLength / 4);
        const grip = refinedBodySocket(look, 'attack', 3, 'near');
        for (const [count, target] of [[3, 0], [3, 1], [3, 2], [1, 0]]) {
          renderer.renderPreview({ hero: 'warrior', enemies: Array(count).fill('wolf'), pose: 'attack', effect: 'none', timeMs: 0 });
          const hero = renderer.actors.get('hero'), foes = [...renderer.actors.values()].filter(a => !a.isHero);
          hero.targetId = foes[target].id;
          renderer.animate(10000 + release);
          renderer.animate(10000 + release + Math.ceil(hero.motion.attackTiming[1] * .75));
          hero.charge.visible = false;
          for (const foe of foes) foe.root.visible = false;
          const front = capture();
          for (const foe of foes) foe.root.visible = true;
          hero.root.visible = false; const back = capture();
          hero.root.visible = true; const both = capture();
          const blade = colors(front), enemy = colors(back), battle = colors(both);
          let overlap = 0;
          for (let y = 0; y < front.height; y++) for (let x = Math.ceil((hero.root.x + grip[0] + 5) * 2); x < front.width; x++) {
            const at = y * front.width + x;
            if ((blade[at] >>> 24) !== 255 || (enemy[at] >>> 24) !== 255 || blade[at] === enemy[at]) continue;
            if (battle[at] !== blade[at]) throw new Error(`Target ${target + 1}/${count} obscured the sword`);
            overlap++;
          }
          if (overlap < 4) throw new Error(`Sword missed target ${target + 1}/${count}`);
          bladeOverlap.push({ enemies: count, target, overlap });
          hero.charge.visible = true;
        }
        renderer.app.renderer.render(renderer.app.stage);
      }
      results.push({ classId: look.classId, frames: [...seen], decodedBytes: renderer.sprites.decodedBytes, bladeOverlap });
      (window.attackRenderers ??= []).push(renderer);
    }
    return results;
  }, looks);
  await movie.screenshot({ path: resolve(out, 'combat-release.png'), fullPage: true });
  for (const p of playback) {
    assert.equal(p.frames.length, 8, `${p.classId}: missing playback keys`);
    assert(p.decodedBytes < 32 * 1024 * 1024, `${p.classId}: texture memory budget`);
  }
  const designs = forge ? [] : CONTENT.items.filter(item => item.weaponForm && !item.promotionBase);
  const armory = await movie.evaluate(async items => {
    const { gearSkin } = await import('/src/art/gearSkins.ts');
    const results = [];
    for (const item of items) {
      const renderer = window.attackRenderers.find(r => r.heroAppearance.classId === item.classId);
      const look = renderer.heroAppearance;
      renderer.setHeroAppearance({ ...look, key: item.id, slots: { ...look.slots, weapon: gearSkin(item, item.classId) } });
      renderer.renderPreview({ hero: item.classId, enemies: ['wolf'], pose: 'idle', effect: 'none', timeMs: 0 });
      const deadline = performance.now() + 15000;
      while ([...renderer.sprites.pending].some(id => !renderer.sprites.textures.get(id)?.asset)) {
        if (performance.now() >= deadline) throw new Error('Weapon textures did not settle for ' + item.id);
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      renderer.renderPreview({ hero: item.classId, enemies: ['wolf'], pose: 'attack', effect: 'none', timeMs: 0 });
      const keys = new Set();
      for (let t = 0; t <= 1800; t += 10) {
        renderer.animate(10000 + t);
        const actor = renderer.actors.get('hero');
        if (actor.motion.pose === 'attack') keys.add(actor.tex.frames.findIndex(frame => frame.normal === actor.body.texture));
      }
      results.push({ weapon: item.weaponForm, keys: [...keys], decodedBytes: renderer.sprites.decodedBytes });
    }
    return results;
  }, designs);
  assert.equal(armory.length, designs.length);
  if (!forge) assert.deepEqual(new Set(armory.map(item=>item.weapon)),new Set([
    "knuckles","quarterstaff","wand","ritualKnife","axe","mace","greataxe","greatsword","crossbow",
  ]), "every distinct attack grip has a playback fixture");
  for (const item of armory) {
    assert.deepEqual(item.keys, [0,1,2,3,4,5,6,7], item.weapon + ' playback');
    assert(item.decodedBytes < 32 * 1024 * 1024, item.weapon + ' texture memory');
  }
  assert.deepEqual(errors, []);
  await movie.evaluate(() => {
    const renderers = window.attackRenderers;
    const start = performance.now(); let cycle = -1;
    function tick(now) {
      const elapsed = now - start, current = Math.floor(elapsed / 2000), local = elapsed % 2000;
      if (current !== cycle) {
        cycle = current;
        for (const r of renderers) {
          r.renderPreview({ hero: r.heroAppearance.classId, enemies: ['wolf'], pose: 'attack', effect: 'none', timeMs: 0 });
          r.previewImpact = false;
        }
      }
      for (const r of renderers) {
        r.animate(10000 + local);
        const hero = r.actors.get('hero'), target = r.actors.get('preview-0');
        if (['mage', 'ranger'].includes(hero.attackName) && !r.previewImpact && local >= hero.motion.windupMs + 320) {
          r.previewImpact = true; r.attackImpact(hero, target, 10000 + local, false, 'basic');
        }
        r.app.renderer.render(r.app.stage);
      }
      if (elapsed < 6000) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  await movie.waitForTimeout(6100);
  const video = movie.video(); await movie.close(); await video.saveAs(resolve(out, 'attack-preview.webm'));
  writeFileSync(resolve(out, 'report.json'), JSON.stringify({ frames, playback, armory }, null, 2));
  console.log(`PASS: all eight keys, ${frames.weapons} weapons, ${frames.grips} bare/gloved grips, sword depth in single and three-enemy fights, and Pixi playback within budget.`);
} finally { await browser?.close(); await server.close(); }
