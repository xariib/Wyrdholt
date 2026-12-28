// node --import tsx tools/visual/boss-study-check.mjs matron|drake|king [strikeBp] or set EMBERBOUND_QA_DIST to test shipped rules
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { playerFor, start as now } from "../fixtures/veteran.mjs";
import { bossStudySite } from "./boss-study-site.mjs";

const name = process.argv[2];
const liveDir = process.env.EMBERBOUND_QA_DIST;
assert(["matron","drake","king"].includes(name));
async function current(outDir) {
  const core = await import("@emberbound/game-core");
  const { CONTENT } = await import("@emberbound/game-content");
  return { core, content: new core.ContentIndex(CONTENT), outDir: resolve(outDir) };
}
const { core, content, outDir } = liveDir ? await current(liveDir) : await bossStudySite(name, Number(process.argv[3] ?? 2500));
const king = name === "king", drake = name === "drake";
const zone = drake ? "ashen_mountains" : "darkwood";
const out = resolve("tools/smoke/out/" + name + (liveDir ? "-live" : "-study"));
mkdirSync(out, { recursive: true });

function encounter(cls) {
  if (king) {
    const hero = playerFor(core, content, cls, 1, { level: 30, rank: 20, rarity: "legendary" });
    for (let tier = 1; tier <= 5; tier++) {
      const result = core.applyCommand(hero, content, { type: "startBoss", tier, autoPush: false }, { contentTimeMs: now });
      assert(result.ok, result.error);
      const fight = core.prepareBossFight(content, hero.ashenKing.active, true);
      assert.equal(fight.summary.outcome, "victory");
      if (tier === 5) return { hero, fight, attempt: hero.ashenKing.active };
      core.advanceGame(hero, content, fight.summary.durationMs, { offline: false, contentTimeMs: now });
    }
  }
  const hero = core.createProfile(content, { name: "Moss", activeClassId: cls, alternateClassId: cls === "mage" ? "monk" : "mage", masterSeed: 1, nowWallMs: now });
  const level = drake ? 25 : 18;
  hero.character.xp = 6 * Math.ceil(content.levelTotals[level-1] / 6);
  hero.character.level = level;
  hero.character.masteryXp[cls] = hero.character.xp/3;
  const tree = content.talentTrees.get(cls);
  const nodes = tree.branches[0].nodes.slice(0, core.TALENT_TIER_LEVELS.filter(l => l <= level).length);
  const ranks = (key,n) => tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks.slice(0,n);
  const talentIds = [...nodes,...ranks("attack",14),...ranks("hp",level-14)].map(node => node.id);
  assert(core.applyCommand(hero,content,{ type:"setTalents",classId:cls,talentIds },{ contentTimeMs:now }).ok);
  for (const id of drake ? ["greenfields","darkwood"] : ["greenfields"])
    Object.assign(hero.adventure.zones[id], { unlocked: true, bestStage: 20, cleared: true, completions: 1 });
  if (drake) for (const stage of [5,10,15]) {
    const piece = core.milestoneGear(content,3,stage,cls);
    hero.equipment[piece.slot] = core.createInstance(hero,piece.id,{ isNew:false }).id;
  }
  Object.assign(hero.adventure.zones[zone], { bestStage: 20, unlocked: true });
  const run = core.startRun(hero, content, zone, "push", 0);
  run.phase = "fight"; run.stageIndex = 19; run.elapsedMs = 1;
  const fight = core.prepareFight(hero, content, run, { contentTimeMs: now, recordEvents: true });
  return { hero, fight, attempt: run };
}

