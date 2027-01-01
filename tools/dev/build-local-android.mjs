// Offline Windows/Unix build. The paired assets never enter the checked-out
// Android project. Only a verified APK is eligible for the private LAN feed.
import { createHash, X509Certificate } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { build } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = join(root, "artifacts/local-android");
const mobile = join(root, "apps/mobile");
const pairing = join(out, "pair/local-updates.json");
const env = process.env;
const verifyOnly = process.argv[2] === "--verify-only";
if (process.argv.length !== (verifyOnly ? 3 : 2)) throw Error("Usage: node tools/dev/build-local-android.mjs [--verify-only]");
const digest = "fc4252be43679975154230c0a90dad8f1853dcef2f7530809d9fd2ecdbf3ea93";
const hash = data => createHash("sha256").update(data).digest("hex");
const read = file => readFileSync(file, "utf8");
const executable = name => process.platform === "win32" ? name + ".exe" : name;
const jdk = env.JAVA_HOME || "C:/Program Files/Android/openjdk/jdk-21.0.8";
const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT || "C:/Program Files (x86)/Android/android-sdk";
const java = join(jdk, "bin", executable("java"));
const tools = join(sdk, "build-tools/36.0.0");
const aapt = join(tools, executable("aapt2"));
const signer = join(tools, "lib/apksigner.jar");
if (![java, signer, aapt, join(sdk, "platforms/android-36/android.jar")].every(existsSync)) {
  throw Error("Set JAVA_HOME to JDK 21 and ANDROID_HOME to SDK 36 with build-tools 36.0.0 installed.");
}

