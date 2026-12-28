# Specialization choices before the final point

**Ready for a balance decision.** Prefer this version if the goal is to make the level 11 and Hunt choices matter on the way to level 40. It keeps a solo route for every path. The most important costs to weigh are Stormcall's weaker early Rift, Shieldwall giving up speed for survival, and large losses on some single-target fights when a player trades sustained healing for pack damage.

The [first experiment](PATH_FINISHERS.md) replaced only the 16 level 40 attacks. This separate candidate changes the two options at level 11, the level 26 talent and both Hunt choices on each path. It raises Briar Volley from 7% to 16% Attack per arrow and Final Resonance from 42% to 46% base Attack. Every choice keeps its node ID. The [effect tables](../../tools/sim/path-identity/effects.md) list all 80 skills and the two revised attacks. The [candidate catalog](../../tools/sim/path-identity/catalogs.mjs) defines the exact rules.

## What changes by level 22

The test uses Mastery 11, ordinary Rare equipment, seven path points and an earned Hunt point. All three builds on every path won 100/100 on each of four checks, including the Darkwood boss and the 90-second Shuttlewidow. The biggest change in median time against 0.27 on these ordinary targets was Forked Bow taking 0.94 seconds longer against Shuttlewidow.

Each cell below counts victories against Ironroot Sentinel out of 100. The first column is the [0.27 control](PATH_BASELINE.md). The next three keep gear and stats fixed, using the new first choices, changing only the level 11 fork or changing only the Hunt choice. The level 26 and 40 skills are unavailable here.

| Path | 0.27 | First choices | Other level 11 option | Other Hunt choice |
|---|---:|---:|---:|---:|
| Red Blade | 53 | 56 | 100 | 0 |
| Shieldwall | 0 | 28 | 66 | 0 |
| Ironbound | 100 | 100 | 100 | 100 |
| Breaker | 9 | 22 | 13 | 35 |
| Cinderweaving | 0 | 0 | 58 | 0 |
| Mirrorcraft | 100 | 100 | 100 | 100 |
| Stormcall | 48 | 11 | 30 | 0 |
| Frostscript | 0 | 0 | 1 | 2 |
| Forked Bow | 0 | 0 | 5 | 100 |
| Adder Fang | 0 | 0 | 100 | 0 |
| Deadeye | 100 | 100 | 100 | 71 |
| Trailblazer | 0 | 0 | 0 | 0 |
| Gale Fist | 0 | 0 | 0 | 0 |
| Stone Form | 100 | 100 | 100 | 100 |
| Dawn Palm | 100 | 100 | 100 | 100 |
| Hollow Bell | 0 | 0 | 100 | 10 |

These are real tradeoffs for a player who has yet to reach the final node.

- **Red Blade** gained 44 Rift wins with Clot while losing 0.78 seconds on Shuttlewidow. Reap improved boss end HP by nine percentage points but lost every Rift attempt. The basic-kill condition has little value during a duel.
- **Shieldwall** gained 38 Rift wins with Brace again and spent 2.02 seconds longer beating the timer. Shield spike saved 0.78 seconds on packs and lost all 28 Rift victories.
- **Cinderweaving** gained 58 Rift wins with Banked flame at a cost of 1.20 seconds on the timer. First spark saved 0.72 seconds against both packs and the boss while reducing median timer HP by thirteen points.
- **Stormcall** lost 37 Rift victories versus the old path. Grounded bolt reclaimed 19. Ball lightning saved 0.67 seconds in packs but reduced median timer HP by seventeen points. This is the largest early setback to discuss.
- **Forked Bow** reached 100 Rift wins with Briar screen, gaining 29 points of timer HP without changing median pack or timer speed here. **Adder Fang** gained 100 Rift victories with Antidote for just 0.19 seconds on the timer. These large defensive gains merit attention when choosing a default.
- **Hollow Bell** achieved 100 Rift wins with Muffle for 0.79 seconds on packs and 1.18 seconds on the boss. Gathering song gained only ten Rift wins but added eight points of median HP on Shuttlewidow.

