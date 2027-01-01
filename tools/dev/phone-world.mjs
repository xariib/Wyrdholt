// Dedicated disposable world. No project .env, production database or native bridge.
import { createServer } from "node:https";
import { request } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { buildPhoneClient } from "./phone-build.mjs";
import { createAuthorityHttp } from "../../apps/server/src/http.ts";
import { SqliteAuthorityStore } from "../../apps/server/src/authority/sqlite.ts";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";

const ip = process.argv[2];
const nic = Object.values(networkInterfaces()).flat().find(n => n.address === ip && n.family === "IPv4");
if (!nic || !/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip)) throw Error("Pass this PC's private Wi-Fi IPv4 address");
const prefix = ip.slice(0, ip.lastIndexOf(".") + 1);
const sameNetwork = address => address?.startsWith(prefix) && address.split(".").every((octet,i) =>
  ((Number(octet) ^ Number(ip.split(".")[i])) & Number(nic.netmask.split(".")[i])) === 0);
// Keep a previous client and its disposable world available while comparing
// two versions. Only the IP certificate is shared between the two origins.
const comparison = process.argv.includes("--compare");
const port = comparison ? 9444 : 9443;
const origin = "https://" + ip + ":" + port;
const dir = resolve("artifacts/phone-world", ip);
const web = resolve(dir, comparison ? "web-compare" : "web");
if (process.argv.includes("--refresh")) {
  if (!existsSync(resolve(web, "index.html"))) throw Error("Start the local phone world first.");
  console.log("Refreshed phone client", (await buildPhoneClient(web, origin)).buildId);
  process.exit(0);
}
mkdirSync(dir, {recursive:true});
const read = file => readFileSync(resolve(dir, file));
const openssl = process.env.OPENSSL ?? (process.platform === "win32" ? "C:/Program Files/Git/usr/bin/openssl.exe" : "openssl");
const run = (...args) => execFileSync(openssl, args, {cwd:dir, stdio:["ignore","pipe","inherit"]});
if (!existsSync(resolve(dir,"server.pem")) || Date.parse(new X509Certificate(read("server.pem")).validTo) <= Date.now()) {
  // Issue one short-lived leaf and discard the signing key. Never install trust on the host.
  const key = ["-newkey","ec","-pkeyopt","ec_paramgen_curve:prime256v1","-noenc"];
  try {
    run("req","-x509",...key,"-keyout","issuer.tmp","-days","8","-subj","/CN=Wyrdholt disposable "+ip,
      "-addext","basicConstraints=critical,CA:TRUE,pathlen:0","-addext","keyUsage=critical,keyCertSign,cRLSign","-out","Wyrdholt.crt");
    run("req","-new",...key,"-keyout","server.key","-subj","/CN="+ip,"-out","server.csr");
    writeFileSync(resolve(dir,"leaf.cnf"),"basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:"+ip+"\n");
    run("x509","-req","-in","server.csr","-CA","Wyrdholt.crt","-CAkey","issuer.tmp","-days","7","-extfile","leaf.cnf","-out","server.pem");
  } finally { rmSync(resolve(dir,"issuer.tmp"),{force:true}); }
}
run("verify","-CAfile","Wyrdholt.crt","-purpose","sslserver","-verify_ip",ip,"server.pem");
console.log("CA", dir, new X509Certificate(read("Wyrdholt.crt")).fingerprint256);
console.log("Phone client", (await buildPhoneClient(web, origin)).buildId);

const store = new SqliteAuthorityStore(resolve(dir,comparison ? "compare.sqlite" : "test.sqlite"));
const authority = createAuthorityHttp(store, loadLiveConfig(), { origins:[origin], allowRegistration:true });
await new Promise(done => authority.listen(0,"127.0.0.1",done));
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".png":"image/png",
  ".svg":"image/svg+xml",".webp":"image/webp",".json":"application/json",".woff2":"font/woff2",
  ".ogg":"audio/ogg",".mp3":"audio/mpeg",".wav":"audio/wav",".m4a":"audio/mp4",".avif":"image/avif" };
const server = createServer({cert:read("server.pem"),key:read("server.key"),minVersion:"TLSv1.2"}, async (req,res) => {
  const fail = code => { if (!res.headersSent) res.writeHead(code); res.end(); };
  if (!sameNetwork(req.socket.remoteAddress) || req.headers.host !== new URL(origin).host ||
      (req.headers.origin && req.headers.origin !== origin)) return fail(403);
  res.setHeader("Content-Security-Policy","default-src 'self'; connect-src 'self' blob: data:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  res.setHeader("Cache-Control","no-store");
  if (req.url.startsWith("/v1/")) {
    if (!["GET","POST","OPTIONS"].includes(req.method) || (req.method === "POST" && !req.headers.origin)) return fail(403);
    const upstream = request({hostname:"127.0.0.1",port:authority.address().port,path:req.url,method:req.method,
      headers:{ origin, "content-type":req.headers["content-type"] ?? "", authorization:req.headers.authorization ?? "" }},
      response => { res.writeHead(response.statusCode,response.headers); response.pipe(res); });
    upstream.on("error",()=>fail(502));
    req.pipe(upstream);
    return;
  }
  if (!["GET","HEAD"].includes(req.method)) return fail(405);
  try {
    const path = decodeURIComponent(new URL(req.url,origin).pathname);
    const file = resolve(web, path === "/" ? "index.html" : path.slice(1));
    if (!file.startsWith(web+sep) || !(await stat(file)).isFile()) return fail(404);
    res.setHeader("Content-Type",types[extname(file)] ?? "application/octet-stream");
    createReadStream(file).on("error",()=>fail(500)).pipe(res);
  } catch { fail(404); }
});
server.on("connection",socket => { if (!sameNetwork(socket.remoteAddress)) socket.destroy(); });
server.listen(port,ip,()=>console.log("Phone test",origin,"authority on loopback",authority.address().port,"PID",process.pid));
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal,()=>server.close(()=>authority.close(()=>store.close())));
