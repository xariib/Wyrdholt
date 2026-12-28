# 20.3 · Enchanting and Legendary powers

**Exploratory combat inputs only.** An enchant that exchanges Attack for health rescued one Adder Fang fight and lost two others against the same boss. Changing Restoring Rhythm helped Dawn Palm beat two Bell Keeper deadlines, but pairing it with the enchant lost both gains. The effects of two changes cannot be inferred by adding their individual win counts.

## Reproduce

The [script](../../tools/sim/power-study.mjs) runs on one Node process. The first command exercises all 16 cases. A case name prints the equipped IDs, proposed edits, seed results and which outcomes changed. A final number selects a single master seed.

```sh
node --import tsx tools/sim/power-study.mjs
node --import tsx tools/sim/power-study.mjs warrior.rift
node --import tsx tools/sim/power-study.mjs mage.rift 4016
node --import tsx tools/sim/power-study.mjs ranger.duo
node --import tsx tools/sim/power-study.mjs monk.bell 4006
```

Each filtered line shows the master seed, then baseline, enchant, power and both. For each, the fields are outcome, milliseconds, remaining hero HP, first enemy HP, technique trigger count, absorption and healing. HP, absorption and healing are in hundredths. The summary gives paired wins gained and lost, the median time change among common victories and their sample size. Negative time changes are faster.

## Paper previews

**Enchant.** On the worn Legendary weapon, exchange exactly 2 Attack for 15 maximum HP once. An ordinary weapon goes from 18 to 16 Attack, a Tempo weapon from 15 to 13. Only the selected copy qualifies. The other gear stats and passives stay in place. These heroes have no Attack multipliers from Crown, promotion or seasonal relic, so applying the difference to resolved totals has the same stat effect here. The trade has no proposed material price.

**Legendary power.** The worn class Legendary chest transforms one existing technique. The projection preserves its original source, activation order and remaining constraints. It creates no extra damage event of its own.

| Class and technique | Current at mastery 20 | Trial | Tradeoff |
|---|---|---|---|
| Warrior · Retaliation | 35% chance at 100% Attack | 70% at 50% Attack | More, smaller counters after health damage. Each can still apply Bleed. The 1 s cooldown stays. |
| Mage · Arcane Ward | 7% of Attack every fourth attack | 3.5% every second | Earlier protection in smaller increments. The 20% HP cap stays. |
| Ranger · Split Arrow | Two other targets every second attack at 80% Attack each | One other target every attack at 60% | More pressure on a lone secondary enemy, less coverage while three enemies live. Poison applications follow the new shots. |
| Monk · Restoring Rhythm | 30% of Attack as healing, 8 s cooldown | 15% with a 4 s cooldown | Smaller bursts and fewer long gaps. Both still check every third hit. |

The script rejects a second power or enchant, a wrong class and an unowned copy. One of each can be previewed together. The offers reference actual IDs on the fixture and transform cloned fight inputs only. There is no transaction, price, save field or rolled affix.

## Results

Every cell below gives wins out of **16**, ordered **baseline / enchant / power / both**. Ironroot is a tier 1 Rift. The Bell Keeper escapes at 90 s. Every baseline loss on Ironroot was a death and every baseline loss against the Bell was an escape.

| Class | Ironroot path | Ironroot wins | Bell and group path | Bell wins |
|---|---|---:|---|---:|
| Warrior | Red Blade | 2 / 2 / 2 / 5 | Red Blade | 6 / 6 / 6 / 6 |
| Mage | Cinderweaving | 16 / 15 / 16 / 15 | Mirrorcraft | 6 / 6 / 6 / 6 |
| Ranger | Adder Fang | 11 / 10 / 11 / 10 | Forked Bow | 4 / 3 / 4 / 3 |
| Monk | Gale Fist | 15 / 16 / 15 / 16 | Dawn Palm | 3 / 3 / 5 / 3 |

**Paired median change in clear time, milliseconds.** Every build won all 16 attempts against both Cinder Spire elite groups. Columns show each variant compared with baseline on the same seeds.

| Class | Stage 10, three enemies, enchant / power / both | Stage 15, two enemies, enchant / power / both |
|---|---:|---:|
| Warrior | +232.5 / 0 / +140 | +440.5 / 0 / +407 |
| Mage | 0 / 0 / 0 | +376 / 0 / +376 |
| Ranger | 0 / −358 / −166.5 | +358 / −1,746 / −1,608 |
| Monk | +236 / 0 / +66 | +236 / 0 / +142.5 |

### Effects worth keeping separate

- **Attack for HP.** On Ironroot seed 4010, Adder Fang originally died at 49.377 s. The enchant won at 49.403 s with 3.85 HP remaining. Seeds 4006 and 4007 went the other way. On seed 4016 Cinderweaving originally won at 49.320 s with 1.27 HP. The enchant left the enemy on 49.16 HP when the Mage died at 49.377 s. Lower Attack also affects Attack-based healing and shields.
- **Retaliation.** The nominal chance times potency is unchanged per eligible roll. The changed timing, cooldown and Bleed applications make the outcomes sensitive to the individual seed. Ironroot counters increased from 191 to 385 across the 16 attempts. The original winners were 4008 and 4010. The transformed winners were 4006 and 4013. The two sets of winners had no overlap.
- **Arcane Ward.** The smaller pulses roughly doubled the number of triggers on Ironroot from 334 to 674. The median change in absorbed damage was −0.20 HP. No measured win count changed with this power alone. The extra pulses were a weak tactical distinction on these fixtures.
- **Split Arrow.** With only one secondary target available, two attacks can now send two smaller arrows at it instead of one large arrow. The advantage was clearer on the two-enemy elite. Both single-boss encounters had zero Split Arrow triggers. The script checks exact equality of the complete summaries with and without the power on those fights.
- **Restoring Rhythm.** Dawn Palm can turn excess healing into damage. Smaller pulses changed when that resource became available. On Bell seed 4006 the power triggered 21 times versus 11, and won at 89.430 s. With the enchant it triggered 21 times again but left the enemy on 608.36 HP at escape. The power rescued 4006 and 4007 while slowing the three already-winning fights by a median 708 ms. The same change on Gale Fist yielded no extra Rift victory.

## Limits

These are paired sensitivity tests on [the socket study's](SOCKET_STUDY.md) level 40, mastery 20 veterans, first talent forks and first Hunt choice. The 0.28 catalog hash begins with `7ecf8165`. The Rift uses ordinary class Legendaries. The Bell and both elite groups use full Tempo. Each fight starts at full HP. The script checks equal encounter seeds across classes, unchanged profiles and heroes, and the original replay on the first seed of each case.

The matrix uses master seeds 4001–4016, a subset of the socket study. It covers four power concepts and selected paths. The Ranger's 60% hit was chosen after a preliminary 80% test to give the focused version an explicit damage cost. The same seeds informed this choice. These samples cannot establish general balance, progression or prices. Only the original record replays on its own. A live implementation would need copy-level persistence, safe settlement, effect-aware replay inputs and the [identity checks](GEAR_IDENTITY.md).