Trailblazer and Gale Fist still depend on later progression or equipment for this Rift. Both finished all the ordinary fights. Mirrorcraft’s two Hunt options were indistinguishable by these time and victory measures.

## What survives at level 40

The first six measurements use ordinary Legendary pieces and Mastery 20. The time columns are median seconds in Cinder Spire stage 10, stage 5, stage 20 and the 90-second Marsh Lantern respectively. Each of these four targets was beaten 100/100 by every path on the first choices, the other level 11 option, the other Hunt option and the build holding its last point. The remaining columns count victories out of 100. The last column alone switches to six Legendary Tempo pieces, Mastery 25 and the Deep cut option at tier twelve.

| Path | Pack | Solo | Boss | Timer | Rift | Bell | Bell with Tempo and Deep cut |
|---|---:|---:|---:|---:|---:|---:|---:|
| Red Blade | 32.95 | 30.53 | 58.31 | 60.13 | 17 | 0 | 100 |
| Shieldwall | 37.00 | 36.57 | 68.58 | 71.00 | 100 | 0 | 17 |
| Ironbound | 34.29 | 34.90 | 67.58 | 70.45 | 100 | 0 | 97 |
| Breaker | 35.46 | 32.60 | 62.41 | 64.14 | 100 | 0 | 100 |
| Cinderweaving | 22.39 | 23.98 | 44.25 | 49.32 | 90 | 100 | 100 |
| Mirrorcraft | 27.93 | 30.18 | 56.69 | 61.71 | 100 | 0 | 100 |
| Stormcall | 24.91 | 29.34 | 52.23 | 59.33 | 100 | 1 | 100 |
| Frostscript | 26.14 | 28.29 | 52.89 | 57.71 | 100 | 9 | 100 |
| Forked Bow | 21.66 | 29.57 | 44.55 | 61.23 | 0 | 0 | 100 |
| Adder Fang | 18.74 | 24.36 | 39.69 | 50.41 | 64 | 0 | 100 |
| Deadeye | 23.50 | 27.33 | 48.41 | 57.99 | 100 | 18 | 100 |
| Trailblazer | 23.54 | 31.64 | 52.87 | 65.17 | 100 | 0 | 100 |
| Gale Fist | 23.29 | 23.01 | 44.70 | 44.56 | 100 | 100 | 100 |
| Stone Form | 32.37 | 30.50 | 61.48 | 60.54 | 100 | 0 | 65 |
| Dawn Palm | 30.12 | 28.93 | 58.53 | 57.03 | 100 | 4 | 100 |
| Hollow Bell | 25.61 | 26.27 | 49.82 | 50.36 | 100 | 78 | 100 |

### Warrior

Red Blade is still the fastest Warrior on all four ordinary targets. Clot raised its Rift count from 17 to 100 for 0.60 seconds on each of them. Shieldwall's first choices now beat all 100 Rifts, up from zero on 0.27 and twelve in the first experiment. It traded 3.07 seconds of boss speed versus 0.27 for 30 percentage points of end HP. All 100 previous Bell deaths became timeouts. Buying Living Fortress itself cost 3.02 seconds versus holding that point, adding four points of end HP on the boss and seven on Marsh Lantern. A player already safe against an easy target has a reason to hold the point.

Ironbound kept 100% median HP on Ironroot. Reheat saved 1.13 seconds on Marsh Lantern without losing a Rift win. Breaker finished the zone boss 5.17 seconds ahead of Ironbound with 40% median Rift HP left. Backstop helped earlier at level 22, with little difference at 40 on this gear.

### Mage

Cinderweaving kept 100 Bell wins and only 7% Rift HP. First spark cost 90 Rift wins and 74 Bell wins to save 0.56 seconds on Marsh Lantern. Mirrorcraft kept all its Rift HP but missed every Bell deadline. The two Hunt choices barely separated on either checkpoint. Both defensive abilities can be redundant when the character is already protected.

