# Wyrdholt: Idle

[**Download for Android**](https://github.com/xariib/Wyrdholt/releases/latest/download/Wyrdholt-Idle.apk) · [Latest release and checksum](https://github.com/xariib/Wyrdholt/releases/latest) · [Gameplay guide](docs/design/GAMEPLAY_SYSTEMS.md)

Wyrdholt is a portrait idle RPG for Android and the browser. Take one hero from Greenfields to Worldtree across nine regions. Combat runs automatically, even offline. You decide when to enter the next region. If a push fails, you keep the rewards you already earned.

## Playing Wyrdholt

- **Character** — Choose two classes from Warrior, Monk, Mage and Ranger. Switch between them to try different skills and equipment. Each class earns its own Mastery.
- **Challenges** — Tap the question mark for the selected activity’s rules and rewards. Open **Wallet** from any category to see balances and uses. Tap a currency to learn how to earn it.
- **Gear → Inventory** — Select a set to see which pieces you wear, own or still need. Brass badges mark sets and silver shields mark special gear. In **Forge**, tap a stack to preview the result and cost.
- **Village → Beacons** — Clear a region to light its central fire. Collect unique gear with your current class to light the other two and reveal the story along the road.
- **Clan → The Bellwarden** — Fight solo to help your clan complete a phase, even when your clanmates are offline.

## Android and saves

Open the APK on your phone and follow the installation prompts. For future updates, open **Menu → App updates**.

Progress saves locally. To play on another phone, choose **Menu → Cloud save & login → Link save**, then **Sync now**. Check the last sync time before choosing **Log in to restore** on the new phone. Separate saves cannot be merged.

## Build and test

Use Node 24 from the repository root. Start a local browser session with a disposable character.

```sh
npm ci
npm run dev
```

Run the core checks and build the browser app in `apps/mobile/dist`.

```sh
npm run typecheck
npm run check:purity
npm test
npm run check:art
npm run build:web
```

Use `npm run preview:web` to serve the build. See [browser and save tests](docs/technical/TESTING.md), [architecture](docs/ARCHITECTURE.md), [online setup](docs/technical/ONLINE_AUTHORITY.md) and [Android releases](docs/technical/BUILD_AND_DEPLOY.md).

### Visual regression checks

The [visual test guide](docs/technical/TESTING.md#visual-regression-checks) lists commands for phone layouts, gear and combat. Report browser checks, physical device tests and human playtests separately.

[Project guide](AGENTS.md) · [Claude setup](CLAUDE.md) · [Master roadmap](docs/project/WYRDOHLT_MASTER_ROADMAP.md) · [Earlier milestones](docs/ROADMAP.md) · [Art direction](docs/art/ART_DIRECTION.md)
