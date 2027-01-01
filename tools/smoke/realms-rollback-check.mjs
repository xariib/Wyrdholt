// node --import tsx tools/smoke/realms-rollback-check.mjs <path to archived Realms 21 worker>
// Invoke both bundles directly with Request objects. Never call a hosted API.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";
import { grantPartyGold, parseSave, serializeSave } from "@emberbound/game-core";
import { loadLiveConfig } from "../../apps/server/src/live/config.ts";
import { linkFixture } from "./login-fixture.mjs";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
assert(process.argv[2], "Supply an archived Realms worker from deployment 21");
const previous = await readFile(process.argv[2]);
assert.equal(digest(previous), "edc9d9310147a8fe0723dff16e3028e9076275550220c37c035e7fa4d9819f68");
// Match the production bundle settings without opening or modifying a site checkout.
const candidate = (await build({
  entryPoints: ["apps/server/src/realms-worker.ts"], bundle: true, minify: true,
  platform: "browser", target: "es2022", format: "esm", write: false,
})).outputFiles[0].contents;
console.log("Candidate SHA-256", digest(candidate));
const worker = async bytes => (await import("data:text/javascript;base64," + Buffer.from(bytes).toString("base64"))).default;

// Same statement and transaction semantics as apps/server/test/realms-worker.test.ts.
const sqlite = new DatabaseSync(":memory:");
const DB = {
  prepare(query, args = []) {
    return {
      bind: (...values) => DB.prepare(query, values),
      first: async () => sqlite.prepare(query).get(...args) ?? null,
      all: async () => ({ results: sqlite.prepare(query).all(...args) }),
      run: async () => ({ meta: { changes: Number(sqlite.prepare(query).run(...args).changes) } }),
    };
  },
  async batch(statements) {
    sqlite.exec("BEGIN");
    try {
      for (const statement of statements) await statement.run();
      sqlite.exec("COMMIT");
      return [];
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  },
};
const chunkCount = () => sqlite.prepare("SELECT count(*) AS n FROM social_chunks WHERE stream = 'state'").get().n;
function expeditionDigest() {
  const rows = sqlite.prepare("SELECT body FROM social_chunks WHERE stream = 'state' ORDER BY position").all();
  return digest(JSON.stringify(JSON.parse(rows.map(row => row.body).join("")).expeditions));
}
const { content } = loadLiveConfig();
function client(bundle) {
  return async (path, body, token, status) => {
    const request = new Request("https://wyrdholt.test/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: { Origin: "https://localhost", "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body && JSON.stringify(body),
    });
    const response = await bundle.fetch(request, { DB });
    assert.equal(response.headers.get("access-control-allow-origin"), "https://localhost");
    const data = await response.json();
    if (status) assert.equal(response.status, status);
    else assert(response.ok && data.ok !== false, path + " failed with " + response.status);
    return data;
  };
}
const clock = Date.now;
const network = globalThis.fetch;
let now = Date.UTC(2027, 0, 4, 9);
try {
  globalThis.fetch = () => { throw Error("Unexpected network access"); };
  Date.now = () => now;
  const migrations = new URL("../../apps/server/realms/drizzle/", import.meta.url);
  for (const file of (await readdir(migrations)).filter(f => f.endsWith(".sql")).sort()) {
    sqlite.exec(await readFile(new URL(file, migrations), "utf8"));
  }
  const old = client(await worker(previous));
  const next = client(await worker(candidate));
  const leader = await linkFixture(old, content, "Brook", "warrior");
  const ally = await linkFixture(old, content, "Thorn", "mage");
  const guildId = (await old("guilds", { name: "Dusk", open: true }, leader.token)).guild.id;
  await old("guilds/join", { guildId }, ally.token);
  const saved = await old("cloud", undefined, leader.token);
  const social = (api, member = leader) => api("social", undefined, member.token);
  assert.equal((await old("events")).expeditionVersion, undefined);
  assert.equal((await social(old)).expedition, undefined);
  assert.equal((await next("events")).expeditionVersion, 1);
  assert.deepEqual(await next("cloud", undefined, leader.token), saved);
  const initial = await social(next);
  assert.deepEqual(initial.guild.members, [leader.profileId, ally.profileId]);
  assert.equal(initial.expedition.current.progress, 0);

  // Both old accounts earn the first page. Leave one award pending and one claimed but unsynced.
  let last;
  for (let turn = 0; turn < 12; turn++) {
    const member = turn % 2 ? ally : leader;
    const { current, serial } = (await social(next, member)).expedition;
    if (current.phase !== 1) break;
    const input = { guildId, phase: current.phase, cycle: current.cycle, serial };
    const data = await next("expeditions/contribute", input, member.token);
    assert(data.receipt.progress > 0);
    last = { input, data, member };
    now += 2 * 3600_000;
  }
  const reward = (await social(next)).expedition.rewards[0];
  assert.equal(reward.gold, 10);
  const claimed = await next("expeditions/claim", { id: reward.id }, leader.token);
  assert.deepEqual(claimed, { ok: true, gold: 10 });
  const held = (await social(next, ally)).expedition;
  assert.equal(held.rewards[0].gold, 10);
  assert.equal(held.current.phase, 2);

  // Exercise old writes to a populated multi-chunk social stream without hand-editing any rows.
  for (let i = 0; chunkCount() < 2 && i < 50; i++) {
    const { token } = await linkFixture(next, content, "Harbor " + i, "monk");
    const { guild } = await next("guilds", { name: "Port " + i, open: true }, token);
    await next("expeditions/contribute", { guildId: guild.id, phase: 1, cycle: 1, serial: 1 }, token);
  }
  assert(chunkCount() >= 2);
  const ledger = expeditionDigest();
  console.log("PASS 21 to candidate, existing clan, original cloud save, pending and unclaimed awards,", chunkCount(), "social chunks");

  const legacyView = await social(old);
  assert.equal(legacyView.expedition, undefined);
  await old("expeditions/claim", { id: reward.id }, leader.token, 404);
  await old("guilds/duty", { day: legacyView.guildDuty.day, claim: false }, leader.token);
  await old("borrowing", { enabled: true }, ally.token);
  const pending = await old("cloud", undefined, leader.token);
  assert.equal(pending.pendingGold, 10);
  assert.equal(pending.revision, saved.revision + 1);
  const parsed = parseSave(saved.save);
  assert(parsed.ok && grantPartyGold(parsed.profile, 10));
  const sync = { cursor: saved.cursor, requestId: "delivered", historyVersion: 1, workshopVersion: 1,
    steps: [{ kind: "reward", gold: 10, at: now, catalog: content.snapshot.contentVersion }],
    checksum: JSON.parse(serializeSave(parsed.profile, now)).checksum };
  const acknowledged = await old("cloud/sync", sync, leader.token);
  assert.equal(acknowledged.pendingGold, 0);
  assert.equal(acknowledged.revision, saved.revision + 2);
  assert.equal(expeditionDigest(), ledger);
  console.log("PASS rollback to 21, social writes and pending Gold delivered by original worker");

  const resumed = await social(next);
  const teammate = await social(next, ally);
  assert.equal(resumed.guildDuty.accepted, true);
  assert.equal(teammate.borrowing, true);
  assert.deepEqual(teammate.expedition, held);
  assert.deepEqual(resumed.expedition.rewards, []);
  assert.deepEqual(await next("expeditions/contribute", last.input, last.member.token), last.data);
  assert.deepEqual(await next("expeditions/claim", { id: reward.id }, leader.token), claimed);
  assert.deepEqual(await next("cloud/sync", sync, leader.token), acknowledged);
  assert.equal(expeditionDigest(), ledger);
  const delivered = await next("cloud", undefined, leader.token);
  assert.equal(delivered.profileId, leader.profileId);
  assert.equal(delivered.pendingGold, 0);
  assert.equal(delivered.revision, saved.revision + 2);
  assert.equal(JSON.parse(delivered.save).checksum, sync.checksum);
  const collect = () => next("expeditions/claim", { id: held.rewards[0].id }, ally.token);
  assert.deepEqual(await collect(), claimed);
  assert.deepEqual(await collect(), claimed);
  const other = await next("cloud", undefined, ally.token);
  assert.equal(other.pendingGold, 10);
  assert.equal(other.revision, 1);
  assert.deepEqual((await social(next, ally)).expedition.rewards, []);
  console.log("PASS restored candidate, both writes preserved, contribution, claims and cloud retries paid once");
} finally {
  globalThis.fetch = network;
  Date.now = clock;
  sqlite.close();
}