Stormcall finished packs 1.23 seconds ahead of Frostscript. Frostscript finished the isolated elite 1.05 seconds sooner. Whiteout raised its Bell wins from nine to eleven at a cost of 0.35 seconds against that elite. Stormcall recovered to 100 Rift wins on either Hunt ability by level 40.

### Ranger

Forked Bow’s final point now saved 0.49 seconds on packs versus 0.03 in the first experiment. It still showed zero median change on the isolated elite. Briar screen traded 100 Bell deaths for 100 timeouts and lifted Rift victories from zero to 100. Adder Fang has the fastest late packs and boss. Antidote improved its Rift from 64 to 100 wins and Bell from zero to 55 at a cost of 0.51 seconds on the zone boss.

Deadeye’s Bullseye gained eight Bell victories without a Rift loss at level 40. The same choice had cost 29 Rift wins at level 22. Trailblazer now leads on **16 of 31** reached packs of three or more enemies, up from eleven in the first experiment. At Ashen Mountains stage 3 it took 2.558 seconds versus 3.203 for runner-up Forked Bow. Forked Bow led eight other packs, Adder Fang seven. Deadeye led none and outperformed all three against The Bell Keeper on the first choices.

### Monk

Gale Fist leads on isolated speed with just 9% Rift HP left. Switching to Crosswind saved 0.28 seconds on packs but cost 100 Rift and 61 Bell victories. Stone Form kept 100% Rift HP and missed all Bell deadlines. Rebound saved 0.16 seconds on Marsh Lantern with no change to either harder win count.

Dawn Palm retained 96% Rift HP. Sunrise gained five Bell wins and saved 1.26 seconds against Marsh Lantern for one point of timer HP. Hollow Bell won 78 Bell fights, four more than the first experiment and four fewer than 0.27. Switching to Muffle now cost ten Bell victories. The same option had delivered 100 extra Rift wins midway.

## Solo route and decision limits

1. For the late Rift, all paths with Legendary Tempo at Mastery 20 won every trial. The actual Ashen Mountains cache rolls were checked at level 40. No multiplayer reward, Crown, prior Bell drop or Rift Art was assumed.
2. With the same pieces, Mastery 25 and Deep cut, thirteen paths achieved 100 Bell wins. The three remaining paths were tested with all six Tempo pieces promoted through the normal Forge recipe. Ironbound and Stone Form reached 100 wins. Shieldwall reached 95. This assumes four Legendary copies per slot plus 300,000 Gold in total. The time to obtain them remains unmeasured.
3. Before adopting this proposal, decide whether the early Stormcall reduction and Shieldwall slowdown are acceptable. A recommendation in the player interface should distinguish a target change, a hit to HP and a single foe. For example, Crosswind's extra shots have no second target in a duel. Show the previous effect to owners of existing builds and let them review the same IDs in Training Grounds. Existing point selections gain new effects under this proposal.

These are controlled combat measurements. Integration still requires approval, a new pinned content version, replay and save compatibility checks across the full installed catalog, mobile presentation, audio and hands-on validation.

## Reproduce

The [study](../../tools/sim/path-identity/study.mjs) restores the pinned 0.27 source through the original harness in ignored scratch space. It compares controls on 100 common samples per choice using the [same equipment, training and settled unique procedure](PATH_BASELINE.md#reproduce). The matching first experiment hash is checked by the candidate loader. The resulting identity hash is `200e8990db090f078776bf4071436c164fa09a4ec08fef7112a25b50ac255fca`.

```sh
node --import tsx tools/sim/path-baseline/tests.mjs
node --import tsx --test tools/sim/path-identity/tests.mjs
node --import tsx tools/sim/path-identity/study.mjs
node --import tsx tools/sim/path-identity/solo.mjs
node --import tsx tools/sim/path-identity/packs.mjs
```

The main comparison covered 89,600 outcomes, including the two earlier control catalogs. Solo equipment checks added 14,000 and the Ranger pack sweep added 12,400. The separate 37 tests covered 80 changed skills, all 256 fork and Hunt combinations, unlock levels, respec, loadouts, logging parity and the revised final attack caps. The samples are deterministic and shared. They do not estimate results for arbitrary builds.
