// node --import tsx tools/visual/art-audit-gallery.mjs [output-directory]
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { CONTENT } from '@emberbound/game-content';
import { ENEMY_DESIGNS } from '../../apps/mobile/src/art/refinedEnemies.ts';
import { productionAssets } from '../../apps/mobile/src/art/manifest.ts';
import { REGIONAL_ENEMY_CUTS } from '../../apps/mobile/src/art/regionalArt.ts';
import { GEAR_SLOTS, HERO_CLASSES } from '../../apps/mobile/src/art/gearSkins.ts';

const out = resolve(process.argv[2] ?? 'tools/smoke/out/art-audit-gallery');
mkdirSync(out, { recursive: true });
const web = await createServer({ root: resolve('apps/mobile'), cacheDir: resolve(out, '.vite'), logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
await web.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + web.httpServer.address().port + '/brand/app-icon-32.png');
  await page.evaluate(async () => {
    document.body.replaceChildren();
    document.head.replaceChildren();
    const style = document.createElement('style');
    style.textContent = 'body{margin:16px;background:#172328;color:#ecdcc3;font:12px system-ui} img,canvas{display:block;image-rendering:pixelated;background:#24363c} figure{margin:0;min-width:0} figcaption{padding:4px 0 7px;overflow-wrap:anywhere} section{display:grid;align-items:end;gap:7px} h1{font-size:18px}';
    document.head.append(style);
    const { loadRefinedHero } = await import('/src/art/refinedPixelArt.ts');
    const { REFINED_LINEUP, REFINED_CLASSES, refinedGearSource, wardrobeSource } = await import('/src/art/refinedPixelSources.ts');
    const { DARKWOOD_WARRIOR_ATLAS } = await import('/src/art/darkwoodBenchmark.ts');
    // This gallery opens every class at once. Decode the local sheets first
    // so four concurrent extractions cannot starve the game's loading timer.
    const sheets = [REFINED_LINEUP, DARKWOOD_WARRIOR_ATLAS,
      ...REFINED_CLASSES.flatMap(cls => [refinedGearSource(cls), wardrobeSource(cls)])];
    const sources = sheets.map(({ file }) => {
      const image = new Image();
      image.src = '/' + file;
      return image;
    });
    await Promise.all(sources.map(image => image.decode()));
    for (const cls of REFINED_CLASSES) await loadRefinedHero(cls);
    for (const image of sources) image.removeAttribute('src');
    window.drawArtAudit = async ({ title, columns, entries }) => {
      const { gearIcon, gearAtlas } = await import('/src/art/gearArt.ts');
      const { gearSkin, bareAppearance } = await import('/src/art/gearSkins.ts');
      const { skillArt } = await import('/src/art/skillArt.ts');
      const { ICONS } = await import('/src/art/placeholderIcons.ts');
      const { spriteCanvas } = await import('/src/render/pixelArt.ts');
      const { heroAnimationAsset } = await import('/src/art/heroAnimation.ts');
      const { asset } = await import('/src/art/manifest.ts');
      const header = Object.assign(document.createElement('h1'), { textContent: title });
      const grid = document.createElement('section');
      grid.style.gridTemplateColumns = typeof columns === 'string' ? columns : 'repeat(' + columns + ', minmax(0, 1fr))';
      document.body.replaceChildren(header, grid);
      for (const entry of entries) {
        const { item, url, label, cls, pose, gear, size, skill } = entry;
        const figure = document.createElement('figure');
        let visual;
        if (item) visual = cls ? gearIcon(gearSkin(item, cls)) : spriteCanvas(ICONS[item.icon] ?? ICONS.blade);
        else if (url || skill) {
          visual = new Image();
          visual.src = url ? '/' + url : skillArt(skill);
          await visual.decode();
        } else {
          const look = bareAppearance(cls);
          for (const piece of gear) look.slots[piece.slot] = gearSkin(piece, cls);
          look.key += ':' + gear.map(piece => piece.id).join('|');
          const meta = heroAnimationAsset(asset('characters/' + cls + (pose === 'idle' ? '' : '/' + pose)));
          visual = gearAtlas(meta, look);
          if (entry.keys) {
            const strip = document.createElement('canvas'), scale = visual.height / meta.height;
            strip.width = meta.width * scale * entry.keys.length;
            strip.height = visual.height;
            const ctx = strip.getContext('2d');
            entry.keys.forEach((key, index) => {
              const frame = meta.frames[key], width = meta.width * scale;
              ctx.drawImage(visual, frame.x * scale, frame.y * scale, width, strip.height, index * width, 0, width, strip.height);
            });
            visual = strip;
          }
        }
        // gearAtlas and gearIcon can return cached canvases. Use a fresh node for every cell.
        if (visual instanceof HTMLCanvasElement) {
          const copy = document.createElement('canvas');
          copy.width = visual.width; copy.height = visual.height;
          copy.getContext('2d').drawImage(visual, 0, 0);
          visual = copy;
        }
        if (size) visual.style.width = size + 'px';
        visual.style.maxWidth = '100%';
        const caption = Object.assign(document.createElement('figcaption'), { textContent: label });
        figure.append(visual, caption);
        grid.append(figure);
      }
    };
  });

  async function capture(name, title, columns, entries) {
    await page.evaluate(async specification => window.drawArtAudit(specification), { title, columns, entries });
    await page.screenshot({ path: join(out, name + '.png'), fullPage: true });
  }

  for (const cls of HERO_CLASSES) {
    const entries = [];
    for (const rarity of [null, ...CONTENT.rarities.map(r => r.id), 'mixed']) {
      const gear = rarity ? GEAR_SLOTS.map((slot, index) => CONTENT.items.find(i =>
        i.classId === cls && i.slot === slot && i.rarity === (rarity === 'mixed' ? CONTENT.rarities[index].id : rarity))) : [];
      assert(gear.every(Boolean), cls + ' ' + rarity);
      for (const pose of ['idle', 'attack', 'hit', 'death']) entries.push({ label: (rarity ?? 'bare') + ' · ' + pose, cls, pose, gear });
    }
    await capture('poses-' + cls, cls + ' · composed combat poses and mixed equipment', 2, entries);
  }
  for (const [index, design] of ENEMY_DESIGNS.entries()) {
    if (index % 7 !== 0) continue;
    const entries = ENEMY_DESIGNS.slice(index, index + 7).map(d => ({
      label: d.name + ' · idle / attack / hit / death and flash rows',
      url: productionAssets.find(a => a.id === 'enemies/' + d.name).file,
    }));
    await capture('enemy-poses-' + (index / 7 + 1), 'Runtime enemy atlases', 2, entries);
  }
  const armory = CONTENT.items.filter(item => item.weaponForm && !item.promotionBase);
  if (armory.length) {
    const legacy = CONTENT.previousChallengeCatalog?.items ?? [];
    for (const [label, catalog] of [['previous', legacy], ['current', CONTENT.items]]) {
      const entries = armory.flatMap(({ id, classId: cls }) => {
        const item = catalog.find(piece => piece.id === id);
        if (!item) return [];
        return [
          { item, cls, label: item.name, size: 36 },
          { cls, pose: 'attack', gear: [item], keys: [1, 3, 5, 7], label: 'Wind-up · contact · follow-through · guard' },
        ];
      });
      await capture('armory-' + label, 'Weapon silhouettes and grip travel', '165px 1fr', entries);
    }
  }
  for (const [region, names] of Object.entries(REGIONAL_ENEMY_CUTS)) {
    await capture('enemy-poses-' + region, region + ' · regional enemy atlases', 2, names.map(name => ({
      label: name + ' · idle / attack / hit / death and flash rows',
      url: productionAssets.find(a => a.id === 'enemies/' + region + '/' + name).file,
    })));
  }
  const slots = Object.groupBy(CONTENT.items, item => item.slot);
  for (const [slot, definitions] of Object.entries(slots)) {
    const sorted = [...definitions].sort((a, b) => a.id.localeCompare(b.id)).flatMap(item => {
      const classes = item.classId ? [item.classId] : item.uniqueEncounterId ? HERO_CLASSES : [null];
      return classes.map(cls => ({ item, cls, label: item.id.replaceAll('_', ' ') +
        (item.uniqueEncounterId ? ' · ' + cls : ''), size: cls ? 36 : 30 }));
    });
    for (let first = 0; first < sorted.length; first += 72) {
      await capture('icons-' + slot + '-' + (first / 72 + 1), slot + ' · icon interiors of 44 CSS pixel tiles', 9,
        sorted.slice(first, first + 72));
    }
  }
  for (const [name, selected, columns] of [
    ['scenery', productionAssets.filter(a => a.id.startsWith('backgrounds/') && a.id !== 'backgrounds/darkwood'), 2],
    ['effects', productionAssets.filter(a => a.id.startsWith('vfx/')), 2],
    ['darkwood-legacy', productionAssets.filter(a => a.id.startsWith('characters/') || a.id === 'backgrounds/darkwood'), 2],
  ]) {
    await capture(name, name, columns, selected.map(a => ({ url: a.file, label: a.id })));
  }
  await capture('portrait-and-menu-art', 'Packaged portraits, interiors and brand', 2, [
    ...HERO_CLASSES.map(cls => ({ url: 'art/refined-pixel/portraits/' + cls + '-idle.png', label: cls })),
    ...['armory', 'archive'].map(name => ({ url: 'art/interiors/' + name + '.png', label: name, size: 384 })),
    { url: 'art/field-guide/millpond.png', label: 'Greenfields millpond', size: 432 },
    { url: 'art/field-guide/plinth.png', label: 'Armory plinth', size: 384 },
    { url: 'art/field-guide/fittings.png', label: 'Frame corners', size: 60 },
    { url: 'brand/wordmark-brass@2x.png', label: 'Wordmark', size: 206 },
    { url: 'brand/app-icon-32.png', label: 'App icon', size: 32 },
  ]);
  const skillNodes = CONTENT.talentTrees.flatMap(tree => tree.branches.flatMap(branch => [
    ...branch.nodes.flatMap(node => node.alternative ? [node, node.alternative] : [node]), ...branch.hunt ?? []
  ]));
  await capture('skills', 'Class skill tree icons', 9, skillNodes.map(node => ({ label: node.name, skill: node.id, size: 28 })));
  const techniques = CONTENT.masteryTracks.flatMap(track => track.techniques);
  await capture('mastery', 'Mastery techniques', 7, techniques.map(t => ({ label: t.name, skill: t.id, size: 24 })));
  const glyphShapes = (ids, mastery) => page.evaluate(async ({ ids, mastery }) => {
    const { skillArt, skillGlyphId } = await import('/src/art/skillArt.ts');
    const canvas = document.createElement('canvas');
    const { isFinisher } = await import('/src/art/finisherGlyphs.ts');
    const shapes = new Map();
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    for (const id of ids) {
      const key = skillGlyphId(id);
      const size = mastery.includes(key) ? 24 : isFinisher(key) ? 12 : 10;
      canvas.width = canvas.height = size;
      if (skillArt(id) === skillArt('unknown')) throw Error('Missing artwork for ' + id);
      const image = new Image();
      image.src = skillArt(id);
      await image.decode();
      if (image.width !== size || image.height !== size) throw Error('Invalid skill glyph dimensions: ' + id);
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, size, size).data;
      let mask = '';
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] !== 0 && data[i + 3] !== 255) throw Error('Soft glyph edge: ' + id);
        if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) throw Error('Unknown glyph pigment: ' + id);
        mask += data[i + 3] ? '1' : '0';
      }
      if (shapes.has(key) && shapes.get(key) !== mask) throw Error('Inconsistent glyph ' + key);
      shapes.set(key, mask);
    }
    return [...shapes.values()];
  }, { ids, mastery });
  const techniqueIds = techniques.map(t => t.id);
  const skillShapes = await glyphShapes(skillNodes.map(node => node.id), techniqueIds);
  assert.equal(new Set(skillShapes).size, skillShapes.length, 'Base skills should be identifiable by glyph contour');
  const masteryShapes = await glyphShapes(techniqueIds, techniqueIds);
  assert.equal(new Set(masteryShapes).size, techniques.length, 'Each mastery technique needs a distinct contour');
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'coverage.json'), JSON.stringify({
    itemDefinitions: CONTENT.items.length, classFitsOfSharedEncounterDrops: CONTENT.items.filter(i => !i.classId && i.uniqueEncounterId).length * HERO_CLASSES.length,
    skillNodes: skillNodes.length, distinctSkillGlyphs: skillShapes.length, heroOutfits: HERO_CLASSES.length * 8, heroPoseStrips: HERO_CLASSES.length * 8 * 4,
    masteryTechniques: techniques.length, distinctMasteryGlyphs: masteryShapes.length,
    enemyAtlases: ENEMY_DESIGNS.length + Object.values(REGIONAL_ENEMY_CUTS).flat().length, scenery: productionAssets.filter(a => a.id.startsWith('backgrounds/') && a.id !== 'backgrounds/darkwood').length,
  }, null, 2));
  console.log('Captured asset gallery in ' + out);
} finally {
  await browser?.close();
  await web.close();
}
