// node --import tsx tools/sim/pace-to-cap.mjs mage 17 short 400 artifacts/18-4-matrix/mage-17-short
// A model of check-ins on one learned class. Never reads the app's save or contacts a server.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, isAbsolute, sep } from "node:path";
import { CONTENT } from "@emberbound/game-content";
import {
  ContentIndex, FightCache, activeBossAttempt, advanceGame, applyCommand, createProfile, settleOffline,
} from "@emberbound/game-core";
import { resumeAfterDefeat } from "../../apps/mobile/src/game/settlement.ts";
import { decide } from "./pace-player.mjs";
import { practice } from "./pace-practice.mjs";

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const base = Date.UTC(2026, 10, 28);
const installed = base + 19 * hour;
const [primary = "mage", seedArg = "17", pattern = "short", daysArg = "400",
  output = "artifacts/18-4-matrix/" + [primary, seedArg, pattern].join("-")] = process.argv.slice(2);
const seed = Number(seedArg), days = Number(daysArg);
const alternate = { warrior: "mage", mage: "warrior", ranger: "monk", monk: "ranger" }[primary];
assert(typeof alternate === "string" && Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff);
assert(Number.isSafeInteger(days) && days >= 0 && days <= 2000);
assert(["short", "long"].includes(pattern));
const path = resolve(output);
const local = relative(resolve("artifacts"), path);
assert(local && !local.startsWith(".." + sep) && local !== ".." && !isAbsolute(local), "Write only under artifacts/");
mkdirSync(dirname(path), { recursive: true });