const site = await adventureTestSite(outDir);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, cls] of [[320,568,"monk"],[360,640,"mage"],[390,844,"ranger"],[412,915,"warrior"]]) {
    const { hero, fight, attempt } = encounter(cls);
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      reducedMotion: width === 360 ? "reduce" : "no-preference" });
    page.on("pageerror", e => { errors.push(e.message); console.log(e.message); });
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--sat","24px");
      document.documentElement.style.setProperty("--sab","16px");
    }));
    const hud = page.locator(".boss-tell:visible");
    let at;
    const advance = async target => {
      while (at < target) {
        const step = Math.min(2900, target - at);
        await page.clock.fastForward(step);
        at += step;
      }
    };
    const shot = async label => {
      await page.screenshot({path: resolve(out, width + "-" + label + ".png")});
      assert(await page.evaluate(() => [...document.querySelectorAll(".boss-tell,.boss-tell-title,.first-moment")].every(e => e.clientWidth >= e.scrollWidth - 1)));
    };
    async function open(time) {
      at = attempt.elapsedMs = time;
      await openFixtureSave(page, site.base, hero, now);
      if (king) await page.getByRole("button", { name: /Watch Tier 5/ }).tap({ timeout: 5000 });
      await page.locator(".combat-host canvas:visible").first().waitFor({ timeout: 8000 });
      await advance(at + 80);
      // The clock is paused. Let the asynchronously decoded sheet replace the
      // fallback sprite before inspecting its pose after a mid-combat reload.
      await expect.poll(async () => {
        await advance(at + 16);
        return page.evaluate(() => window.__emberRenderer?.presentationSnapshot()?.actors?.find(a => a.id === "e0")?.production);
      }, { timeout: 5000, intervals: [30,60,90,120] }).toBe(true);
    }
    await page.clock.install({ time: now - 1000 });
    await page.clock.pauseAt(now);
    await open(1);
    await advance(520);
    await shot("intro");
    await expect(hud).toContainText(fight.setup.enemies[0].name);
    await hud.getByRole("button").tap();
    await expect(hud).toHaveCount(0);
    const event = id => fight.events.find(e => e.type === "status" && e.status === id);
    if (king) {
      const rush = event("king_haste"), split = event("king_exposed");
      await advance(rush.t + 170);
      await expect(hud).toContainText("Ember rush");
      await shot("rush");
      await open(split.t + 120);
      await expect(hud).toContainText("Crown split");
      await shot("exposed");
    } else if (drake) {
      const cast = event("drake_eruption");
      await advance(cast.t - 150);
      await expect(hud).toContainText("Heat rising");
      await shot("heat");
      await advance(cast.t + 290);
      await expect(hud).toContainText("Eruption");
      await shot("warning");
      await open(cast.t + 900);
      await expect(hud).toContainText("Eruption");
      await advance(cast.until - 110);
      await advance(cast.until + 100);
      await expect(hud).toContainText(/Ward absorbed|HP/);
      await shot("hit");
    } else {
      await advance(3970); await advance(4690);
      await expect(hud).toContainText("Brood hatching");
      await shot("hatch");
      await advance(5800); await advance(6080);
      await expect(hud).toContainText("Brood hatched");
      const cast = event("matron_weave");
      const stop = fight.events.find(e => e.status === "matron_weave" && e.type === "status_end");
      if (cast) {
        await advance(Math.min(stop.t - 1, cast.t + 720));
        await expect(hud).toContainText("Weaving");
        await shot("weave");
      } else {
        assert.equal(stop.reason, "brood_down");
      }
      if (stop.reason === "brood_down") {
        await advance(stop.t + 110);
        await expect(hud).toContainText("Weave stopped");
        await shot("stopped");
      } else {
        await open(cast.until + 5);
        await expect(hud).toContainText("Silk cocoon");
        await shot("shield");
        const end = fight.events.find(e => e.status === "matron_cocoon" && e.type === "status_end");
        await advance(end.t + 55);
        await expect(hud).toContainText("Cocoon broken");
        await shot("broken");
      }
    }
    await advance(fight.summary.durationMs - 190);
    // Returning to Farm mounts a second (hidden) Adventure renderer. Keep the
    // handle to the challenge renderer whose last pose is actually on screen.
    const playing = king ? await page.evaluateHandle(() => window.__emberRenderer) : null;
    await advance(fight.summary.durationMs + 80);
    if (king) {
      if (width !== 360) {
        await expect(page.getByText("THE KING FALLS")).toBeVisible();
        await advance(at + 32);
        await advance(at + 120);
        await shot("fall");
        assert.equal(await playing.evaluate(renderer => renderer.presentationSnapshot().kingForms), "fallen");
        await advance(at + 600);
      }
      await expect(page.getByLabel("Ashen King result")).toContainText("rank 3");
      await expect(page.locator(".toast")).toHaveCount(0);
    } else {
      await expect(page.locator(".first-moment")).toContainText(fight.setup.enemies[0].name + " cache");
    }
    await shot("clear");
    await page.close();
    console.log("PASS", name, width, cls, fight.summary.outcome, "restored in phase and verified receipt");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await site.close();
}
