// node tools/sim/pace-matrix.mjs [--jobs 2] [--days 400]
import { spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { constants, setPriority } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = join(root, "artifacts", "18-4-matrix");
const script = join(root, "tools", "sim", "pace-to-cap.mjs");
const lock = join(out, "matrix.lock");
const cases = [];
for (const seed of [17, 29]) {
  for (const primary of ["warrior", "mage", "ranger", "monk"]) {
    for (const pattern of ["short", "long"]) cases.push([primary, String(seed), pattern]);
  }
}

const { values } = parseArgs({ options: {
  jobs: { type: "string", default: "2" }, days: { type: "string", default: "400" }, help: { type: "boolean" },
} });
if (values.help) {
  console.log("node tools/sim/pace-matrix.mjs [--jobs 2] [--days 400]\nResults and resumable checkpoints in artifacts/18-4-matrix.");
  process.exit(0);
}
const jobs = Number(values.jobs), days = Number(values.days);
if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > cases.length) throw new Error("Choose --jobs from 1 to 16.");
if (!Number.isSafeInteger(days) || days < 0 || days > 2000) throw new Error("Choose --days from 0 to 2000.");
if (!existsSync(script)) throw new Error(`Missing ${script}`);

// Keep child PIDs too. A killed supervisor can leave simulations writing their checkpoints.
function acquire() {
  mkdirSync(out, { recursive: true });
  if (existsSync(lock)) {
    for (const line of readFileSync(lock, "utf8").trim().split("\n")) {
      const pid = Number(line);
      if (!Number.isSafeInteger(pid) || pid < 1) throw new Error(`Check the incomplete lock at ${lock}`);
      try { process.kill(pid, 0); }
      catch (error) {
        if (error.code === "ESRCH") continue;
        throw error;
      }
      throw new Error(`Pacing study already running (PID ${pid}). See ${out}`);
    }
    unlinkSync(lock);
  }
  writeFileSync(lock, process.pid + "\n", { flag: "wx" });
}

const active = new Set();
const totals = { complete: 0, capped: 0, failed: 0 };
let next = 0, interrupted = false;
function cancel() {
  interrupted = true;
  for (const child of active) child.kill();
}

async function consume() {
  while (!interrupted && next < cases.length) {
    const args = cases[next++];
    const name = args.join("-");
    const base = join(out, name);
    const log = base + ".log";
    let child, fd;
    try {
      fd = openSync(log, "a");
      appendFileSync(fd, `\n${new Date().toISOString()} starting ${name} (limit ${days} days)\n`);
      // The simulation owns cache validation, even if a report already exists.
      child = spawn(process.execPath, ["--import", "tsx", script, ...args, String(days), base], {
        cwd: root, windowsHide: true, stdio: ["ignore", fd, fd],
      });
      active.add(child);
      const closed = once(child, "close");
      if (child.pid) {
        try {
          appendFileSync(lock, child.pid + "\n");
          setPriority(child.pid, constants.priority.PRIORITY_BELOW_NORMAL);
        } catch (error) {
          child.kill();
          await closed;
          throw error;
        }
      }
      const [code, signal] = await closed;
      if (interrupted) return;
      if (code !== 0) throw new Error(`Worker exited with ${signal ?? code}`);
      const { level, observedMs, foregroundMs } = JSON.parse(readFileSync(base + ".json", "utf8"));
      if (!Number.isInteger(level) || !Number.isFinite(observedMs) || !Number.isFinite(foregroundMs)) {
        throw new Error("Missing level or timing in report");
      }
      const status = level >= 40 ? "complete" : "capped";
      totals[status]++;
      console.log(`${name} ${status} · level ${level} · ${(observedMs / 86400000).toFixed(2)} days · ${(foregroundMs / 3600000).toFixed(2)} h active`);
    } catch (error) {
      totals.failed++;
      if (fd !== undefined) appendFileSync(fd, `\n${error.message}\n`);
      console.error(`${name} failed: ${error.message} (${log})`);
    } finally {
      active.delete(child);
      if (fd !== undefined) closeSync(fd);
    }
  }
}

setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
acquire();
process.on("SIGINT", cancel);
process.on("SIGTERM", cancel);
try {
  console.log(`${cases.length} profiles · ${jobs} workers · ${days} days · ${out}`);
  await Promise.all(Array.from({ length: jobs }, consume));
  console.log(JSON.stringify({ ...totals, interrupted }));
  process.exitCode = interrupted ? 130 : totals.failed ? 1 : 0;
} finally {
  unlinkSync(lock);
}
