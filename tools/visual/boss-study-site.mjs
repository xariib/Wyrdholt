// Testing only. Compile a local QA bundle with exactly one scratch experiment.
// Never point a release builder or a shared authority at this disposable data.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import { studyCatalogs } from "../sim/study-catalogs.mjs";

export async function bossStudySite(name, hitBp = 2500) {
  const versions = { matron: "experiment/hollow-matron-b", drake: "experiment/caldera-drake-" + hitBp, king: "experiment/ashen-king" };
  if (!Object.hasOwn(versions, name)) throw new Error("Unknown study");
  const contentVersion = versions[name];
  const { candidate: core, CONTENT, folder } = await studyCatalogs(name,
    new URL("../sim/" + name + "-study/simulation.patch", import.meta.url), [contentVersion]);
  const overrides = { contentVersion };
  if (name === "matron") overrides.enemies = CONTENT.enemies.map(enemy => enemy.id !== "hollow_matron" ? enemy :
    { ...enemy, cocoon: { tellMs: 2000, hatchMs: 6000, thresholdBp: 4000, hpBp: 400 } });
  if (name === "drake") overrides.enemies = CONTENT.enemies.map(enemy => enemy.id !== "caldera_drake" ? enemy :
    { ...enemy, drakeEruption: { thresholdBp: 5000, telegraphMs: 2000, hitBp } });
  if (name === "king") overrides.soloBosses = CONTENT.soloBosses.map(boss => boss.id !== "ashen_king" ? boss :
    { ...boss, kingForms: { intervalBp: 8000, damageBp: 8000, exposedBp: 11000 } });
  const content = new core.ContentIndex({ ...CONTENT, ...overrides });
  const stub = resolve(folder, "content.mjs");
  writeFileSync(stub, [
    'import { CONTENT as current } from "./game-content/src/index.ts";',
    'export * from "./game-content/src/index.ts";',
    "export const CONTENT = { ...current, ..." + JSON.stringify(overrides) + " };",
    "export const CONTENT_VERSION = CONTENT.contentVersion;",
  ].join("\n"));
  const outDir = resolve(folder, "dist");
  // Include UI receipt changes from this branch in the old study core.
  const credit = readFileSync("packages/game-core/src/adventure/run.ts", "utf8");
  writeFileSync(resolve(folder, "candidate/src/adventure/run.ts"), credit);
  const alias = [
    { find: "@emberbound/game-core", replacement: resolve(folder, "candidate/src/index.ts") },
    { find: "@emberbound/game-content", replacement: stub },
  ];
  await build({ root: resolve("apps/mobile"), mode: "qa", resolve: { alias },
    logLevel: "warn", build: { outDir, emptyOutDir: false } });
  return { core, content, outDir };
}
