import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../", import.meta.url));
if (!process.argv[2]) throw new Error("Pass the registered Wyrdholt Realms Site checkout");
const target = resolve(process.argv[2]);
const manifestPath = join(target, ".openai", "hosting.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (manifest.project_id !== "appgprj_6b1d5c7f699c8191b3a68e3692aad0e1") throw new Error("Expected the Wyrdholt Realms checkout");
await writeFile(manifestPath, JSON.stringify({ ...manifest, d1: "DB" }, null, 2) + "\n");
await mkdir(join(target, "worker"), { recursive: true });
await build({
  entryPoints: [join(root, "apps/server/src/realms-worker.ts")], bundle: true, minify: true,
  platform: "browser", target: "es2022", format: "esm", outfile: join(target, "worker/index.js"),
});
await mkdir(join(target, "dist/server"), { recursive: true });
await cp(join(target, "worker/index.js"), join(target, "dist/server/index.js"));
await cp(join(root, "apps/server/realms/drizzle"), join(target, "drizzle"), { recursive: true });
const ignorePath = join(target, ".gitignore");
let ignore = "";
try { ignore = await readFile(ignorePath, "utf8"); }
catch (error) { if (error.code !== "ENOENT") throw error; }
const entries = new Set(ignore.split(/\r?\n/));
const additions = ["dist/", ".env", ".env.*", ".dev.vars*", ".wrangler/"].filter(entry => !entries.has(entry));
if (additions.length) await writeFile(ignorePath, [ignore.trimEnd(), ...additions].filter(Boolean).join("\n") + "\n");
