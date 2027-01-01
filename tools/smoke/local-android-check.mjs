// Use the paired interface, only accept connections from the PC itself.
// The test serves random bytes, never an APK, account or save.
import { execFile, execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { join } from "node:path";
import { updateServer } from "../dev/local-android.mjs";

const dir = "artifacts/local-android/pair";
const out = "artifacts/local-android/transport-check";
mkdirSync(out, { recursive: true });
const { origin, certificate } = JSON.parse(readFileSync(join(dir, "local-updates.json")));
const ip = new URL(origin).hostname;
const token = randomBytes(32).toString("hex");
const bytes = randomBytes(1024);
const fixture = { bytes, tag: "android-v0.17.110-149", sha256: createHash("sha256").update(bytes).digest("hex") };
const server = updateServer({ origin, certificate, token }, readFileSync(join(dir, "server.key")), fixture, peer => peer === ip);
const windows = process.platform === "win32";
const jdk = process.env.JAVA_HOME || (windows ? "C:/Program Files/Android/openjdk/jdk-21.0.8" : "");
const exe = name => jdk ? join(jdk, "bin", name + (windows ? ".exe" : "")) : name;
const openssl = process.env.OPENSSL || (windows ? "C:/Program Files/Git/usr/bin/openssl.exe" : "openssl");
const pem = join(out, "paired.pem"), other = join(out, "unpaired.pem");
writeFileSync(pem, certificate);
const temporaryKey = join(out, randomBytes(16).toString("hex") + ".tmp");
try {
  execFileSync(openssl, ["req", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-x509",
    "-noenc", "-keyout", temporaryKey, "-out", other, "-days", "1", "-subj", "/CN=unpaired"]);
} finally {
  if (existsSync(temporaryKey)) unlinkSync(temporaryKey);
}
const src = "apps/mobile/android/app/src/main/java/com/emberbound/spike/";
execFileSync(exe("javac"), ["-d", out, src + "UpdatePolicy.java", src + "LocalUpdateSource.java",
  "tools/smoke/LocalUpdateProbe.java"]);
server.listen(9444, ip);
await once(server, "listening");
try {
  const result = await new Promise((ok, fail) => {
    const child = execFile(exe("java"), ["-cp", out, "com.emberbound.spike.LocalUpdateProbe", origin, pem, other],
      { timeout: 30000 }, (err, output) => err ? fail(err) : ok(output));
    child.stdin.end(token + "\n");
  });
  console.log(result.trim());
} finally { server.close(); }
