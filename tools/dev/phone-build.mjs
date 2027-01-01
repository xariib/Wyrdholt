import { randomBytes } from "node:crypto";
import { cpSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { build } from "vite";

// Keep Vite's hashed files from previous builds so open tabs can load lazy
// chunks. Build in memory, then replace the entry point and manifest last.
export async function buildPhoneClient(web, origin) {
  const root = resolve("apps/mobile");
  const buildId = "phone-" + randomBytes(8).toString("hex");
  process.env.VITE_WYRDHOLT_AUTHORITY_URL = origin;
  process.env.VITE_WYRDHOLT_ONLINE_PLAY = "true";
  process.env.VITE_WYRDHOLT_PHONE_TEST = "true";
  process.env.EMBERBOUND_DEV_TOOLS = "false";
  process.env.EMBERBOUND_BUILD_ID = buildId;
  const { output } = await build({ root, envDir: false, logLevel: "warn",
    build: { write: false, sourcemap: false, outDir: web, emptyOutDir: false } });
  const html = output.find(item => item.fileName === "index.html")?.source;
  const entry = output.find(item => item.type === "chunk" && item.isEntry && item.code.includes(buildId));
  if (!entry || !html?.includes(`"./${entry.fileName}"`)) throw Error("Missing phone entry point");
  mkdirSync(web, { recursive: true });
  cpSync(resolve(root, "public"), web, { recursive: true });
  for (const item of output) {
    if (item.fileName === "index.html") continue;
    const path = resolve(web, item.fileName);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, item.type === "chunk" ? item.code : item.source);
  }
  const replace = (name, data) => {
    const path = resolve(web, name);
    const staging = path + "." + buildId;
    writeFileSync(staging, data);
    renameSync(staging, path);
  };
  const manifest = { format: "wyrdholt-phone/1", buildId, entry: entry.fileName };
  replace("index.html", html);
  replace("phone-build.json", JSON.stringify(manifest));
  return manifest;
}
