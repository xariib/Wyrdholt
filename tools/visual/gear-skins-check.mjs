// node --import tsx tools/visual/gear-skins-check.mjs
// Real browser canvas checks and a review sheet; uses disposable fixtures only.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CONTENT } from '@emberbound/game-content';
import { ContentIndex, createProfile, createInstance, canUseItem } from '@emberbound/game-core';
import { DARKWOOD_WARRIOR_GEAR } from '../../apps/mobile/src/art/darkwoodBenchmark.ts';
import { equippedAppearance, bareAppearance, gearSkin, HERO_CLASSES, GEAR_SLOTS } from '../../apps/mobile/src/art/gearSkins.ts';

const out = resolve('tools/smoke/out/gear-skins'); mkdirSync(out, { recursive: true });
const content = new ContentIndex(CONTENT), looks = [];
for (const cls of HERO_CLASSES) {
  looks.push({ label: `${cls} · unequipped`, look: bareAppearance(cls) });
  for (const rarity of ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']) {
    const p = createProfile(content, { name: 'Skins', activeClassId: cls, alternateClassId: cls === 'mage' ? 'monk' : 'mage', masterSeed: 17, nowWallMs: 0 });
    for (const slot of GEAR_SLOTS) {
      const item = CONTENT.items.find(i => i.classId === cls && i.slot === slot && i.rarity === rarity);
      assert(item); p.equipment[slot] = createInstance(p, item.id, { isNew: false }).id;
    }
    looks.push({ label: `${cls} · ${rarity}`, look: equippedAppearance(p, content) });
  }
  const wardrobe = bareAppearance(cls);
  for (const piece of CONTENT.items.slice(CONTENT.previousEquipmentCatalog.itemCount).filter(i => i.classId === cls)) {
    wardrobe.slots[piece.slot] = gearSkin(piece, cls);
  }
  looks.push({ label: cls + ' · class wardrobe', look: wardrobe });
  for (let mix = 0; mix < 8; mix++) {
    const look = bareAppearance(cls);
    for (const [offset, slot] of GEAR_SLOTS.entries()) {
      const choices = CONTENT.items.filter(i => i.classId === cls && i.slot === slot);
      look.slots[slot] = gearSkin(choices[(mix + offset * 2) % choices.length], cls);
    }
    looks.push({ label: `${cls} · mixed ${mix + 1}`, look });
  }
  for (const rarity of ['rare', 'epic', 'legendary']) for (const style of ['precision', 'tempo', 'bulwark']) {
    const look = bareAppearance(cls);
    for (const slot of GEAR_SLOTS) {
      const item = CONTENT.items.find(i => i.classId === cls && i.slot === slot && i.rarity === rarity && i.id.startsWith(style + '_'));
      assert(item); look.slots[slot] = gearSkin(item, cls);
    }
    looks.push({ label: `${cls} · ${rarity} ${style}`, look, style });
  }
}
const darkwood = bareAppearance('warrior');
for (const id of DARKWOOD_WARRIOR_GEAR) {
  const piece = content.item(id);
  darkwood.slots[piece.slot] = gearSkin(piece, 'warrior');
}
looks.push({ label: 'warrior · Darkwood benchmark', look: darkwood });
const server = await createServer({ root: resolve('apps/mobile'), cacheDir: resolve(out, '.vite'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr:false },
  plugins: [{ name: 'gear-review-fixture', configureServer(s) { s.middlewares.use('/gear-review', (_req, res) => {
    res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><title>Gear skin review</title><body></body>');
  }); } }] });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 1040 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/gear-review`);
  const rings = HERO_CLASSES.map(cls => gearSkin(CONTENT.items.find(item => item.id === 'thornbound_ring_' + cls), cls));
  const cuts = await page.evaluate(async skins => {
    const { gearIcon } = await import('/src/art/gearArt.ts');
    const sheet = document.createElement('section');
    sheet.style.cssText = 'background:#101d23;color:#dfddc7;font:14px system-ui;display:flex;width:max-content;text-align:center;padding:12px';
    document.body.append(sheet);
    return skins.map(skin => {
      const cell = document.createElement('div');
      cell.textContent = skin.classId;
      sheet.append(cell);
      for (const [size,filter] of [[128,'none'],[32,'none'],[64,'grayscale(1)']]) {
        const icon = gearIcon(skin);
        icon.style.cssText = 'display:block;margin:10px auto;image-rendering:pixelated;width:' + size + 'px;filter:' + filter;
        cell.append(icon);
      }
      const icon = cell.querySelector('canvas');
      return icon.getContext('2d').getImageData(0,0,icon.width,icon.height).data.filter((_,i) => i%4===3).join();
    });
  }, rings);
  await page.locator('section').screenshot({path: resolve(out, 'thornbound.png')});
  await page.locator('section').evaluate(e => e.remove());
  assert.equal(new Set(cuts).size, HERO_CLASSES.length, 'Thornbound settings must have distinct outlines');
  const report = await page.evaluate(async ({ looks, items, slots }) => {
    const { gearAtlas, portraitAtlas, gearIcon } = await import('/src/art/gearArt.ts');
    const { gearSkin } = await import('/src/art/gearSkins.ts');
    const { asset: sourceAsset } = await import('/src/art/manifest.ts');
    const { heroAnimationAsset } = await import('/src/art/heroAnimation.ts');
    const asset = id => heroAnimationAsset(sourceAsset(id));
    const { loadRefinedHero, refinedBodySocket, REFINED_PIXEL_SCALE: R } = await import('/src/art/refinedPixelArt.ts');
    await Promise.all(['monk', 'warrior', 'mage', 'ranger'].map(loadRefinedHero));
    document.body.style.cssText = 'margin:20px;background:#101d23;color:#dfddc7;font:14px system-ui;display:grid;grid-template-columns:repeat(6,1fr);gap:12px';
    const hash = canvas => {
      let h = 2166136261;
      for (const b of canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data) h = Math.imul(h ^ b, 16777619);
      return h >>> 0;
    };
    const clipping = [], unchangedSlots = [], duplicates = [], iconDuplicates = [];
    const exposedFeet = [], coveredEyes = [], coveredFaces = [], detached = [], missedMounts = [], neutralDuplicates = [], classDuplicates = [], nonPixelAlpha = [];
    const silhouettes = {};
    let classItemFits = 0;
    let frames = 0, attachmentFrames = 0;
    for (const { label, look } of looks) {
      const id = `characters/${look.classId}`;
      const idle = gearAtlas(asset(id), look);
      if (hash(idle) !== hash(portraitAtlas(look.classId, look))) throw new Error(`Portrait differs from combat: ${label}`);
      const first = document.createElement('canvas'); first.width = asset(id).width * R; first.height = asset(id).height * R;
      first.getContext('2d').drawImage(idle, 0, 0);
      first.style.cssText = 'width:100%;image-rendering:pixelated;background:#182a30';
      const figure = document.createElement('div'); figure.textContent = label; figure.append(first); document.body.append(figure);
      for (const pose of ['idle', 'attack', 'hit', 'death', 'flash']) {
        const a = asset(pose === 'idle' ? id : `${id}/${pose}`), atlas = gearAtlas(a, look);
        const data = atlas.getContext('2d').getImageData(0, 0, atlas.width, atlas.height).data;
        for (const f of a.frames) {
          frames++;
          let edge = false;
          for (let y = 0; y < a.height * R; y++) for (let x = 0; x < a.width * R; x++) {
            if (x > 0 && x < a.width * R - 1 && y > 0 && y < a.height * R - 1) continue;
            if (data[((f.y * R + y) * atlas.width + f.x * R + x) * 4 + 3]) edge = true;
          }
          if (edge) clipping.push(`${label}/${pose}/${a.frames.indexOf(f)}`);
        }
        for (const slot of slots) {
          if (pose === 'flash' || !look.slots[slot]) continue;
          const removed = { ...look, slots: { ...look.slots } }; delete removed.slots[slot];
          const without = gearAtlas(a, removed);
          const pixels = without.getContext('2d').getImageData(0, 0, without.width, without.height).data;
          if (!data.some((value, i) => value !== pixels[i])) unchangedSlots.push(`${label}/${pose}/${slot}`);
          without.width = 0;
        }
      }
    }
    // Each named item must change actual pixels, not only a data attribute or rarity border.
    const classIcons = new Map(), bodyAtlases = new Map();
    for (const cls of ['monk', 'mage', 'warrior', 'ranger']) for (const slot of slots) {
      const seen = new Map(), icons = new Map(), neutralIcons = new Map(), outlines = new Set(), illustrations = new Set();
      const verifiedMasks = new Map();
      const starter = looks.find(l => l.label === `${cls} · common`).look;
      for (const item of items[cls].filter(i => i.slot === slot)) {
        classItemFits++;
        const skin = gearSkin(item, cls);
        const look = { ...starter, slots: { ...starter.slots, [slot]: skin } };
        const h = hash(gearAtlas(asset(`characters/${cls}`), look));
        const ih = hash(gearIcon(skin));
        // Check every attachment and compare one representative of each loaded
        // illustration. An alias can keep a base cell in use after an override.
        const illustration = skin.weaponForm ?? skin.nativeOverride ?? skin.illustration;
        const representative = !illustrations.has(illustration);
        if (representative) {
          illustrations.add(illustration);
          if (seen.has(h)) duplicates.push([item.id, seen.get(h)]); seen.set(h, item.id);
          if (icons.has(ih)) iconDuplicates.push([item.id, icons.get(ih)]); icons.set(ih, item.id);
          // Remove hue differences: named items must retain distinctive contours and shading details.
          const neutral = gearIcon(skin), nc = neutral.getContext('2d'), nd = nc.getImageData(0, 0, neutral.width, neutral.height);
          for (let n=0;n<nd.data.length;n+=4) {const value=Math.round(nd.data[n]*.299+nd.data[n+1]*.587+nd.data[n+2]*.114);nd.data[n]=nd.data[n+1]=nd.data[n+2]=value;}
          nc.putImageData(nd,0,0);const nh = hash(neutral);
          if (neutralIcons.has(nh)) neutralDuplicates.push([item.id, neutralIcons.get(nh)]);
          neutralIcons.set(nh, item.id);
          const familyKey = `${skin.family}/${nh}`;
          if (classIcons.has(familyKey)) classDuplicates.push([item.id, classIcons.get(familyKey)]);
          classIcons.set(familyKey, item.id);
        }
        const icon = gearIcon(skin), rgba = icon.getContext('2d').getImageData(0, 0, icon.width, icon.height).data;
        if (representative) outlines.add(rgba.filter((_, i) => i % 4 === 3).join(','));
        if (rgba.some((n, i) => i % 4 === 3 && n !== 0 && n !== 255)) nonPixelAlpha.push(`${item.id}/icon`);
        // Inspect each connected equipment component against the posed anatomy.
        // Both layers are produced by the real renderer using identical joints.
        for (const pose of ['idle', 'attack', 'hit', 'death']) {
          const a = asset(`characters/${cls}${pose === 'idle' ? '' : '/' + pose}`);
          // Class weapons replace the actual arm cels even when the form matches.
          const weapon = look.slots.weapon;
          const gear = gearAtlas(a, look, slot);
          const bodyKey = [cls, pose, weapon?.weaponForm ?? 'base', weapon?.classWeapon ? 'forge' : 'regular'].join('/');
          if(!bodyAtlases.has(bodyKey))bodyAtlases.set(bodyKey,gearAtlas(a,look,'body'));
          const body=bodyAtlases.get(bodyKey), atlasWidth = gear.width;
          const gd = gear.getContext('2d').getImageData(0, 0, atlasWidth, gear.height).data;
          gear.width = 0;
          // Promotions and dyes can yield identical worn cuts. Verify every rendered
          // alpha pixel; identical masks on an identical posed body have identical
          // connectivity, overlap, socket and clipping results.
          const mask = new Uint8Array(Math.ceil(gd.length / 32));
          for (let pixel = 0; pixel < gd.length / 4; pixel++) {
            const alpha = gd[pixel * 4 + 3];
            if (alpha) mask[pixel >> 3] |= 1 << (pixel & 7);
            if (alpha !== 0 && alpha !== 255) nonPixelAlpha.push(item.id + '/' + pose);
          }
          const cutKey = illustration + '/' + bodyKey;
          const previous = verifiedMasks.get(cutKey);
          if (previous && mask.every((byte, i) => byte === previous[i])) {
            attachmentFrames += a.frames.length;
            continue;
          }
          verifiedMasks.set(cutKey, mask);
          const bd = body.getContext('2d').getImageData(0, 0, body.width, body.height).data;
          for (const [frameIndex, f] of a.frames.entries()) {
            attachmentFrames++;
            const fw=a.width*R,fh=a.height*R;
            const visited = new Set(), alpha = (data, x, y) => data[((f.y*R + y) * atlasWidth + f.x*R + x) * 4 + 3];
            const left = cls === 'ranger' || cls === 'mage';
            const form = look.slots.weapon?.weaponForm;
            const hands = cls === 'monk' || form === 'greatsword' || form === 'greataxe' ? ['near', 'far'] : [left ? 'far' : 'near'];
            // Monk gloves sit behind their weapon wraps, so they attach at
            // the wrists while the wraps themselves cover the palms.
            const gloves = cls === 'monk' && look.slots.weapon && form !== 'quarterstaff' ? ['nearWrist', 'farWrist'] : ['near', 'far'];
            const mounts = { head: ['head'], chest: ['chest'], weapon: hands, gloves,
              ring: [left ? 'near' : 'far'], boots: [] };
            for (const socket of mounts[slot]) {
              const [sx, sy] = refinedBodySocket(look, pose, frameIndex, socket);
              const cx = Math.round((a.anchor.x + sx) * R), cy = Math.round((a.anchor.y + sy) * R);
              const radius = slot === 'head' || slot === 'chest' ? 6 : 3;
              let contact = false;
              for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
                if (dx * dx + dy * dy <= radius * radius && alpha(gd, cx + dx, cy + dy) && alpha(bd, cx + dx, cy + dy)) contact = true;
              }
              if (!contact) missedMounts.push(`${item.id}/${pose}/${frameIndex}/${socket}`);
              if (socket === 'head' && pose !== 'death') {
                // Twelve native pixels over the near eye, just below the fitted brow.
                let visible = 0;
                for (let y = cy + 4; y <= cy + 6; y++) for (let x = cx - 4; x < cx; x++) {
                  if (alpha(bd, x, y) && !alpha(gd, x, y)) visible++;
                }
                if (visible < 8) coveredEyes.push(`${item.id}/${pose}/${frameIndex}: ${visible}/12`);
                if (cls === 'ranger') {
                  // The eye can stay visible while the hood covers most of the
                  // cheek and chin in profile. Measure the painted skin below it.
                  let cheek = 0, uncovered = 0;
                  for (let y = cy + 8; y <= cy + 13; y++) for (let x = cx - 11; x <= cx - 3; x++) {
                    const i = ((f.y * R + y) * body.width + f.x * R + x) * 4;
                    if (!bd[i + 3] || bd[i] < 195 || bd[i + 1] < 115 || bd[i] - bd[i + 1] < 38 || bd[i + 1] - bd[i + 2] < 24) continue;
                    cheek++;
                    if (!alpha(gd, x, y)) uncovered++;
                  }
                  if (uncovered < cheek * .92) coveredFaces.push(`${item.id}/${pose}/${frameIndex}: ${uncovered}/${cheek}`);
                }
              }
            }
            if (slot === 'boots' && pose !== 'death') {
              // Measure the actual posed bare foot under each boot independently.
              // The Mage's robe falls between the feet, outside these ankle lanes.
              const center = a.anchor.x * R, floor = a.anchor.y * R;
              for (const side of [-1, 1]) {
                const xs = side < 0 ? [center - 33, center - 6] : [center + 11, center + 33];
                let skin = 0, covered = 0;
                for (let y = floor - (cls === 'mage' ? 3 : 8); y < floor; y++) {
                  for (let x = xs[0]; x <= xs[1]; x++) {
                    if (!alpha(bd, x, y)) continue;
                    skin++;
                    if (alpha(gd, x, y)) covered++;
                  }
                }
                if (skin && covered / skin < .95) exposedFeet.push({ item: item.id, pose, frameIndex, side, covered, skin });
              }
            }
            for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
              if (!alpha(gd, x, y) || visited.has(y * fw + x)) continue;
              const queue = [[x, y]]; visited.add(y * fw + x);
              let touches = false, overlap = 0;
              for (let n = 0; n < queue.length; n++) {
                const [px, py] = queue[n];
                if (alpha(bd, px, py)) overlap++;
                if (!px || !py || px === fw - 1 || py === fh - 1) clipping.push(`${item.id}/${pose}/${frameIndex}`);
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                  const nx = px + dx, ny = py + dy, key = ny * fw + nx;
                  if (nx < 0 || ny < 0 || nx >= fw || ny >= fh) continue;
                  if (alpha(bd, nx, ny)) touches = true;
                  if (alpha(gd, nx, ny) && !visited.has(key)) { visited.add(key); queue.push([nx, ny]); }
                }
              }
              if (!touches || (queue.length >= 8 && !overlap)) detached.push(`${item.id}/${pose}/${frameIndex}: ${queue.length}px at ${x},${y}`);
            }
          }
        }
      }
      silhouettes[cls + '/' + slot] = { items: seen.size, silhouettes: outlines.size };
    }
    // At the thigh the rear panel must be visible outside the silhouette and
    // hidden by the leg. Change only the cape pigments to isolate its pixels.
    const monk = looks.find(entry => entry.label === 'monk · epic tempo').look;
    const bulwark = looks.find(entry => entry.label === 'monk · epic bulwark').look;
    const equipped = { ...monk, slots: { ...monk.slots, weapon: bulwark.slots.weapon } };
    const chest = equipped.slots.chest;
    const recolored = { ...equipped, slots: { ...equipped.slots, chest: {
      ...chest, id: chest.id + '/cape-test', base: '#ff00ff', shade: '#930093', trim: '#ffafff',
    } } };
    const without = { ...equipped, slots: { ...equipped.slots, chest: undefined } };
    for (const pose of ['idle', 'attack', 'hit']) {
      const a = asset(pose === 'idle' ? 'characters/monk' : 'characters/monk/' + pose);
      const read = look => gearAtlas(a, look).getContext('2d').getImageData(0, 0, a.atlasWidth * R, a.atlasHeight * R).data;
      const dressed = read(equipped), altered = read(recolored), bare = read(without);
      for (const [index, f] of a.frames.entries()) {
        let trailing = 0, leg = 0;
        for (let y = -38; y <= -29; y++) for (let x = -34; x <= 8; x++) {
          const i = ((f.y * R + a.anchor.y * R + y) * a.atlasWidth * R + f.x * R + a.anchor.x * R + x) * 4;
          if (bare[i + 3]) leg++;
          for (let channel = 0; channel < 4; channel++) {
            if (altered[i+channel] === dressed[i+channel]) continue;
            if (bare[i + 3]) throw new Error('Cape covered Monk leg: ' + pose + '/' + index);
            if (x < -12) trailing++;
            break;
          }
        }
        if (trailing < 10 || leg < 30) throw new Error('Missing trailing cape or leg: ' + pose + '/' + index);
      }
    }
    return { frames, attachmentFrames, classItemFits, clipping, unchangedSlots, duplicates, iconDuplicates, neutralDuplicates, classDuplicates, detached, missedMounts, exposedFeet, coveredEyes, coveredFaces, nonPixelAlpha, silhouettes, looks: looks.length };
  }, { looks, items: Object.fromEntries(HERO_CLASSES.map(cls => [cls, CONTENT.items.filter(i => canUseItem(i, cls))])), slots: GEAR_SLOTS });
  await page.screenshot({ path: resolve(out, 'equipment-progression.png'), fullPage: true });
  await page.evaluate(looks => {
    const art = new Map([...document.body.children].map(cell => [cell.textContent, cell.querySelector('canvas')]));
    const table = document.createElement('table');
    table.style.cssText = 'width:1160px;background:#101d23;border-spacing:4px;font:14px system-ui;color:#dfddc7';
    const tiers = table.createTHead().insertRow(); tiers.insertCell();
    for (const name of ['Briar · Rare', 'Storm · Epic', 'Dawn · Legendary']) {
      const cell = tiers.insertCell(); cell.colSpan = 3; cell.textContent = name;
      cell.style.cssText = 'color:#e6c78c;font-size:19px;text-align:center;padding:12px;background:#21343b';
    }
    const styles = table.tHead.insertRow(); styles.insertCell();
    for (let i = 0; i < 3; i++) for (const name of ['Precision', 'Tempo', 'Bulwark']) {
      const cell = styles.insertCell(); cell.textContent = name; cell.style.cssText = 'text-align:center;padding:6px';
    }
    for (const cls of ['monk', 'mage', 'warrior', 'ranger']) {
      const row = table.insertRow(), title = row.insertCell(); title.textContent = cls;
      title.style.cssText = 'text-transform:capitalize;padding:8px;font-weight:600';
      for (const outfit of looks.filter(entry => entry.style && entry.look.classId === cls)) {
        const canvas = art.get(outfit.label); canvas.style.display = 'block';
        row.insertCell().append(canvas);
      }
    }
    document.body.replaceChildren(table);
  }, looks);
  await page.locator('table').screenshot({ path: resolve(out, 'specialization-outfits.png') });
  const identity = await page.evaluate(async looks => {
    const { gearAtlas } = await import('/src/art/gearArt.ts');
    const { asset: sourceAsset } = await import('/src/art/manifest.ts');
    const { heroAnimationAsset } = await import('/src/art/heroAnimation.ts');
    const asset = id => heroAnimationAsset(sourceAsset(id));
    const { loadRefinedHero, REFINED_PIXEL_SCALE: R } = await import('/src/art/refinedPixelArt.ts');
    await Promise.all(['monk', 'warrior', 'mage', 'ranger'].map(loadRefinedHero));
    document.body.replaceChildren();
    document.body.style.gridTemplateColumns = 'repeat(4, 1fr)';
    const result = [];
    for (const row of ['Bare · idle', 'Silhouette', 'Bare · punch', 'Equipped · attack']) {
      for (const cls of ['monk', 'warrior', 'mage', 'ranger']) {
        const attack = row.includes('punch') || row.includes('attack');
        const look = looks.find(l => l.label === `${cls} · ${row.startsWith('Equipped') ? 'rare' : 'unequipped'}`).look;
        const a = asset(`characters/${cls}${attack ? '/attack' : ''}`), atlas = gearAtlas(a, look);
        const canvas = document.createElement('canvas'); canvas.width = 72; canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const f = a.frames[attack ? 2 : 0];
        ctx.drawImage(atlas, f.x * R, f.y * R, a.width * R, a.height * R, 36 - a.anchor.x, 60 - a.anchor.y, a.width, a.height);
        if (row === 'Silhouette') {
          ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#ddd8c5'; ctx.fillRect(0, 0, 72, 64);
          const data = ctx.getImageData(0, 0, 72, 64).data;
          let signature = '', area = 0, top = 64, left = 72, right = 0;
          for (let y = 0; y < 64; y++) for (let x = 0; x < 72; x++) {
            const opaque = !!data[(y * 72 + x) * 4 + 3]; signature += opaque ? '1' : '0';
            if (opaque) { area++; top = Math.min(top, y); left = Math.min(left, x); right = Math.max(right, x); }
          }
          result.push({ classId: cls, signature, area, height: 60 - top, width: right - left + 1 });
        }
        canvas.style.cssText = 'display:block;width:100%;image-rendering:pixelated;background:#182a30';
        const figure = document.createElement('div'); figure.textContent = `${cls} · ${row}`;
        figure.append(canvas); document.body.append(figure);
      }
    }
    return result;
  }, looks);
  await page.screenshot({ path: resolve(out, 'class-identity.png'), fullPage: true });
  assert.equal(new Set(identity.map(i => i.signature)).size, 4, 'Classes must differ in silhouette, not just palette');
  assert.equal(identity.find(i => i.classId === 'mage').height, Math.max(...identity.map(i => i.height)), 'Mage should remain the tallest base body');
  report.bodies = identity.map(({ signature, ...body }) => body);
  writeFileSync(resolve(out, 'report.json'), JSON.stringify({ ...report, errors }, null, 2));
  assert.deepEqual(errors, []); assert.deepEqual(report.clipping, []); assert.deepEqual(report.coveredEyes, []); assert.deepEqual(report.coveredFaces, []);
  assert.deepEqual(report.unchangedSlots, []); assert.deepEqual(report.duplicates, []); assert.deepEqual(report.iconDuplicates, []);
  assert.deepEqual(report.neutralDuplicates, []); assert.deepEqual(report.classDuplicates, []);
  assert.deepEqual(report.exposedFeet, []); assert.deepEqual(report.detached, []); assert.deepEqual(report.nonPixelAlpha, []);
  assert.deepEqual(report.missedMounts, []);
  for (const [slot, counts] of Object.entries(report.silhouettes)) {
    assert(counts.items >= 14 && counts.silhouettes === counts.items, `${slot}: ${JSON.stringify(counts)}`);
  }
  const equips = [];
  for (const cls of HERO_CLASSES) {
    console.log(`Checking ${cls}: empty start, queued crown, reload`);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const app = await context.newPage(), appErrors = []; app.setDefaultTimeout(90000); app.on('pageerror', e => appErrors.push(e.message));
    await app.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
    await app.locator('.class-option').filter({ hasText: new RegExp(cls, 'i') }).click();
    await app.getByText('Begin in Greenfields', { exact: true }).click();
    await app.waitForFunction(() => window.__emberRenderer?.heroAppearance);
    await app.waitForFunction(async () => {
      const { session } = await import('/src/game/session.ts');
      return session.getSnapshot().phase === 'playing' && session.canPlay() && !session.catchingUp;
    });
    const before = await app.evaluate(() => window.__emberRenderer.heroAppearance);
    const baseId = `cinder_crown_${cls}`;
    await app.evaluate(async baseId => {
      const { session } = await import('/src/game/session.ts');
      // Keep the fixture in continuous combat while navigating the equipment UI;
      // a completed Push can otherwise cover the navigation with its result modal.
      session.dispatch({ type: 'startFarm', zoneId: 'greenfields' });
      const granted = session.dispatch({ type: 'devGrant', baseIds: [baseId] });
      if (!granted.ok) throw new Error(granted.error);
    }, baseId);
    await app.getByRole('navigation').getByRole('button', { name: 'Gear', exact: true }).click();
    await app.locator('[data-slot="head"]').click();
    await app.locator('.slot-inventory .list-item').filter({ hasText: 'Cinder Crown' }).click();
    const previews = await app.locator('.compare-portrait').evaluateAll(nodes => nodes.map(n => n.dataset.appearance));
    assert.equal(previews[0], before.key);
    assert(previews[1].includes(baseId));
    assert.equal(await app.evaluate(() => window.__emberRenderer.heroAppearance.key), before.key);
    await app.screenshot({ path: resolve(out, `${cls}-compare.png`), animations: 'disabled' });
    await app.getByRole('button', { name: /^Equip .*Cinder Crown$/ }).scrollIntoViewIfNeeded();
    await app.evaluate(async () => {
      const { session } = await import('/src/game/session.ts');
      window.skinSamples = [];
      window.skinSampleTimer = setInterval(() => {
        const p = session.getSnapshot().profile;
        window.skinSamples.push({ queued: !!p.pending?.equipment?.head,
          head: window.__emberRenderer.heroAppearance.slots.head?.id ?? null });
      }, 10);
    });
    // Observe a fight boundary and activate the real UI in the same browser task,
    // so CPU contention cannot settle a short fight between observation and click.
    await app.evaluate(async () => {
      const { session } = await import('/src/game/session.ts');
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`No fresh fight: ${JSON.stringify(session.getSnapshot().profile.adventure)}`)), 45000);
        const check = () => {
          const p = session.getSnapshot().profile, run = p.adventure.run;
          if (p.adventure.activity === 'idle' || run?.phase !== 'fight' || run.elapsedMs >= 400) { requestAnimationFrame(check); return; }
          clearTimeout(timer);
          document.querySelector('.equip-cta').click();
          const queued = !!session.getSnapshot().profile.pending?.equipment?.head;
          window.skinSamples.push({ queued, head: window.__emberRenderer.heroAppearance.slots.head?.id ?? null });
          if (!queued) reject(new Error(`UI equip did not queue at ${run.phase}/${run.elapsedMs}`));
          else resolve();
        }; check();
      });
    });
    await app.locator('.inventory-entry').click();
    await app.waitForFunction(id => document.querySelector('.gear-appearance [data-appearance]')?.dataset.appearance.includes(id), baseId);
    await app.getByRole('button', { name: 'Close inventory', exact: true }).click();
    await app.getByRole('navigation').getByRole('button', { name: 'Adventure', exact: true }).click();
    await app.waitForFunction(id => window.__emberRenderer.heroAppearance.slots.head?.id.endsWith(id), baseId);
    await app.waitForFunction(() => window.__emberRenderer.actors.get('hero')?.tex.normal.source.resolution === 2);
    const after = await app.evaluate(() => {
      clearInterval(window.skinSampleTimer);
      return { look: window.__emberRenderer.heroAppearance, samples: window.skinSamples,
        header: document.querySelector('.header [data-appearance]').dataset.appearance };
    });
    assert.equal(after.header, after.look.key);
    for (const slot of GEAR_SLOTS.filter(s => s !== 'head')) assert.deepEqual(after.look.slots[slot], before.slots[slot]);
    const queued = after.samples.filter(s => s.queued);
    assert(queued.length > 0, `${cls}: did not exercise queued equipment`);
    assert(queued.every(s => s.head === (before.slots.head?.id ?? null)), `${cls}: queued head appeared early`);
    await app.locator('.combat-canvas').screenshot({ path: resolve(out, `${cls}-equipped-combat.png`) });
    await app.getByRole('navigation').getByRole('button', { name: 'Gear', exact: true }).click();
    await app.screenshot({ path: resolve(out, `${cls}-mixed-gear.png`), animations: 'disabled' });
    await app.evaluate(async () => {
      const { session } = await import('/src/game/session.ts');
      const saved = await session.saveNow();
      if (saved.status !== 'saved') throw new Error(`Fixture save failed: ${saved.status}`);
    });
    await app.reload();
    await app.waitForFunction(key => window.__emberRenderer?.heroAppearance?.key === key, after.look.key);
    assert.deepEqual(appErrors, []);
    equips.push({ classId: cls, queuedSamples: queued.length, skinAfterReload: after.look.key });
    await context.close();
  }
  writeFileSync(resolve(out, 'equip-report.json'), JSON.stringify(equips, null, 2));
  console.log(`PASS: ${report.looks} outfits, ${report.frames} frames; every slot changes pixels, unique item skins/icons, portraits match combat, no clipping.`);
  console.log('PASS: four-class equip UI, queued skins wait for settlement, mixed outfits, matching header/combat/portraits, reload persistence.');
} finally { await browser?.close(); await server.close(); }
