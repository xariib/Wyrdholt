// node --import tsx --test tools/sim/pace-resume.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex } from "@emberbound/game-core";

const folder = resolve("artifacts/18-4-resume-tests");
mkdirSync(folder, { recursive: true });
const out = mkdtempSync(join(folder, "study-"));
const read = file => JSON.parse(readFileSync(file, "utf8"));
function run(name, days) {
  const base = join(out, name);
  execFileSync(process.execPath, ["--import", "tsx", "tools/sim/pace-to-cap.mjs", "mage", "17", "short", String(days), base]);
  return read(base + ".json");
}

test("a stopped study resumes at the next visit with identical decisions, rewards and timing", () => {
  run("pause", 0);
  assert.deepEqual(run("pause", 1), run("direct", 1));
  assert.deepEqual(read(join(out, "pause.state")), read(join(out, "direct.state")));
});

test("rebuild a lost final report from the level cap checkpoint without crediting a second absence", () => {
  run("completed", 0);
  const state = read(join(out, "completed.state"));
  const content = new ContentIndex(CONTENT);
  const cap = content.snapshot.config.maxCharacterLevel;
  state.profile.character.level = cap;
  state.profile.character.xp = content.levelTotals[cap - 1];
  while (state.levels.length < cap) state.levels.push({ level: state.levels.length + 1, observedMs: state.foregroundMs });
  writeFileSync(join(out, "recovery.state"), JSON.stringify(state));
  const recovered = run("recovery", 1);
  assert.equal(recovered.visitCount, state.visitCount);
  assert.equal(recovered.observedMs, state.foregroundMs);
  assert.equal(recovered.gold, state.profile.gold);
  assert.equal(recovered.fights, state.profile.stats.fights);
  assert.deepEqual(read(join(out, "recovery.state")), state);
});
