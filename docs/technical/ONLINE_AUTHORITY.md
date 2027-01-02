# Online authority and seasonal configuration

## Elder Arms pricing update · Realms 40

Realms accepts temperVersion 1 for the lower permanent prices. Previously recorded commands retain their original price table. A client opts in by submitting temper on an Elder action. The server independently prices all owned ranks, credits the difference on a successful revision and requires support for subsequent batches. The earned Spark invariant remains exact. No D1 migrations. Frozen combat clocks carry the last-root guard flag for new ascended fights.

## Historical saves and first enrollment

Realms version 39 adds time bounds to the first import of a local save. Each partial eight-hour wave counts, including the wave containing creation. Event points are capped by the available orders and four daily Path payouts. Server time includes the existing 60-second clock allowance. Chest dates must be reachable and their seeded currency totals must agree. Before slot one there are no other Aether Dust sources or expenses, so the exact balance can be checked.

Once research starts, historical saves lack a complete ledger for Dust. The import checks a lower bound on elapsed research per slot and per project using the highest earned speed and continuous ×4 acceleration. These checks can rule out impossible histories. They cannot reconstruct all offline purchases. Keep historical minimum durations when rebalancing projects. The linked profile uses the server's command replay and retry receipts going forward. See [enrollment tests](../../apps/server/test/enrollment-time.test.ts) and [research tests](../../packages/game-core/test/library-research.test.ts).

`npm run authority` starts the Node 24 service on loopback with SQLite storage. **Menu → Cloud save & login** links the current adventure to a login. The start screen can restore the same character on a new installation. **World settings** selects a test server while signed out.

| Variable | Purpose |
| --- | --- |
| `WYRDHOLT_AUTHORITY_DB` | SQLite file. Defaults to `artifacts/wyrdholt-authority.sqlite`. |
| `WYRDHOLT_AUTHORITY_PORT` | Loopback HTTP port. Defaults to `8787`. |
| `WYRDHOLT_AUTHORITY_REGISTRATION` | Set to `true` to enable registration for an authorized test environment. |
| `WYRDHOLT_AUTHORITY_ORIGINS` | Comma-separated browser or Capacitor origins allowed by CORS. |
| `WYRDHOLT_LIVE_CONFIG` | Path to an optional versioned JSON rotation manifest. |

## Linking, sync and recovery

`POST /v1/cloud/link` enrolls a checked Emberbound save once. The seed, creation time, two classes, inventory, clocks and progression carry over. Imported history has no server command log. Its earned Seals and cleared seasonal tiers are recorded as the starting point for public scores. The client derives a bearer key with Web Crypto PBKDF2-SHA256 using 600,000 iterations, the world origin, normalized username and a random 128-bit salt. The server stores the salt and credential hash. Only the derived key is sent to the world over HTTPS. `POST /v1/cloud/salt` supplies the salt for login. Treat the recovery key as a password.

`GET /v1/cloud` requires the bearer key. Restore uses the local save guard, offline settlement and verified readback. With a local character, the player confirms replacement after reviewing the saves. A prior installation’s key opens its existing server adventure. A different local adventure stays untouched until the player chooses. Log out to keep the local adventure and link it separately. Keep the old recovery key before logging out.

For linked saves the device records elapsed play, offline intervals and player inputs alongside the local save. `POST /v1/cloud/sync` sends the portion covered by a verified local write. The server replays it in game-core, bounds time against its clock and compares the resulting save checksum. It commits the new cursor with a profile revision check. The same request can be retried after a lost response. Stale devices must review the newer cloud save. Dungeon and raid credits waiting for delivery stay in the server balance until the replay includes the device’s receipt. The game uses the same deterministic Forge rolls offline and online.

Existing clients can still use `/v1/register` and the revisioned `/v1/commands` route for legacy accounts. Their command journal includes content identity, before and after hashes and server Forge seeds. Once the account syncs through the unified client, the server refuses legacy commands so two clocks cannot advance the same character.

## Friends, dungeons and raids

Linked games send an authenticated `POST /v1/presence` on link or restore, when returning to the foreground or reconnecting, and every 40 seconds while visible. A separate table holds one server timestamp per character. It has no effect on cloud revisions, social transactions, raid readiness or offline simulation. An update less than 90 seconds old counts as online. Missing timestamps mean unknown activity. The community screens refresh every 15 seconds.

`GET /v1/social` returns the player, mutual friends and current clanmates in `roster`. Activity is limited to these relationships. The older `borrowable` list remains restricted to eligible companions. Pending requests have names and codes only. Signed-in clan visitors use `GET /v1/guilds/members?id=<guildId>` for character names, levels, classes and leader status. Public leaderboard entries include the current clan name when applicable. Activity labels on the board come from the viewer's authenticated roster.

Players share their character codes to form mutual friendships or join an invited guild. A player can opt in to let friends and guildmates borrow their build for dungeons only. A dungeon records the leader and two distinct borrowed characters. A raid records three to six distinct online clanmates. Both capture the current profile revisions and equipped gear. Each character attacks, uses mechanics and takes damage independently in game-core. The party starts each wave at full HP. The stored snapshots, server-generated fight seeds and content hash reproduce the fight after equipment or membership changes.

