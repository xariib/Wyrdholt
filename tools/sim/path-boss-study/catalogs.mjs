import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { constants, setPriority } from "node:os";
import { studyCatalogs } from "../study-catalogs.mjs";

setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
const revision = process.argv.includes("--revision");
const { folder, study: identity, candidate: identityCore } = await import(revision
  ? "../path-identity/revision.mjs" : "../path-identity/catalogs.mjs");
export { identity, identityCore };
assert.equal(identity.hash, revision
  ? "3a64141fb174e6307087f3eb44614221c5a447e01db9ef7ec8207e64c5860164"
  : "200e8990db090f078776bf4071436c164fa09a4ec08fef7112a25b50ac255fca");
const version = revision ? "experiment/path-boss-revision" : "experiment/path-boss";
const pinned = "2eb3e6ea47918c22a72c040de4b0d6b334375254";
const read = file => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const scratch = join(folder, "combine");
const root = fileURLToPath(new URL("../../../", import.meta.url));
mkdirSync(scratch);
const paths = ["src/combat/engine.ts", "src/encounter/budget.ts"];
const expected = {
  "src/combat/engine.ts": "cddff4fc89a88b8973fbb824ed28cbb715c156a01a8c24f61e5bc44720884fc2",
  "src/encounter/budget.ts": "77ce66c9aadb045a1d27a6583c8a64d6eda26bc625ee29a228bcae93a7ad2262",
};
const layers = ["path", "matron", "king", "drake"];
const patch = [];
// Restore just the two overlapping files, keeping all other hunks intact.
const originals = new Map(paths.map(path => [path, execFileSync("git",
  ["show", pinned + ":packages/game-core/" + path], { cwd: root })]));
for (const name of ["base", "combined", ...layers]) {
  const cwd = join(scratch, name);
  for (const path of paths) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), originals.get(path));
  }
  if (!layers.includes(name)) continue;
  for (const part of read(new URL("../" + name + "-study/simulation.patch", import.meta.url)).split(/(?=^diff --git )/m)) {
    const [,path] = /^diff --git a\/(src\/[\w/.]+) b\//.exec(part);
    if (paths.includes(path)) {
      const directory = relative(root, cwd).split(sep).join("/");
      assert(directory.startsWith("artifacts/19-path-study/"));
      execFileSync("git", ["apply", "--no-index", "--directory=" + directory, "-"], { cwd: root, input: part });
      writeFileSync(join(cwd, path), read(join(cwd, path)));
      assert.notEqual(read(join(cwd, path)), read(join(scratch, "base", path)));
    }
    else patch.push(part);
  }
}

// Only five overlapping edits replace existing code. Independent insertions
// at the same spot retain their order from the layer list.
const resolved = new Set();
function resolve(name, a, original, b) {
  if (!original.length) return a + b;
  if (name === "matron" && a.includes("const fortress") && b.includes("absorbCocoon(tgt, dmg)")) {
    resolved.add("shield");
    return a.replace(": dmg - blocked;", ": absorbCocoon(tgt, dmg - blocked);");
  }
  if (name === "matron" && a.includes("defender.hasWard || blocked") && b.includes("matron!.ward100")) {
    resolved.add("absorption event");
    return b.replace("defender?.hasWard || toHp < dmg", "defender?.hasWard || blocked || toHp < dmg");
  }
  if (name === "king" && a.endsWith(original) && b.includes("exposed(tgt,")) {
    resolved.add("armor");
    return a.replace(original, b);
  }
  if (name === "king" && b === original + "    checkKing(tgt);\n" && a.includes("toHp < amount100")) {
    resolved.add("pure damage");
    return a + b.slice(original.length);
  }
  if (name === "drake" && a.includes("nextHatch") && b.includes("nextRootAt, eruptionAt")) {
    resolved.add("scheduler");
    return a.replace("nextRootAt,", "nextRootAt, eruptionAt,");
  }
  assert.fail("Unexpected merge in " + name + " at " + original.slice(0, 120));
}
for (const path of paths) {
  const file = name => join(scratch, name, path);
  for (const name of layers) {
    const { status, stderr, stdout } = spawnSync("git", ["merge-file", "-p", "--diff3", "-L", "current",
      "-L", "base", "-L", name, file("combined"), file("base"), file(name)], { encoding: "utf8" });
    assert(Number.isInteger(status) && status >= 0 && status < 100, stderr);
    let text = stdout.replaceAll("\r\n", "\n");
    let count = 0;
    text = text.replace(/^<<<<<<< current\n([\s\S]*?)^\|{7} base\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> \w+\n/gm,
      (match, a, original, b) => {
        count++;
        return resolve(name, a, original, b);
      });
    assert.equal(count, status);
    writeFileSync(file("combined"), text);
  }
  assert.equal(createHash("sha256").update(read(file("combined"))).digest("hex"), expected[path]);
  const diff = spawnSync("git", ["diff", "--no-index", "--no-color", "--no-ext-diff",
    file("base"), file("combined")], { encoding: "utf8" });
  assert.equal(diff.status, 1, diff.stderr);
  const start = diff.stdout.indexOf("@@ ");
  assert(start > 0);
  patch.push("diff --git a/" + path + " b/" + path + "\n--- a/" + path + "\n+++ b/" + path + "\n" +
    diff.stdout.slice(start).replaceAll("\r\n", "\n"));
}
assert.equal(resolved.size, 5);
const source = patch.join("").replaceAll("experiment/hollow-matron-b", version).replaceAll("experiment/ashen-king", version);
assert(!source.includes("<<<<<<<"));
const merged = join(scratch, "merged.patch");
writeFileSync(merged, source);
const isolated = await studyCatalogs("path-boss", pathToFileURL(merged), [version]);
export const core = isolated.candidate;
export const catalog = new core.ContentIndex({ ...identity.snapshot, contentVersion: version,
  enemies: identity.snapshot.enemies.map(enemy => enemy.id !== "caldera_drake" ? enemy : {
    ...enemy, drakeEruption: { thresholdBp: 5000, telegraphMs: 2000, hitBp: 2500 },
  }),
});
if (!revision) assert.equal(catalog.hash, "c6f376b847dbe7def215da2d9360ab3d580f6ef478d0fa2b01fb63e96f20c1df");