const content = new ContentIndex(CONTENT);
const cap = content.snapshot.config.maxCharacterLevel;
const hash = createHash("sha256").update(content.hash);
const sources = new URL("../../packages/game-core/src/", import.meta.url);
for (const file of readdirSync(sources, { recursive: true }).filter(f => f.endsWith(".ts")).sort()) {
  hash.update(readFileSync(new URL(file.replaceAll("\\", "/"), sources), "utf8").replace(/\r\n/g, "\n"));
}
for (const file of ["pace-to-cap.mjs", "pace-player.mjs", "pace-practice.mjs", "../../apps/mobile/src/game/settlement.ts"]) {
  hash.update(readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n"));
}
const model = hash.digest("hex");
function read(suffix) {
  if (!existsSync(path + suffix)) return;
  const data = JSON.parse(readFileSync(path + suffix, "utf8"));
  if (data.model === model && data.primary === primary && data.seed === seed && data.pattern === pattern) return data;
}
function write(suffix, value) {
  writeFileSync(path + suffix + ".tmp", JSON.stringify(value) + "\n");
  renameSync(path + suffix + ".tmp", path + suffix);
}
const visits = [{ start: installed, minutes: 30 }];
for (let d = 1; d <= days; d++) {
  visits.push({ start: base + d * day + 8 * hour, minutes: 5 });
  if (pattern === "long") visits.push({ start: base + d * day + 19 * hour, minutes: 30 });
}
const previous = read(".json");
if (previous && (previous.days === days || (previous.level === cap && previous.visitCount <= visits.length))) {
  console.log("Cached", primary, seed, pattern, previous.level, previous.observedMs / day);
  process.exit(0);
}
const checkpoint = read(".state");
const state = checkpoint && checkpoint.visitCount <= visits.length ? checkpoint : {
  primary, seed, pattern, model, contentVersion: CONTENT.contentVersion, installed,
  visitCount: 0, foregroundMs: 0, offlineMs: 0, skippedMs: 0,
  levels: [], decisions: [], trials: [], clears: {}, victories: {},
  profile: createProfile(content, { activeClassId: primary, alternateClassId: alternate,
    name: "Scout", masterSeed: seed, nowWallMs: installed }),
};
const { profile } = state;
if (!state.visitCount) {
  const started = applyCommand(profile, content, { type: "startPush", zoneId: "greenfields" }, { contentTimeMs: installed });
  assert(started.ok, started.error);
}
const cache = new FightCache(), bossCache = new WeakMap();
const balances = () => ({
  xp: profile.character.xp, gold: profile.gold, scrap: profile.forgeScrap ?? 0, itemsFound: profile.stats.itemsFound,
  fights: profile.stats.fights, inventory: profile.inventory.instances.length, shards: profile.rift?.shards ?? 0,
  fusions: (profile.forge?.nextTransactionId ?? 1) - 1,
});
function observe(time, offline) {
  while (state.levels.length < profile.character.level) state.levels.push({
    level: state.levels.length + 1, observedMs: time - installed, foregroundMs: state.foregroundMs, offline, ...balances(),
  });
}
observe(installed, false);
const startTime = performance.now();
for (const visit of visits.slice(state.visitCount)) {
  // The final checkpoint can outlive a crash before its summary was written.
  if (profile.character.level >= cap) break;
  const { start, minutes } = visit;
  const end = start + minutes * minute;
  let now = start;
  const choices = new Set(), attempted = new Set();
  let review = true;
  let boss = activeBossAttempt(profile)?.record.encounter;
  function onEvent(e) {
    if (e.type === "runEnded" && e.result.mode === "push") review = true;
    if (e.type === "zoneCleared" && e.firstClear) {
      state.clears[e.zoneId] = now - installed;
      choices.add("clear");
      review = true;
    }
  }
  function onBossResult(result) {
    review = true;
    if (!boss || result.outcome !== "victory") return;
    const key = boss.bossId + "/" + result.tier;
    if (Object.hasOwn(state.victories, key)) return;
    state.victories[key] = now - installed;
    choices.add("victory");
  }
  if (start > profile.clock.lastSettledWallMs) {
    const report = settleOffline(profile, content, start, start, { onEvent, onBossResult });
    state.offlineMs += report.simulatedMs;
    state.skippedMs += report.requestedMs - report.simulatedMs;
    observe(start, true);
  }
  while (now < end && profile.character.level < cap) {
    if ((now - start) % (5 * minute) === 0) { attempted.clear(); review = true; }
    if (review) {
      decide(profile, content, now, end - now, attempted, choices);
      review = false;
    }
    boss = activeBossAttempt(profile)?.record.encounter;
    const step = Math.min(end - now, 30_000);
    now += step;
    advanceGame(profile, content, step, { contentTimeMs: now - step, offline: false, cache, bossCache, onEvent, onBossResult });
    state.foregroundMs += step;
    profile.clock.lastSettledWallMs = now;
    if (profile.adventure.activity === "idle" && !activeBossAttempt(profile)) {
      resumeAfterDefeat(profile, content, now);
      review = true;
    }
    observe(now, false);
  }
  assert.equal(profile.character.activeClassId, primary);
  state.visitCount++;
  const level = profile.character.level;
  const observedMs = now - installed;
  if (choices.size) state.decisions.push({ observedMs, level, choices: [...choices] });
  // An optional weekly comparison, only on an otherwise quiet visit. No application, reward or time advance.
  const since = state.trials.at(-1)?.observedMs ?? state.levels[34]?.observedMs;
  if (level >= 35 && level < cap && !choices.size && observedMs - since >= 7 * day && !activeBossAttempt(profile)
    && !profile.uniqueEncounters?.active && !profile.uniqueEncounters?.preparation) {
    const before = JSON.stringify(profile);
    const trial = practice(profile, content, now, state.trials.length);
    assert.equal(JSON.stringify(profile), before, "Practice mutated the campaign");
    state.trials.push({ observedMs, level, ...trial });
  }
  assert.equal(observedMs, state.foregroundMs + state.offlineMs + state.skippedMs);
  if (level === cap || state.visitCount === visits.length || state.visitCount % 10 === 0 || state.visitCount === 1) {
    write(".state", state);
    console.log("visit", state.visitCount, "level", level, "days", (observedMs / day).toFixed(2), "fights", profile.stats.fights,
      "inventory", profile.inventory.instances.length, "seconds", Math.round((performance.now() - startTime) / 1000));
  }
  if (level === cap) break;
}
const { profile: hero, ...summary } = state;
const observedMs = hero.clock.lastSettledWallMs - installed;
write(".json", { ...summary, days, level: hero.character.level, observedMs, ...balances() });
console.log("Finished", primary, seed, pattern, hero.character.level, observedMs / day);