Briar Vault opens after Greenfields. A character can lead one dungeon per UTC day. Victories grant up to three Gold rewards per participant per day, including borrowed characters. A victory also grants 20 marks to the leader's guild. The database commits all eligible rewards with the attempt receipt.

The guild leader spends 60 marks on the Expedition Table, which unlocks Cinder Breach. Each raid lasts three days and has three shared phases. Boss damage and defeated adds contribute separately, capped at the phase goals. Each member can lead one attempt per UTC day and help others regardless of borrowing settings. This limit follows the character across guilds. Members who took part in a positive contribution can claim the completion reward once. Existing reward entitlements survive guild departure.

### Bellwarden expeditions (Realms 22 and local authority, version 1)

Public `GET /v1/events` adds `expeditionVersion: 1` for compatible worlds. The guest preview stays hidden on older worlds. The optional authenticated `completedPhases` count derives from existing issued rewards. See [the journal](../design/EXPEDITION_JOURNAL.md) and [the rollback test](../playtests/REALMS_ROLLBACK.md).

Every clan can start an expedition, including a single member without an Expedition Table. Clanmates fight independently. The authority orders concurrent submissions by the committed social revision. Cinder Breach retains its existing lobby and limits.

The optional `expedition` field on authenticated `GET /v1/social` includes the server clock `nowMs`, this character's `readyAtMs`, their next `serial`, and the following fields.

| Field | Meaning |
| --- | --- |
| `current` | Present for a clan member. Includes `guildId`, one-based `cycle` and `phase`, shared `progress` and `goal`, personal `mine` for this phase, personal `totalMine` for this cycle and prospective `gold`. |
| `last` | The character's latest accepted receipt, including replay events if the pinned content and result hash still match. No other member receives this record. |
| `rewards` | All unclaimed phase awards, including prior clans. Each has an opaque `id`, `guildName`, `cycle`, `phase` and `gold`. |
| `pages` and `earnedGold` | Unique story pages and lifetime expedition Gold, including unclaimed awards. |

`POST /v1/expeditions/contribute` accepts `{ guildId, cycle, phase, serial }`. Use the values from the same view. The service snapshots the authenticated profile's synchronized build and revision, supplies a random seed and calls game-core's `runBellwarden`. Only the simulation determines the result. Progress equals the percentage of enemy health removed rounded down, at least one for positive damage, capped at the remaining goal. The receipt includes the submitted identifiers, server time `atMs`, applied `progress` and the complete `fight`. A successful attempt starts four hours of recovery for that character across all clans. Missing the ready time has no penalty.

The first contribution fixes the phase goal at 140 plus 60 per additional member, up to 440. Later departures and arrivals leave that goal unchanged. Completing a phase grants its story page and one award of 10, 15 or 25 Gold respectively to each contributor, including anyone who has left. The third phase opens the next voyage immediately. Midnight and weekly rollover have no effect.

Retry a lost response using exactly the same four fields or refresh the social view. The latest matching attempt replays from the stored record and hash, even after departure or rotation. A stale serial or changed phase returns HTTP 409 without spending another attempt. The service checks the social and profile revisions in the same commit, so a concurrent clan or character edit forces a fresh check.

`POST /v1/expeditions/claim` accepts `{ id }` even while clanless. The server removes the pending award and credits the existing Gold balance and cloud `pendingGold` atomically. Repeated claims return the same amount without a further credit. The device uses its ordinary cloud reward step to acknowledge delivery. Version 1 assigns consecutive receipt numbers per character and phase. The issued count and outstanding list suffice to recognize every past claim. Preserve the version 1 Gold table for retries.

The optional `SocialState.expeditions` ledger initializes on first contribution. Older clients can ignore the added response field and continue normal social operations. Character saves and existing weekly, live raid and dungeon records keep their formats. Run `node_modules/.bin/vitest run apps/server/test/expeditions.test.ts` with Node 24 for the in-memory SQLite scenarios.

### Live raid lobby

**Party → Raid** uses the active raid ID and the round number (number of committed attempts). Authenticated clients join and ready up individually at `POST /v1/raids/lobby`. A visible joined client sends a pulse every 2.5 seconds. Watching the lobby never establishes presence. Leaving or hiding it sends a leave request. The server expires missing players after 15 seconds.

`POST /v1/raids/contribute` accepts a ready member's start request only for the exact ready roster. It creates a fresh check valid for 15 seconds. Every participant, including the leader, must echo that check from the active lobby. Loss of readiness or a departure cancels the start. Only the last confirmation triggers the deterministic simulation. The authority checks membership, revisions and limits again, commits one receipt and clears the lobby. A failed check spends no attempt. The next attack requires a new join and ready action from each participant.

## Guild duties and standings

