// node --import tsx tools/visual/greenfields-live-check.mjs [QA dist directory]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, expect } from 'playwright/test';
import { advanceAdventure, cloneProfile, createProfile, parseSave, prepareFight, startRun } from '@emberbound/game-core';
import { greenfieldsClips } from '../../apps/mobile/src/render/greenfieldsClips.ts';
import { adventureTestSite, openFixtureSave } from '../fixtures/browser-save.mjs';
import { content, now } from '../fixtures/elder-root.mjs';
import { equipCommonGear } from '../fixtures/equipment.mjs';

// A disposable Stage 20 push. Core decides the hits and the rare drop on this seed.
const hero = equipCommonGear(createProfile(content, {
  name: 'Willow', activeClassId: 'warrior', alternateClassId: 'monk', masterSeed: 14, nowWallMs: now,
}), content);
hero.character.level = 40;
hero.character.xp = content.levelTotals[39];
hero.character.masteryXp.warrior = content.masteryTotals(content.classDef('warrior').masteryTrackId)[6];
const run = startRun(hero, content, 'greenfields', 'push', 0);
run.stageIndex = 19;
run.phase = 'fight';
const fight = prepareFight(hero, content, run, { contentTimeMs: now, recordEvents: true });
assert.equal(fight.summary.outcome, 'victory');
const expected = cloneProfile(hero);
advanceAdventure(expected, content, fight.summary.durationMs, { offline: false, contentTimeMs: now });
const drops = profile => profile.inventory.instances.slice(hero.inventory.instances.length).map(item => item.baseId);
assert(drops(expected).some(id => content.item(id).rarity === 'rare'));
const hits = fight.events.filter(e => e.type === 'hit' && e.via === 'basic');
const samples = [
  ['slash', hits.find(e => e.src === 'hero' && !e.crit)],
  ['boss', hits.find(e => e.src === 'e0')],
  ['critical', hits.find(e => e.src === 'hero' && e.crit)],
];

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE, 'Run on the isolated local QA build');
const site = await adventureTestSite(resolve(process.argv[2] ?? process.env.EMBERBOUND_QA_DIST ?? 'apps/mobile/dist'));
const out = resolve('tools/smoke/out/greenfields-live');
mkdirSync(out, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const quiet of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true,
      reducedMotion: quiet ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(loot => {
      window.paid = [];
      document.addEventListener('animationstart', e => {
        const node = e.target;
        if (node.closest('.loot-gear')) window.paid.push(e.animationName);
        if (!node.closest('.loot-chest')) return;
        window.paid.push(e.animationName);
        // CSS time runs independently of the session clock. Hold only the chest for its screenshot.
        const strip = node.getAnimations().find(animation => animation.animationName === e.animationName);
        strip.pause();
        strip.currentTime = (Math.floor(loot.frames / 2) + .5) * loot.frameMs;
      });
    }, greenfieldsClips.clips.loot);
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    await openFixtureSave(page, site.base, hero, now);
    await page.locator('.combat-host canvas').first().waitFor();
    await page.clock.fastForward(80);
    await expect.poll(() => page.evaluate(quiet => {
      const r = window.__emberRenderer;
      return r?.actors.get('e0')?.spriteName === 'root_boss' && r.actors.get('hero')?.tex.asset != null
        && (quiet || ['boss', 'slash', 'critical'].every(id => r.sprites.textures.has('vfx/greenfields/' + id)));
    }, quiet)).toBe(true);

    // Advance the actual session in short steps to preserve its live playback path.
    // No synthetic events, renderer overrides or preview scenes.
    let t = await page.evaluate(() => window.__ember.simulatedMs()), peakBytes = 0;
    async function until(ms) {
      while (t < ms) {
        const dt = Math.min(150, ms - t);
        await page.clock.fastForward(dt);
        t += dt;
      }
    }
    const shot = name => page.screenshot({ path: resolve(out, (quiet ? 'quiet-' : 'full-') + name + '.png') });
    for (const [name, hit] of samples) {
      await until(hit.t - 60);
      assert.equal(await page.evaluate(name => window.__emberRenderer.artEffects.some(e => e.name === name), name), false);
      await until(hit.t + 4);
      await until(hit.t + greenfieldsClips.clips[name].frameMs + 4);
      const snapshot = await page.evaluate(name => {
        const r = window.__emberRenderer, fx = r.artEffects.find(e => e.name === name);
        const hero = r.actors.get('hero');
        return {
          bytes: r.info().artDecodedBytes, hero: [Math.round(hero.root.x), Math.round(hero.root.y)],
          effects: r.artEffects.map(e => e.name),
          hit: fx && {
            file: fx.tex.asset.file, frame: fx.node.texture.frame.y, target: fx.target,
            x: fx.node.x, y: fx.node.y, filter: fx.node.texture.source.scaleMode,
          },
        };
      }, name);
      peakBytes = Math.max(peakBytes, snapshot.bytes);
      assert(snapshot.bytes < 32 * 1024 ** 2);
      if (quiet) assert.deepEqual(snapshot.effects, []);
      else {
        assert(snapshot.hit, 'Missing ' + name + ' at ' + t + ' ms');
        assert.equal(snapshot.hit.target, hit.tgt);
        assert.equal(snapshot.hit.file, 'art/greenfields-reference/effects.png');
        assert.equal(snapshot.hit.frame, greenfieldsClips.clips[name].row * greenfieldsClips.size);
        assert.equal(snapshot.hit.filter, 'nearest');
        if (name === 'boss') assert.deepEqual([snapshot.hit.x, snapshot.hit.y], snapshot.hero);
      }
      await shot(name);
    }
    await until(fight.summary.durationMs + 40);
    await page.clock.fastForward(40);
    await expect.poll(() => page.evaluate(() => window.paid.includes('loot-flight') || window.paid.includes('loot-receipt'))).toBe(true);
    const chest = page.locator('.loot-chest .battle-cel');
    await expect(chest).toHaveCount(quiet ? 0 : 1);
    if (!quiet) {
      await expect(chest).toHaveCSS('background-image', /greenfields-reference\/effects\.png/);
      await expect(chest).toHaveCSS('background-position-y', '-' + greenfieldsClips.clips.loot.row * greenfieldsClips.size * 2 + 'px');
      await expect(chest).toHaveCSS('image-rendering', 'pixelated');
    }
    await shot('payout');
    if (!quiet) await chest.evaluate(node => node.getAnimations().forEach(animation => animation.play()));
    const saved = parseSave(await page.evaluate(() => window.__ember.exportSave()));
    assert(saved.ok, saved.reason);
    await expect(page.locator('.loot-flight, .loot-chest')).toHaveCount(0, { timeout: 3000 });
    const paid = await page.evaluate(() => window.paid);
    assert.deepEqual(paid.sort(), quiet ? ['loot-receipt'] : ['battle-strip', 'loot-flight']);
    assert.deepEqual(drops(saved.profile), drops(expected));
    assert.equal(saved.profile.gold, expected.gold);
    assert.equal(saved.profile.character.masteryXp.warrior, expected.character.masteryXp.warrior);
    assert.equal(saved.profile.adventure.zones.greenfields.completions, 1);
    assert.equal(saved.profile.adventure.zones.darkwood.bestStage, 0);
    assert.deepEqual(errors, []);
    console.log(browser.version(), quiet ? 'reduced' : 'full', { peakBytes, paid, drops: drops(saved.profile) });
    await page.close();
  }
  console.log('PASS: Greenfields Stage 20 live Warrior slash, Elder Root impact, critical, rare loot, reduced motion and settlement.');
} finally {
  await browser?.close();
  await site.close();
}
