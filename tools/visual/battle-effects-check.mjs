// node --import tsx tools/visual/battle-effects-check.mjs [QA dist] [--before]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, expect } from 'playwright/test';
import { createInstance, createProfile, prepareFight, startRun } from '@emberbound/game-core';
import { content, now } from '../fixtures/elder-root.mjs';
import { adventureTestSite, openFixtureSave } from '../fixtures/browser-save.mjs';

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const before = process.argv.includes('--before');
const path = process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'apps/mobile/dist';
const out = resolve('artifacts/greenfields', before ? 'walk-before' : 'walk-after');
mkdirSync(out, { recursive: true });
const hero = createProfile(content, { name: 'Rowan', activeClassId: 'warrior', alternateClassId: 'monk',
  masterSeed: 1042, nowWallMs: now });
for (const id of ['iron_vow', 'silkshroud_hood', 'broodveil_coat', 'shuttlegrips', 'spindlewalk_boots', 'loomstone_ring']) {
  hero.equipment[content.item(id).slot] = createInstance(hero, id, { isNew: false }).id;
}
hero.character.level = 14;
hero.character.xp = content.levelTotals[13];
const run = startRun(hero, content, 'greenfields', 'push', 0);
run.stageIndex = 4;
run.phase = 'fight';
const fight = prepareFight(hero, content, run, { contentTimeMs: now, recordEvents: true });
const impact = fight.events.find(e => e.type === 'hit' && e.src === 'hero' && e.via === 'basic');
assert(impact);
const site = await adventureTestSite(resolve(path));
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [width, height] of [[320,568],[360,640],[390,844],[412,915]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: 'no-preference', deviceScaleFactor: 1, timezoneId: 'Europe/Copenhagen' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    await openFixtureSave(page, site.base, hero, now);
    await page.locator('.combat-host canvas').first().waitFor();
    await page.clock.fastForward(80);
    // Atlas promises complete while the clock is paused. The next session
    // frame publishes the loaded textures to the actors.
    await expect.poll(() => page.evaluate(before => {
      const r = window.__emberRenderer;
      const enemy = r?.actors.get('e0');
      // World events and Bestiary variants load the material-specific atlas.
      const key = 'enemies/' + enemy?.spriteName + (enemy?.variant ? '#' + enemy.variant : '');
      return !!r?.sprites.textures.get('characters/warrior')?.asset && !!r.sprites.textures.get(key)?.asset
        && (before || (!!r.environment.sails && r.sprites.textures.has('vfx/greenfields/slash')));
    }, before), { timeout: 30000 }).toBe(true);
    await page.evaluate(() => document.fonts.ready);
    const shot = name => page.screenshot({path: resolve(out, width + '-' + name + '.png')});
    let t = await page.evaluate(() => window.__ember.simulatedMs());
    const until = async end => {
      while (t < end) {
        const dt = Math.min(end - t, 80);
        await page.clock.fastForward(dt);
        t += dt;
      }
    };
    await until(340);
    await shot('approach');
    await until(impact.t - 1);
    const hp = () => page.evaluate(id => window.__emberRenderer.actors.get(id).hp100, impact.tgt);
    assert((await hp()) > impact.hp);
    await shot('windup');
    await until(impact.t + 30);
    // Silken Ambush resolves on the same tick as the physical hit.
    const settled = fight.events.filter(e => e.type === 'hit' && e.tgt === impact.tgt && e.t <= impact.t + 30).at(-1);
    assert.equal(await hp(), settled.hp);
    await shot('contact');
    if (!before) {
      const animated = await page.evaluate(() => {
        const r = window.__emberRenderer;
        const mill = r.environment.sails;
        return { name: r.actors.get('e0').spriteName, scale: mill.scale.x, filter: mill.texture.source.scaleMode,
          bytes: r.info().artDecodedBytes, cel: mill.texture.frame.x, effects: r.artEffects.map(e => e.name) };
      });
      assert.equal(animated.filter, 'nearest');
      assert(Number.isInteger(animated.scale) && animated.bytes < 32 * 1024 ** 2);
      assert(animated.effects.includes(impact.crit ? 'critical' : 'slash'));
      await until(t + 170);
      assert.notEqual(await page.evaluate(() => window.__emberRenderer.environment.sails.texture.frame.x), animated.cel);
      const menu = async () => {
        await page.getByRole('navigation', {name:'Game navigation'}).getByRole('button', {name:'Menu'}).click();
        await page.getByRole('button', { name: /^Battle effects/ }).click();
      };
      await menu();
      const dialog = page.getByRole('dialog',{ name: 'Battle effects' });
      const toggle = dialog.getByRole('button',{name: 'Reduce motion'});
      const play = dialog.getByRole('button',{name: 'Play Starfall'});
      await expect(play).toBeInViewport();
      await expect(toggle).toHaveAttribute('aria-pressed','false');
      await shot('settings');
      await play.click();
      await expect.poll(() => dialog.locator('.battle-cel').evaluate(el => el.getAnimations().length)).toBe(1);
      await expect.poll(() => dialog.locator('.battle-cel').evaluate(el => el.getAnimations().length)).toBe(0);
      await toggle.click();
      await expect(play).toHaveCount(0);
      await expect(toggle).toHaveAttribute('aria-pressed','true');
      await dialog.getByRole('button', {name: 'Close', exact: true}).click();
      await page.reload();
      await page.locator('.combat-host canvas').first().waitFor();
      await menu();
      await expect(toggle).toHaveAttribute('aria-pressed','true');
      await toggle.click();
      await page.emulateMedia({reducedMotion:'reduce'});
      await expect(toggle).toBeDisabled();
      await expect(play).toHaveCount(0);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await expect(toggle).toHaveAttribute('aria-pressed','false');
      console.log(width, animated);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('PASS: Stage 5, four phone widths, logged contact' + (before ? '.' : ', motion preference, Starfall and OS override.'));
} finally {
  await browser?.close();
  await site.close();
}