Accept the guild duty, claim the indicated number of daily orders, then turn the duty in before midnight UTC. The authority records the member’s starting claim count and credits 12 marks and 12 weekly renown once. The duty follows the member across guild changes for the day. The leader can buy five raid-training ranks at 36 marks times the next rank. Each rank adds 4% party Attack in raids. Each fight record carries its training rank for replay.

The public `GET /v1/leaderboard?offset=0` reads existing login profiles and returns 20 results at a time. The authenticated `GET /v1/leaderboard/me` returns the caller’s rank even outside the first page. Both read committed Adventure progress, including the initial linked save. The game checks imported saves at enrollment and replays subsequent syncs. There is no replay history for pre-link progress. Only playable zones entered in sequence count. A higher zone wins, then a higher best stage, then a boss clear over reaching that boss. Ties share the same competition rank across pages. Legacy seasonal routes remain available to older versions.

Guild standings rank the current week’s renown. They reset at Monday 00:00 UTC. Guests can browse the public clan directory using `GET /v1/guilds` with optional name and offset parameters. The response includes the next offset, weekly rank and current membership count. Founders choose open or invitation-only entry. Only accounts created by cloud login can found or join a clan or receive invitations. Using a recovery key for such an account preserves eligibility. An old registration key by itself cannot confer eligibility.

The leader can use `POST /v1/guilds/remove` with the current guild ID and another member’s profile ID. Removal clears lobby readiness and requires a new invitation to rejoin. Earned raid claims survive departure. Authenticated roster views include a clan-specific build key. `GET /v1/guilds/build?id=<guildId>&member=<buildKey>` checks current membership and returns the selected character’s active gear catalog IDs, class training and combat totals. The inspection grants no borrowing permission.

## Hosted Android world

Deploy content 0.28 to Realms before distributing the Class Identity client. Keep pending journals byte-for-byte, including the checksum. The server recognizes `catalog26` and `catalog27` and takes new steps with `catalog: "emberbound-content/0.28.0-class-identity"`. A single batch can cross both upgrades in ascending order. Settle the pinned fight against its old talent tree and enemy definitions before advancing the profile. A stale client cannot revert the new version. The database, account keys and save schema are unchanged.

The installed Android app defaults to `https://wyrdholt-realms.xarib.chatgpt.site`. Browser tests and custom builds can set `VITE_WYRDHOLT_AUTHORITY_URL`. The Wyrdholt Realms Worker and the local HTTP server use the same game commands and authority routes. The hosted database is D1. Directory and standings reads require no game credential.

For a server release, open the registered Wyrdholt Realms Site source checkout, run `node tools/deploy/build-realms.mjs <checkout>` from this repository, then package the checkout and publish its verified commit through Sites. The bundle includes the current simulation and the ordered database migrations in `apps/server/realms/drizzle`. Verify public reads from the Android origin `https://localhost` and use a disposable test instance for gameplay checks.

The shared contribution structure draws on the developers’ [Guilds update](https://www.reddit.com/r/TheTowerGame/comments/1j29m5i/).

## Scheduled rotations

The server loads and validates the manifest at startup. A rotation names a bundled season template, a unique identifier, and a UTC start time. The service archives content by hash. Publish a rotation by adding a new entry and restarting the service with the validated manifest.

```json
{
  "format": "wyrdholt-live-config/1",
  "version": "spring_rotation",
  "rotations": [
    {
      "id": "red_moon",
      "template": "season_hollow_frost",
      "name": "Red Moon",
      "startMs": 1801440000000,
      "days": 42,
      "tierDays": 7
    }
  ]
}
```

`GET /v1/events` serves the calendar, the active rule and reward track. `GET /v1/leaderboard?season=<id>` returns authority-validated standings. Production deployment needs an HTTPS origin, a persistent database location and a registration policy. The local test server binds to loopback.

## Permanent gear discoveries · 20.2

An upgraded client sends `historyVersion: 1` on sync. The request identity remains cursor, original steps and expected checksum. A lost-response retry can therefore complete unchanged. On the first catch-up of an older profile, place one `collection` entry with its timestamp and catalog between the previous journal and any new preparation or settlement. An imported legacy save follows the same ordering. A newly created character starts with the record enabled. No transition runs during parsing or old replay.

Realms derives the sorted design list from owned copies and positive discovery counters. It accepts no design list in a transition. Subsequent writes require the capability after the cursor and retry checks. The player can restore the upgraded profile on another updated client. The old format stays readable but older clients cannot open schema 11. Discovery IDs refer to the full catalog, including retired designs. The list never substitutes for loot counters or inventory. Server storage and signing identity are unchanged.

## Workshop · 20.3

Realms 17 accepts `workshopVersion: 1` alongside `historyVersion: 1`. Serve this Worker before releasing the client. A recipe spends an exact spare ID through the ordinary command journal. Only the first equipment edit or saved look raises schema 11 to 12. The authority rechecks old and new values against its owned copies and discovery list. Advancing schema 12 requires an updated client. A receipt retry still uses cursor, steps and checksum, so pending older requests retain their identity after upgrade. No database or account migration is required.
