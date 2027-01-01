// Private, on-demand LAN transport for a single verified Wyrdholt APK.
// The pairing file is native-only. Neither it nor the APK belongs in the web root.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual, X509Certificate } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve("artifacts/local-android");
const dir = join(root, "pair");
const config = join(dir, "local-updates.json");
const keyPath = join(dir, "server.key");
const port = 9444;
const apkName = "Wyrdholt-Idle.apk";
const windows = process.platform === "win32";
const certHash = "fc4252be43679975154230c0a90dad8f1853dcef2f7530809d9fd2ecdbf3ea93";

function readPairing() {
  try { return JSON.parse(readFileSync(config, "utf8")); }
  catch { throw Error("Missing or unreadable local pairing. Check your PC configuration."); }
}

function network(ip) {
  const nic = Object.values(networkInterfaces()).flat().find(n => n.family === "IPv4" && n.address === ip);
  if (!nic || !/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip))
    throw Error("Use this PC's current private Wi-Fi IPv4 address.");
  const prefix = ip.slice(0, ip.lastIndexOf(".") + 1);
  const mask = nic.netmask.split(".").map(Number);
  const octets = ip.split(".").map(Number);
  return peer => peer?.startsWith(prefix) && peer.split(".").every((n, i) => ((Number(n) ^ octets[i]) & mask[i]) === 0);
}

function pair(ip) {
  network(ip);
  const origin = "https://" + ip + ":" + port;
  if (existsSync(config)) {
    const saved = readPairing();
    if (saved.origin !== origin || !existsSync(keyPath))
      throw Error("The paired PC address or key changed. Keep the existing pairing and check your Wi-Fi settings.");
    console.log("Reusing the existing PC pairing at", origin);
    return;
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (existsSync(keyPath)) throw Error("PC key already exists. Refusing to overwrite.");
  const openssl = process.env.OPENSSL || (windows ? "C:/Program Files/Git/usr/bin/openssl.exe" : "openssl");
  const certificate = execFileSync(openssl, ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1",
    "-noenc", "-keyout", keyPath, "-days", "730", "-subj", "/CN=Wyrdholt local updates",
    "-addext", "subjectAltName=IP:" + ip, "-addext", "basicConstraints=critical,CA:FALSE",
    "-addext", "keyUsage=critical,digitalSignature", "-addext", "extendedKeyUsage=serverAuth"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  if (!new X509Certificate(certificate).checkIP(ip)) throw Error("Unexpected PC certificate.");
  writeFileSync(config, JSON.stringify({ origin, certificate, token: randomBytes(32).toString("hex") }), { flag: "wx", mode: 0o600 });
  console.log("Paired PC at", origin, "Keep the pairing directory private. No listener started.");
}

function verifiedRelease(code) {
  if (!/^[1-9]\d{0,9}$/.test(code) || Number(code) <= 147 || Number(code) > 2100000000)
    throw Error("Expected a newer local Android version code.");
  const file = join(root, "releases", code, apkName);
  const size = statSync(file).size;
  if (!size || size > 256 * 1024 * 1024) throw Error("Invalid APK size.");
  const bytes = readFileSync(file);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "C:/Program Files (x86)/Android/android-sdk";
  const tools = join(sdk, "build-tools", "36.0.0");
  const javaHome = process.env.JAVA_HOME || (windows ? "C:/Program Files/Android/openjdk/jdk-21.0.8" : "");
  const java = javaHome ? join(javaHome, "bin", windows ? "java.exe" : "java") : "java";
  const signer = execFileSync(java, ["-jar", join(tools, "lib", "apksigner.jar"), "verify", "--print-certs", file], { encoding: "utf8" });
  const hashes = [...signer.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]+)\s*$/gmi)];
  if (hashes.length !== 1 || hashes[0][1].toLowerCase() !== certHash) throw Error("Wrong APK signer.");
  const apk = execFileSync(join(tools, windows ? "aapt2.exe" : "aapt2"), ["dump", "badging", file], { encoding: "utf8" });
  const info = /^package: name='com\.xariib\.wyrdholt' versionCode='(\d+)' versionName='(\d+\.\d+\.\d+-local)'/m.exec(apk);
  if (!info || info[1] !== code || /^application-debuggable/m.test(apk)) throw Error("Unexpected APK package, code or build.");
  const jar = javaHome ? join(javaHome, "bin", windows ? "jar.exe" : "jar") : "jar";
  const inspect = mkdtempSync(join(root, "verify-"));
  const pairing = join(inspect, "assets/local-updates.json");
  try {
    execFileSync(jar, ["xf", file, "assets/local-updates.json"], { cwd: inspect });
    if (!existsSync(pairing) || !readFileSync(pairing).equals(readFileSync(config)))
      throw Error("APK belongs to a different PC pairing.");
  } finally {
    if (existsSync(pairing)) unlinkSync(pairing);
    if (existsSync(join(inspect, "assets"))) rmdirSync(join(inspect, "assets"));
    rmdirSync(inspect);
  }
  if (createHash("sha256").update(readFileSync(file)).digest("hex") !== sha256) throw Error("APK changed during verification.");
  return { bytes, tag: "android-v" + info[2] + "-" + code, sha256 };
}

export function updateServer({ origin, certificate, token }, key, release, accepts) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw Error("Invalid PC pairing.");
  const auth = Buffer.from("Bearer " + token);
  const { tag, bytes, sha256 } = release;
  const manifest = JSON.stringify({ tag, sha256, size: bytes.length });
  const server = createServer({ cert: certificate, key, minVersion: "TLSv1.2" }, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const header = Buffer.from(req.headers.authorization || "");
    if (!accepts(req.socket.remoteAddress) || req.headers.host !== new URL(origin).host ||
        req.headers.origin || req.method !== "GET" || header.length !== auth.length || !timingSafeEqual(header, auth)) {
      res.writeHead(403).end();
    } else if (req.url === "/android/latest.json") {
      res.writeHead(200, { "Content-Type": "application/json" }).end(manifest);
    } else if (req.url === "/android/" + tag + "/" + apkName) {
      res.writeHead(200, { "Content-Type": "application/vnd.android.package-archive", "Content-Length": bytes.length }).end(bytes);
    } else res.writeHead(404).end();
  });
  server.on("connection", socket => { if (!accepts(socket.remoteAddress)) socket.destroy(); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , action, value] = process.argv;
  if (action === "init") pair(value);
  else if (action === "serve") {
    const pairing = readPairing();
    const ip = new URL(pairing.origin).hostname;
    const accepts = network(ip);
    const certificate = new X509Certificate(pairing.certificate);
    if (pairing.origin !== "https://" + ip + ":" + port || !certificate.checkIP(ip)
        || Date.now() < Date.parse(certificate.validFrom) || Date.now() >= Date.parse(certificate.validTo))
      throw Error("Unexpected PC origin.");
    const release = verifiedRelease(value);
    updateServer(pairing, readFileSync(keyPath), release, accepts).listen(port, ip, () =>
      console.log("Private local update", release.tag, "at", pairing.origin, "Stop with Ctrl+C."));
  } else throw Error("Use init <private-IPv4> or serve <local-version-code>.");
}
