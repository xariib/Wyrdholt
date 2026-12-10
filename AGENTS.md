# Wyrdholt project guide

Use [xariib/Wyrdholt](https://github.com/xariib/Wyrdholt) and `main` as the baseline. Check the current branch and working tree before editing.

Keep game outcomes in the deterministic `packages/game-core` simulation. React and PixiJS display results and submit player commands. Preserve the internal Emberbound identifiers, save compatibility, and Android signing identity.

Keep one persistent character, automatic combat, manual entry into new zones, and rewards already earned on a failed push. [Gameplay systems](docs/design/GAMEPLAY_SYSTEMS.md) and the individual C3 contracts describe the current rules. Treat changes to progression, balance, or save schemas as separate decisions.

Use the repository skill [Wyrdholt Pixel Art Director](.agents/skills/wyrdholt-pixel-art-director/SKILL.md) for visual asset and rendering work. The [art direction](docs/art/ART_DIRECTION.md) and [quality standards](docs/art/QUALITY_STANDARDS.md) guide review.

Design player-facing UI around the game art. Whenever an icon, illustration, animation, progress bar or other visual indicator communicates information more clearly than a paragraph, use it. Keep routine actions and their rewards together within the phone viewport where possible. Move secondary details within a tap to minimize scrolling. Keep labels short, give indicators accessible names, and put exact effects and rules within reach when a player needs them. When revising existing screens, start with the one that presents the most text at once.

Use JavaScript for simple tooling and TypeScript where it protects game and app contracts. Run the relevant checks in [README](README.md) and distinguish browser testing, physical-device validation, and human playtesting in results. Keep raw player saves, credentials, test output, and archives out of commits.

Use a dedicated browser test site with disposable saves for gameplay and UI testing. Never launch or use an emulator on the user's PC. For Android-only behavior such as APK installation, report the scope of any remote Android checks and any behavior still unverified.

Ship each player-facing implementation as a signed Android update. Follow [Build and deploy](docs/technical/BUILD_AND_DEPLOY.md), check the in-game updater with a disposable save, and verify that the stable feed serves the release APK and its checksum before reporting the update available in game.
