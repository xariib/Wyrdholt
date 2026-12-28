// Restore the measured inputs from Git, including shared constants. Never patch
// a working package or read the player's live catalog, inventory or save.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const commit = "2eb3e6ea47918c22a72c040de4b0d6b334375254";
const root = fileURLToPath(new URL("../../", import.meta.url));
const git = (args, input) => execFileSync("git", args, { cwd: root, input, maxBuffer: 16 * 1024 * 1024 });
const slash = path => path.split(sep).join("/");

export async function studyCatalogs(name, patchUrl, versions) {
  assert(/^[a-z-]+$/.test(name) && versions.length);
  const scratch = join(root, "artifacts", "19-" + name + "-study");
  mkdirSync(scratch, { recursive: true });
  const folder = mkdtempSync(join(scratch, "comparison-"));
  const packages = ["game-core", "game-content", "shared-types"];
  const files = git(["ls-tree", "-r", commit, "--", ...packages.map(p => "packages/" + p + "/src")])
    .toString().trim().split("\n").map(line => {
      const [, hash, path] = /^100644 blob (\w+)\tpackages\/([\w./-]+)$/.exec(line);
      return { hash, path };
    });
  const blobs = git(["cat-file", "--batch"], files.map(f => f.hash + "\n").join(""));
  const targets = [];
  let offset = 0;
  for (const { hash, path } of files) {
    const newline = blobs.indexOf(10, offset);
    const [id, type, size] = blobs.toString("utf8", offset, newline).split(" ");
    assert.equal(id, hash);
    assert.equal(type, "blob");
    offset = newline + 1;
    const source = blobs.toString("utf8", offset, offset + Number(size));
    offset += Number(size) + 1;
    for (const destination of path.startsWith("game-core/") ? [path, path.replace("game-core/", "candidate/")] : [path]) {
      const target = resolve(folder, destination);
      assert(target.startsWith(folder + sep));
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, source);
      targets.push(target);
    }
  }
  assert.equal(offset, blobs.length);
  const patch = readFileSync(patchUrl, "utf8").replaceAll("\r\n", "\n");
  const directory = slash(relative(root, join(folder, "candidate")));
  git(["apply", "--no-index", "--directory=" + directory, "--include=" + directory + "/src/*", "-"], patch);
  // Rewrite only after applying the patch to byte-identical sources.
  for (const target of targets) {
    const source = readFileSync(target, "utf8");
    if (!source.includes('"@emberbound/shared-types"')) continue;
    const shared = slash(relative(dirname(target), join(folder, "shared-types/src/index.ts")));
    writeFileSync(target, source.replaceAll('"@emberbound/shared-types"', '"' + shared + '"'));
  }
  const load = name => import(pathToFileURL(join(folder, name, "src/index.ts")).href);
  const { CONTENT } = await load("game-content");
  const original = await load("game-core");
  const candidate = await load("candidate");
  const control = new original.ContentIndex(CONTENT);
  assert.equal(control.snapshot.contentVersion, "emberbound-content/0.27.0-elder-root");
  const variants = versions.map(contentVersion => new candidate.ContentIndex({ ...CONTENT, contentVersion }));
  return { CONTENT, original, candidate, control, variants, folder };
}