function run(bin, args, { cwd = root, capture = false, extra = {} } = {}) {
  const result = spawnSync(bin, args, { cwd, env: { ...env, ...extra },
    stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"], maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0) throw Error(basename(bin) + " failed. No APK was promoted.");
  return result.stdout;
}

function requirePair() {
  try {
    const data = readFileSync(pairing);
    const { origin, token, certificate } = JSON.parse(data);
    const url = new URL(origin);
    const cert = new X509Certificate(certificate);
    if (origin === url.origin && url.protocol === "https:" && url.port === "9444"
      && /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname)
      && cert.checkIP(url.hostname) && Date.parse(cert.validFrom) <= Date.now() && Date.parse(cert.validTo) > Date.now()
      && /^[a-f0-9]{64}$/.test(token)) return data;
  } catch { /* Do not include any pairing data in errors. */ }
  throw Error("Missing or invalid PC pairing. Run node tools/dev/local-android.mjs init <private-IPv4> first.");
}
const pair = requirePair();
const signing = {};
for (const name of ["WYRDHOLT_KEYSTORE_FILE", "WYRDHOLT_KEYSTORE_PASSWORD", "WYRDHOLT_KEY_ALIAS", "WYRDHOLT_KEY_PASSWORD"]) {
  if (!verifyOnly && !env[name]) throw Error("Set " + name + " for the existing Wyrdholt release identity.");
  if (!verifyOnly) signing[name] = env[name];
  delete env[name];
}
if (!verifyOnly) {
  signing.WYRDHOLT_KEYSTORE_FILE = resolve(signing.WYRDHOLT_KEYSTORE_FILE);
  const cert = run(join(jdk, "bin", executable("keytool")), ["-exportcert", "-storetype", "PKCS12",
    "-keystore", signing.WYRDHOLT_KEYSTORE_FILE, "-alias", signing.WYRDHOLT_KEY_ALIAS,
    "-storepass:env", "WYRDHOLT_KEYSTORE_PASSWORD"], { capture: true, extra: signing });
  if (hash(cert) !== digest) throw Error("Keystore does not match the Wyrdholt release certificate.");
}

// Use the wrapper's already installed launcher directly. A wrapper bootstrap
// may otherwise contact the distribution server even with --offline.
const version = read(join(mobile, "android/gradle/wrapper/gradle-wrapper.properties"))
  .match(/\/gradle-([\d.]+)-all\.zip/)?.[1];
const cache = join(env.GRADLE_USER_HOME || join(homedir(), ".gradle"), "wrapper/dists", "gradle-" + version + "-all");
const launcher = existsSync(cache) && readdirSync(cache).map(id =>
  join(cache, id, `gradle-${version}/lib/gradle-launcher-${version}.jar`)).find(existsSync);
if (!launcher) throw Error("The Gradle wrapper version must already be cached for an offline build.");
const releases = join(out, "releases");
const codes = existsSync(releases) ? readdirSync(releases).filter(s => /^\d+$/.test(s)).map(Number) : [];
const code = Math.max(147, ...codes) + 1;
const name = "0.17." + (code - 39) + "-local";
if (code > 2100000000) throw Error("Invalid Android version code.");
Object.assign(env, {
  JAVA_HOME: jdk, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk, CI: "1", npm_config_offline: "true",
  WYRDHOLT_VERSION_NAME: name, WYRDHOLT_VERSION_CODE: String(code), WYRDHOLT_RELEASE: "1",
  EMBERBOUND_DEV_TOOLS: "false", EMBERBOUND_BUILD_ID: "android-local-" + name + "-" + code,
  VITE_WYRDHOLT_AUTHORITY_URL: "", VITE_WYRDHOLT_LOCAL_ANDROID: "true",
  VITE_WYRDHOLT_ONLINE_PLAY: "true", VITE_WYRDHOLT_PHONE_TEST: "false",
});
const stage = mkdtempSync(join(out, "work-"));
const android = join(stage, "android");
const assets = join(android, "app/src/main/assets");
console.log("Staging", name, code, verifyOnly ? "unsigned verification only" : "release", stage);
const filter = path => !["build", ".gradle", ".kotlin", "local.properties", "google-services.json",
  "public", "local-updates.json", "capacitor.config.json", "capacitor.plugins.json"].includes(basename(path));
for (const file of ["package.json", "capacitor.config.ts", "android"]) {
  cpSync(join(mobile, file), join(stage, file), { recursive: true, filter });
}
for (const plugin of ["android", "app", "filesystem", "local-notifications"]) {
  const dir = join("node_modules/@capacitor", plugin);
  cpSync(join(root, dir), join(stage, dir), { recursive: true, filter });
}
const dist = join(stage, "dist");
await build({ root: mobile, envDir: false, logLevel: "warn", build: { outDir: dist, emptyOutDir: false, sourcemap: false } });
if (existsSync(join(dist, "local-updates.json")) || readdirSync(join(dist, "assets")).some(file =>
  file.endsWith(".js") && read(join(dist, "assets", file)).includes("wyrdholt-realms.xarib.chatgpt.site"))) {
  throw Error("Unexpected hosted authority or native pairing in web bundle.");
}
run(process.execPath, ["tools/check-web-compat.mjs", join(dist, "assets")]);
run(process.execPath, [join(root, "node_modules/@capacitor/cli/bin/capacitor"), "sync", "android"], { cwd: stage });
const config = JSON.parse(read(join(assets, "capacitor.config.json")));
if (config.android.webContentsDebuggingEnabled !== false || config.server?.url) throw Error("Unsafe local WebView config.");
writeFileSync(join(assets, "local-updates.json"), pair, { flag: "wx" });

const init = join(stage, "offline.gradle");
writeFileSync(init, `gradle.beforeProject { project ->
  ["com.android.application", "com.android.library"].each { id ->
    project.plugins.withId(id) { project.android.buildToolsVersion = "36.0.0" }
  }
}`);
if (verifyOnly) {
  const file = join(android, "app/build.gradle");
  writeFileSync(file, read(file).replace("signingConfig signingConfigs.release", "signingConfig null"));
}
run(java, ["-cp", launcher, "org.gradle.launcher.GradleMain", "--no-daemon", "--offline", "--max-workers=3",
  "-Pandroid.builder.sdkDownload=false", "--init-script", init, ":app:testReleaseUnitTest", ":app:assembleRelease"],
  { cwd: android, extra: signing });

const apk = join(android, "app/build/outputs/apk/release", verifyOnly ? "app-release-unsigned.apk" : "app-release.apk");
const badging = run(aapt, ["dump", "badging", apk], { capture: true }).toString();
if (!badging.includes(`package: name='com.xariib.wyrdholt' versionCode='${code}' versionName='${name}'`)
  || !badging.includes("targetSdkVersion:'36'") || badging.includes("application-debuggable")) throw Error("APK identity mismatch.");
const extracted = join(stage, "inspect");
mkdirSync(extracted);
run(join(jdk, "bin", executable("jar")), ["xf", apk, "assets/local-updates.json"], { cwd: extracted });
if (!readFileSync(join(extracted, "assets/local-updates.json")).equals(pair) || !pair.equals(requirePair())) {
  throw Error("APK pairing mismatch or pairing changed during build.");
}
if (verifyOnly) {
  console.log("PASS unit tests, unsigned release compilation, package, version and embedded PC pairing. Not installable.");
} else {
  const info = run(java, ["-jar", signer, "verify", "--print-certs", apk], { capture: true }).toString();
  const signers = [...info.matchAll(/^Signer #\d+ certificate SHA-256 digest: (\w+)/gm)];
  if (signers.length !== 1 || signers[0][1] !== digest) throw Error("Signed APK identity mismatch.");
  const data = readFileSync(apk);
  if (data.length > 256 * 1024 * 1024) throw Error("APK exceeds update size limit.");
  mkdirSync(releases, { recursive: true });
  const dir = join(releases, String(code));
  mkdirSync(dir);
  const filename = "Wyrdholt-Idle.apk";
  writeFileSync(join(dir, filename), data, { flag: "wx" });
  writeFileSync(join(dir, filename + ".sha256"), hash(data) + "  " + filename + "\n", { flag: "wx" });
  console.log("Verified signed local APK", join(dir, filename));
}
