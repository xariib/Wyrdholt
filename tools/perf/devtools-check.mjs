import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { preview } from "vite";

// Exercise the same stdio entry point as Codex, with one request in flight.
const web = await preview({
  root: resolve("apps/mobile"), configFile: false,
  // Optionally compare an archived player build without replacing dist.
  build: { outDir: resolve(process.env.WYRDHOLT_PERF_DIST ?? "apps/mobile/dist") },
  preview: { host: "127.0.0.1", port: 0 },
});
const mcp = spawn(process.execPath, ["tools/perf/devtools-server.mjs"], { stdio: ["pipe", "pipe", "inherit"] });
const lines = createInterface({ input: mcp.stdout })[Symbol.asyncIterator]();
let id = 0;
async function request(method, params) {
  mcp.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }) + "\n");
  while (true) {
    const { value, done } = await lines.next();
    if (done) throw new Error("DevTools closed before responding to " + method);
    const msg = JSON.parse(value);
    if (msg.id !== id) continue; // Ignore server notifications.
    if (msg.error) throw new Error(msg.error.message);
    return msg.result;
  }
}

async function call(name, args) {
  const result = await request("tools/call", { name, arguments: args });
  const text = result.content.map(c => c.text).join("\n");
  if (result.isError) throw new Error(name + ": " + text);
  return text;
}

// The following functions run inside the disposable page.
async function enterAdventure() {
  const start = [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Begin in Greenfields");
  if (!start || start.disabled) throw Error("Cannot create test character");
  start.click();
  for (let i = 0; i < 100; i++) {
    if (document.querySelector(".combat-canvas")?.width) return navigator.userAgent;
    await new Promise(r => setTimeout(r, 150));
  }
  throw Error("Combat did not start");
}

async function sampleFrames() {
  if (innerWidth !== 360 || innerHeight !== 640) throw Error("Unexpected viewport " + innerWidth + "x" + innerHeight);
  const frames = [];
  const start = performance.now();
  let last = start;
  while (last - start < 5000) {
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  frames.sort((a, b) => a - b);
  if (document.documentElement.scrollWidth > innerWidth) throw Error("Adventure overflows the viewport");
  if (document.querySelectorAll(".combat-canvas").length !== 1) throw Error("Expected one combat canvas");
  return {
    frames: frames.length, p95Ms: frames[Math.ceil(frames.length * .95) - 1],
    width: innerWidth, height: innerHeight,
  };
}

const timeout = setTimeout(() => mcp.kill(), 90000);
try {
  const hello = await request("initialize", {
    protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "wyrdholt", version: "1" },
  });
  console.log(hello.serverInfo);
  mcp.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  const pages = await call("new_page", { url: "http://127.0.0.1:" + web.httpServer.address().port + "/" });
  const pageId = Number(pages.match(/^(\d+): .*\[selected\]/m)?.[1]);
  assert(pageId, pages);
  const evaluate = fn => call("evaluate_script", { pageId, function: fn.toString() });
  await call("emulate", { pageId, viewport: "360x640x2,mobile,touch" });
  await call("wait_for", { pageId, text: ["Begin in Greenfields"], visible: true, timeout: 15000 });
  console.log(await evaluate(enterAdventure));
  // Keep the normal smoke test short. Opt in to two flanking controls on the
  // same browser and device settings when investigating the trace overhead.
  const controls = process.argv.includes("--compare-trace");
  if (controls) console.log("Before tracing", await evaluate(sampleFrames));
  const filePath = resolve("tools/perf/out", "adventure-" + Date.now() + ".json.gz");
  await call("performance_start_trace", { pageId, reload: false, autoStop: false });
  const sample = await evaluate(sampleFrames);
  await call("performance_stop_trace", { pageId, filePath });
  assert(statSync(filePath).size > 0);
  console.log(filePath, sample);
  if (controls) console.log("After tracing", await evaluate(sampleFrames));
  const messages = await call("list_console_messages", { pageId, types: ["error", "warn"] });
  console.log(messages);
  const firstWarning = messages.match(/msgid=(\d+) \[warn\]/);
  if (firstWarning) console.log(await call("get_console_message", { pageId, msgid: Number(firstWarning[1]) }));
  assert.doesNotMatch(messages, /\[error\]/);
} finally {
  clearTimeout(timeout);
  mcp.stdin.end();
  await web.close();
}
