# Wyrdholt

@AGENTS.md

## Start here

Use the latest `main` in [xariib/Wyrdholt](https://github.com/xariib/Wyrdholt)
for game work. Check `git status --short --branch` and `git log -5 --oneline`
before editing. Start from the user's next task. The
[`tooling/devtools-review` branch](https://github.com/xariib/Wyrdholt/tree/tooling/devtools-review)
contains separate work on Chrome profiling and pull request checks.

Wyrdholt is a portrait idle RPG for the browser and Android. The latest game
work on `main` at handoff includes equipment comparisons and build previews,
class paths, Briar Vault drops, and recurring personal and clan rewards. Read
the [gameplay rules](docs/design/GAMEPLAY_SYSTEMS.md) for the current behavior
and the [build and rewards verification](docs/reports/BUILD_VERIFICATION.md)
when working on those features.

## Where to work

| Area | Entry point |
| --- | --- |
| Combat, Adventure, rewards, commands and saves | [`packages/game-core/src/index.ts`](packages/game-core/src/index.ts) |
| Class, item, zone and challenge definitions | [`packages/game-content/src/index.ts`](packages/game-content/src/index.ts) |
| Browser and mobile UI, session and PixiJS playback | [`App.tsx`](apps/mobile/src/App.tsx), [`session.ts`](apps/mobile/src/game/session.ts), [`CombatRenderer.ts`](apps/mobile/src/render/CombatRenderer.ts) |
| Cloud saves, clans, party and online authority | [`apps/server/src`](apps/server/src), [online authority guide](docs/technical/ONLINE_AUTHORITY.md) |

Read [architecture](docs/ARCHITECTURE.md) for the boundaries between these
layers. For art or rendering work, read the
[Wyrdholt Pixel Art Director](.agents/skills/wyrdholt-pixel-art-director/SKILL.md).

## Run and verify

Use Node 24 from the repository root. Run `npm ci` and `npm run dev` for local
browser development. Use the [build and test commands](README.md#build-and-test)
and the relevant browser checks in the README. For online development, use a
disposable local authority and test accounts. For player-facing changes, follow
the [signed Android release workflow](docs/technical/BUILD_AND_DEPLOY.md).
