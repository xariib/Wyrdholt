# Online authority and seasonal configuration

`npm run authority` starts the Node 24 service on loopback with SQLite storage. Open **Clan**, **Party** or **Leaderboard** from Adventure or the menu. The server address and account recovery controls live in **World settings & account recovery**. Each online account has one persistent character. The authority assigns the seed and stores a hash of the generated bearer key. Device characters keep their own progress. An online character earns its own standings.

| Variable | Purpose |
| --- | --- |
| `WYRDHOLT_AUTHORITY_DB` | SQLite file. Defaults to `artifacts/wyrdholt-authority.sqlite`. |
| `WYRDHOLT_AUTHORITY_PORT` | Loopback HTTP port. Defaults to `8787`. |
| `WYRDHOLT_AUTHORITY_REGISTRATION` | Set to `true` to enable registration for an authorized test environment. |
| `WYRDHOLT_AUTHORITY_ORIGINS` | Comma-separated browser or Capacitor origins allowed by CORS. |
| `WYRDHOLT_LIVE_CONFIG` | Path to an optional versioned JSON rotation manifest. |

An online command includes the expected profile revision and a request ID. The server settles elapsed time using its own clock and applies the same deterministic game core as the device. The database commits the new revision and journal entry together. A duplicate current command returns its receipt. A stale revision refuses the action. Journal entries contain input, content identity and before and after hashes so the server can replay them against a trusted prior profile. New online Forge actions also record a server-generated seed so material selection cannot predict the roll. The public leaderboard accepts a season and revision. It derives the rank from verified server progress.

## Friends, dungeons and raids

Players share their character codes to form mutual friendships or join an invited guild. A player can opt in to let friends and guildmates borrow their build for dungeons only. A dungeon records the leader and two distinct borrowed characters. A raid records three to six distinct online clanmates. Both capture the current profile revisions and equipped gear. Each character attacks, uses mechanics and takes damage independently in game-core. The party starts each wave at full HP. The stored snapshots, server-generated fight seeds and content hash reproduce the fight after equipment or membership changes.

Briar Vault opens after Greenfields. A character can lead one dungeon per UTC day. Victories grant up to three Gold rewards per participant per day, including borrowed characters. A victory also grants 20 marks to the leader's guild. The database commits all eligible rewards with the attempt receipt.

The guild leader spends 60 marks on the Expedition Table, which unlocks Cinder Breach. Each raid lasts three days and has three shared phases. Boss damage and defeated adds contribute separately, capped at the phase goals. Each member can lead one attempt per UTC day and help others regardless of borrowing settings. This limit follows the character across guilds. Members who took part in a positive contribution can claim the completion reward once. Existing reward entitlements survive guild departure.

### Live raid lobby

**Party → Raid** uses the active raid ID and the round number (number of committed attempts). Authenticated clients join and ready up individually at `POST /v1/raids/lobby`. A visible joined client sends a pulse every 2.5 seconds. Watching the lobby never establishes presence. Leaving or hiding it sends a leave request. The server expires missing players after 15 seconds.

`POST /v1/raids/contribute` accepts a ready member's start request only for the exact ready roster. It creates a fresh check valid for 15 seconds. Every participant, including the leader, must echo that check from the active lobby. Loss of readiness or a departure cancels the start. Only the last confirmation triggers the deterministic simulation. The authority checks membership, revisions and limits again, commits one receipt and clears the lobby. A failed check spends no attempt. The next attack requires a new join and ready action from each participant.

## Guild duties and standings

Accept the guild duty, claim the indicated number of daily orders, then turn the duty in before midnight UTC. The authority records the member’s starting claim count and credits 12 marks and 12 weekly renown once. The duty follows the member across guild changes for the day. The leader can buy five raid-training ranks at 36 marks times the next rank. Each rank adds 4% party Attack in raids. Each fight record carries its training rank for replay.

Guild standings rank the current week’s renown. They reset at Monday 00:00 UTC. In the 14-day field event, characters can submit their earned event Seals. Spending in the market preserves their ranking. Past standings remain available by event ID. Guests can browse the public clan directory using `GET /v1/guilds` with optional name and offset parameters. The response includes the next offset, weekly rank and current membership count. A founder can open a clan to joining. Existing clans retain invitation-only membership.

## Hosted Android world

The installed Android app defaults to `https://wyrdholt-realms.xarib.chatgpt.site`. Browser tests and custom builds can set `VITE_WYRDHOLT_AUTHORITY_URL`. The Wyrdholt Realms Worker and the local HTTP server use the same game commands and authority routes. The hosted database is D1. A player presents the game-issued bearer credential for changes to their online character. Directory and standings reads require no game credential.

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
