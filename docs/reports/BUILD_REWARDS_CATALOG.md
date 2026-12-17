# Wyrdholt build and rewards catalog

emberbound-content/0.26.0-specializations · Rebuild with `node --import tsx tools/sim/build-catalog.mjs`.

## Set thresholds

One piece grants its base stats. Two matching pieces activate the traits of every matching piece worn. Four add the first effect. Six retain all of those benefits and add the last two effects. Standalones activate immediately and count toward no threshold. Mixed rarities count equally.

| Set | Four | Six | Complete talent |
|---|---|---|---|
| Precision | **True Aim** · Direct hits ignore 8% of enemy armor. | **Weak Point** · Direct hits deal 10% more damage below 35% enemy health. | **Last Word** · Every third basic hit against an enemy at or below 35% health adds a strike for 65% of Attack. |
| Tempo | **Count In** · Changing basic targets grants 12% attack speed for 2s. The first target does not count. | **Overtone** · Every third attack echoes into another living enemy for 25% Attack. | **Final Measure** · Every sixth attack sends a shockwave to up to two other enemies for 70% Attack each. |
| Bulwark | **Rampart** · Start each fight with ward equal to 3% of maximum health. | **Iron Hide** · Every fifth hit heals for 24% of Attack. Four-second cooldown. | **Counterweight** · Every fourth basic hit adds 30% of Attack plus 60% of Armor as damage. Armor contributes up to 40% of Attack. |
| Stillbell | **Still Water** · Every fifth hit heals for 18% of Attack. Four-second cooldown. | **Bell Guard** · Start each fight with ward equal to 4% of maximum health. | **Bell Peal** · While warded, every third basic hit adds a strike for 40% of Attack. |
| Anvilwatch | **Hard Temper** · Every fourth attack adds 12% of Attack as ward, up to 5% of maximum health. | **Hot Rivets** · Direct hits ignore 10% of enemy armor. | **Hammer Fall** · Every fourth basic hit adds 60% Attack against a foe taking damage over time. The same attack hits up to two other enemies for 35% Attack. |
| Glassfire | **Glass Veil** · Start each fight with ward equal to 3% of maximum health. | **Stray Spark** · Basic hits have a 15% chance to echo for 30% of Attack. | **Kiln Bloom** · Every fourth attack deals magic damage to all enemies for 35% Attack, or 75% when two or more survive. |
| Thornrunner | **Thorn Point** · Direct hits ignore 8% of enemy armor. | **Briar Net** · Every fifth basic hit delays the target's next basic attack by 0.3 seconds. Five-second cooldown. | **Greenflight** · Every third attack strikes up to two other enemies for 50% Attack and applies class damage over time. |

## Equipment and sources

Attack rate is in thousandths per second and crit uses basis points. The Level column gives minimum encounter level for ordinary rolls. A character gate, if present, follows a slash. Promotions indicate the prerequisite base item. Signature targeting shows the initial chance, soft threshold, increase per roll and guaranteed roll, then repeat chance and guarantee. Use the in-game source panel for current progress.

Normal and elite victories bank eligible combat time. Each full minute rolls 1% for the zone encounter. Each timely win before 90 seconds grants one locked reward from the ten entries for that class and zone. Each entry has 10% conditional odds, including repeats. The Vault rolls once for the rewarded leader on victory. One lead per UTC day and the existing daily three Gold rewards apply. An unsuccessful lead still uses the entry. Each Vault piece has 7.5% unconditional odds per qualifying win. A daily Hunt or Rift grants its scheduled entry-class reward on the first eligible victory. Rotation and claim status appear on the item.

### Set pieces · 312

| Class / slot | Piece and ID | Rarity / level | Stats | Trait | Source |
|---|---|---|---|---|---|
| monk / weapon | Monk's Briar Precision Wraps · `precision_iron_palm_wraps` | rare 5 | 11 attack, 600 critBp | **Finish the Hunt** · Direct hits deal +20% damage to enemies at or below 25% HP. | Ordinary pool |
| monk / weapon | Monk's Briar Tempo Wraps · `tempo_iron_palm_wraps` | rare 5 | 8 attack, 60 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 10% attack speed for 3s. No cooldown. | Ordinary pool |
| monk / weapon | Monk's Briar Bulwark Temple Knuckles · `bulwark_iron_palm_wraps` | rare 5 | 7 attack, 10 hp, 2 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 20% attack. 2s cooldown. | Ordinary pool |
| monk / head | Monk's Briar Precision Headpiece · `precision_seers_circlet_monk` | rare 5 | 5 attack, 700 critBp | **Find the Gap** · Direct hits ignore 20% of enemy armor. | Ordinary pool |
| monk / head | Monk's Briar Tempo Headpiece · `tempo_seers_circlet_monk` | rare 5 | 2 attack, 60 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 20% attack each. | Ordinary pool |
| monk / head | Monk's Briar Bulwark Headpiece · `bulwark_seers_circlet_monk` | rare 5 | 1 attack, 22 hp, 2 armor | **Shelter** · Start each fight with a ward of 5% max HP. Cap 10% max HP. | Ordinary pool |
| monk / chest | Monk's Briar Precision Vest · `precision_ironbark_mantle_monk` | rare 5 | 2 attack, 300 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| monk / chest | Monk's Briar Tempo Vest · `tempo_ironbark_mantle_monk` | rare 5 | 0 attack, 60 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 15% attack per second for 3s. Up to two stacks. | Ordinary pool |
| monk / chest | Monk's Briar Bulwark Vest · `bulwark_ironbark_mantle_monk` | rare 5 | 0 attack, 50 hp, 10 armor | **Deep Reserve** · Every seventh hit heals 6% max HP. 7s cooldown. | Ordinary pool |
| monk / gloves | Monk's Briar Precision Grips · `precision_flowing_wraps_monk` | rare 5 | 8 attack, 800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 30% attack. | Ordinary pool |
| monk / gloves | Monk's Briar Tempo Grips · `tempo_flowing_wraps_monk` | rare 5 | 5 attack, 180 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 20% attack. | Ordinary pool |
| monk / gloves | Monk's Briar Bulwark Grips · `bulwark_flowing_wraps_monk` | rare 5 | 4 attack, 10 hp, 6 armor | **Shield Pulse** · Start at 5% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| monk / boots | Monk's Briar Precision Stride · `precision_huntsmans_stride_monk` | rare 5 | 2 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 30% attack. | Ordinary pool |
| monk / boots | Monk's Briar Tempo Stride · `tempo_huntsmans_stride_monk` | rare 5 | 0 attack, 150 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 20% Attack. | Ordinary pool |
| monk / boots | Monk's Briar Bulwark Stride · `bulwark_huntsmans_stride_monk` | rare 5 | 0 attack, 20 hp, 2 armor | **Last Stand** · Direct hits deal +15% damage to enemies at or below 40% HP. | Ordinary pool |
| monk / ring | Monk's Briar Precision Band · `precision_ember_seal_monk` | rare 5 | 6 attack, 300 critBp | **Splinter** · Hits have a 20% chance to deal 20% attack per second for 4s. One stack. | Ordinary pool |
| monk / ring | Monk's Briar Tempo Band · `tempo_ember_seal_monk` | rare 5 | 3 attack, 60 attackRateMilli | **Wind Shell** · Every fourth attack adds 10% attack as ward, capped at 7% max HP. | Ordinary pool |
| monk / ring | Monk's Briar Bulwark Band · `bulwark_ember_seal_monk` | rare 5 | 2 attack, 10 hp, 2 armor | **Iron Rhythm** · Every seventh hit grants +12% attack speed for 4s. | Ordinary pool |
| monk / weapon | Monk's Storm Precision Wraps · `precision_thunder_palm_wraps` | epic 9 | 16 attack, 800 critBp | **Finish the Hunt** · Direct hits deal +25% damage to enemies at or below 25% HP. | Ordinary pool |
| monk / weapon | Monk's Storm Tempo Quarterstaff · `tempo_thunder_palm_wraps` | epic 9 | 10 attack, 120 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 12% attack speed for 3s. No cooldown. | Ordinary pool |
| monk / weapon | Monk's Storm Bulwark Wraps · `bulwark_thunder_palm_wraps` | epic 9 | 8 attack, 20 hp, 4 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 25% attack. 2s cooldown. | Ordinary pool |
| monk / head | Monk's Storm Precision Headpiece · `precision_crown_of_thorns_monk` | epic 9 | 4 attack, 900 critBp | **Find the Gap** · Direct hits ignore 25% of enemy armor. | Ordinary pool |
| monk / head | Monk's Storm Tempo Headpiece · `tempo_crown_of_thorns_monk` | epic 9 | 0 attack, 120 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 25% attack each. | Ordinary pool |
| monk / head | Monk's Storm Bulwark Headpiece · `bulwark_crown_of_thorns_monk` | epic 9 | 0 attack, 50 hp, 10 armor | **Shelter** · Start each fight with a ward of 7% max HP. Cap 10% max HP. | Ordinary pool |
| monk / chest | Monk's Storm Precision Vest · `precision_cinderweave_monk` | epic 9 | 7 attack, 600 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 35% attack. 2s cooldown. | Ordinary pool |
| monk / chest | Monk's Storm Tempo Vest · `tempo_cinderweave_monk` | epic 9 | 1 attack, 120 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 20% attack per second for 3s. Up to two stacks. | Ordinary pool |
| monk / chest | Monk's Storm Bulwark Vest · `bulwark_cinderweave_monk` | epic 9 | 0 attack, 75 hp, 16 armor | **Deep Reserve** · Every seventh hit heals 8% max HP. 7s cooldown. | Ordinary pool |
| monk / gloves | Monk's Storm Precision Grips · `precision_venom_grips_monk` | epic 9 | 9 attack, 1400 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 35% attack. | Ordinary pool |
| monk / gloves | Monk's Storm Tempo Grips · `tempo_venom_grips_monk` | epic 9 | 3 attack, 300 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 25% attack. | Ordinary pool |
| monk / gloves | Monk's Storm Bulwark Grips · `bulwark_venom_grips_monk` | epic 9 | 1 attack, 20 hp, 10 armor | **Shield Pulse** · Start at 7% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| monk / boots | Monk's Storm Precision Stride · `precision_pilgrims_pace_monk` | epic 9 | 4 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 35% attack. | Ordinary pool |
| monk / boots | Monk's Storm Tempo Stride · `tempo_pilgrims_pace_monk` | epic 9 | 0 attack, 260 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 25% Attack. | Ordinary pool |
| monk / boots | Monk's Storm Bulwark Stride · `bulwark_pilgrims_pace_monk` | epic 9 | 0 attack, 40 hp, 8 armor | **Last Stand** · Direct hits deal +20% damage to enemies at or below 40% HP. | Ordinary pool |
| monk / ring | Monk's Storm Precision Band · `precision_moonlit_loop_monk` | epic 9 | 11 attack, 1200 critBp | **Splinter** · Hits have a 20% chance to deal 25% attack per second for 4s. One stack. | Ordinary pool |
| monk / ring | Monk's Storm Tempo Band · `tempo_moonlit_loop_monk` | epic 9 | 5 attack, 120 attackRateMilli | **Wind Shell** · Every fourth attack adds 12% attack as ward, capped at 7% max HP. | Ordinary pool |
| monk / ring | Monk's Storm Bulwark Band · `bulwark_moonlit_loop_monk` | epic 9 | 3 attack, 35 hp, 4 armor | **Iron Rhythm** · Every seventh hit grants +14% attack speed for 4s. | Ordinary pool |
| monk / weapon | Monk's Dawn Precision Wraps · `precision_stillwater_fists` | legendary 13 | 24 attack, 1300 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Ordinary pool |
| monk / weapon | Monk's Dawn Tempo Wraps · `tempo_stillwater_fists` | legendary 13 | 15 attack, 240 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Ordinary pool |
| monk / weapon | Monk's Dawn Bulwark Wraps · `bulwark_stillwater_fists` | legendary 13 | 12 attack, 30 hp, 6 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| monk / head | Monk's Dawn Precision Headpiece · `precision_cinder_crown_monk` | legendary 13/24 | 11 attack, 1400 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Ordinary pool |
| monk / head | Monk's Dawn Tempo Headpiece · `tempo_cinder_crown_monk` | legendary 13/24 | 2 attack, 180 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Ordinary pool |
| monk / head | Monk's Dawn Bulwark Headpiece · `bulwark_cinder_crown_monk` | legendary 13/24 | 0 attack, 70 hp, 6 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Ordinary pool |
| monk / chest | Monk's Dawn Precision Vest · `precision_last_light_vest_monk` | legendary 13/26 | 6 attack, 900 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Ordinary pool |
| monk / chest | Monk's Dawn Tempo Vest · `tempo_last_light_vest_monk` | legendary 13/26 | 0 attack, 180 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Ordinary pool |
| monk / chest | Monk's Dawn Bulwark Vest · `bulwark_last_light_vest_monk` | legendary 13/26 | 0 attack, 115 hp, 24 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Ordinary pool |
| monk / gloves | Monk's Dawn Precision Grips · `precision_hands_of_the_dawn_monk` | legendary 13/28 | 15 attack, 1500 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Ordinary pool |
| monk / gloves | Monk's Dawn Tempo Grips · `tempo_hands_of_the_dawn_monk` | legendary 13/28 | 6 attack, 420 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Ordinary pool |
| monk / gloves | Monk's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_monk` | legendary 13/28 | 3 attack, 30 hp, 12 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| monk / boots | Monk's Dawn Precision Stride · `precision_ghostwalk_monk` | legendary 13/22 | 6 attack, 1200 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Ordinary pool |
| monk / boots | Monk's Dawn Tempo Stride · `tempo_ghostwalk_monk` | legendary 13/22 | 0 attack, 360 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Ordinary pool |
| monk / boots | Monk's Dawn Bulwark Stride · `bulwark_ghostwalk_monk` | legendary 13/22 | 0 attack, 60 hp, 14 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Ordinary pool |
| monk / ring | Monk's Dawn Precision Band · `precision_oath_of_embers_monk` | legendary 13/30 | 17 attack, 1300 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Ordinary pool |
| monk / ring | Monk's Dawn Tempo Band · `tempo_oath_of_embers_monk` | legendary 13/30 | 8 attack, 180 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Ordinary pool |
| monk / ring | Monk's Dawn Bulwark Band · `bulwark_oath_of_embers_monk` | legendary 13/30 | 5 attack, 55 hp, 6 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Ordinary pool |
| mage / weapon | Mage's Briar Precision Staff · `precision_coalheart_staff` | rare 5 | 11 attack, 600 critBp | **Finish the Hunt** · Direct hits deal +20% damage to enemies at or below 25% HP. | Ordinary pool |
| mage / weapon | Mage's Briar Tempo Ember Wand · `tempo_coalheart_staff` | rare 5 | 8 attack, 60 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 10% attack speed for 3s. No cooldown. | Ordinary pool |
| mage / weapon | Mage's Briar Bulwark Staff · `bulwark_coalheart_staff` | rare 5 | 7 attack, 10 hp, 2 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 20% attack. 2s cooldown. | Ordinary pool |
| mage / head | Mage's Briar Precision Headpiece · `precision_seers_circlet_mage` | rare 5 | 5 attack, 700 critBp | **Find the Gap** · Direct hits ignore 20% of enemy armor. | Ordinary pool |
| mage / head | Mage's Briar Tempo Headpiece · `tempo_seers_circlet_mage` | rare 5 | 2 attack, 60 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 20% attack each. | Ordinary pool |
| mage / head | Mage's Briar Bulwark Headpiece · `bulwark_seers_circlet_mage` | rare 5 | 1 attack, 22 hp, 2 armor | **Shelter** · Start each fight with a ward of 5% max HP. Cap 10% max HP. | Ordinary pool |
| mage / chest | Mage's Briar Precision Vest · `precision_ironbark_mantle_mage` | rare 5 | 2 attack, 300 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| mage / chest | Mage's Briar Tempo Vest · `tempo_ironbark_mantle_mage` | rare 5 | 0 attack, 60 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 15% attack per second for 3s. Up to two stacks. | Ordinary pool |
| mage / chest | Mage's Briar Bulwark Vest · `bulwark_ironbark_mantle_mage` | rare 5 | 0 attack, 50 hp, 10 armor | **Deep Reserve** · Every seventh hit heals 6% max HP. 7s cooldown. | Ordinary pool |
| mage / gloves | Mage's Briar Precision Grips · `precision_flowing_wraps_mage` | rare 5 | 8 attack, 800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 30% attack. | Ordinary pool |
| mage / gloves | Mage's Briar Tempo Grips · `tempo_flowing_wraps_mage` | rare 5 | 5 attack, 180 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 20% attack. | Ordinary pool |
| mage / gloves | Mage's Briar Bulwark Grips · `bulwark_flowing_wraps_mage` | rare 5 | 4 attack, 10 hp, 6 armor | **Shield Pulse** · Start at 5% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| mage / boots | Mage's Briar Precision Stride · `precision_huntsmans_stride_mage` | rare 5 | 2 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 30% attack. | Ordinary pool |
| mage / boots | Mage's Briar Tempo Stride · `tempo_huntsmans_stride_mage` | rare 5 | 0 attack, 150 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 20% Attack. | Ordinary pool |
| mage / boots | Mage's Briar Bulwark Stride · `bulwark_huntsmans_stride_mage` | rare 5 | 0 attack, 20 hp, 2 armor | **Last Stand** · Direct hits deal +15% damage to enemies at or below 40% HP. | Ordinary pool |
| mage / ring | Mage's Briar Precision Band · `precision_ember_seal_mage` | rare 5 | 6 attack, 300 critBp | **Splinter** · Hits have a 20% chance to deal 20% attack per second for 4s. One stack. | Ordinary pool |
| mage / ring | Mage's Briar Tempo Band · `tempo_ember_seal_mage` | rare 5 | 3 attack, 60 attackRateMilli | **Wind Shell** · Every fourth attack adds 10% attack as ward, capped at 7% max HP. | Ordinary pool |
| mage / ring | Mage's Briar Bulwark Band · `bulwark_ember_seal_mage` | rare 5 | 2 attack, 10 hp, 2 armor | **Iron Rhythm** · Every seventh hit grants +12% attack speed for 4s. | Ordinary pool |
| mage / weapon | Mage's Storm Precision Ritual Knife · `precision_stormcaller` | epic 9 | 16 attack, 800 critBp | **Finish the Hunt** · Direct hits deal +25% damage to enemies at or below 25% HP. | Ordinary pool |
| mage / weapon | Mage's Storm Tempo Staff · `tempo_stormcaller` | epic 9 | 10 attack, 120 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 12% attack speed for 3s. No cooldown. | Ordinary pool |
| mage / weapon | Mage's Storm Bulwark Staff · `bulwark_stormcaller` | epic 9 | 8 attack, 20 hp, 4 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 25% attack. 2s cooldown. | Ordinary pool |
| mage / head | Mage's Storm Precision Headpiece · `precision_crown_of_thorns_mage` | epic 9 | 4 attack, 900 critBp | **Find the Gap** · Direct hits ignore 25% of enemy armor. | Ordinary pool |
| mage / head | Mage's Storm Tempo Headpiece · `tempo_crown_of_thorns_mage` | epic 9 | 0 attack, 120 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 25% attack each. | Ordinary pool |
| mage / head | Mage's Storm Bulwark Headpiece · `bulwark_crown_of_thorns_mage` | epic 9 | 0 attack, 50 hp, 10 armor | **Shelter** · Start each fight with a ward of 7% max HP. Cap 10% max HP. | Ordinary pool |
| mage / chest | Mage's Storm Precision Vest · `precision_cinderweave_mage` | epic 9 | 7 attack, 600 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 35% attack. 2s cooldown. | Ordinary pool |
| mage / chest | Mage's Storm Tempo Vest · `tempo_cinderweave_mage` | epic 9 | 1 attack, 120 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 20% attack per second for 3s. Up to two stacks. | Ordinary pool |
| mage / chest | Mage's Storm Bulwark Vest · `bulwark_cinderweave_mage` | epic 9 | 0 attack, 75 hp, 16 armor | **Deep Reserve** · Every seventh hit heals 8% max HP. 7s cooldown. | Ordinary pool |
| mage / gloves | Mage's Storm Precision Grips · `precision_venom_grips_mage` | epic 9 | 9 attack, 1400 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 35% attack. | Ordinary pool |
| mage / gloves | Mage's Storm Tempo Grips · `tempo_venom_grips_mage` | epic 9 | 3 attack, 300 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 25% attack. | Ordinary pool |
| mage / gloves | Mage's Storm Bulwark Grips · `bulwark_venom_grips_mage` | epic 9 | 1 attack, 20 hp, 10 armor | **Shield Pulse** · Start at 7% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| mage / boots | Mage's Storm Precision Stride · `precision_pilgrims_pace_mage` | epic 9 | 4 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 35% attack. | Ordinary pool |
| mage / boots | Mage's Storm Tempo Stride · `tempo_pilgrims_pace_mage` | epic 9 | 0 attack, 260 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 25% Attack. | Ordinary pool |
| mage / boots | Mage's Storm Bulwark Stride · `bulwark_pilgrims_pace_mage` | epic 9 | 0 attack, 40 hp, 8 armor | **Last Stand** · Direct hits deal +20% damage to enemies at or below 40% HP. | Ordinary pool |
| mage / ring | Mage's Storm Precision Band · `precision_moonlit_loop_mage` | epic 9 | 11 attack, 1200 critBp | **Splinter** · Hits have a 20% chance to deal 25% attack per second for 4s. One stack. | Ordinary pool |
| mage / ring | Mage's Storm Tempo Band · `tempo_moonlit_loop_mage` | epic 9 | 5 attack, 120 attackRateMilli | **Wind Shell** · Every fourth attack adds 12% attack as ward, capped at 7% max HP. | Ordinary pool |
| mage / ring | Mage's Storm Bulwark Band · `bulwark_moonlit_loop_mage` | epic 9 | 3 attack, 35 hp, 4 armor | **Iron Rhythm** · Every seventh hit grants +14% attack speed for 4s. | Ordinary pool |
| mage / weapon | Mage's Dawn Precision Staff · `precision_starfall_spire` | legendary 13 | 24 attack, 1300 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Ordinary pool |
| mage / weapon | Mage's Dawn Tempo Staff · `tempo_starfall_spire` | legendary 13 | 15 attack, 240 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Ordinary pool |
| mage / weapon | Mage's Dawn Bulwark Staff · `bulwark_starfall_spire` | legendary 13 | 12 attack, 30 hp, 6 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| mage / head | Mage's Dawn Precision Headpiece · `precision_cinder_crown_mage` | legendary 13/24 | 11 attack, 1400 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Ordinary pool |
| mage / head | Mage's Dawn Tempo Headpiece · `tempo_cinder_crown_mage` | legendary 13/24 | 2 attack, 180 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Ordinary pool |
| mage / head | Mage's Dawn Bulwark Headpiece · `bulwark_cinder_crown_mage` | legendary 13/24 | 0 attack, 70 hp, 6 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Ordinary pool |
| mage / chest | Mage's Dawn Precision Vest · `precision_last_light_vest_mage` | legendary 13/26 | 6 attack, 900 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Ordinary pool |
| mage / chest | Mage's Dawn Tempo Vest · `tempo_last_light_vest_mage` | legendary 13/26 | 0 attack, 180 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Ordinary pool |
| mage / chest | Mage's Dawn Bulwark Vest · `bulwark_last_light_vest_mage` | legendary 13/26 | 0 attack, 115 hp, 24 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Ordinary pool |
| mage / gloves | Mage's Dawn Precision Grips · `precision_hands_of_the_dawn_mage` | legendary 13/28 | 15 attack, 1500 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Ordinary pool |
| mage / gloves | Mage's Dawn Tempo Grips · `tempo_hands_of_the_dawn_mage` | legendary 13/28 | 6 attack, 420 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Ordinary pool |
| mage / gloves | Mage's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_mage` | legendary 13/28 | 3 attack, 30 hp, 12 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| mage / boots | Mage's Dawn Precision Stride · `precision_ghostwalk_mage` | legendary 13/22 | 6 attack, 1200 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Ordinary pool |
| mage / boots | Mage's Dawn Tempo Stride · `tempo_ghostwalk_mage` | legendary 13/22 | 0 attack, 360 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Ordinary pool |
| mage / boots | Mage's Dawn Bulwark Stride · `bulwark_ghostwalk_mage` | legendary 13/22 | 0 attack, 60 hp, 14 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Ordinary pool |
| mage / ring | Mage's Dawn Precision Band · `precision_oath_of_embers_mage` | legendary 13/30 | 17 attack, 1300 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Ordinary pool |
| mage / ring | Mage's Dawn Tempo Band · `tempo_oath_of_embers_mage` | legendary 13/30 | 8 attack, 180 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Ordinary pool |
| mage / ring | Mage's Dawn Bulwark Band · `bulwark_oath_of_embers_mage` | legendary 13/30 | 5 attack, 55 hp, 6 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Ordinary pool |
| warrior / weapon | Warrior's Briar Precision Sword · `precision_bloodletter` | rare 5 | 11 attack, 600 critBp | **Finish the Hunt** · Direct hits deal +20% damage to enemies at or below 25% HP. | Ordinary pool |
| warrior / weapon | Warrior's Briar Tempo Hand Axe · `tempo_bloodletter` | rare 5 | 8 attack, 60 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 10% attack speed for 3s. No cooldown. | Ordinary pool |
| warrior / weapon | Warrior's Briar Bulwark Flanged Mace · `bulwark_bloodletter` | rare 5 | 7 attack, 10 hp, 2 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 20% attack. 2s cooldown. | Ordinary pool |
| warrior / head | Warrior's Briar Precision Headpiece · `precision_seers_circlet_warrior` | rare 5 | 5 attack, 700 critBp | **Find the Gap** · Direct hits ignore 20% of enemy armor. | Ordinary pool |
| warrior / head | Warrior's Briar Tempo Headpiece · `tempo_seers_circlet_warrior` | rare 5 | 2 attack, 60 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 20% attack each. | Ordinary pool |
| warrior / head | Warrior's Briar Bulwark Headpiece · `bulwark_seers_circlet_warrior` | rare 5 | 1 attack, 22 hp, 2 armor | **Shelter** · Start each fight with a ward of 5% max HP. Cap 10% max HP. | Ordinary pool |
| warrior / chest | Warrior's Briar Precision Vest · `precision_ironbark_mantle_warrior` | rare 5 | 2 attack, 300 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| warrior / chest | Warrior's Briar Tempo Vest · `tempo_ironbark_mantle_warrior` | rare 5 | 0 attack, 60 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 15% attack per second for 3s. Up to two stacks. | Ordinary pool |
| warrior / chest | Warrior's Briar Bulwark Vest · `bulwark_ironbark_mantle_warrior` | rare 5 | 0 attack, 50 hp, 10 armor | **Deep Reserve** · Every seventh hit heals 6% max HP. 7s cooldown. | Ordinary pool |
| warrior / gloves | Warrior's Briar Precision Grips · `precision_flowing_wraps_warrior` | rare 5 | 8 attack, 800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 30% attack. | Ordinary pool |
| warrior / gloves | Warrior's Briar Tempo Grips · `tempo_flowing_wraps_warrior` | rare 5 | 5 attack, 180 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 20% attack. | Ordinary pool |
| warrior / gloves | Warrior's Briar Bulwark Grips · `bulwark_flowing_wraps_warrior` | rare 5 | 4 attack, 10 hp, 6 armor | **Shield Pulse** · Start at 5% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| warrior / boots | Warrior's Briar Precision Stride · `precision_huntsmans_stride_warrior` | rare 5 | 2 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 30% attack. | Ordinary pool |
| warrior / boots | Warrior's Briar Tempo Stride · `tempo_huntsmans_stride_warrior` | rare 5 | 0 attack, 150 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 20% Attack. | Ordinary pool |
| warrior / boots | Warrior's Briar Bulwark Stride · `bulwark_huntsmans_stride_warrior` | rare 5 | 0 attack, 20 hp, 2 armor | **Last Stand** · Direct hits deal +15% damage to enemies at or below 40% HP. | Ordinary pool |
| warrior / ring | Warrior's Briar Precision Band · `precision_ember_seal_warrior` | rare 5 | 6 attack, 300 critBp | **Splinter** · Hits have a 20% chance to deal 20% attack per second for 4s. One stack. | Ordinary pool |
| warrior / ring | Warrior's Briar Tempo Band · `tempo_ember_seal_warrior` | rare 5 | 3 attack, 60 attackRateMilli | **Wind Shell** · Every fourth attack adds 10% attack as ward, capped at 7% max HP. | Ordinary pool |
| warrior / ring | Warrior's Briar Bulwark Band · `bulwark_ember_seal_warrior` | rare 5 | 2 attack, 10 hp, 2 armor | **Iron Rhythm** · Every seventh hit grants +12% attack speed for 4s. | Ordinary pool |
| warrior / weapon | Warrior's Storm Precision Sword · `precision_iron_vow` | epic 9 | 16 attack, 800 critBp | **Finish the Hunt** · Direct hits deal +25% damage to enemies at or below 25% HP. | Ordinary pool |
| warrior / weapon | Warrior's Storm Tempo Sword · `tempo_iron_vow` | epic 9 | 10 attack, 120 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 12% attack speed for 3s. No cooldown. | Ordinary pool |
| warrior / weapon | Warrior's Storm Bulwark Great Axe · `bulwark_iron_vow` | epic 9 | 8 attack, 20 hp, 4 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 25% attack. 2s cooldown. | Ordinary pool |
| warrior / head | Warrior's Storm Precision Headpiece · `precision_crown_of_thorns_warrior` | epic 9 | 4 attack, 900 critBp | **Find the Gap** · Direct hits ignore 25% of enemy armor. | Ordinary pool |
| warrior / head | Warrior's Storm Tempo Headpiece · `tempo_crown_of_thorns_warrior` | epic 9 | 0 attack, 120 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 25% attack each. | Ordinary pool |
| warrior / head | Warrior's Storm Bulwark Headpiece · `bulwark_crown_of_thorns_warrior` | epic 9 | 0 attack, 50 hp, 10 armor | **Shelter** · Start each fight with a ward of 7% max HP. Cap 10% max HP. | Ordinary pool |
| warrior / chest | Warrior's Storm Precision Vest · `precision_cinderweave_warrior` | epic 9 | 7 attack, 600 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 35% attack. 2s cooldown. | Ordinary pool |
| warrior / chest | Warrior's Storm Tempo Vest · `tempo_cinderweave_warrior` | epic 9 | 1 attack, 120 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 20% attack per second for 3s. Up to two stacks. | Ordinary pool |
| warrior / chest | Warrior's Storm Bulwark Vest · `bulwark_cinderweave_warrior` | epic 9 | 0 attack, 75 hp, 16 armor | **Deep Reserve** · Every seventh hit heals 8% max HP. 7s cooldown. | Ordinary pool |
| warrior / gloves | Warrior's Storm Precision Grips · `precision_venom_grips_warrior` | epic 9 | 9 attack, 1400 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 35% attack. | Ordinary pool |
| warrior / gloves | Warrior's Storm Tempo Grips · `tempo_venom_grips_warrior` | epic 9 | 3 attack, 300 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 25% attack. | Ordinary pool |
| warrior / gloves | Warrior's Storm Bulwark Grips · `bulwark_venom_grips_warrior` | epic 9 | 1 attack, 20 hp, 10 armor | **Shield Pulse** · Start at 7% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| warrior / boots | Warrior's Storm Precision Stride · `precision_pilgrims_pace_warrior` | epic 9 | 4 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 35% attack. | Ordinary pool |
| warrior / boots | Warrior's Storm Tempo Stride · `tempo_pilgrims_pace_warrior` | epic 9 | 0 attack, 260 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 25% Attack. | Ordinary pool |
| warrior / boots | Warrior's Storm Bulwark Stride · `bulwark_pilgrims_pace_warrior` | epic 9 | 0 attack, 40 hp, 8 armor | **Last Stand** · Direct hits deal +20% damage to enemies at or below 40% HP. | Ordinary pool |
| warrior / ring | Warrior's Storm Precision Band · `precision_moonlit_loop_warrior` | epic 9 | 11 attack, 1200 critBp | **Splinter** · Hits have a 20% chance to deal 25% attack per second for 4s. One stack. | Ordinary pool |
| warrior / ring | Warrior's Storm Tempo Band · `tempo_moonlit_loop_warrior` | epic 9 | 5 attack, 120 attackRateMilli | **Wind Shell** · Every fourth attack adds 12% attack as ward, capped at 7% max HP. | Ordinary pool |
| warrior / ring | Warrior's Storm Bulwark Band · `bulwark_moonlit_loop_warrior` | epic 9 | 3 attack, 35 hp, 4 armor | **Iron Rhythm** · Every seventh hit grants +14% attack speed for 4s. | Ordinary pool |
| warrior / weapon | Warrior's Dawn Precision Greatsword · `precision_kingsfall` | legendary 13 | 24 attack, 1300 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Ordinary pool |
| warrior / weapon | Warrior's Dawn Tempo Sword · `tempo_kingsfall` | legendary 13 | 15 attack, 240 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Ordinary pool |
| warrior / weapon | Warrior's Dawn Bulwark Sword · `bulwark_kingsfall` | legendary 13 | 12 attack, 30 hp, 6 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| warrior / head | Warrior's Dawn Precision Headpiece · `precision_cinder_crown_warrior` | legendary 13/24 | 11 attack, 1400 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Ordinary pool |
| warrior / head | Warrior's Dawn Tempo Headpiece · `tempo_cinder_crown_warrior` | legendary 13/24 | 2 attack, 180 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Ordinary pool |
| warrior / head | Warrior's Dawn Bulwark Headpiece · `bulwark_cinder_crown_warrior` | legendary 13/24 | 0 attack, 70 hp, 6 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Ordinary pool |
| warrior / chest | Warrior's Dawn Precision Vest · `precision_last_light_vest_warrior` | legendary 13/26 | 6 attack, 900 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Ordinary pool |
| warrior / chest | Warrior's Dawn Tempo Vest · `tempo_last_light_vest_warrior` | legendary 13/26 | 0 attack, 180 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Ordinary pool |
| warrior / chest | Warrior's Dawn Bulwark Vest · `bulwark_last_light_vest_warrior` | legendary 13/26 | 0 attack, 115 hp, 24 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Ordinary pool |
| warrior / gloves | Warrior's Dawn Precision Grips · `precision_hands_of_the_dawn_warrior` | legendary 13/28 | 15 attack, 1500 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Ordinary pool |
| warrior / gloves | Warrior's Dawn Tempo Grips · `tempo_hands_of_the_dawn_warrior` | legendary 13/28 | 6 attack, 420 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Ordinary pool |
| warrior / gloves | Warrior's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_warrior` | legendary 13/28 | 3 attack, 30 hp, 12 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| warrior / boots | Warrior's Dawn Precision Stride · `precision_ghostwalk_warrior` | legendary 13/22 | 6 attack, 1200 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Ordinary pool |
| warrior / boots | Warrior's Dawn Tempo Stride · `tempo_ghostwalk_warrior` | legendary 13/22 | 0 attack, 360 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Ordinary pool |
| warrior / boots | Warrior's Dawn Bulwark Stride · `bulwark_ghostwalk_warrior` | legendary 13/22 | 0 attack, 60 hp, 14 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Ordinary pool |
| warrior / ring | Warrior's Dawn Precision Band · `precision_oath_of_embers_warrior` | legendary 13/30 | 17 attack, 1300 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Ordinary pool |
| warrior / ring | Warrior's Dawn Tempo Band · `tempo_oath_of_embers_warrior` | legendary 13/30 | 8 attack, 180 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Ordinary pool |
| warrior / ring | Warrior's Dawn Bulwark Band · `bulwark_oath_of_embers_warrior` | legendary 13/30 | 5 attack, 55 hp, 6 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Ordinary pool |
| ranger / weapon | Ranger's Briar Precision Hand Crossbow · `precision_viper_bow` | rare 5 | 11 attack, 600 critBp | **Finish the Hunt** · Direct hits deal +20% damage to enemies at or below 25% HP. | Ordinary pool |
| ranger / weapon | Ranger's Briar Tempo Bow · `tempo_viper_bow` | rare 5 | 8 attack, 60 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 10% attack speed for 3s. No cooldown. | Ordinary pool |
| ranger / weapon | Ranger's Briar Bulwark Bow · `bulwark_viper_bow` | rare 5 | 7 attack, 10 hp, 2 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 20% attack. 2s cooldown. | Ordinary pool |
| ranger / head | Ranger's Briar Precision Headpiece · `precision_seers_circlet_ranger` | rare 5 | 5 attack, 700 critBp | **Find the Gap** · Direct hits ignore 20% of enemy armor. | Ordinary pool |
| ranger / head | Ranger's Briar Tempo Headpiece · `tempo_seers_circlet_ranger` | rare 5 | 2 attack, 60 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 20% attack each. | Ordinary pool |
| ranger / head | Ranger's Briar Bulwark Headpiece · `bulwark_seers_circlet_ranger` | rare 5 | 1 attack, 22 hp, 2 armor | **Shelter** · Start each fight with a ward of 5% max HP. Cap 10% max HP. | Ordinary pool |
| ranger / chest | Ranger's Briar Precision Vest · `precision_ironbark_mantle_ranger` | rare 5 | 2 attack, 300 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| ranger / chest | Ranger's Briar Tempo Vest · `tempo_ironbark_mantle_ranger` | rare 5 | 0 attack, 60 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 15% attack per second for 3s. Up to two stacks. | Ordinary pool |
| ranger / chest | Ranger's Briar Bulwark Vest · `bulwark_ironbark_mantle_ranger` | rare 5 | 0 attack, 50 hp, 10 armor | **Deep Reserve** · Every seventh hit heals 6% max HP. 7s cooldown. | Ordinary pool |
| ranger / gloves | Ranger's Briar Precision Grips · `precision_flowing_wraps_ranger` | rare 5 | 8 attack, 800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 30% attack. | Ordinary pool |
| ranger / gloves | Ranger's Briar Tempo Grips · `tempo_flowing_wraps_ranger` | rare 5 | 5 attack, 180 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 20% attack. | Ordinary pool |
| ranger / gloves | Ranger's Briar Bulwark Grips · `bulwark_flowing_wraps_ranger` | rare 5 | 4 attack, 10 hp, 6 armor | **Shield Pulse** · Start at 5% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| ranger / boots | Ranger's Briar Precision Stride · `precision_huntsmans_stride_ranger` | rare 5 | 2 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 30% attack. | Ordinary pool |
| ranger / boots | Ranger's Briar Tempo Stride · `tempo_huntsmans_stride_ranger` | rare 5 | 0 attack, 150 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 20% Attack. | Ordinary pool |
| ranger / boots | Ranger's Briar Bulwark Stride · `bulwark_huntsmans_stride_ranger` | rare 5 | 0 attack, 20 hp, 2 armor | **Last Stand** · Direct hits deal +15% damage to enemies at or below 40% HP. | Ordinary pool |
| ranger / ring | Ranger's Briar Precision Band · `precision_ember_seal_ranger` | rare 5 | 6 attack, 300 critBp | **Splinter** · Hits have a 20% chance to deal 20% attack per second for 4s. One stack. | Ordinary pool |
| ranger / ring | Ranger's Briar Tempo Band · `tempo_ember_seal_ranger` | rare 5 | 3 attack, 60 attackRateMilli | **Wind Shell** · Every fourth attack adds 10% attack as ward, capped at 7% max HP. | Ordinary pool |
| ranger / ring | Ranger's Briar Bulwark Band · `bulwark_ember_seal_ranger` | rare 5 | 2 attack, 10 hp, 2 armor | **Iron Rhythm** · Every seventh hit grants +12% attack speed for 4s. | Ordinary pool |
| ranger / weapon | Ranger's Storm Precision Bow · `precision_gale_bow` | epic 9 | 16 attack, 800 critBp | **Finish the Hunt** · Direct hits deal +25% damage to enemies at or below 25% HP. | Ordinary pool |
| ranger / weapon | Ranger's Storm Tempo Bow · `tempo_gale_bow` | epic 9 | 10 attack, 120 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 12% attack speed for 3s. No cooldown. | Ordinary pool |
| ranger / weapon | Ranger's Storm Bulwark Bow · `bulwark_gale_bow` | epic 9 | 8 attack, 20 hp, 4 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 25% attack. 2s cooldown. | Ordinary pool |
| ranger / head | Ranger's Storm Precision Headpiece · `precision_crown_of_thorns_ranger` | epic 9 | 4 attack, 900 critBp | **Find the Gap** · Direct hits ignore 25% of enemy armor. | Ordinary pool |
| ranger / head | Ranger's Storm Tempo Headpiece · `tempo_crown_of_thorns_ranger` | epic 9 | 0 attack, 120 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 25% attack each. | Ordinary pool |
| ranger / head | Ranger's Storm Bulwark Headpiece · `bulwark_crown_of_thorns_ranger` | epic 9 | 0 attack, 50 hp, 10 armor | **Shelter** · Start each fight with a ward of 7% max HP. Cap 10% max HP. | Ordinary pool |
| ranger / chest | Ranger's Storm Precision Vest · `precision_cinderweave_ranger` | epic 9 | 7 attack, 600 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 35% attack. 2s cooldown. | Ordinary pool |
| ranger / chest | Ranger's Storm Tempo Vest · `tempo_cinderweave_ranger` | epic 9 | 1 attack, 120 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 20% attack per second for 3s. Up to two stacks. | Ordinary pool |
| ranger / chest | Ranger's Storm Bulwark Vest · `bulwark_cinderweave_ranger` | epic 9 | 0 attack, 75 hp, 16 armor | **Deep Reserve** · Every seventh hit heals 8% max HP. 7s cooldown. | Ordinary pool |
| ranger / gloves | Ranger's Storm Precision Grips · `precision_venom_grips_ranger` | epic 9 | 9 attack, 1400 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 35% attack. | Ordinary pool |
| ranger / gloves | Ranger's Storm Tempo Grips · `tempo_venom_grips_ranger` | epic 9 | 3 attack, 300 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 25% attack. | Ordinary pool |
| ranger / gloves | Ranger's Storm Bulwark Grips · `bulwark_venom_grips_ranger` | epic 9 | 1 attack, 20 hp, 10 armor | **Shield Pulse** · Start at 7% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| ranger / boots | Ranger's Storm Precision Stride · `precision_pilgrims_pace_ranger` | epic 9 | 4 attack, 600 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 35% attack. | Ordinary pool |
| ranger / boots | Ranger's Storm Tempo Stride · `tempo_pilgrims_pace_ranger` | epic 9 | 0 attack, 260 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 25% Attack. | Ordinary pool |
| ranger / boots | Ranger's Storm Bulwark Stride · `bulwark_pilgrims_pace_ranger` | epic 9 | 0 attack, 40 hp, 8 armor | **Last Stand** · Direct hits deal +20% damage to enemies at or below 40% HP. | Ordinary pool |
| ranger / ring | Ranger's Storm Precision Band · `precision_moonlit_loop_ranger` | epic 9 | 11 attack, 1200 critBp | **Splinter** · Hits have a 20% chance to deal 25% attack per second for 4s. One stack. | Ordinary pool |
| ranger / ring | Ranger's Storm Tempo Band · `tempo_moonlit_loop_ranger` | epic 9 | 5 attack, 120 attackRateMilli | **Wind Shell** · Every fourth attack adds 12% attack as ward, capped at 7% max HP. | Ordinary pool |
| ranger / ring | Ranger's Storm Bulwark Band · `bulwark_moonlit_loop_ranger` | epic 9 | 3 attack, 35 hp, 4 armor | **Iron Rhythm** · Every seventh hit grants +14% attack speed for 4s. | Ordinary pool |
| ranger / weapon | Ranger's Dawn Precision Bow · `precision_venomstring` | legendary 13 | 24 attack, 1300 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Ordinary pool |
| ranger / weapon | Ranger's Dawn Tempo Bow · `tempo_venomstring` | legendary 13 | 15 attack, 240 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Ordinary pool |
| ranger / weapon | Ranger's Dawn Bulwark Bow · `bulwark_venomstring` | legendary 13 | 12 attack, 30 hp, 6 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Ordinary pool |
| ranger / head | Ranger's Dawn Precision Headpiece · `precision_cinder_crown_ranger` | legendary 13/24 | 11 attack, 1400 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Ordinary pool |
| ranger / head | Ranger's Dawn Tempo Headpiece · `tempo_cinder_crown_ranger` | legendary 13/24 | 2 attack, 180 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Ordinary pool |
| ranger / head | Ranger's Dawn Bulwark Headpiece · `bulwark_cinder_crown_ranger` | legendary 13/24 | 0 attack, 70 hp, 6 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Ordinary pool |
| ranger / chest | Ranger's Dawn Precision Vest · `precision_last_light_vest_ranger` | legendary 13/26 | 6 attack, 900 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Ordinary pool |
| ranger / chest | Ranger's Dawn Tempo Vest · `tempo_last_light_vest_ranger` | legendary 13/26 | 0 attack, 180 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Ordinary pool |
| ranger / chest | Ranger's Dawn Bulwark Vest · `bulwark_last_light_vest_ranger` | legendary 13/26 | 0 attack, 115 hp, 24 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Ordinary pool |
| ranger / gloves | Ranger's Dawn Precision Grips · `precision_hands_of_the_dawn_ranger` | legendary 13/28 | 15 attack, 1500 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Ordinary pool |
| ranger / gloves | Ranger's Dawn Tempo Grips · `tempo_hands_of_the_dawn_ranger` | legendary 13/28 | 6 attack, 420 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Ordinary pool |
| ranger / gloves | Ranger's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_ranger` | legendary 13/28 | 3 attack, 30 hp, 12 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Ordinary pool |
| ranger / boots | Ranger's Dawn Precision Stride · `precision_ghostwalk_ranger` | legendary 13/22 | 6 attack, 1200 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Ordinary pool |
| ranger / boots | Ranger's Dawn Tempo Stride · `tempo_ghostwalk_ranger` | legendary 13/22 | 0 attack, 360 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Ordinary pool |
| ranger / boots | Ranger's Dawn Bulwark Stride · `bulwark_ghostwalk_ranger` | legendary 13/22 | 0 attack, 60 hp, 14 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Ordinary pool |
| ranger / ring | Ranger's Dawn Precision Band · `precision_oath_of_embers_ranger` | legendary 13/30 | 17 attack, 1300 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Ordinary pool |
| ranger / ring | Ranger's Dawn Tempo Band · `tempo_oath_of_embers_ranger` | legendary 13/30 | 8 attack, 180 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Ordinary pool |
| ranger / ring | Ranger's Dawn Bulwark Band · `bulwark_oath_of_embers_ranger` | legendary 13/30 | 5 attack, 55 hp, 6 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Ordinary pool |
| monk / weapon | Mythic Monk's Dawn Precision Wraps · `precision_stillwater_fists_mythic` | mythic 13 | 29 attack, 1560 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Promote precision_stillwater_fists |
| monk / weapon | Mythic Monk's Dawn Tempo Wraps · `tempo_stillwater_fists_mythic` | mythic 13 | 18 attack, 288 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Promote tempo_stillwater_fists |
| monk / weapon | Mythic Monk's Dawn Bulwark Wraps · `bulwark_stillwater_fists_mythic` | mythic 13 | 15 attack, 36 hp, 8 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Promote bulwark_stillwater_fists |
| monk / head | Mythic Monk's Dawn Precision Headpiece · `precision_cinder_crown_monk_mythic` | mythic 13/24 | 14 attack, 1680 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Promote precision_cinder_crown_monk |
| monk / head | Mythic Monk's Dawn Tempo Headpiece · `tempo_cinder_crown_monk_mythic` | mythic 13/24 | 3 attack, 216 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Promote tempo_cinder_crown_monk |
| monk / head | Mythic Monk's Dawn Bulwark Headpiece · `bulwark_cinder_crown_monk_mythic` | mythic 13/24 | 0 attack, 84 hp, 8 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Promote bulwark_cinder_crown_monk |
| monk / chest | Mythic Monk's Dawn Precision Vest · `precision_last_light_vest_monk_mythic` | mythic 13/26 | 8 attack, 1080 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Promote precision_last_light_vest_monk |
| monk / chest | Mythic Monk's Dawn Tempo Vest · `tempo_last_light_vest_monk_mythic` | mythic 13/26 | 0 attack, 216 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Promote tempo_last_light_vest_monk |
| monk / chest | Mythic Monk's Dawn Bulwark Vest · `bulwark_last_light_vest_monk_mythic` | mythic 13/26 | 0 attack, 138 hp, 29 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Promote bulwark_last_light_vest_monk |
| monk / gloves | Mythic Monk's Dawn Precision Grips · `precision_hands_of_the_dawn_monk_mythic` | mythic 13/28 | 18 attack, 1800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Promote precision_hands_of_the_dawn_monk |
| monk / gloves | Mythic Monk's Dawn Tempo Grips · `tempo_hands_of_the_dawn_monk_mythic` | mythic 13/28 | 8 attack, 504 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Promote tempo_hands_of_the_dawn_monk |
| monk / gloves | Mythic Monk's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_monk_mythic` | mythic 13/28 | 4 attack, 36 hp, 15 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Promote bulwark_hands_of_the_dawn_monk |
| monk / boots | Mythic Monk's Dawn Precision Stride · `precision_ghostwalk_monk_mythic` | mythic 13/22 | 8 attack, 1440 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Promote precision_ghostwalk_monk |
| monk / boots | Mythic Monk's Dawn Tempo Stride · `tempo_ghostwalk_monk_mythic` | mythic 13/22 | 0 attack, 432 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Promote tempo_ghostwalk_monk |
| monk / boots | Mythic Monk's Dawn Bulwark Stride · `bulwark_ghostwalk_monk_mythic` | mythic 13/22 | 0 attack, 72 hp, 17 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Promote bulwark_ghostwalk_monk |
| monk / ring | Mythic Monk's Dawn Precision Band · `precision_oath_of_embers_monk_mythic` | mythic 13/30 | 21 attack, 1560 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Promote precision_oath_of_embers_monk |
| monk / ring | Mythic Monk's Dawn Tempo Band · `tempo_oath_of_embers_monk_mythic` | mythic 13/30 | 10 attack, 216 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Promote tempo_oath_of_embers_monk |
| monk / ring | Mythic Monk's Dawn Bulwark Band · `bulwark_oath_of_embers_monk_mythic` | mythic 13/30 | 6 attack, 66 hp, 8 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Promote bulwark_oath_of_embers_monk |
| mage / weapon | Mythic Mage's Dawn Precision Staff · `precision_starfall_spire_mythic` | mythic 13 | 29 attack, 1560 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Promote precision_starfall_spire |
| mage / weapon | Mythic Mage's Dawn Tempo Staff · `tempo_starfall_spire_mythic` | mythic 13 | 18 attack, 288 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Promote tempo_starfall_spire |
| mage / weapon | Mythic Mage's Dawn Bulwark Staff · `bulwark_starfall_spire_mythic` | mythic 13 | 15 attack, 36 hp, 8 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Promote bulwark_starfall_spire |
| mage / head | Mythic Mage's Dawn Precision Headpiece · `precision_cinder_crown_mage_mythic` | mythic 13/24 | 14 attack, 1680 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Promote precision_cinder_crown_mage |
| mage / head | Mythic Mage's Dawn Tempo Headpiece · `tempo_cinder_crown_mage_mythic` | mythic 13/24 | 3 attack, 216 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Promote tempo_cinder_crown_mage |
| mage / head | Mythic Mage's Dawn Bulwark Headpiece · `bulwark_cinder_crown_mage_mythic` | mythic 13/24 | 0 attack, 84 hp, 8 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Promote bulwark_cinder_crown_mage |
| mage / chest | Mythic Mage's Dawn Precision Vest · `precision_last_light_vest_mage_mythic` | mythic 13/26 | 8 attack, 1080 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Promote precision_last_light_vest_mage |
| mage / chest | Mythic Mage's Dawn Tempo Vest · `tempo_last_light_vest_mage_mythic` | mythic 13/26 | 0 attack, 216 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Promote tempo_last_light_vest_mage |
| mage / chest | Mythic Mage's Dawn Bulwark Vest · `bulwark_last_light_vest_mage_mythic` | mythic 13/26 | 0 attack, 138 hp, 29 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Promote bulwark_last_light_vest_mage |
| mage / gloves | Mythic Mage's Dawn Precision Grips · `precision_hands_of_the_dawn_mage_mythic` | mythic 13/28 | 18 attack, 1800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Promote precision_hands_of_the_dawn_mage |
| mage / gloves | Mythic Mage's Dawn Tempo Grips · `tempo_hands_of_the_dawn_mage_mythic` | mythic 13/28 | 8 attack, 504 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Promote tempo_hands_of_the_dawn_mage |
| mage / gloves | Mythic Mage's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_mage_mythic` | mythic 13/28 | 4 attack, 36 hp, 15 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Promote bulwark_hands_of_the_dawn_mage |
| mage / boots | Mythic Mage's Dawn Precision Stride · `precision_ghostwalk_mage_mythic` | mythic 13/22 | 8 attack, 1440 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Promote precision_ghostwalk_mage |
| mage / boots | Mythic Mage's Dawn Tempo Stride · `tempo_ghostwalk_mage_mythic` | mythic 13/22 | 0 attack, 432 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Promote tempo_ghostwalk_mage |
| mage / boots | Mythic Mage's Dawn Bulwark Stride · `bulwark_ghostwalk_mage_mythic` | mythic 13/22 | 0 attack, 72 hp, 17 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Promote bulwark_ghostwalk_mage |
| mage / ring | Mythic Mage's Dawn Precision Band · `precision_oath_of_embers_mage_mythic` | mythic 13/30 | 21 attack, 1560 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Promote precision_oath_of_embers_mage |
| mage / ring | Mythic Mage's Dawn Tempo Band · `tempo_oath_of_embers_mage_mythic` | mythic 13/30 | 10 attack, 216 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Promote tempo_oath_of_embers_mage |
| mage / ring | Mythic Mage's Dawn Bulwark Band · `bulwark_oath_of_embers_mage_mythic` | mythic 13/30 | 6 attack, 66 hp, 8 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Promote bulwark_oath_of_embers_mage |
| warrior / weapon | Mythic Warrior's Dawn Precision Greatsword · `precision_kingsfall_mythic` | mythic 13 | 29 attack, 1560 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Promote precision_kingsfall |
| warrior / weapon | Mythic Warrior's Dawn Tempo Sword · `tempo_kingsfall_mythic` | mythic 13 | 18 attack, 288 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Promote tempo_kingsfall |
| warrior / weapon | Mythic Warrior's Dawn Bulwark Sword · `bulwark_kingsfall_mythic` | mythic 13 | 15 attack, 36 hp, 8 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Promote bulwark_kingsfall |
| warrior / head | Mythic Warrior's Dawn Precision Headpiece · `precision_cinder_crown_warrior_mythic` | mythic 13/24 | 14 attack, 1680 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Promote precision_cinder_crown_warrior |
| warrior / head | Mythic Warrior's Dawn Tempo Headpiece · `tempo_cinder_crown_warrior_mythic` | mythic 13/24 | 3 attack, 216 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Promote tempo_cinder_crown_warrior |
| warrior / head | Mythic Warrior's Dawn Bulwark Headpiece · `bulwark_cinder_crown_warrior_mythic` | mythic 13/24 | 0 attack, 84 hp, 8 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Promote bulwark_cinder_crown_warrior |
| warrior / chest | Mythic Warrior's Dawn Precision Vest · `precision_last_light_vest_warrior_mythic` | mythic 13/26 | 8 attack, 1080 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Promote precision_last_light_vest_warrior |
| warrior / chest | Mythic Warrior's Dawn Tempo Vest · `tempo_last_light_vest_warrior_mythic` | mythic 13/26 | 0 attack, 216 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Promote tempo_last_light_vest_warrior |
| warrior / chest | Mythic Warrior's Dawn Bulwark Vest · `bulwark_last_light_vest_warrior_mythic` | mythic 13/26 | 0 attack, 138 hp, 29 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Promote bulwark_last_light_vest_warrior |
| warrior / gloves | Mythic Warrior's Dawn Precision Grips · `precision_hands_of_the_dawn_warrior_mythic` | mythic 13/28 | 18 attack, 1800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Promote precision_hands_of_the_dawn_warrior |
| warrior / gloves | Mythic Warrior's Dawn Tempo Grips · `tempo_hands_of_the_dawn_warrior_mythic` | mythic 13/28 | 8 attack, 504 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Promote tempo_hands_of_the_dawn_warrior |
| warrior / gloves | Mythic Warrior's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_warrior_mythic` | mythic 13/28 | 4 attack, 36 hp, 15 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Promote bulwark_hands_of_the_dawn_warrior |
| warrior / boots | Mythic Warrior's Dawn Precision Stride · `precision_ghostwalk_warrior_mythic` | mythic 13/22 | 8 attack, 1440 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Promote precision_ghostwalk_warrior |
| warrior / boots | Mythic Warrior's Dawn Tempo Stride · `tempo_ghostwalk_warrior_mythic` | mythic 13/22 | 0 attack, 432 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Promote tempo_ghostwalk_warrior |
| warrior / boots | Mythic Warrior's Dawn Bulwark Stride · `bulwark_ghostwalk_warrior_mythic` | mythic 13/22 | 0 attack, 72 hp, 17 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Promote bulwark_ghostwalk_warrior |
| warrior / ring | Mythic Warrior's Dawn Precision Band · `precision_oath_of_embers_warrior_mythic` | mythic 13/30 | 21 attack, 1560 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Promote precision_oath_of_embers_warrior |
| warrior / ring | Mythic Warrior's Dawn Tempo Band · `tempo_oath_of_embers_warrior_mythic` | mythic 13/30 | 10 attack, 216 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Promote tempo_oath_of_embers_warrior |
| warrior / ring | Mythic Warrior's Dawn Bulwark Band · `bulwark_oath_of_embers_warrior_mythic` | mythic 13/30 | 6 attack, 66 hp, 8 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Promote bulwark_oath_of_embers_warrior |
| ranger / weapon | Mythic Ranger's Dawn Precision Bow · `precision_venomstring_mythic` | mythic 13 | 29 attack, 1560 critBp | **Finish the Hunt** · Direct hits deal +30% damage to enemies at or below 25% HP. | Promote precision_venomstring |
| ranger / weapon | Mythic Ranger's Dawn Tempo Bow · `tempo_venomstring_mythic` | mythic 13 | 18 attack, 288 attackRateMilli | **Quickening** · Defeating an enemy with a basic hit gives 14% attack speed for 3s. No cooldown. | Promote tempo_venomstring |
| ranger / weapon | Mythic Ranger's Dawn Bulwark Bow · `bulwark_venomstring_mythic` | mythic 13 | 15 attack, 36 hp, 8 armor | **Stand Firm** · When a hit damages health, 35% chance to retaliate for 30% attack. 2s cooldown. | Promote bulwark_venomstring |
| ranger / head | Mythic Ranger's Dawn Precision Headpiece · `precision_cinder_crown_ranger_mythic` | mythic 13/24 | 14 attack, 1680 critBp | **Find the Gap** · Direct hits ignore 30% of enemy armor. | Promote precision_cinder_crown_ranger |
| ranger / head | Mythic Ranger's Dawn Tempo Headpiece · `tempo_cinder_crown_ranger_mythic` | mythic 13/24 | 3 attack, 216 attackRateMilli | **Afterimage** · Every fifth attack also hits up to two other enemies for 30% attack each. | Promote tempo_cinder_crown_ranger |
| ranger / head | Mythic Ranger's Dawn Bulwark Headpiece · `bulwark_cinder_crown_ranger_mythic` | mythic 13/24 | 0 attack, 84 hp, 8 armor | **Shelter** · Start each fight with a ward of 9% max HP. Cap 10% max HP. | Promote bulwark_cinder_crown_ranger |
| ranger / chest | Mythic Ranger's Dawn Precision Vest · `precision_last_light_vest_ranger_mythic` | mythic 13/26 | 8 attack, 1080 critBp | **Vengeful Focus** · When a hit damages health, 25% chance to retaliate for 40% attack. 2s cooldown. | Promote precision_last_light_vest_ranger |
| ranger / chest | Mythic Ranger's Dawn Tempo Vest · `tempo_last_light_vest_ranger_mythic` | mythic 13/26 | 0 attack, 216 attackRateMilli | **Momentum Burn** · Hits have a 25% chance to deal 25% attack per second for 3s. Up to two stacks. | Promote tempo_last_light_vest_ranger |
| ranger / chest | Mythic Ranger's Dawn Bulwark Vest · `bulwark_last_light_vest_ranger_mythic` | mythic 13/26 | 0 attack, 138 hp, 29 armor | **Deep Reserve** · Every seventh hit heals 10% max HP. 7s cooldown. | Promote bulwark_last_light_vest_ranger |
| ranger / gloves | Mythic Ranger's Dawn Precision Grips · `precision_hands_of_the_dawn_ranger_mythic` | mythic 13/28 | 18 attack, 1800 critBp | **Severing Strike** · Every fourth hit deals an extra strike for 40% attack. | Promote precision_hands_of_the_dawn_ranger |
| ranger / gloves | Mythic Ranger's Dawn Tempo Grips · `tempo_hands_of_the_dawn_ranger_mythic` | mythic 13/28 | 8 attack, 504 attackRateMilli | **Reverberation** · 20% chance on hit to echo for 30% attack. | Promote tempo_hands_of_the_dawn_ranger |
| ranger / gloves | Mythic Ranger's Dawn Bulwark Grips · `bulwark_hands_of_the_dawn_ranger_mythic` | mythic 13/28 | 4 attack, 36 hp, 15 armor | **Shield Pulse** · Start at 9% max HP as ward. Every sixth attack adds 10% attack as ward. Cap 12% max HP. | Promote bulwark_hands_of_the_dawn_ranger |
| ranger / boots | Mythic Ranger's Dawn Precision Stride · `precision_ghostwalk_ranger_mythic` | mythic 13/22 | 8 attack, 1440 critBp | **Crosscut** · 15% chance on hit to strike a second enemy for 40% attack. | Promote precision_ghostwalk_ranger |
| ranger / boots | Mythic Ranger's Dawn Tempo Stride · `tempo_ghostwalk_ranger_mythic` | mythic 13/22 | 0 attack, 432 attackRateMilli | **Rolling Shock** · Every fifth attack strikes up to two other enemies for 30% Attack. | Promote tempo_ghostwalk_ranger |
| ranger / boots | Mythic Ranger's Dawn Bulwark Stride · `bulwark_ghostwalk_ranger_mythic` | mythic 13/22 | 0 attack, 72 hp, 17 armor | **Last Stand** · Direct hits deal +25% damage to enemies at or below 40% HP. | Promote bulwark_ghostwalk_ranger |
| ranger / ring | Mythic Ranger's Dawn Precision Band · `precision_oath_of_embers_ranger_mythic` | mythic 13/30 | 21 attack, 1560 critBp | **Splinter** · Hits have a 20% chance to deal 30% attack per second for 4s. One stack. | Promote precision_oath_of_embers_ranger |
| ranger / ring | Mythic Ranger's Dawn Tempo Band · `tempo_oath_of_embers_ranger_mythic` | mythic 13/30 | 10 attack, 216 attackRateMilli | **Wind Shell** · Every fourth attack adds 14% attack as ward, capped at 7% max HP. | Promote tempo_oath_of_embers_ranger |
| ranger / ring | Mythic Ranger's Dawn Bulwark Band · `bulwark_oath_of_embers_ranger_mythic` | mythic 13/30 | 6 attack, 66 hp, 8 armor | **Iron Rhythm** · Every seventh hit grants +16% attack speed for 4s. | Promote bulwark_oath_of_embers_ranger |
| monk / weapon | Stillbell Wraps · `stillbell_wraps` | rare 5 | 8 attack, 220 critBp | **Restoring Palm** · A critical basic hit heals for 42% of Attack. Four-second cooldown. | Ordinary pool |
| monk / head | Stillbell Circlet · `stillbell_circlet` | rare 5 | 18 hp, 240 critBp | **Clear Mind** · While you have ward, every third basic hit adds a physical strike for 38% of Attack. | Ordinary pool |
| monk / chest | Stillbell Mantle · `stillbell_mantle` | epic 9 | 34 hp, 4 armor | **Quiet Reserve** · Store half of excess healing as ward, up to 6% of maximum health. | Ordinary pool |
| monk / gloves | Stillbell Cuffs · `stillbell_cuffs` | rare 5 | 2 attack, 55 attackRateMilli | **Deep Breath** · At or below half health, every third basic hit heals for 55% of Attack. Five-second cooldown. | Ordinary pool |
| monk / boots | Stillbell Treads · `stillbell_treads` | rare 5 | 15 hp, 50 attackRateMilli | **Light Foot** · Start with 2% of maximum health as ward. Every fifth attack restores ward equal to 18% of Attack if the ward is empty. Cap 6% of maximum health. | Ordinary pool |
| monk / ring | Stillbell Band · `stillbell_band` | epic 9 | 3 attack, 320 critBp | **Quick Breath** · Every sixth basic hit grants 18% attack speed for two seconds. | Ordinary pool |
| warrior / weapon | Anvilwatch Blade · `anvilwatch_blade` | epic 9 | 10 attack, 3 armor | **Anvil Blow** · Every third basic hit strikes for 28% of Attack plus 45% of Armor as physical damage. The armor contribution is capped at 25% of Attack. | Ordinary pool |
| warrior / head | Anvilwatch Helm · `anvilwatch_helm` | rare 5 | 22 hp, 4 armor | **Barbed Rim** · Basic strikes that damage your health have a 30% chance to draw a physical counter for 35% of Attack. The counter applies class damage over time. Three-second cooldown. | Ordinary pool |
| warrior / chest | Anvilwatch Cuirass · `anvilwatch_cuirass` | epic 9 | 32 hp, 6 armor | **Brace** · Reduce one incoming basic strike by 24% before ward. Ready at the start of combat and every six seconds after use. | Ordinary pool |
| warrior / gloves | Anvilwatch Gauntlets · `anvilwatch_gauntlets` | rare 5 | 3 attack, 2 armor | **Hammer Lock** · Every fourth basic hit delays the target's next basic attack by 0.35 seconds. Four-second cooldown. | Ordinary pool |
| warrior / boots | Anvilwatch Greaves · `anvilwatch_greaves` | rare 5 | 3 armor, 16 hp | **Hold Ground** · A basic strike that wounds you at or below 60% health grants 16% attack speed for three seconds. Six-second cooldown. | Ordinary pool |
| warrior / ring | Anvilwatch Signet · `anvilwatch_signet` | epic 9 | 3 armor, 3 attack | **Blood Price** · Every fifth basic hit consumes one of your damage-over-time stacks on its target to heal for 50% of Attack. Four-second cooldown. | Ordinary pool |
| mage / weapon | Glassfire Staff · `glassfire_staff` | epic 9 | 11 attack, 220 critBp | **Prism Bolt** · While you have ward, every second basic hit adds a magic bolt for 32% of Attack. | Ordinary pool |
| mage / head | Glassfire Diadem · `glassfire_diadem` | rare 5 | 2 attack, 260 critBp | **Glass Scorch** · A critical basic hit scorches its target for 16% of Attack each second for five seconds. One stack. Three-second cooldown. | Ordinary pool |
| mage / chest | Glassfire Robe · `glassfire_robe` | epic 9 | 28 hp, 4 armor | **Silver Lining** · Start with 5% of maximum health as ward. Every sixth attack adds 16% of Attack as ward. Cap 10% of maximum health. | Ordinary pool |
| mage / gloves | Glassfire Gloves · `glassfire_gloves` | rare 5 | 3 attack, 170 critBp | **Heat Fracture** · Every fourth basic hit adds a magic strike for 48% of Attack against a target taking damage over time. | Ordinary pool |
| mage / boots | Glassfire Boots · `glassfire_boots` | rare 5 | 14 hp, 55 attackRateMilli | **Molten Step** · Every fifth basic hit delays the target's next basic attack by half a second. Five-second cooldown. | Ordinary pool |
| mage / ring | Glassfire Loop · `glassfire_loop` | epic 9 | 4 attack, 12 hp | **Scattered Sparks** · Every fourth attack strikes a second enemy for 35% of Attack as magic damage and applies class damage over time. | Ordinary pool |
| ranger / weapon | Thornrunner Bow · `thornrunner_bow` | rare 5 | 8 attack, 50 attackRateMilli | **Briar Fork** · Every third attack strikes a second enemy for 24% of Attack as physical damage and applies class damage over time. | Ordinary pool |
| ranger / head | Thornrunner Hood · `thornrunner_hood` | rare 5 | 220 critBp, 16 hp | **First Barb** · The first basic hit on each new target adds a physical strike for 48% of Attack if the target survives. | Ordinary pool |
| ranger / chest | Thornrunner Cloak · `thornrunner_cloak` | rare 5 | 25 hp, 4 armor | **Green Shelter** · Every sixth basic hit heals for 15% of Attack per living enemy, up to three enemies. Six-second cooldown. | Ordinary pool |
| ranger / gloves | Thornrunner Grips · `thornrunner_grips` | epic 9 | 4 attack, 210 critBp | **Briar Sap** · Critical basic hits inflict sap for 12% of Attack per second for four seconds. Up to two stacks. | Ordinary pool |
| ranger / boots | Thornrunner Treads · `thornrunner_treads` | rare 5 | 60 attackRateMilli, 12 hp | **Follow Through** · Changing targets after your first basic attack grants 20% attack speed for two seconds. | Ordinary pool |
| ranger / ring | Thornrunner Band · `thornrunner_band` | epic 9 | 3 attack, 280 critBp | **Twist the Thorn** · Every third basic hit adds a physical strike for 40% of Attack against a target taking damage over time. | Ordinary pool |

### Vault · 8

| Class / slot | Piece and ID | Rarity / level | Stats | Trait | Source |
|---|---|---|---|---|---|
| monk / ring | Briarheart Seal · `vault_monk_ring` | rare 1 | 4 attack | **Stored Thorn** · Every fourth basic hit spends up to 2% max HP in ward to strike the surviving target for the amount spent, capped at 35% Attack. | Briar Vault |
| monk / boots | Wayfarer’s Treads · `vault_monk_boots` | rare 1 | 10 hp, 90 attackRateMilli, 300 critBp | **Second Wind** · Changing basic targets after a defeat restores 2% max HP and grants 10% haste for 2s. 5s cooldown. No opening trigger. | Briar Vault |
| mage / ring | Briarheart Seal · `vault_mage_ring` | rare 1 | 4 attack | **Stored Thorn** · Every fourth basic hit spends up to 2% max HP in ward to strike the surviving target for the amount spent, capped at 35% Attack. | Briar Vault |
| mage / boots | Wayfarer’s Treads · `vault_mage_boots` | rare 1 | 10 hp, 90 attackRateMilli, 300 critBp | **Second Wind** · Changing basic targets after a defeat restores 2% max HP and grants 10% haste for 2s. 5s cooldown. No opening trigger. | Briar Vault |
| ranger / ring | Briarheart Seal · `vault_ranger_ring` | rare 1 | 4 attack | **Stored Thorn** · Every fourth basic hit spends up to 2% max HP in ward to strike the surviving target for the amount spent, capped at 35% Attack. | Briar Vault |
| ranger / boots | Wayfarer’s Treads · `vault_ranger_boots` | rare 1 | 10 hp, 90 attackRateMilli, 300 critBp | **Second Wind** · Changing basic targets after a defeat restores 2% max HP and grants 10% haste for 2s. 5s cooldown. No opening trigger. | Briar Vault |
| warrior / ring | Briarheart Seal · `vault_warrior_ring` | rare 1 | 4 attack | **Stored Thorn** · Every fourth basic hit spends up to 2% max HP in ward to strike the surviving target for the amount spent, capped at 35% Attack. | Briar Vault |
| warrior / boots | Wayfarer’s Treads · `vault_warrior_boots` | rare 1 | 10 hp, 90 attackRateMilli, 300 critBp | **Second Wind** · Changing basic targets after a defeat restores 2% max HP and grants 10% haste for 2s. 5s cooldown. No opening trigger. | Briar Vault |

### Adventure encounters · 200

| Class / slot | Piece and ID | Rarity / level | Stats | Trait | Source |
|---|---|---|---|---|---|
| monk / weapon | Sheafstrike Wraps · `unique_greenfields_monk_sheaf` | rare 6 | 8 attack, 42 attackRateMilli | **Reaping Form** · Every 3 basic hits, add a physical strike for 36% of Attack. | Greenfields · Harvest Hart |
| monk / weapon | Cloverbound Handwraps · `unique_greenfields_monk_clover` | rare 6 | 6 attack, 14 hp, 34 attackRateMilli | **Clover Breathing** · Every 3 basic hits, heal for 38% of Attack at or below 65% health. 5s cooldown. With ward, every sixth consecutive hit on the same surviving foe adds 195% Attack. | Greenfields · Harvest Hart |
| monk / head | Miller's Willow Wreath · `unique_greenfields_monk_wreath` | rare 6 | 21 hp, 3 armor | **Willow Bends** · Reduce one incoming basic strike by 24% before ward. Ready at the start of combat and 7s after use. The last guard in equipment slot order takes precedence. | Greenfields · Harvest Hart |
| monk / chest | Fallow Grove Vest · `unique_greenfields_monk_fallow` | rare 6 | 31 hp, 6 armor | **Store the Rain** · Store 47% of excess healing as ward, up to 5% of maximum health. | Greenfields · Harvest Hart |
| monk / chest | Strawrunner Jerkin · `unique_greenfields_monk_straw` | rare 6 | 2 attack, 21 hp, 3 armor, 25 attackRateMilli | **Sunlit Footwork** · Every 4 basic hits, add a physical strike for 43% of Attack while above 80% health. | Greenfields · Harvest Hart |
| monk / gloves | Threshing Cuffs · `unique_greenfields_monk_thresh` | rare 6 | 4 attack, 84 attackRateMilli, 95 critBp | **Threshing Beat** · Every 6 basic hits, gain 16% attack speed for 2.4s. | Greenfields · Harvest Hart |
| monk / gloves | Sapkeeper's Palmguards · `unique_greenfields_monk_sap` | rare 6 | 3 attack, 9 hp, 36 attackRateMilli, 220 critBp | **Living Sap** · A critical basic hit heals for 34% of Attack. 5s cooldown. | Greenfields · Harvest Hart |
| monk / boots | Barleypath Sandals · `unique_greenfields_monk_barley` | rare 6 | 12 hp, 2 armor, 75 attackRateMilli | **Between the Rows** · Changing basic-attack targets grants 14% attack speed for 2.1s. The first target gives no haste. | Greenfields · Harvest Hart |
| monk / ring | Pollenwheel Band · `unique_greenfields_monk_pollen` | rare 6 | 4 attack, 37 attackRateMilli, 155 critBp | **Golden Turn** · The first basic attack against each new target adds a physical strike for 38% of Attack if the target survives. | Greenfields · Harvest Hart |
| monk / ring | Heartroot Loop · `unique_greenfields_monk_root` | rare 6 | 14 hp, 1 armor, 12 attackRateMilli, 120 critBp | **Rooted Breath** · The first surviving enemy basic strike that crosses 40% health from above heals 5% of maximum health. | Greenfields · Harvest Hart |
| mage / weapon | Sunblossom Staff · `unique_greenfields_mage_sun` | rare 6 | 9 attack, 20 attackRateMilli, 190 critBp | **Pollen Echo** · Basic attacks have a 22% chance to echo for 52% of Attack as magic damage. | Greenfields · Harvest Hart |
| mage / weapon | Shelterbough Focus · `unique_greenfields_mage_bough` | rare 6 | 7 attack, 11 hp, 37 attackRateMilli | **Spring Canopy** · Start with 3% maximum health as ward. Every 4 basic attacks, add 22% of Attack as ward. Shared cap of at least 9% maximum health. | Greenfields · Harvest Hart |
| mage / head | Seedseer Hood · `unique_greenfields_mage_seed` | rare 6 | 2 attack, 18 hp, 1 armor, 225 critBp | **Kindled Seed** · Each critical basic hit has a 100% chance to inflict a separate burn for 11% of Attack per second for 4s, up to 1 stack. | Greenfields · Harvest Hart |
| mage / chest | Meadowglass Robe · `unique_greenfields_mage_meadow` | rare 6 | 33 hp, 5 armor | **First Frost Shelter** · Start with 6% maximum health as ward. Every 6 basic attacks, add 9% of Attack as ward. Shared cap of at least 8% maximum health. | Greenfields · Harvest Hart |
| mage / chest | Lamplit Husk Mantle · `unique_greenfields_mage_husk` | rare 6 | 3 attack, 22 hp, 3 armor, 85 critBp | **Split the Husk** · Every fifth consecutive basic hit on a surviving foe spends up to 38% Attack in ward. Spend any to strike for 74% Attack plus the ward spent. | Greenfields · Harvest Hart |
| mage / gloves | Cressfire Gloves · `unique_greenfields_mage_cress` | rare 6 | 5 attack, 43 attackRateMilli, 165 critBp | **Sown Embers** · Every 3 basic hits, add a magic strike for 42% of Attack against an enemy taking damage over time. | Greenfields · Harvest Hart |
| mage / gloves | Grainweaver Mitts · `unique_greenfields_mage_grain` | rare 6 | 2 attack, 10 hp, 61 attackRateMilli | **Gather the Coals** · Every 5 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 33% of Attack. 5s cooldown. | Greenfields · Harvest Hart |
| mage / boots | Fieldmist Boots · `unique_greenfields_mage_mist` | rare 6 | 13 hp, 2 armor, 76 attackRateMilli | **Dewstep** · Every 4 basic hits, delay the target's next basic attack by 0.28s. 5s cooldown. | Greenfields · Harvest Hart |
| mage / ring | Dawnpith Seal · `unique_greenfields_mage_dawn` | rare 6 | 4 attack, 12 attackRateMilli, 245 critBp | **Dawn Spark** · The first basic attack against each new target adds a magic strike for 52% of Attack if the target survives. | Greenfields · Harvest Hart |
| mage / ring | Amber Acorn Loop · `unique_greenfields_mage_amber` | rare 6 | 3 attack, 9 hp, 39 attackRateMilli | **Greenfire Spray** · Every 5 basic attacks, hit all surviving enemies for 21% of Attack as magic damage. | Greenfields · Harvest Hart |
| warrior / weapon | Reapthorn Blade · `unique_greenfields_warrior_scythe` | rare 6 | 9 attack, 20 attackRateMilli, 120 critBp | **Blood in the Furrow** · Every 3 basic hits, add a physical strike for 47% of Attack against an enemy with at least three stacks of your damaging statuses. | Greenfields · Harvest Hart |
| warrior / weapon | Oakhide Falchion · `unique_greenfields_warrior_bark` | rare 6 | 7 attack, 3 armor, 21 attackRateMilli | **Oak Answers** · A basic strike that damages your health has a 42% chance to provoke a physical counter for 43% of Attack that applies class Bleed. 3s cooldown. | Greenfields · Harvest Hart |
| warrior / head | Broken Rack Helm · `unique_greenfields_warrior_rack` | rare 6 | 19 hp, 4 armor | **Antler Brace** · Reduce one incoming basic strike by 26% before ward. Ready at the start of combat and 7.5s after use. The last guard in equipment slot order takes precedence. | Greenfields · Harvest Hart |
| warrior / chest | Hedgeward Hauberk · `unique_greenfields_warrior_hedge` | rare 6 | 33 hp, 6 armor | **Under the Hedge** · Every 5 basic hits, add a physical strike for 16% of Attack plus 46% of Armor. Armor can add up to 22% of Attack. | Greenfields · Harvest Hart |
| warrior / chest | Flaxsteel Jack · `unique_greenfields_warrior_flax` | rare 6 | 3 attack, 19 hp, 3 armor | **Quick Retort** · A basic strike that damages your health has a 32% chance to provoke a physical counter for 31% of Attack. 2s cooldown. | Greenfields · Harvest Hart |
| warrior / gloves | Reaper's Knuckleplates · `unique_greenfields_warrior_reaper` | rare 6 | 5 attack, 43 attackRateMilli, 140 critBp | **Harvest End** · Direct hits deal 13% more damage to enemies at or below 26% health. | Greenfields · Harvest Hart |
| warrior / gloves | Grainshield Grips · `unique_greenfields_warrior_grain` | rare 6 | 3 attack, 7 hp, 2 armor, 36 attackRateMilli | **Gathered Strength** · Every 4 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 38% of Attack. 5s cooldown. | Greenfields · Harvest Hart |
| warrior / boots | Stumpguard Greaves · `unique_greenfields_warrior_stump` | rare 6 | 13 hp, 3 armor, 51 attackRateMilli | **Unbowed Stance** · An enemy basic strike that wounds you at or below 55% health grants 17% attack speed for 2.5s. 7s cooldown. | Greenfields · Harvest Hart |
| warrior / ring | Hawthorn Seal · `unique_greenfields_warrior_thorn` | rare 6 | 4 attack, 1 armor, 12 attackRateMilli, 90 critBp | **Briar Wound** · Each basic hit has a 36% chance to inflict a separate bleed for 8% of Attack per second for 5s, up to 1 stack. Every eighth consecutive hit on the same surviving foe adds 120% Attack if one of your damage stacks remains. | Greenfields · Harvest Hart |
| warrior / ring | Millstone Oath · `unique_greenfields_warrior_mill` | rare 6 | 9 hp, 3 armor, 12 attackRateMilli | **Stone in Motion** · Every 4 basic hits, add a physical strike for 22% of Attack plus 29% of Armor. Armor can add up to 18% of Attack. | Greenfields · Harvest Hart |
| ranger / weapon | Splitgrain Longbow · `unique_greenfields_ranger_split` | rare 6 | 9 attack, 20 attackRateMilli, 230 critBp | **Grainline Shot** · The first basic attack against each new target adds a physical strike for 55% of Attack if the target survives. | Greenfields · Harvest Hart |
| ranger / weapon | Foxglove Nockbow · `unique_greenfields_ranger_nock` | rare 6 | 7 attack, 57 attackRateMilli | **Foxglove Toxin** · Each basic hit has a 43% chance to inflict a separate poison for 7% of Attack per second for 5s, up to 2 stacks. | Greenfields · Harvest Hart |
| ranger / head | Larkspur Hood · `unique_greenfields_ranger_lark` | rare 6 | 1 attack, 20 hp, 1 armor, 250 critBp | **Pollen Feint** · A critical basic hit delays the struck enemy's next basic attack by 0.36s. 5s cooldown. | Greenfields · Harvest Hart |
| ranger / chest | Hazelwarren Cloak · `unique_greenfields_ranger_hazel` | rare 6 | 31 hp, 5 armor | **Back to Cover** · The first surviving enemy basic strike that crosses 48% health from above heals 6% of maximum health. | Greenfields · Harvest Hart |
| ranger / chest | Haytrail Jack · `unique_greenfields_ranger_hay` | rare 6 | 2 attack, 19 hp, 2 armor, 34 attackRateMilli | **Follow the Trail** · Changing basic-attack targets grants 17% attack speed for 2.5s. The first target gives no haste. | Greenfields · Harvest Hart |
| ranger / gloves | Thornbract Gloves · `unique_greenfields_ranger_bract` | rare 6 | 4 attack, 43 attackRateMilli, 215 critBp | **Green Barb** · Direct hits ignore 16% of enemy armor. | Greenfields · Harvest Hart |
| ranger / gloves | Hemlock Fletching Mitts · `unique_greenfields_ranger_hemlock` | rare 6 | 3 attack, 83 attackRateMilli | **Windborne Toxin** · Every 5 basic attacks, strike up to 1 other enemy for 24% of Attack as physical damage and apply class damage over time. | Greenfields · Harvest Hart |
| ranger / boots | Roehide Striders · `unique_greenfields_ranger_roe` | rare 6 | 11 hp, 2 armor, 72 attackRateMilli | **Clear the Grass** · Every 5 basic hits, delay the target's next basic attack by 0.35s. 5s cooldown. | Greenfields · Harvest Hart |
| ranger / ring | Vetchseed Ring · `unique_greenfields_ranger_vetch` | rare 6 | 4 attack, 37 attackRateMilli, 125 critBp | **Sour Seed** · Every 4 basic hits, add a physical strike for 56% of Attack against an enemy with at least three stacks of your damaging statuses. | Greenfields · Harvest Hart |
| ranger / ring | Antlerknot Loop · `unique_greenfields_ranger_antler` | rare 6 | 11 hp, 1 armor, 12 attackRateMilli, 155 critBp | **Antler Shelter** · Reduce one incoming basic strike by 20% before ward. Ready at the start of combat and 8s after use. The last guard in equipment slot order takes precedence. | Greenfields · Harvest Hart |
| monk / weapon | Widowcord Wraps · `unique_darkwood_monk_silk` | epic 14 | 12 attack, 88 attackRateMilli | **Taut Line** · Every 4 basic hits, add a physical strike for 54% of Attack. | Darkwood · Shuttlewidow |
| monk / weapon | Loomkeeper Handwraps · `unique_darkwood_monk_loom` | epic 14 | 9 attack, 22 hp, 33 attackRateMilli, 163 critBp | **Mending Stroke** · Every 4 basic hits, heal for 46% of Attack at or below 72% health. 5.5s cooldown. | Darkwood · Shuttlewidow |
| monk / head | Webshorn Cowl · `unique_darkwood_monk_web` | epic 14 | 29 hp, 5 armor, 34 attackRateMilli | **Clear Thread** · Every 4 basic hits, remove one hostile damaging status and its stacks. 7s cooldown. | Darkwood · Shuttlewidow |
| monk / chest | Hushsilk Vest · `unique_darkwood_monk_hush` | epic 14 | 48 hp, 8 armor, 202 critBp | **Quiet Cocoon** · Store 55% of excess healing as ward, up to 5% of maximum health. | Darkwood · Shuttlewidow |
| monk / chest | Spindle Dancer's Sash · `unique_darkwood_monk_spindle` | epic 14 | 3 attack, 29 hp, 5 armor, 54 attackRateMilli | **Spindle Cadence** · Every 3 basic hits, add a physical strike for 58% of Attack during Flow (Mastery 10). | Darkwood · Shuttlewidow |
| monk / gloves | Threadcount Cuffs · `unique_darkwood_monk_thread` | epic 14 | 6 attack, 2 armor, 115 attackRateMilli | **Thread at the Ready** · Every 4 basic hits, delay the target's next basic attack by 0.4s. 6s cooldown. | Darkwood · Shuttlewidow |
| monk / gloves | Molter's Palmguards · `unique_darkwood_monk_molter` | epic 14 | 5 attack, 14 hp, 56 attackRateMilli, 287 critBp | **Molting Breath** · An enemy basic strike that wounds you at or below 48% health grants 19% attack speed for 3s. 7s cooldown. | Darkwood · Shuttlewidow |
| monk / boots | Nightrind Sandals · `unique_darkwood_monk_bark` | epic 14 | 20 hp, 3 armor, 110 attackRateMilli | **Into the Canopy** · Changing basic-attack targets grants 19% attack speed for 2.8s. The first target gives no haste. | Darkwood · Shuttlewidow |
| monk / ring | Silkhand Knotring · `unique_darkwood_monk_knot` | epic 14 | 5 attack, 11 hp, 19 attackRateMilli, 364 critBp | **Palm of Relief** · A critical basic hit heals for 39% of Attack. 4.5s cooldown. | Darkwood · Shuttlewidow |
| monk / ring | Webeye Band · `unique_darkwood_monk_eye` | epic 14 | 6 attack, 76 attackRateMilli, 194 critBp | **Eighth Thread** · Every 8 basic hits, gain 23% attack speed for 3s. | Darkwood · Shuttlewidow |
| mage / weapon | Widowglass Staff · `unique_darkwood_mage_glass` | epic 14 | 14 attack, 31 attackRateMilli, 310 critBp | **Silken Echo** · Basic attacks have a 16% chance to echo for 87% of Attack as magic damage. | Darkwood · Shuttlewidow |
| mage / weapon | Cocoonheart Focus · `unique_darkwood_mage_cocoon` | epic 14 | 11 attack, 16 hp, 71 attackRateMilli | **Unbroken Silk** · Start with 4% maximum health as ward. Every 4 basic attacks, add 29% of Attack as ward if ward is empty. Shared cap of at least 10% maximum health. | Darkwood · Shuttlewidow |
| mage / head | Shadewoven Hood · `unique_darkwood_mage_net` | epic 14 | 3 attack, 28 hp, 2 armor, 380 critBp | **Spellsnare** · A critical basic hit delays the struck enemy's next basic attack by 0.48s. 6s cooldown. | Darkwood · Shuttlewidow |
| mage / chest | Nightspindle Robe · `unique_darkwood_mage_night` | epic 14 | 50 hp, 8 armor | **Hollow Weave** · The first surviving enemy basic strike that crosses 48% health from above grants 7% of maximum health as ward. | Darkwood · Shuttlewidow |
| mage / chest | Mothflame Mantle · `unique_darkwood_mage_moth` | epic 14 | 5 attack, 29 hp, 5 armor, 147 critBp | **Mothfire Knot** · Each basic hit has a 40% chance to inflict a separate burn for 9% of Attack per second for 5s, up to 2 stacks. | Darkwood · Shuttlewidow |
| mage / gloves | Webquench Gloves · `unique_darkwood_mage_web` | epic 14 | 8 attack, 104 attackRateMilli, 132 critBp | **Unraveling Flash** · Every 4 basic hits, add a magic strike for 64% of Attack against an enemy taking damage over time. | Darkwood · Shuttlewidow |
| mage / gloves | Shadeshed Mitts · `unique_darkwood_mage_shade` | epic 14 | 3 attack, 16 hp, 2 armor, 95 attackRateMilli | **Shed the Shroud** · Every 5 basic hits, remove one hostile damaging status and its stacks. 7s cooldown. | Darkwood · Shuttlewidow |
| mage / boots | Gloamsilk Shoes · `unique_darkwood_mage_silk` | epic 14 | 20 hp, 3 armor, 109 attackRateMilli | **Silk Break** · An enemy basic strike that wounds you at or below 60% health grants 18% attack speed for 3s. 7s cooldown. | Darkwood · Shuttlewidow |
| mage / ring | Hollow Web Seal · `unique_darkwood_mage_hollow` | epic 14 | 6 attack, 19 attackRateMilli, 310 critBp | **Void Spindle** · Every 4 basic hits, spend available ward up to 39% of Attack. If you spend any, add a magic strike for 43% of Attack plus the ward spent. | Darkwood · Shuttlewidow |
| mage / ring | Broodlight Loop · `unique_darkwood_mage_brood` | epic 14 | 5 attack, 16 hp, 51 attackRateMilli | **Across the Web** · Every 4 basic attacks, strike up to 1 other enemy for 26% of Attack as magic damage and apply class damage over time. | Darkwood · Shuttlewidow |
| warrior / weapon | Spindletooth Saber · `unique_darkwood_warrior_saw` | epic 14 | 14 attack, 31 attackRateMilli, 225 critBp | **Serrated Silk** · Each basic hit has a 36% chance to inflict a separate bleed for 10% of Attack per second for 5s, up to 2 stacks. | Darkwood · Shuttlewidow |
| warrior / weapon | Silkshell Cleaver · `unique_darkwood_warrior_shell` | epic 14 | 11 attack, 5 armor, 33 attackRateMilli | **Shell Reversal** · A basic strike that damages your health has a 57% chance to provoke a physical counter for 44% of Attack. 3s cooldown. | Darkwood · Shuttlewidow |
| warrior / head | Eight-Eye Visor · `unique_darkwood_warrior_eyes` | epic 14 | 29 hp, 5 armor, 295 critBp | **Widow's Notice** · A basic strike that damages your health has a 28% chance to provoke a physical counter for 38% of Attack that applies class Bleed. 4s cooldown. | Darkwood · Shuttlewidow |
| warrior / chest | Blackwrap Cuirass · `unique_darkwood_warrior_wrap` | epic 14 | 51 hp, 11 armor | **Braided Plate** · Every 5 basic hits, add a physical strike for 28% of Attack plus 57% of Armor. Armor can add up to 24% of Attack. | Darkwood · Shuttlewidow |
| warrior / chest | Shadebark Hauberk · `unique_darkwood_warrior_sap` | epic 14 | 3 attack, 40 hp, 6 armor | **Pitch Binding** · Reduce one incoming basic strike by 28% before ward. Ready at the start of combat and 9s after use. The last guard in equipment slot order takes precedence. | Darkwood · Shuttlewidow |
| warrior / gloves | Hookfang Gauntlets · `unique_darkwood_warrior_hook` | epic 14 | 6 attack, 11 hp, 2 armor, 67 attackRateMilli | **Draw the Wound** · Every 4 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 43% of Attack. 6s cooldown. | Darkwood · Shuttlewidow |
| warrior / gloves | Steelsilk Knuckles · `unique_darkwood_warrior_strand` | epic 14 | 8 attack, 87 attackRateMilli, 140 critBp | **Sever at Dusk** · Every 3 basic hits, add a physical strike for 51% of Attack against an enemy at or below 35% health. | Darkwood · Shuttlewidow |
| warrior / boots | Underbough Sabatons · `unique_darkwood_warrior_fallow` | epic 14 | 19 hp, 5 armor, 91 attackRateMilli | **Cut Free** · Every 5 basic hits, remove one hostile damaging status and its stacks. 8s cooldown. | Darkwood · Shuttlewidow |
| warrior / ring | Blackglass Seal · `unique_darkwood_warrior_shard` | epic 14 | 6 attack, 2 armor, 19 attackRateMilli, 225 critBp | **Loomsplinter** · Every 4 basic hits, add a physical strike for 64% of Attack against an enemy with at least three stacks of your damaging statuses. | Darkwood · Shuttlewidow |
| warrior / ring | Broodhusk Oath · `unique_darkwood_warrior_husk` | epic 14 | 16 hp, 3 armor, 19 attackRateMilli, 225 critBp | **Last Thread** · The first surviving enemy basic strike that crosses 37% health from above heals 7% of maximum health. | Darkwood · Shuttlewidow |
| ranger / weapon | Moonneedle Bow · `unique_darkwood_ranger_needle` | epic 14 | 14 attack, 31 attackRateMilli, 357 critBp | **Needle Through Silk** · Direct hits ignore 18% of enemy armor. | Darkwood · Shuttlewidow |
| ranger / weapon | Shadethorn Recurve · `unique_darkwood_ranger_shade` | epic 14 | 11 attack, 79 attackRateMilli, 171 critBp | **Widow's Draught** · Each critical basic hit has a 100% chance to inflict a separate poison for 16% of Attack per second for 5s, up to 1 stack. | Darkwood · Shuttlewidow |
| ranger / head | Nightweb Sight Hood · `unique_darkwood_ranger_sight` | epic 14 | 2 attack, 26 hp, 3 armor, 372 critBp | **In the Clear** · The first basic attack against each new target adds a physical strike for 51% of Attack if the target survives. | Darkwood · Shuttlewidow |
| ranger / chest | Sable Silk Cloak · `unique_darkwood_ranger_silk` | epic 14 | 45 hp, 8 armor, 39 attackRateMilli | **Loose Thread** · Every 5 basic hits, delay the target's next basic attack by 0.44s. 6s cooldown. | Darkwood · Shuttlewidow |
| ranger / chest | Widowmolter Jack · `unique_darkwood_ranger_molter` | epic 14 | 3 attack, 36 hp, 5 armor, 233 critBp | **Slip the Skin** · Every 4 basic hits, remove one hostile damaging status and its stacks. 8s cooldown. | Darkwood · Shuttlewidow |
| ranger / gloves | Webfork Fletchers · `unique_darkwood_ranger_split` | epic 14 | 5 attack, 122 attackRateMilli, 186 critBp | **Venom Thread** · Every 5 basic attacks, strike up to 2 other enemies for 23% of Attack as physical damage and apply class damage over time. | Darkwood · Shuttlewidow |
| ranger / gloves | Laststing Gloves · `unique_darkwood_ranger_sting` | epic 14 | 8 attack, 56 attackRateMilli, 287 critBp | **Sinking Barbs** · Every 3 basic hits, add a physical strike for 44% of Attack against an enemy with at least three stacks of your damaging statuses. | Darkwood · Shuttlewidow |
| ranger / boots | Nightcanopy Strides · `unique_darkwood_ranger_stride` | epic 14 | 17 hp, 3 armor, 115 attackRateMilli | **Branch to Branch** · Changing basic-attack targets grants 20% attack speed for 2.3s. The first target gives no haste. | Darkwood · Shuttlewidow |
| ranger / ring | Addercoil Signet · `unique_darkwood_ranger_adder` | epic 14 | 6 attack, 65 attackRateMilli | **Quick Venom** · A basic hit leaving at least 4 class poison stacks on the target consumes that line for 2.1 seconds of its current tick damage at once. | Darkwood · Shuttlewidow |
| ranger / ring | Tanglewood Loop · `unique_darkwood_ranger_tangle` | epic 14 | 12 hp, 2 armor, 19 attackRateMilli, 333 critBp | **Anchor Shot** · A critical basic hit delays the struck enemy's next basic attack by 0.5s. 6.5s cooldown. | Darkwood · Shuttlewidow |
| monk / weapon | Pumice Palmwraps · `unique_ashen_mountains_monk_pumice` | legendary 20 | 17 attack, 116 attackRateMilli | **Crater Rhythm** · Every 3 basic hits, add a physical strike for 53% of Attack while above 80% health. | Ashen Mountains · Kilnback |
| monk / weapon | Kilnspring Handwraps · `unique_ashen_mountains_monk_kiln` | legendary 20 | 13 attack, 26 hp, 2 armor, 75 attackRateMilli | **Steam Breath** · Every 3 basic hits, heal for 43% of Attack at or below 65% health. 5.5s cooldown. | Ashen Mountains · Kilnback |
| monk / head | Basaltscript Circlet · `unique_ashen_mountains_monk_basalt` | legendary 20 | 41 hp, 6 armor, 39 attackRateMilli | **Still in the Smoke** · Reduce one incoming basic strike by 27% before ward. Ready at the start of combat and 8s after use. The last guard in equipment slot order takes precedence. | Ashen Mountains · Kilnback |
| monk / chest | Fired Clay Vest · `unique_ashen_mountains_monk_fired` | legendary 20 | 71 hp, 11 armor | **Kiln Reserve** · Store 61% of excess healing as ward, up to 6% of maximum health. | Ashen Mountains · Kilnback |
| monk / chest | Lavastreak Mantle · `unique_ashen_mountains_monk_lava` | legendary 20 | 4 attack, 45 hp, 9 armor, 37 attackRateMilli | **Through the Cracks** · Every 5 basic hits, add a physical strike for 34% of Attack plus 34% of Armor. Armor can add up to 21% of Attack. | Ashen Mountains · Kilnback |
| monk / gloves | Slagbreak Cuffs · `unique_ashen_mountains_monk_slag` | legendary 20 | 9 attack, 176 attackRateMilli, 226 critBp | **Hammerbeat** · Every 6 basic hits, gain 23% attack speed for 2.4s. | Ashen Mountains · Kilnback |
| monk / gloves | Flueguard Palmplates · `unique_ashen_mountains_monk_flue` | legendary 20 | 6 attack, 15 hp, 2 armor, 110 attackRateMilli | **Vent the Heat** · Every 4 basic hits, remove one hostile damaging status and its stacks. 6s cooldown. | Ashen Mountains · Kilnback |
| monk / boots | Cragferry Sandals · `unique_ashen_mountains_monk_crag` | legendary 20 | 28 hp, 4 armor, 148 attackRateMilli | **Cross the Fault** · An enemy basic strike that wounds you at or below 52% health grants 21% attack speed for 2.5s. 6.5s cooldown. | Ashen Mountains · Kilnback |
| monk / ring | Craterstone Ring · `unique_ashen_mountains_monk_stone` | legendary 20 | 9 attack, 80 attackRateMilli, 333 critBp | **Molten Sequence** · Every 3 basic hits, add a physical strike for 59% of Attack during Flow (Mastery 10). | Ashen Mountains · Kilnback |
| monk / ring | Smokejade Band · `unique_ashen_mountains_monk_smoke` | legendary 20 | 26 hp, 2 armor, 26 attackRateMilli, 258 critBp | **Cooling Exhale** · The first surviving enemy basic strike that crosses 33% health from above heals 8% of maximum health. | Ashen Mountains · Kilnback |
| mage / weapon | Ventglass Staff · `unique_ashen_mountains_mage_vent` | legendary 20 | 19 attack, 43 attackRateMilli, 355 critBp | **Magma Reservoir** · Each basic hit has a 43% chance to inflict a separate burn for 11% of Attack per second for 5s, up to 2 stacks. | Ashen Mountains · Kilnback |
| mage / weapon | Kilnstone Scepter · `unique_ashen_mountains_mage_stone` | legendary 20 | 15 attack, 24 hp, 95 attackRateMilli | **Poured Ward** · Start with 4% maximum health as ward. Every 3 basic attacks, add 20% of Attack as ward. Shared cap of at least 11% maximum health. | Ashen Mountains · Kilnback |
| mage / head | Obsidian Star Circlet · `unique_ashen_mountains_mage_obsidian` | legendary 20 | 4 attack, 34 hp, 4 armor, 495 critBp | **Black Refraction** · Basic attacks have a 19% chance to echo for 54% of Attack as magic damage. | Ashen Mountains · Kilnback |
| mage / chest | Furnace Ash Robe · `unique_ashen_mountains_mage_ash` | legendary 20 | 69 hp, 13 armor | **Heat Jacket** · Reduce one incoming basic strike by 26% before ward. Ready at the start of combat and 7s after use. The last guard in equipment slot order takes precedence. | Ashen Mountains · Kilnback |
| mage / chest | Crucible Drapery · `unique_ashen_mountains_mage_crucible` | legendary 20 | 6 attack, 45 hp, 6 armor, 151 critBp | **Flux Release** · Every 5 basic hits, spend available ward up to 45% of Attack. If you spend any, add a magic strike for 51% of Attack plus the ward spent. | Ashen Mountains · Kilnback |
| mage / gloves | Flintglass Gloves · `unique_ashen_mountains_mage_flint` | legendary 20 | 11 attack, 92 attackRateMilli, 376 critBp | **Flint Spray** · Every 5 basic attacks, hit all surviving enemies for 29% of Attack as magic damage. | Ashen Mountains · Kilnback |
| mage / gloves | Emberpulse Mitts · `unique_ashen_mountains_mage_ember` | legendary 20 | 6 attack, 15 hp, 144 attackRateMilli | **Cinder Recurrence** · Every 3 basic hits, add a magic strike for 44% of Attack while ward remains. | Ashen Mountains · Kilnback |
| mage / boots | Smokeweft Boots · `unique_ashen_mountains_mage_smoke` | legendary 20 | 28 hp, 4 armor, 148 attackRateMilli | **Purge the Flue** · Every 4 basic hits, remove one hostile damaging status and its stacks. 6.5s cooldown. | Ashen Mountains · Kilnback |
| mage / ring | Quartz Core Seal · `unique_ashen_mountains_mage_quartz` | legendary 20 | 6 attack, 19 hp, 73 attackRateMilli | **Quench the Ember** · Every 4 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 44% of Attack. 5.5s cooldown. | Ashen Mountains · Kilnback |
| mage / ring | Jetfire Loop · `unique_ashen_mountains_mage_jet` | legendary 20 | 11 attack, 26 attackRateMilli, 333 critBp | **Faultline Spark** · Every 3 basic hits, add a magic strike for 63% of Attack against an enemy at or below 35% health. | Ashen Mountains · Kilnback |
| warrior / weapon | Riftscar Blade · `unique_ashen_mountains_warrior_rift` | legendary 20 | 19 attack, 43 attackRateMilli, 333 critBp | **Open the Seam** · Direct hits deal 16% more damage to enemies at or below 30% health. | Ashen Mountains · Kilnback |
| warrior / weapon | Basaltcrust Cleaver · `unique_ashen_mountains_warrior_crust` | legendary 20 | 15 attack, 6 armor, 45 attackRateMilli | **Strike the Fault** · Every 3 basic hits, add a physical strike for 21% of Attack plus 54% of Armor. Armor can add up to 23% of Attack. | Ashen Mountains · Kilnback |
| warrior / head | Cinder Vent Visor · `unique_ashen_mountains_warrior_vent` | legendary 20 | 41 hp, 9 armor | **Pressure Vent** · A basic strike that damages your health has a 37% chance to provoke a physical counter for 34% of Attack that applies class Bleed. 3.8s cooldown. | Ashen Mountains · Kilnback |
| warrior / chest | Furnaceback Carapace · `unique_ashen_mountains_warrior_shell` | legendary 20 | 73 hp, 15 armor | **Bank the Blow** · Reduce one incoming basic strike by 30% before ward. Ready at the start of combat and 8.5s after use. The last guard in equipment slot order takes precedence. | Ashen Mountains · Kilnback |
| warrior / chest | Lavaflow Hauberk · `unique_ashen_mountains_warrior_flow` | legendary 20 | 4 attack, 47 hp, 9 armor, 45 attackRateMilli | **Slag-Forged Tempo** · An enemy basic strike that wounds you at or below 55% health grants 20% attack speed for 3.2s. 7s cooldown. | Ashen Mountains · Kilnback |
| warrior / gloves | Redstone Gauntlets · `unique_ashen_mountains_warrior_red` | legendary 20 | 11 attack, 2 armor, 92 attackRateMilli, 258 critBp | **Hemorrhaging Fault** · Each basic hit has a 37% chance to inflict a separate bleed for 11% of Attack per second for 5s, up to 2 stacks. | Ashen Mountains · Kilnback |
| warrior / gloves | Quenched Knuckles · `unique_ashen_mountains_warrior_quench` | legendary 20 | 9 attack, 11 hp, 2 armor, 118 attackRateMilli | **Steam Lock** · Every 4 basic hits, delay the target's next basic attack by 0.42s. 5.8s cooldown. | Ashen Mountains · Kilnback |
| warrior / boots | Slagwade Greaves · `unique_ashen_mountains_warrior_slag` | legendary 20 | 32 hp, 6 armor, 118 attackRateMilli | **Searproof** · Every 5 basic hits, remove one hostile damaging status and its stacks. 7s cooldown. | Ashen Mountains · Kilnback |
| warrior / ring | Mountainheart Oath · `unique_ashen_mountains_warrior_mount` | legendary 20 | 26 hp, 4 armor, 26 attackRateMilli, 194 critBp | **Stone Closes** · The first surviving enemy basic strike that crosses 44% health from above heals 7% of maximum health. | Ashen Mountains · Kilnback |
| warrior / ring | Lavacut Seal · `unique_ashen_mountains_warrior_blade` | legendary 20 | 11 attack, 26 attackRateMilli, 376 critBp | **Fracture Point** · Every 4 basic hits, add a physical strike for 65% of Attack against an enemy with at least three stacks of your damaging statuses. | Ashen Mountains · Kilnback |
| ranger / weapon | Obsidian Arc Bow · `unique_ashen_mountains_ranger_glass` | legendary 20 | 19 attack, 43 attackRateMilli, 484 critBp | **Glass Awl** · Direct hits ignore 22% of enemy armor. | Ashen Mountains · Kilnback |
| ranger / weapon | Slagviper Recurve · `unique_ashen_mountains_ranger_slag` | legendary 20 | 15 attack, 131 attackRateMilli | **Fume-Tipped Arrow** · Each basic hit has a 38% chance to inflict a separate poison for 9% of Attack per second for 6s, up to 2 stacks. | Ashen Mountains · Kilnback |
| ranger / head | Cinderwatch Hood · `unique_ashen_mountains_ranger_cinder` | legendary 20 | 2 attack, 37 hp, 4 armor, 548 critBp | **Heat Haze** · A critical basic hit delays the struck enemy's next basic attack by 0.54s. 6.5s cooldown. | Ashen Mountains · Kilnback |
| ranger / chest | Ashclimb Cloak · `unique_ashen_mountains_ranger_ascent` | legendary 20 | 67 hp, 11 armor | **Rest on the Ledge** · The first surviving enemy basic strike that crosses 46% health from above grants 7% of maximum health as ward. | Ashen Mountains · Kilnback |
| ranger / chest | Obsidian Trail Jack · `unique_ashen_mountains_ranger_obsidian` | legendary 20 | 4 attack, 47 hp, 6 armor, 60 attackRateMilli | **First Across the Crater** · The first basic attack against each new target adds a physical strike for 55% of Attack if the target survives. | Ashen Mountains · Kilnback |
| ranger / gloves | Flintnock Gloves · `unique_ashen_mountains_ranger_flint` | legendary 20 | 11 attack, 92 attackRateMilli, 409 critBp | **Staggered Fletching** · Every 4 basic hits, add a physical strike for 45% of Attack. | Ashen Mountains · Kilnback |
| ranger / gloves | Sulfurspore Fletchers · `unique_ashen_mountains_ranger_spore` | legendary 20 | 6 attack, 163 attackRateMilli, 204 critBp | **Fume Scatter** · Every 4 basic attacks, strike up to 2 other enemies for 19% of Attack as physical damage and apply class damage over time. | Ashen Mountains · Kilnback |
| ranger / boots | Craterpass Striders · `unique_ashen_mountains_ranger_pass` | legendary 20 | 26 hp, 4 armor, 155 attackRateMilli | **Ash Off the Heel** · Every 5 basic hits, remove one hostile damaging status and its stacks. 6.8s cooldown. | Ashen Mountains · Kilnback |
| ranger / ring | Scoriaglass Seal · `unique_ashen_mountains_ranger_oath` | legendary 20 | 9 attack, 75 attackRateMilli, 269 critBp | **Sulfur Bite** · Every 4 basic hits, add a physical strike for 57% of Attack against an enemy with at least three stacks of your damaging statuses. | Ashen Mountains · Kilnback |
| ranger / ring | Caldera Pebble Ring · `unique_ashen_mountains_ranger_pebble` | legendary 20 | 17 hp, 2 armor, 90 attackRateMilli, 258 critBp | **Between Eruptions** · Every 7 basic hits, gain 20% attack speed for 2.5s. | Ashen Mountains · Kilnback |
| monk / weapon | Lanternfist Wraps · `unique_wisp_fen_monk_lantern` | legendary 26 | 17 attack, 127 attackRateMilli | **Ferryman's Measure** · Every 3 basic hits, add a physical strike for 65% of Attack during Flow (Mastery 10). | Wisp Fen · Marsh Lantern |
| monk / weapon | Reedferry Handwraps · `unique_wisp_fen_monk_reed` | legendary 26 | 13 attack, 30 hp, 2 armor, 45 attackRateMilli, 204 critBp | **Wick Breathing** · Every 4 basic hits, heal for 48% of Attack at or below 70% health. 5s cooldown. | Wisp Fen · Marsh Lantern |
| monk / head | Fen Spirit Hood · `unique_wisp_fen_monk_spirit` | legendary 26 | 43 hp, 6 armor, 237 critBp | **Wordless Guard** · Reduce one incoming basic strike by 29% before ward. Ready at the start of combat and 8s after use. The last guard in equipment slot order takes precedence. | Wisp Fen · Marsh Lantern |
| monk / chest | Reedwake Vest · `unique_wisp_fen_monk_wake` | legendary 26 | 67 hp, 13 armor | **Lantern Reservoir** · Store 60% of excess healing as ward, up to 7% of maximum health. | Wisp Fen · Marsh Lantern |
| monk / chest | Marshdancer Mantle · `unique_wisp_fen_monk_marsh` | legendary 26 | 4 attack, 43 hp, 6 armor, 67 attackRateMilli | **Hush the Ripples** · Every 4 basic hits, delay the target's next basic attack by 0.41s. 5.6s cooldown. | Wisp Fen · Marsh Lantern |
| monk / gloves | Ferrycall Cuffs · `unique_wisp_fen_monk_ferry` | legendary 26 | 9 attack, 163 attackRateMilli, 312 critBp | **Pay the Ferryman** · A killing blow from a basic attack heals for 43% of Attack. 4.7s cooldown. | Wisp Fen · Marsh Lantern |
| monk / gloves | Mirewick Palmguards · `unique_wisp_fen_monk_wick` | legendary 26 | 6 attack, 17 hp, 77 attackRateMilli, 484 critBp | **Bright Wick** · A critical basic hit heals for 44% of Attack. 4.4s cooldown. | Wisp Fen · Marsh Lantern |
| monk / boots | Mossferry Sandals · `unique_wisp_fen_monk_moss` | legendary 26 | 26 hp, 4 armor, 157 attackRateMilli | **Unstick** · Every 4 basic hits, remove one hostile damaging status and its stacks. 7s cooldown. | Wisp Fen · Marsh Lantern |
| monk / ring | Stillpool Band · `unique_wisp_fen_monk_pool` | legendary 26 | 9 attack, 77 attackRateMilli, 323 critBp | **Clearwater Pulse** · Every 3 basic hits, add a physical strike for 51% of Attack while above 80% health. | Wisp Fen · Marsh Lantern |
| monk / ring | Lowlight Loop · `unique_wisp_fen_monk_light` | legendary 26 | 26 hp, 2 armor, 26 attackRateMilli, 280 critBp | **Rush of Water** · An enemy basic strike that wounds you at or below 48% health grants 24% attack speed for 3s. 7s cooldown. | Wisp Fen · Marsh Lantern |
| mage / weapon | Deepfen Lanternstaff · `unique_wisp_fen_mage_deep` | legendary 26 | 19 attack, 43 attackRateMilli, 462 critBp | **Lantern Doubles** · Basic attacks have a 24% chance to echo for 62% of Attack as magic damage. | Wisp Fen · Marsh Lantern |
| mage / weapon | Wickkeeper's Reed Scepter · `unique_wisp_fen_mage_wick` | legendary 26 | 15 attack, 22 hp, 105 attackRateMilli | **Refill the Lantern** · Start with 6% maximum health as ward. Every 4 basic attacks, add 33% of Attack as ward if ward is empty. Shared cap of at least 12% maximum health. | Wisp Fen · Marsh Lantern |
| mage / head | Paleveil Diadem · `unique_wisp_fen_mage_veil` | legendary 26 | 4 attack, 37 hp, 2 armor, 527 critBp | **Pallid Delay** · A critical basic hit delays the struck enemy's next basic attack by 0.56s. 6.2s cooldown. | Wisp Fen · Marsh Lantern |
| mage / chest | Fenglass Robe · `unique_wisp_fen_mage_glass` | legendary 26 | 69 hp, 13 armor | **Bottled Reflection** · Start with 8% maximum health as ward. Every 6 basic attacks, add 15% of Attack as ward. Shared cap of at least 13% maximum health. | Wisp Fen · Marsh Lantern |
| mage / chest | Drowned Mirror Mantle · `unique_wisp_fen_mage_mirror` | legendary 26 | 6 attack, 45 hp, 6 armor, 194 critBp | **Break the Reflection** · Every 4 basic hits, spend available ward up to 48% of Attack. If you spend any, add a magic strike for 38% of Attack plus the ward spent. | Wisp Fen · Marsh Lantern |
| mage / gloves | Marshlight Gloves · `unique_wisp_fen_mage_runoff` | legendary 26 | 11 attack, 140 attackRateMilli, 226 critBp | **Runoff Spark** · Every 3 basic hits, add a magic strike for 46% of Attack while ward remains. | Wisp Fen · Marsh Lantern |
| mage / gloves | Pale Tallow Mitts · `unique_wisp_fen_mage_tallow` | legendary 26 | 6 attack, 9 hp, 77 attackRateMilli, 462 critBp | **Tallow Drip** · Each critical basic hit has a 100% chance to inflict a separate burn for 17% of Attack per second for 5s, up to 1 stack. | Wisp Fen · Marsh Lantern |
| mage / boots | Foxfire Ferry Shoes · `unique_wisp_fen_mage_foxfire` | legendary 26 | 28 hp, 4 armor, 148 attackRateMilli | **Light the Next Wick** · Changing basic-attack targets grants 18% attack speed for 2.9s. The first target gives no haste. | Wisp Fen · Marsh Lantern |
| mage / ring | Fenbloom Seal · `unique_wisp_fen_mage_flora` | legendary 26 | 6 attack, 22 hp, 75 attackRateMilli | **Ghostflame Ration** · Every 4 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 49% of Attack. 5s cooldown. | Wisp Fen · Marsh Lantern |
| mage / ring | Ghosttide Loop · `unique_wisp_fen_mage_tide` | legendary 26 | 9 attack, 26 attackRateMilli, 387 critBp | **Lamps Across the Fen** · Every 5 basic attacks, strike up to 2 other enemies for 33% of Attack as magic damage and apply class damage over time. | Wisp Fen · Marsh Lantern |
| warrior / weapon | Reedscythe Saber · `unique_wisp_fen_warrior_reed` | legendary 26 | 19 attack, 43 attackRateMilli, 333 critBp | **Cut Below the Water** · Every 3 basic hits, add a physical strike for 61% of Attack against an enemy with at least three stacks of your damaging statuses. | Wisp Fen · Marsh Lantern |
| warrior / weapon | Lamplit Iron Cleaver · `unique_wisp_fen_warrior_lamp` | legendary 26 | 15 attack, 6 armor, 45 attackRateMilli | **Ferryman's Answer** · A basic strike that damages your health has a 43% chance to provoke a physical counter for 51% of Attack that applies class Bleed. 3.4s cooldown. | Wisp Fen · Marsh Lantern |
| warrior / head | Bog Iron Visor · `unique_wisp_fen_warrior_bog` | legendary 26 | 41 hp, 9 armor | **Mire Turns the Blow** · The first surviving enemy basic strike that crosses 49% health from above grants 7% of maximum health as ward. | Wisp Fen · Marsh Lantern |
| warrior / chest | Stiltguard Cuirass · `unique_wisp_fen_warrior_stilts` | legendary 26 | 73 hp, 13 armor | **Stand in the Current** · Reduce one incoming basic strike by 32% before ward. Ready at the start of combat and 8.8s after use. The last guard in equipment slot order takes precedence. | Wisp Fen · Marsh Lantern |
| warrior / chest | Mosschain Hauberk · `unique_wisp_fen_warrior_moss` | legendary 26 | 4 attack, 47 hp, 9 armor, 52 attackRateMilli | **Lift the Chain** · Every 4 basic hits, add a physical strike for 24% of Attack plus 48% of Armor. Armor can add up to 22% of Attack. | Wisp Fen · Marsh Lantern |
| warrior / gloves | Reedrake Gauntlets · `unique_wisp_fen_warrior_rake` | legendary 26 | 11 attack, 92 attackRateMilli, 323 critBp | **Cut the Moorage** · Direct hits deal 12% more damage to enemies at or below 34% health. | Wisp Fen · Marsh Lantern |
| warrior / gloves | Corpsecandle Knuckles · `unique_wisp_fen_warrior_corpse` | legendary 26 | 9 attack, 17 hp, 2 armor, 77 attackRateMilli | **Tallow Stitch** · Every 5 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 52% of Attack. 4.8s cooldown. | Wisp Fen · Marsh Lantern |
| warrior / boots | Peatbound Greaves · `unique_wisp_fen_warrior_peat` | legendary 26 | 30 hp, 6 armor, 120 attackRateMilli | **Hold Against the Deep** · The first surviving enemy basic strike that crosses 36% health from above heals 8% of maximum health. | Wisp Fen · Marsh Lantern |
| warrior / ring | Sedgecoil Oath · `unique_wisp_fen_warrior_sedge` | legendary 26 | 9 attack, 2 armor, 26 attackRateMilli, 247 critBp | **Sedge Lash** · A basic strike that damages your health has a 52% chance to provoke a physical counter for 35% of Attack. 3.1s cooldown. | Wisp Fen · Marsh Lantern |
| warrior / ring | Feniron Spur Ring · `unique_wisp_fen_warrior_spur` | legendary 26 | 6 attack, 17 hp, 4 armor, 26 attackRateMilli | **Hook in the Reeds** · Every 5 basic hits, delay the target's next basic attack by 0.55s. 6.6s cooldown. | Wisp Fen · Marsh Lantern |
| ranger / weapon | Wispglass Bow · `unique_wisp_fen_ranger_wisp` | legendary 26 | 19 attack, 43 attackRateMilli, 527 critBp | **Pin the Light** · The first basic attack against each new target adds a physical strike for 67% of Attack if the target survives. | Wisp Fen · Marsh Lantern |
| ranger / weapon | Bogbile Recurve · `unique_wisp_fen_ranger_bile` | legendary 26 | 15 attack, 123 attackRateMilli, 204 critBp | **Toxin Current** · Each basic hit has a 40% chance to inflict a separate poison for 10% of Attack per second for 6s, up to 2 stacks. | Wisp Fen · Marsh Lantern |
| ranger / head | Rimefen Sight Hood · `unique_wisp_fen_ranger_rime` | legendary 26 | 2 attack, 37 hp, 4 armor, 527 critBp | **Cold Aim** · A critical basic hit delays the struck enemy's next basic attack by 0.65s. 7s cooldown. | Wisp Fen · Marsh Lantern |
| ranger / chest | Lanternreed Cloak · `unique_wisp_fen_ranger_reed` | legendary 26 | 67 hp, 11 armor | **Covered Crossing** · Reduce one incoming basic strike by 27% before ward. Ready at the start of combat and 7.8s after use. The last guard in equipment slot order takes precedence. | Wisp Fen · Marsh Lantern |
| ranger / chest | Siltglass Jack · `unique_wisp_fen_ranger_silt` | legendary 26 | 4 attack, 47 hp, 6 armor, 62 attackRateMilli | **Flicker Between Reeds** · Changing basic-attack targets grants 22% attack speed for 2.6s. The first target gives no haste. | Wisp Fen · Marsh Lantern |
| ranger / gloves | Ferrybarb Fletchers · `unique_wisp_fen_ranger_barb` | legendary 26 | 6 attack, 172 attackRateMilli, 269 critBp | **Waterline Venom** · Every 4 basic attacks, strike up to 1 other enemy for 29% of Attack as physical damage and apply class damage over time. | Wisp Fen · Marsh Lantern |
| ranger / gloves | Fenfume Gloves · `unique_wisp_fen_ranger_fume` | legendary 26 | 11 attack, 77 attackRateMilli, 409 critBp | **Sink the Barb** · Every 4 basic hits, add a physical strike for 68% of Attack against an enemy with at least three stacks of your damaging statuses. | Wisp Fen · Marsh Lantern |
| ranger / boots | Sedgeferry Striders · `unique_wisp_fen_ranger_sedge` | legendary 26 | 28 hp, 4 armor, 151 attackRateMilli | **Out of the Mire** · Every 4 basic hits, remove one hostile damaging status and its stacks. 7.5s cooldown. | Wisp Fen · Marsh Lantern |
| ranger / ring | Poison Gourd Signet · `unique_wisp_fen_ranger_gourd` | legendary 26 | 9 attack, 86 attackRateMilli, 226 critBp | **Tip the Vessel** · A basic hit leaving at least 4 class poison stacks on the target consumes that line for 3.2 seconds of its current tick damage at once. | Wisp Fen · Marsh Lantern |
| ranger / ring | Drowned Willow Band · `unique_wisp_fen_ranger_willow` | legendary 26 | 17 hp, 2 armor, 26 attackRateMilli, 516 critBp | **Willow Mending** · A critical basic hit heals for 41% of Attack. 5.4s cooldown. | Wisp Fen · Marsh Lantern |
| monk / weapon | Bellstriker Wraps · `unique_cinder_spire_monk_bell` | mythic 32 | 22 attack, 151 attackRateMilli, 149 critBp | **Third Peal** · Every 3 basic hits, add a physical strike for 72% of Attack during Flow (Mastery 10). | Cinder Spire · The Bell Keeper |
| monk / weapon | Bronze Vesper Handwraps · `unique_cinder_spire_monk_bronze` | mythic 32 | 16 attack, 38 hp, 3 armor, 100 attackRateMilli | **Vesper Breathing** · Every 3 basic hits, heal for 51% of Attack at or below 53% health. 5.5s cooldown. | Cinder Spire · The Bell Keeper |
| monk / head | Ash Choir Circlet · `unique_cinder_spire_monk_choir` | mythic 32 | 54 hp, 8 armor, 54 attackRateMilli | **Choir's Rest** · Reduce one incoming basic strike by 30% before ward. Ready at the start of combat and 8.2s after use. The last guard in equipment slot order takes precedence. | Cinder Spire · The Bell Keeper |
| monk / chest | Clapperstone Vest · `unique_cinder_spire_monk_clapper` | mythic 32 | 86 hp, 16 armor | **Store the Peal** · Store 65% of excess healing as ward, up to 7% of maximum health. | Cinder Spire · The Bell Keeper |
| monk / chest | Cinder Refrain Sash · `unique_cinder_spire_monk_refrain` | mythic 32 | 5 attack, 57 hp, 8 armor, 89 attackRateMilli | **Unbroken Refrain** · Every 3 basic hits, add a physical strike for 59% of Attack while above 80% health. | Cinder Spire · The Bell Keeper |
| monk / gloves | Belfry Palmguards · `unique_cinder_spire_monk_belfry` | mythic 32 | 11 attack, 3 armor, 192 attackRateMilli, 257 critBp | **Interrupt the Rite** · Every 4 basic hits, delay the target's next basic attack by 0.5s. 6.2s cooldown. | Cinder Spire · The Bell Keeper |
| monk / gloves | Ashlit Cuffs · `unique_cinder_spire_monk_ash` | mythic 32 | 8 attack, 22 hp, 197 attackRateMilli | **Clear the Ash** · Every 4 basic hits, remove one hostile damaging status and its stacks. 6.4s cooldown. | Cinder Spire · The Bell Keeper |
| monk / boots | Matins Sandals · `unique_cinder_spire_monk_matins` | mythic 32 | 32 hp, 5 armor, 192 attackRateMilli | **Rise for Matins** · An enemy basic strike that wounds you at or below 50% health grants 22% attack speed for 3.2s. 7s cooldown. | Cinder Spire · The Bell Keeper |
| monk / ring | Brass Overture Band · `unique_cinder_spire_monk_brass` | mythic 32 | 11 attack, 119 attackRateMilli, 378 critBp | **Overtone** · Every 7 basic hits, gain 23% attack speed for 3.1s. | Cinder Spire · The Bell Keeper |
| monk / ring | Last Silence Loop · `unique_cinder_spire_monk_still` | mythic 32 | 32 hp, 3 armor, 32 attackRateMilli, 392 critBp | **After the Toll** · The first surviving enemy basic strike that crosses 34% health from above heals 9% of maximum health. | Cinder Spire · The Bell Keeper |
| mage / weapon | Ashspire Staff · `unique_cinder_spire_mage_spire` | mythic 32 | 24 attack, 54 attackRateMilli, 608 critBp | **Overtone Echo** · Basic attacks have a 21% chance to echo for 83% of Attack as magic damage. | Cinder Spire · The Bell Keeper |
| mage / weapon | Hollow Bell Scepter · `unique_cinder_spire_mage_bell` | mythic 32 | 19 attack, 30 hp, 122 attackRateMilli | **Belfry Refuge** · Start with 6% maximum health as ward. Every 4 basic attacks, add 36% of Attack as ward if ward is empty. Shared cap of at least 14% maximum health. | Cinder Spire · The Bell Keeper |
| mage / head | Charbronze Diadem · `unique_cinder_spire_mage_char` | mythic 32 | 5 attack, 46 hp, 3 armor, 662 critBp | **Ringing Ash** · Each critical basic hit has a 100% chance to inflict a separate burn for 21% of Attack per second for 4s, up to 1 stack. | Cinder Spire · The Bell Keeper |
| mage / chest | Belfry Keeper's Robe · `unique_cinder_spire_mage_belfry` | mythic 32 | 86 hp, 16 armor | **Ward at Vespers** · Start with 9% maximum health as ward. Every 7 basic attacks, add 17% of Attack as ward. Shared cap of at least 14% maximum health. | Cinder Spire · The Bell Keeper |
| mage / chest | Cracked Bell Mantle · `unique_cinder_spire_mage_crack` | mythic 32 | 8 attack, 57 hp, 8 armor, 257 critBp | **Fractured Peal** · Every 5 basic hits, spend available ward up to 51% of Attack. If you spend any, add a magic strike for 54% of Attack plus the ward spent. | Cinder Spire · The Bell Keeper |
| mage / gloves | Cinder Psalm Gloves · `unique_cinder_spire_mage_cinder` | mythic 32 | 14 attack, 116 attackRateMilli, 513 critBp | **Ash Psalm** · Every 3 basic hits, add a magic strike for 53% of Attack against an enemy taking damage over time. | Cinder Spire · The Bell Keeper |
| mage / gloves | Bronzebound Rune Mitts · `unique_cinder_spire_mage_rune` | mythic 32 | 8 attack, 22 hp, 170 attackRateMilli | **Ward Resonance** · Every 3 basic hits, add a magic strike for 49% of Attack while ward remains. | Cinder Spire · The Bell Keeper |
| mage / boots | Vesperglass Boots · `unique_cinder_spire_mage_vesper` | mythic 32 | 32 hp, 5 armor, 200 attackRateMilli | **Burn Away the Brand** · Every 4 basic hits, remove one hostile damaging status and its stacks. 6.3s cooldown. | Cinder Spire · The Bell Keeper |
| mage / ring | Tollfire Signet · `unique_cinder_spire_mage_toll` | mythic 32 | 11 attack, 81 attackRateMilli, 405 critBp | **Wide Peal** · Every 5 basic attacks, hit all surviving enemies for 35% of Attack as magic damage. | Cinder Spire · The Bell Keeper |
| mage / ring | Last Rung Loop · `unique_cinder_spire_mage_rung` | mythic 32 | 8 attack, 27 hp, 92 attackRateMilli | **Cinder Reprieve** · Every 5 basic hits, consume one stack of your oldest damaging status on the surviving target to heal for 56% of Attack. 4.7s cooldown. | Cinder Spire · The Bell Keeper |
| warrior / weapon | Belltongue Saber · `unique_cinder_spire_warrior_tongue` | mythic 32 | 24 attack, 54 attackRateMilli, 419 critBp | **The Final Toll** · Each basic hit has a 56% chance to inflict a separate bleed for 13% of Attack per second for 5s, up to 2 stacks. Every 4 basic hits, add a physical strike for 50% of Attack against an enemy at or below 35% health. | Cinder Spire · The Bell Keeper |
| warrior / weapon | Clappermaul Blade · `unique_cinder_spire_warrior_clapper` | mythic 32 | 19 attack, 8 armor, 57 attackRateMilli | **Hammer the Bronze** · Every 3 basic hits, add a physical strike for 25% of Attack plus 61% of Armor. Armor can add up to 24% of Attack. | Cinder Spire · The Bell Keeper |
| warrior / head | Soot Choir Visor · `unique_cinder_spire_warrior_visor` | mythic 32 | 51 hp, 11 armor | **Chorus of Wounds** · A basic strike that damages your health has a 44% chance to provoke a physical counter for 40% of Attack that applies class Bleed. 4.2s cooldown. | Cinder Spire · The Bell Keeper |
| warrior / chest | Bronze Citadel Cuirass · `unique_cinder_spire_warrior_citadel` | mythic 32 | 92 hp, 19 armor | **Hold the Bell** · Reduce one incoming basic strike by 33% before ward. Ready at the start of combat and 8.7s after use. The last guard in equipment slot order takes precedence. | Cinder Spire · The Bell Keeper |
| warrior / chest | Shattered Peal Hauberk · `unique_cinder_spire_warrior_peal` | mythic 32 | 5 attack, 62 hp, 11 armor, 62 attackRateMilli | **Broken Resonance** · Every 3 basic hits, add a physical strike for 65% of Attack against an enemy with at least three stacks of your damaging statuses. | Cinder Spire · The Bell Keeper |
| warrior / gloves | Knell Iron Gauntlets · `unique_cinder_spire_warrior_knell` | mythic 32 | 14 attack, 3 armor, 116 attackRateMilli, 311 critBp | **Blood of the Bell** · Each basic hit has a 48% chance to inflict a separate bleed for 16% of Attack per second for 5s, up to 2 stacks. | Cinder Spire · The Bell Keeper |
| warrior / gloves | Brazen Quiet Knuckles · `unique_cinder_spire_warrior_brazen` | mythic 32 | 11 attack, 16 hp, 3 armor, 151 attackRateMilli | **Quell the Clapper** · Every 4 basic hits, delay the target's next basic attack by 0.53s. 6.1s cooldown. | Cinder Spire · The Bell Keeper |
| warrior / boots | Ashstair Greaves · `unique_cinder_spire_warrior_ash` | mythic 32 | 38 hp, 8 armor, 157 attackRateMilli | **Climb Through Embers** · Every 4 basic hits, remove one hostile damaging status and its stacks. 7.3s cooldown. | Cinder Spire · The Bell Keeper |
| warrior / ring | Cracked Rim Oath · `unique_cinder_spire_warrior_rim` | mythic 32 | 32 hp, 5 armor, 32 attackRateMilli, 284 critBp | **The Rim Holds** · The first surviving enemy basic strike that crosses 42% health from above grants 8% of maximum health as ward. | Cinder Spire · The Bell Keeper |
| warrior / ring | Sunderbell Signet · `unique_cinder_spire_warrior_sunder` | mythic 32 | 14 attack, 32 attackRateMilli, 459 critBp | **Last Chime** · Direct hits deal 12% more damage to enemies at or below 39% health. | Cinder Spire · The Bell Keeper |
| ranger / weapon | Tollpiercer Longbow · `unique_cinder_spire_ranger_toll` | mythic 32 | 24 attack, 54 attackRateMilli, 662 critBp | **Through the Bell** · Direct hits ignore 22% of enemy armor. Every 5 basic hits, add a physical strike for 54% of Attack. | Cinder Spire · The Bell Keeper |
| ranger / weapon | Ashviper Recurve · `unique_cinder_spire_ranger_ash` | mythic 32 | 19 attack, 154 attackRateMilli, 284 critBp | **Soot Venom** · Each basic hit has a 50% chance to inflict a separate poison for 13% of Attack per second for 6s, up to 2 stacks. | Cinder Spire · The Bell Keeper |
| ranger / head | Bellwatch Sight Hood · `unique_cinder_spire_ranger_bell` | mythic 32 | 3 attack, 46 hp, 5 armor, 689 critBp | **Spot the Swing** · A critical basic hit delays the struck enemy's next basic attack by 0.7s. 7.2s cooldown. | Cinder Spire · The Bell Keeper |
| ranger / chest | Sootwing Cloak · `unique_cinder_spire_ranger_soot` | mythic 32 | 86 hp, 14 armor | **Close the Shutters** · Reduce one incoming basic strike by 29% before ward. Ready at the start of combat and 8s after use. The last guard in equipment slot order takes precedence. | Cinder Spire · The Bell Keeper |
| ranger / chest | Vesperstalk Jack · `unique_cinder_spire_ranger_vesper` | mythic 32 | 5 attack, 59 hp, 8 armor, 86 attackRateMilli | **Quick Peal** · Every 5 basic hits, gain 25% attack speed for 3.2s. | Cinder Spire · The Bell Keeper |
| ranger / gloves | Bronzenock Fletchers · `unique_cinder_spire_ranger_bronze` | mythic 32 | 8 attack, 230 attackRateMilli, 297 critBp | **Choir of Arrows** · Every 5 basic attacks, strike up to 2 other enemies for 30% of Attack as physical damage and apply class damage over time. | Cinder Spire · The Bell Keeper |
| ranger / gloves | Blackknell Gloves · `unique_cinder_spire_ranger_knell` | mythic 32 | 14 attack, 97 attackRateMilli, 527 critBp | **After the Toxin** · Every 3 basic hits, add a physical strike for 53% of Attack against an enemy with at least three stacks of your damaging statuses. | Cinder Spire · The Bell Keeper |
| ranger / boots | Belfry Tread Striders · `unique_cinder_spire_ranger_belfry` | mythic 32 | 32 hp, 5 armor, 203 attackRateMilli | **Ashbreak Step** · Every 5 basic hits, remove one hostile damaging status and its stacks. 6.6s cooldown. | Cinder Spire · The Bell Keeper |
| ranger / ring | Vault-Venom Seal · `unique_cinder_spire_ranger_vault` | mythic 32 | 11 attack, 103 attackRateMilli, 338 critBp | **Uncork the Vault** · A basic hit leaving at least 4 class poison stacks on the target consumes that line for 3.4 seconds of its current tick damage at once. | Cinder Spire · The Bell Keeper |
| ranger / ring | Ash Choir Signet · `unique_cinder_spire_ranger_relief` | mythic 32 | 24 hp, 3 armor, 32 attackRateMilli, 648 critBp | **Rest Between Bells** · A critical basic hit heals for 49% of Attack. 5.5s cooldown. | Cinder Spire · The Bell Keeper |

### Hunts, Rifts and signature targets · 288

| Class / slot | Piece and ID | Rarity / level | Stats | Trait | Source |
|---|---|---|---|---|---|
| warrior / ring | Brambleback Signet · `hunt_brambleback_warrior` | rare 1 | 15 hp, 4 attack, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Brambleback |
| monk / ring | Brambleback Signet · `hunt_brambleback_monk` | rare 1 | 15 hp, 4 attack, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Brambleback |
| mage / ring | Brambleback Signet · `hunt_brambleback_mage` | rare 1 | 15 hp, 4 attack, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Brambleback |
| ranger / ring | Brambleback Signet · `hunt_brambleback_ranger` | rare 1 | 15 hp, 4 attack, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Brambleback |
| warrior / boots | Gloamweaver Treads · `hunt_gloamweaver_warrior` | epic 1 | 18 hp, 140 attackRateMilli, 6 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Gloamweaver |
| monk / boots | Gloamweaver Treads · `hunt_gloamweaver_monk` | epic 1 | 18 hp, 140 attackRateMilli, 6 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Gloamweaver |
| mage / boots | Gloamweaver Treads · `hunt_gloamweaver_mage` | epic 1 | 18 hp, 140 attackRateMilli, 6 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Gloamweaver |
| ranger / boots | Gloamweaver Treads · `hunt_gloamweaver_ranger` | epic 1 | 18 hp, 140 attackRateMilli, 6 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Gloamweaver |
| warrior / gloves | Cindermaw Grips · `hunt_cindermaw_warrior` | legendary 1 | 10 attack, 600 critBp, 5 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Cindermaw |
| monk / gloves | Cindermaw Grips · `hunt_cindermaw_monk` | legendary 1 | 10 attack, 600 critBp, 5 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Cindermaw |
| mage / gloves | Cindermaw Grips · `hunt_cindermaw_mage` | legendary 1 | 10 attack, 600 critBp, 5 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Cindermaw |
| ranger / gloves | Cindermaw Grips · `hunt_cindermaw_ranger` | legendary 1 | 10 attack, 600 critBp, 5 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Cindermaw |
| warrior / chest | Ironroot Mantle · `hunt_rift_ironroot_warrior` | epic 1 | 24 hp, 5 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Ironroot Sentinel |
| monk / chest | Ironroot Mantle · `hunt_rift_ironroot_monk` | epic 1 | 24 hp, 5 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Ironroot Sentinel |
| mage / chest | Ironroot Mantle · `hunt_rift_ironroot_mage` | epic 1 | 24 hp, 5 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Ironroot Sentinel |
| ranger / chest | Ironroot Mantle · `hunt_rift_ironroot_ranger` | epic 1 | 24 hp, 5 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Ironroot Sentinel |
| warrior / ring | Glasswing Loop · `hunt_rift_glasswing_warrior` | epic 1 | 3 attack, 65 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Glasswing Wisp |
| monk / ring | Glasswing Loop · `hunt_rift_glasswing_monk` | epic 1 | 3 attack, 65 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Glasswing Wisp |
| mage / ring | Glasswing Loop · `hunt_rift_glasswing_mage` | epic 1 | 3 attack, 65 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Glasswing Wisp |
| ranger / ring | Glasswing Loop · `hunt_rift_glasswing_ranger` | epic 1 | 3 attack, 65 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Glasswing Wisp |
| monk / weapon | Brambleback Rend Wraps · `hunt_brambleback_rend_monk` | epic 9 | 18 attack, 12 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| monk / weapon | Brambleback Sweep Wraps · `hunt_brambleback_sweep_monk` | epic 9 | 18 attack, 12 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| mage / weapon | Brambleback Rend Staff · `hunt_brambleback_rend_mage` | epic 9 | 18 attack, 12 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| mage / weapon | Brambleback Sweep Staff · `hunt_brambleback_sweep_mage` | epic 9 | 18 attack, 12 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| warrior / weapon | Brambleback Rend Sword · `hunt_brambleback_rend_warrior` | epic 9 | 18 attack, 12 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| warrior / weapon | Brambleback Sweep Sword · `hunt_brambleback_sweep_warrior` | epic 9 | 18 attack, 12 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| ranger / weapon | Brambleback Rend Bow · `hunt_brambleback_rend_ranger` | epic 9 | 18 attack, 12 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| ranger / weapon | Brambleback Sweep Bow · `hunt_brambleback_sweep_ranger` | epic 9 | 18 attack, 12 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | hunt_brambleback ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| monk / weapon | Gloamweaver Rend Wraps · `hunt_gloamweaver_rend_monk` | epic 9 | 19 attack, 12 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | hunt_gloamweaver ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| mage / weapon | Gloamweaver Rend Staff · `hunt_gloamweaver_rend_mage` | epic 9 | 19 attack, 12 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | hunt_gloamweaver ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| warrior / weapon | Gloamweaver Rend Sword · `hunt_gloamweaver_rend_warrior` | epic 9 | 19 attack, 12 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | hunt_gloamweaver ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| ranger / weapon | Gloamweaver Rend Bow · `hunt_gloamweaver_rend_ranger` | epic 9 | 19 attack, 12 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | hunt_gloamweaver ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| monk / weapon | Cindermaw Sweep Wraps · `hunt_cindermaw_sweep_monk` | epic 9 | 20 attack, 12 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | hunt_cindermaw ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| mage / weapon | Cindermaw Sweep Staff · `hunt_cindermaw_sweep_mage` | epic 9 | 20 attack, 12 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | hunt_cindermaw ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| warrior / weapon | Cindermaw Sweep Sword · `hunt_cindermaw_sweep_warrior` | epic 9 | 20 attack, 12 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | hunt_cindermaw ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| ranger / weapon | Cindermaw Sweep Bow · `hunt_cindermaw_sweep_ranger` | epic 9 | 20 attack, 12 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | hunt_cindermaw ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| monk / weapon | Ironroot Sentinel Rend Wraps · `hunt_rift_ironroot_rend_monk` | epic 9 | 21 attack, 12 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | hunt_rift_ironroot ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| mage / weapon | Ironroot Sentinel Rend Staff · `hunt_rift_ironroot_rend_mage` | epic 9 | 21 attack, 12 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | hunt_rift_ironroot ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| warrior / weapon | Ironroot Sentinel Rend Sword · `hunt_rift_ironroot_rend_warrior` | epic 9 | 21 attack, 12 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | hunt_rift_ironroot ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| ranger / weapon | Ironroot Sentinel Rend Bow · `hunt_rift_ironroot_rend_ranger` | epic 9 | 21 attack, 12 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | hunt_rift_ironroot ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| monk / weapon | Glasswing Wisp Sweep Wraps · `hunt_rift_glasswing_sweep_monk` | epic 9 | 22 attack, 12 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | hunt_rift_glasswing ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| mage / weapon | Glasswing Wisp Sweep Staff · `hunt_rift_glasswing_sweep_mage` | epic 9 | 22 attack, 12 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | hunt_rift_glasswing ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| warrior / weapon | Glasswing Wisp Sweep Sword · `hunt_rift_glasswing_sweep_warrior` | epic 9 | 22 attack, 12 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | hunt_rift_glasswing ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| ranger / weapon | Glasswing Wisp Sweep Bow · `hunt_rift_glasswing_sweep_ranger` | epic 9 | 22 attack, 12 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | hunt_rift_glasswing ≥ 1 · 10%, 5, +7%, 16 · 16%, 12 |
| monk / weapon | Ashen King Rend Wraps · `ashen_king_rend_monk` | epic 9 | 23 attack, 12 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | ashen_king ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| mage / weapon | Ashen King Rend Staff · `ashen_king_rend_mage` | epic 9 | 23 attack, 12 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | ashen_king ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| warrior / weapon | Ashen King Rend Sword · `ashen_king_rend_warrior` | epic 9 | 23 attack, 12 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | ashen_king ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| ranger / weapon | Ashen King Rend Bow · `ashen_king_rend_ranger` | epic 9 | 23 attack, 12 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | ashen_king ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| monk / weapon | The Rime Sentinel Sweep Wraps · `season_hollow_frost_sweep_monk` | epic 9 | 24 attack, 12 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | season_hollow_frost ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| mage / weapon | The Rime Sentinel Sweep Staff · `season_hollow_frost_sweep_mage` | epic 9 | 24 attack, 12 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | season_hollow_frost ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| warrior / weapon | The Rime Sentinel Sweep Sword · `season_hollow_frost_sweep_warrior` | epic 9 | 24 attack, 12 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | season_hollow_frost ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| ranger / weapon | The Rime Sentinel Sweep Bow · `season_hollow_frost_sweep_ranger` | epic 9 | 24 attack, 12 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | season_hollow_frost ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| monk / weapon | The Cinder Sentinel Rend Wraps · `season_ember_wake_rend_monk` | epic 9 | 25 attack, 12 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | season_ember_wake ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| mage / weapon | The Cinder Sentinel Rend Staff · `season_ember_wake_rend_mage` | epic 9 | 25 attack, 12 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | season_ember_wake ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| warrior / weapon | The Cinder Sentinel Rend Sword · `season_ember_wake_rend_warrior` | epic 9 | 25 attack, 12 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | season_ember_wake ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| ranger / weapon | The Cinder Sentinel Rend Bow · `season_ember_wake_rend_ranger` | epic 9 | 25 attack, 12 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | season_ember_wake ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| warrior / weapon | Vanguard Trial Sweep Sword · `trial_warrior_sweep_warrior` | epic 9 | 26 attack, 12 hp | **Vanguard Trial Sweep** · Every second attack strikes two additional enemies for 84% Attack. | trial_warrior ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| monk / weapon | Ascendant Trial Rend Wraps · `trial_monk_rend_monk` | epic 9 | 27 attack, 12 hp | **Ascendant Trial Rend** · Hits apply a 4-second wound for 35% Attack per second. Stacks three times. | trial_monk ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| mage / weapon | Arcanist Trial Sweep Staff · `trial_mage_sweep_mage` | epic 9 | 28 attack, 12 hp | **Arcanist Trial Sweep** · Every second attack strikes two additional enemies for 86% Attack. | trial_mage ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| ranger / weapon | Warden Trial Rend Bow · `trial_ranger_rend_ranger` | epic 9 | 29 attack, 12 hp | **Warden Trial Rend** · Hits apply a 4-second wound for 37% Attack per second. Stacks three times. | trial_ranger ≥ 1 · 10%, 5, +7%, 12 · 16%, 9 |
| monk / weapon | Wisp Fen Rend Wraps · `wisp_fen_rend_monk` | epic 9 | 30 attack, 12 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| monk / weapon | Wisp Fen Sweep Wraps · `wisp_fen_sweep_monk` | epic 9 | 30 attack, 12 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| mage / weapon | Wisp Fen Rend Staff · `wisp_fen_rend_mage` | epic 9 | 30 attack, 12 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| mage / weapon | Wisp Fen Sweep Staff · `wisp_fen_sweep_mage` | epic 9 | 30 attack, 12 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| warrior / weapon | Wisp Fen Rend Sword · `wisp_fen_rend_warrior` | epic 9 | 30 attack, 12 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| warrior / weapon | Wisp Fen Sweep Sword · `wisp_fen_sweep_warrior` | epic 9 | 30 attack, 12 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| ranger / weapon | Wisp Fen Rend Bow · `wisp_fen_rend_ranger` | epic 9 | 30 attack, 12 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| ranger / weapon | Wisp Fen Sweep Bow · `wisp_fen_sweep_ranger` | epic 9 | 30 attack, 12 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | wisp_fen ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| monk / weapon | Cinder Spire Rend Wraps · `cinder_spire_rend_monk` | epic 9 | 31 attack, 12 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| monk / weapon | Cinder Spire Sweep Wraps · `cinder_spire_sweep_monk` | epic 9 | 31 attack, 12 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| mage / weapon | Cinder Spire Rend Staff · `cinder_spire_rend_mage` | epic 9 | 31 attack, 12 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| mage / weapon | Cinder Spire Sweep Staff · `cinder_spire_sweep_mage` | epic 9 | 31 attack, 12 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| warrior / weapon | Cinder Spire Rend Sword · `cinder_spire_rend_warrior` | epic 9 | 31 attack, 12 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| warrior / weapon | Cinder Spire Sweep Sword · `cinder_spire_sweep_warrior` | epic 9 | 31 attack, 12 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| ranger / weapon | Cinder Spire Rend Bow · `cinder_spire_rend_ranger` | epic 9 | 31 attack, 12 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| ranger / weapon | Cinder Spire Sweep Bow · `cinder_spire_sweep_ranger` | epic 9 | 31 attack, 12 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | cinder_spire ≥ 15 · 18%, 3, +7%, 8 · 24%, 6 |
| warrior / ring | Epic Brambleback Signet · `hunt_brambleback_warrior_epic` | epic 1 | 18 hp, 5 attack, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_warrior |
| warrior / ring | Legendary Brambleback Signet · `hunt_brambleback_warrior_legendary` | legendary 1 | 21 hp, 6 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_warrior |
| warrior / ring | Mythic Brambleback Signet · `hunt_brambleback_warrior_mythic` | mythic 1 | 24 hp, 7 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_warrior |
| monk / ring | Epic Brambleback Signet · `hunt_brambleback_monk_epic` | epic 1 | 18 hp, 5 attack, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_monk |
| monk / ring | Legendary Brambleback Signet · `hunt_brambleback_monk_legendary` | legendary 1 | 21 hp, 6 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_monk |
| monk / ring | Mythic Brambleback Signet · `hunt_brambleback_monk_mythic` | mythic 1 | 24 hp, 7 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_monk |
| mage / ring | Epic Brambleback Signet · `hunt_brambleback_mage_epic` | epic 1 | 18 hp, 5 attack, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_mage |
| mage / ring | Legendary Brambleback Signet · `hunt_brambleback_mage_legendary` | legendary 1 | 21 hp, 6 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_mage |
| mage / ring | Mythic Brambleback Signet · `hunt_brambleback_mage_mythic` | mythic 1 | 24 hp, 7 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_mage |
| ranger / ring | Epic Brambleback Signet · `hunt_brambleback_ranger_epic` | epic 1 | 18 hp, 5 attack, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_ranger |
| ranger / ring | Legendary Brambleback Signet · `hunt_brambleback_ranger_legendary` | legendary 1 | 21 hp, 6 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_ranger |
| ranger / ring | Mythic Brambleback Signet · `hunt_brambleback_ranger_mythic` | mythic 1 | 24 hp, 7 attack, 5 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_brambleback_ranger |
| warrior / boots | Legendary Gloamweaver Treads · `hunt_gloamweaver_warrior_legendary` | legendary 1 | 22 hp, 168 attackRateMilli, 8 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_warrior |
| warrior / boots | Mythic Gloamweaver Treads · `hunt_gloamweaver_warrior_mythic` | mythic 1 | 26 hp, 196 attackRateMilli, 9 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_warrior |
| monk / boots | Legendary Gloamweaver Treads · `hunt_gloamweaver_monk_legendary` | legendary 1 | 22 hp, 168 attackRateMilli, 8 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_monk |
| monk / boots | Mythic Gloamweaver Treads · `hunt_gloamweaver_monk_mythic` | mythic 1 | 26 hp, 196 attackRateMilli, 9 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_monk |
| mage / boots | Legendary Gloamweaver Treads · `hunt_gloamweaver_mage_legendary` | legendary 1 | 22 hp, 168 attackRateMilli, 8 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_mage |
| mage / boots | Mythic Gloamweaver Treads · `hunt_gloamweaver_mage_mythic` | mythic 1 | 26 hp, 196 attackRateMilli, 9 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_mage |
| ranger / boots | Legendary Gloamweaver Treads · `hunt_gloamweaver_ranger_legendary` | legendary 1 | 22 hp, 168 attackRateMilli, 8 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_ranger |
| ranger / boots | Mythic Gloamweaver Treads · `hunt_gloamweaver_ranger_mythic` | mythic 1 | 26 hp, 196 attackRateMilli, 9 armor | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_gloamweaver_ranger |
| warrior / gloves | Mythic Cindermaw Grips · `hunt_cindermaw_warrior_mythic` | mythic 1 | 12 attack, 720 critBp, 6 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_cindermaw_warrior |
| monk / gloves | Mythic Cindermaw Grips · `hunt_cindermaw_monk_mythic` | mythic 1 | 12 attack, 720 critBp, 6 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_cindermaw_monk |
| mage / gloves | Mythic Cindermaw Grips · `hunt_cindermaw_mage_mythic` | mythic 1 | 12 attack, 720 critBp, 6 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_cindermaw_mage |
| ranger / gloves | Mythic Cindermaw Grips · `hunt_cindermaw_ranger_mythic` | mythic 1 | 12 attack, 720 critBp, 6 armor | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_cindermaw_ranger |
| warrior / chest | Legendary Ironroot Mantle · `hunt_rift_ironroot_warrior_legendary` | legendary 1 | 29 hp, 6 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_warrior |
| warrior / chest | Mythic Ironroot Mantle · `hunt_rift_ironroot_warrior_mythic` | mythic 1 | 34 hp, 7 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_warrior |
| monk / chest | Legendary Ironroot Mantle · `hunt_rift_ironroot_monk_legendary` | legendary 1 | 29 hp, 6 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_monk |
| monk / chest | Mythic Ironroot Mantle · `hunt_rift_ironroot_monk_mythic` | mythic 1 | 34 hp, 7 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_monk |
| mage / chest | Legendary Ironroot Mantle · `hunt_rift_ironroot_mage_legendary` | legendary 1 | 29 hp, 6 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_mage |
| mage / chest | Mythic Ironroot Mantle · `hunt_rift_ironroot_mage_mythic` | mythic 1 | 34 hp, 7 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_mage |
| ranger / chest | Legendary Ironroot Mantle · `hunt_rift_ironroot_ranger_legendary` | legendary 1 | 29 hp, 6 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_ranger |
| ranger / chest | Mythic Ironroot Mantle · `hunt_rift_ironroot_ranger_mythic` | mythic 1 | 34 hp, 7 armor | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_ironroot_ranger |
| warrior / ring | Legendary Glasswing Loop · `hunt_rift_glasswing_warrior_legendary` | legendary 1 | 4 attack, 78 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_warrior |
| warrior / ring | Mythic Glasswing Loop · `hunt_rift_glasswing_warrior_mythic` | mythic 1 | 5 attack, 91 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_warrior |
| monk / ring | Legendary Glasswing Loop · `hunt_rift_glasswing_monk_legendary` | legendary 1 | 4 attack, 78 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_monk |
| monk / ring | Mythic Glasswing Loop · `hunt_rift_glasswing_monk_mythic` | mythic 1 | 5 attack, 91 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_monk |
| mage / ring | Legendary Glasswing Loop · `hunt_rift_glasswing_mage_legendary` | legendary 1 | 4 attack, 78 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_mage |
| mage / ring | Mythic Glasswing Loop · `hunt_rift_glasswing_mage_mythic` | mythic 1 | 5 attack, 91 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_mage |
| ranger / ring | Legendary Glasswing Loop · `hunt_rift_glasswing_ranger_legendary` | legendary 1 | 4 attack, 78 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_ranger |
| ranger / ring | Mythic Glasswing Loop · `hunt_rift_glasswing_ranger_mythic` | mythic 1 | 5 attack, 91 attackRateMilli | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_glasswing_ranger |
| monk / weapon | Legendary Brambleback Rend Wraps · `hunt_brambleback_rend_monk_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_monk |
| monk / weapon | Mythic Brambleback Rend Wraps · `hunt_brambleback_rend_monk_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_monk |
| monk / weapon | Legendary Brambleback Sweep Wraps · `hunt_brambleback_sweep_monk_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_monk |
| monk / weapon | Mythic Brambleback Sweep Wraps · `hunt_brambleback_sweep_monk_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_monk |
| mage / weapon | Legendary Brambleback Rend Staff · `hunt_brambleback_rend_mage_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_mage |
| mage / weapon | Mythic Brambleback Rend Staff · `hunt_brambleback_rend_mage_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_mage |
| mage / weapon | Legendary Brambleback Sweep Staff · `hunt_brambleback_sweep_mage_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_mage |
| mage / weapon | Mythic Brambleback Sweep Staff · `hunt_brambleback_sweep_mage_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_mage |
| warrior / weapon | Legendary Brambleback Rend Sword · `hunt_brambleback_rend_warrior_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_warrior |
| warrior / weapon | Mythic Brambleback Rend Sword · `hunt_brambleback_rend_warrior_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_warrior |
| warrior / weapon | Legendary Brambleback Sweep Sword · `hunt_brambleback_sweep_warrior_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_warrior |
| warrior / weapon | Mythic Brambleback Sweep Sword · `hunt_brambleback_sweep_warrior_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_warrior |
| ranger / weapon | Legendary Brambleback Rend Bow · `hunt_brambleback_rend_ranger_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_ranger |
| ranger / weapon | Mythic Brambleback Rend Bow · `hunt_brambleback_rend_ranger_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Rend** · Hits apply a 4-second wound for 26% Attack per second. Stacks three times. | Promote hunt_brambleback_rend_ranger |
| ranger / weapon | Legendary Brambleback Sweep Bow · `hunt_brambleback_sweep_ranger_legendary` | legendary 9 | 22 attack, 15 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_ranger |
| ranger / weapon | Mythic Brambleback Sweep Bow · `hunt_brambleback_sweep_ranger_mythic` | mythic 9 | 26 attack, 17 hp | **Brambleback Sweep** · Every second attack strikes two additional enemies for 76% Attack. | Promote hunt_brambleback_sweep_ranger |
| monk / weapon | Legendary Gloamweaver Rend Wraps · `hunt_gloamweaver_rend_monk_legendary` | legendary 9 | 23 attack, 15 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_monk |
| monk / weapon | Mythic Gloamweaver Rend Wraps · `hunt_gloamweaver_rend_monk_mythic` | mythic 9 | 27 attack, 17 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_monk |
| mage / weapon | Legendary Gloamweaver Rend Staff · `hunt_gloamweaver_rend_mage_legendary` | legendary 9 | 23 attack, 15 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_mage |
| mage / weapon | Mythic Gloamweaver Rend Staff · `hunt_gloamweaver_rend_mage_mythic` | mythic 9 | 27 attack, 17 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_mage |
| warrior / weapon | Legendary Gloamweaver Rend Sword · `hunt_gloamweaver_rend_warrior_legendary` | legendary 9 | 23 attack, 15 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_warrior |
| warrior / weapon | Mythic Gloamweaver Rend Sword · `hunt_gloamweaver_rend_warrior_mythic` | mythic 9 | 27 attack, 17 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_warrior |
| ranger / weapon | Legendary Gloamweaver Rend Bow · `hunt_gloamweaver_rend_ranger_legendary` | legendary 9 | 23 attack, 15 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_ranger |
| ranger / weapon | Mythic Gloamweaver Rend Bow · `hunt_gloamweaver_rend_ranger_mythic` | mythic 9 | 27 attack, 17 hp | **Gloamweaver Rend** · Hits apply a 4-second wound for 27% Attack per second. Stacks three times. | Promote hunt_gloamweaver_rend_ranger |
| monk / weapon | Legendary Cindermaw Sweep Wraps · `hunt_cindermaw_sweep_monk_legendary` | legendary 9 | 24 attack, 15 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_monk |
| monk / weapon | Mythic Cindermaw Sweep Wraps · `hunt_cindermaw_sweep_monk_mythic` | mythic 9 | 28 attack, 17 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_monk |
| mage / weapon | Legendary Cindermaw Sweep Staff · `hunt_cindermaw_sweep_mage_legendary` | legendary 9 | 24 attack, 15 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_mage |
| mage / weapon | Mythic Cindermaw Sweep Staff · `hunt_cindermaw_sweep_mage_mythic` | mythic 9 | 28 attack, 17 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_mage |
| warrior / weapon | Legendary Cindermaw Sweep Sword · `hunt_cindermaw_sweep_warrior_legendary` | legendary 9 | 24 attack, 15 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_warrior |
| warrior / weapon | Mythic Cindermaw Sweep Sword · `hunt_cindermaw_sweep_warrior_mythic` | mythic 9 | 28 attack, 17 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_warrior |
| ranger / weapon | Legendary Cindermaw Sweep Bow · `hunt_cindermaw_sweep_ranger_legendary` | legendary 9 | 24 attack, 15 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_ranger |
| ranger / weapon | Mythic Cindermaw Sweep Bow · `hunt_cindermaw_sweep_ranger_mythic` | mythic 9 | 28 attack, 17 hp | **Cindermaw Sweep** · Every second attack strikes two additional enemies for 78% Attack. | Promote hunt_cindermaw_sweep_ranger |
| monk / weapon | Legendary Ironroot Sentinel Rend Wraps · `hunt_rift_ironroot_rend_monk_legendary` | legendary 9 | 26 attack, 15 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_monk |
| monk / weapon | Mythic Ironroot Sentinel Rend Wraps · `hunt_rift_ironroot_rend_monk_mythic` | mythic 9 | 30 attack, 17 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_monk |
| mage / weapon | Legendary Ironroot Sentinel Rend Staff · `hunt_rift_ironroot_rend_mage_legendary` | legendary 9 | 26 attack, 15 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_mage |
| mage / weapon | Mythic Ironroot Sentinel Rend Staff · `hunt_rift_ironroot_rend_mage_mythic` | mythic 9 | 30 attack, 17 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_mage |
| warrior / weapon | Legendary Ironroot Sentinel Rend Sword · `hunt_rift_ironroot_rend_warrior_legendary` | legendary 9 | 26 attack, 15 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_warrior |
| warrior / weapon | Mythic Ironroot Sentinel Rend Sword · `hunt_rift_ironroot_rend_warrior_mythic` | mythic 9 | 30 attack, 17 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_warrior |
| ranger / weapon | Legendary Ironroot Sentinel Rend Bow · `hunt_rift_ironroot_rend_ranger_legendary` | legendary 9 | 26 attack, 15 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_ranger |
| ranger / weapon | Mythic Ironroot Sentinel Rend Bow · `hunt_rift_ironroot_rend_ranger_mythic` | mythic 9 | 30 attack, 17 hp | **Ironroot Sentinel Rend** · Hits apply a 4-second wound for 29% Attack per second. Stacks three times. | Promote hunt_rift_ironroot_rend_ranger |
| monk / weapon | Legendary Glasswing Wisp Sweep Wraps · `hunt_rift_glasswing_sweep_monk_legendary` | legendary 9 | 27 attack, 15 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_monk |
| monk / weapon | Mythic Glasswing Wisp Sweep Wraps · `hunt_rift_glasswing_sweep_monk_mythic` | mythic 9 | 31 attack, 17 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_monk |
| mage / weapon | Legendary Glasswing Wisp Sweep Staff · `hunt_rift_glasswing_sweep_mage_legendary` | legendary 9 | 27 attack, 15 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_mage |
| mage / weapon | Mythic Glasswing Wisp Sweep Staff · `hunt_rift_glasswing_sweep_mage_mythic` | mythic 9 | 31 attack, 17 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_mage |
| warrior / weapon | Legendary Glasswing Wisp Sweep Sword · `hunt_rift_glasswing_sweep_warrior_legendary` | legendary 9 | 27 attack, 15 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_warrior |
| warrior / weapon | Mythic Glasswing Wisp Sweep Sword · `hunt_rift_glasswing_sweep_warrior_mythic` | mythic 9 | 31 attack, 17 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_warrior |
| ranger / weapon | Legendary Glasswing Wisp Sweep Bow · `hunt_rift_glasswing_sweep_ranger_legendary` | legendary 9 | 27 attack, 15 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_ranger |
| ranger / weapon | Mythic Glasswing Wisp Sweep Bow · `hunt_rift_glasswing_sweep_ranger_mythic` | mythic 9 | 31 attack, 17 hp | **Glasswing Wisp Sweep** · Every second attack strikes two additional enemies for 80% Attack. | Promote hunt_rift_glasswing_sweep_ranger |
| monk / weapon | Legendary Ashen King Rend Wraps · `ashen_king_rend_monk_legendary` | legendary 9 | 28 attack, 15 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_monk |
| monk / weapon | Mythic Ashen King Rend Wraps · `ashen_king_rend_monk_mythic` | mythic 9 | 33 attack, 17 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_monk |
| mage / weapon | Legendary Ashen King Rend Staff · `ashen_king_rend_mage_legendary` | legendary 9 | 28 attack, 15 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_mage |
| mage / weapon | Mythic Ashen King Rend Staff · `ashen_king_rend_mage_mythic` | mythic 9 | 33 attack, 17 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_mage |
| warrior / weapon | Legendary Ashen King Rend Sword · `ashen_king_rend_warrior_legendary` | legendary 9 | 28 attack, 15 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_warrior |
| warrior / weapon | Mythic Ashen King Rend Sword · `ashen_king_rend_warrior_mythic` | mythic 9 | 33 attack, 17 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_warrior |
| ranger / weapon | Legendary Ashen King Rend Bow · `ashen_king_rend_ranger_legendary` | legendary 9 | 28 attack, 15 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_ranger |
| ranger / weapon | Mythic Ashen King Rend Bow · `ashen_king_rend_ranger_mythic` | mythic 9 | 33 attack, 17 hp | **Ashen King Rend** · Hits apply a 4-second wound for 31% Attack per second. Stacks three times. | Promote ashen_king_rend_ranger |
| monk / weapon | Legendary The Rime Sentinel Sweep Wraps · `season_hollow_frost_sweep_monk_legendary` | legendary 9 | 29 attack, 15 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_monk |
| monk / weapon | Mythic The Rime Sentinel Sweep Wraps · `season_hollow_frost_sweep_monk_mythic` | mythic 9 | 34 attack, 17 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_monk |
| mage / weapon | Legendary The Rime Sentinel Sweep Staff · `season_hollow_frost_sweep_mage_legendary` | legendary 9 | 29 attack, 15 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_mage |
| mage / weapon | Mythic The Rime Sentinel Sweep Staff · `season_hollow_frost_sweep_mage_mythic` | mythic 9 | 34 attack, 17 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_mage |
| warrior / weapon | Legendary The Rime Sentinel Sweep Sword · `season_hollow_frost_sweep_warrior_legendary` | legendary 9 | 29 attack, 15 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_warrior |
| warrior / weapon | Mythic The Rime Sentinel Sweep Sword · `season_hollow_frost_sweep_warrior_mythic` | mythic 9 | 34 attack, 17 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_warrior |
| ranger / weapon | Legendary The Rime Sentinel Sweep Bow · `season_hollow_frost_sweep_ranger_legendary` | legendary 9 | 29 attack, 15 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_ranger |
| ranger / weapon | Mythic The Rime Sentinel Sweep Bow · `season_hollow_frost_sweep_ranger_mythic` | mythic 9 | 34 attack, 17 hp | **The Rime Sentinel Sweep** · Every second attack strikes two additional enemies for 82% Attack. | Promote season_hollow_frost_sweep_ranger |
| monk / weapon | Legendary The Cinder Sentinel Rend Wraps · `season_ember_wake_rend_monk_legendary` | legendary 9 | 30 attack, 15 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_monk |
| monk / weapon | Mythic The Cinder Sentinel Rend Wraps · `season_ember_wake_rend_monk_mythic` | mythic 9 | 35 attack, 17 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_monk |
| mage / weapon | Legendary The Cinder Sentinel Rend Staff · `season_ember_wake_rend_mage_legendary` | legendary 9 | 30 attack, 15 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_mage |
| mage / weapon | Mythic The Cinder Sentinel Rend Staff · `season_ember_wake_rend_mage_mythic` | mythic 9 | 35 attack, 17 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_mage |
| warrior / weapon | Legendary The Cinder Sentinel Rend Sword · `season_ember_wake_rend_warrior_legendary` | legendary 9 | 30 attack, 15 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_warrior |
| warrior / weapon | Mythic The Cinder Sentinel Rend Sword · `season_ember_wake_rend_warrior_mythic` | mythic 9 | 35 attack, 17 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_warrior |
| ranger / weapon | Legendary The Cinder Sentinel Rend Bow · `season_ember_wake_rend_ranger_legendary` | legendary 9 | 30 attack, 15 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_ranger |
| ranger / weapon | Mythic The Cinder Sentinel Rend Bow · `season_ember_wake_rend_ranger_mythic` | mythic 9 | 35 attack, 17 hp | **The Cinder Sentinel Rend** · Hits apply a 4-second wound for 33% Attack per second. Stacks three times. | Promote season_ember_wake_rend_ranger |
| warrior / weapon | Legendary Vanguard Trial Sweep Sword · `trial_warrior_sweep_warrior_legendary` | legendary 9 | 32 attack, 15 hp | **Vanguard Trial Sweep** · Every second attack strikes two additional enemies for 84% Attack. | Promote trial_warrior_sweep_warrior |
| warrior / weapon | Mythic Vanguard Trial Sweep Sword · `trial_warrior_sweep_warrior_mythic` | mythic 9 | 37 attack, 17 hp | **Vanguard Trial Sweep** · Every second attack strikes two additional enemies for 84% Attack. | Promote trial_warrior_sweep_warrior |
| monk / weapon | Legendary Ascendant Trial Rend Wraps · `trial_monk_rend_monk_legendary` | legendary 9 | 33 attack, 15 hp | **Ascendant Trial Rend** · Hits apply a 4-second wound for 35% Attack per second. Stacks three times. | Promote trial_monk_rend_monk |
| monk / weapon | Mythic Ascendant Trial Rend Wraps · `trial_monk_rend_monk_mythic` | mythic 9 | 38 attack, 17 hp | **Ascendant Trial Rend** · Hits apply a 4-second wound for 35% Attack per second. Stacks three times. | Promote trial_monk_rend_monk |
| mage / weapon | Legendary Arcanist Trial Sweep Staff · `trial_mage_sweep_mage_legendary` | legendary 9 | 34 attack, 15 hp | **Arcanist Trial Sweep** · Every second attack strikes two additional enemies for 86% Attack. | Promote trial_mage_sweep_mage |
| mage / weapon | Mythic Arcanist Trial Sweep Staff · `trial_mage_sweep_mage_mythic` | mythic 9 | 40 attack, 17 hp | **Arcanist Trial Sweep** · Every second attack strikes two additional enemies for 86% Attack. | Promote trial_mage_sweep_mage |
| ranger / weapon | Legendary Warden Trial Rend Bow · `trial_ranger_rend_ranger_legendary` | legendary 9 | 35 attack, 15 hp | **Warden Trial Rend** · Hits apply a 4-second wound for 37% Attack per second. Stacks three times. | Promote trial_ranger_rend_ranger |
| ranger / weapon | Mythic Warden Trial Rend Bow · `trial_ranger_rend_ranger_mythic` | mythic 9 | 41 attack, 17 hp | **Warden Trial Rend** · Hits apply a 4-second wound for 37% Attack per second. Stacks three times. | Promote trial_ranger_rend_ranger |
| monk / weapon | Legendary Wisp Fen Rend Wraps · `wisp_fen_rend_monk_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_monk |
| monk / weapon | Mythic Wisp Fen Rend Wraps · `wisp_fen_rend_monk_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_monk |
| monk / weapon | Legendary Wisp Fen Sweep Wraps · `wisp_fen_sweep_monk_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_monk |
| monk / weapon | Mythic Wisp Fen Sweep Wraps · `wisp_fen_sweep_monk_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_monk |
| mage / weapon | Legendary Wisp Fen Rend Staff · `wisp_fen_rend_mage_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_mage |
| mage / weapon | Mythic Wisp Fen Rend Staff · `wisp_fen_rend_mage_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_mage |
| mage / weapon | Legendary Wisp Fen Sweep Staff · `wisp_fen_sweep_mage_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_mage |
| mage / weapon | Mythic Wisp Fen Sweep Staff · `wisp_fen_sweep_mage_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_mage |
| warrior / weapon | Legendary Wisp Fen Rend Sword · `wisp_fen_rend_warrior_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_warrior |
| warrior / weapon | Mythic Wisp Fen Rend Sword · `wisp_fen_rend_warrior_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_warrior |
| warrior / weapon | Legendary Wisp Fen Sweep Sword · `wisp_fen_sweep_warrior_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_warrior |
| warrior / weapon | Mythic Wisp Fen Sweep Sword · `wisp_fen_sweep_warrior_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_warrior |
| ranger / weapon | Legendary Wisp Fen Rend Bow · `wisp_fen_rend_ranger_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_ranger |
| ranger / weapon | Mythic Wisp Fen Rend Bow · `wisp_fen_rend_ranger_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Rend** · Hits apply a 4-second wound for 38% Attack per second. Stacks three times. | Promote wisp_fen_rend_ranger |
| ranger / weapon | Legendary Wisp Fen Sweep Bow · `wisp_fen_sweep_ranger_legendary` | legendary 9 | 36 attack, 15 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_ranger |
| ranger / weapon | Mythic Wisp Fen Sweep Bow · `wisp_fen_sweep_ranger_mythic` | mythic 9 | 42 attack, 17 hp | **Wisp Fen Sweep** · Every second attack strikes two additional enemies for 88% Attack. | Promote wisp_fen_sweep_ranger |
| monk / weapon | Legendary Cinder Spire Rend Wraps · `cinder_spire_rend_monk_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_monk |
| monk / weapon | Mythic Cinder Spire Rend Wraps · `cinder_spire_rend_monk_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_monk |
| monk / weapon | Legendary Cinder Spire Sweep Wraps · `cinder_spire_sweep_monk_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_monk |
| monk / weapon | Mythic Cinder Spire Sweep Wraps · `cinder_spire_sweep_monk_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_monk |
| mage / weapon | Legendary Cinder Spire Rend Staff · `cinder_spire_rend_mage_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_mage |
| mage / weapon | Mythic Cinder Spire Rend Staff · `cinder_spire_rend_mage_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_mage |
| mage / weapon | Legendary Cinder Spire Sweep Staff · `cinder_spire_sweep_mage_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_mage |
| mage / weapon | Mythic Cinder Spire Sweep Staff · `cinder_spire_sweep_mage_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_mage |
| warrior / weapon | Legendary Cinder Spire Rend Sword · `cinder_spire_rend_warrior_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_warrior |
| warrior / weapon | Mythic Cinder Spire Rend Sword · `cinder_spire_rend_warrior_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_warrior |
| warrior / weapon | Legendary Cinder Spire Sweep Sword · `cinder_spire_sweep_warrior_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_warrior |
| warrior / weapon | Mythic Cinder Spire Sweep Sword · `cinder_spire_sweep_warrior_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_warrior |
| ranger / weapon | Legendary Cinder Spire Rend Bow · `cinder_spire_rend_ranger_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_ranger |
| ranger / weapon | Mythic Cinder Spire Rend Bow · `cinder_spire_rend_ranger_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Rend** · Hits apply a 4-second wound for 39% Attack per second. Stacks three times. | Promote cinder_spire_rend_ranger |
| ranger / weapon | Legendary Cinder Spire Sweep Bow · `cinder_spire_sweep_ranger_legendary` | legendary 9 | 38 attack, 15 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_ranger |
| ranger / weapon | Mythic Cinder Spire Sweep Bow · `cinder_spire_sweep_ranger_mythic` | mythic 9 | 44 attack, 17 hp | **Cinder Spire Sweep** · Every second attack strikes two additional enemies for 89% Attack. | Promote cinder_spire_sweep_ranger |
| warrior / head | Mossfang Hood · `hunt_mossfang_warrior` | rare 1 | 3 attack, 12 hp, 400 critBp, 2 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Mossfang |
| warrior / head | Epic Mossfang Hood · `hunt_mossfang_warrior_epic` | epic 1 | 4 attack, 15 hp, 480 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_warrior |
| warrior / head | Legendary Mossfang Hood · `hunt_mossfang_warrior_legendary` | legendary 1 | 5 attack, 17 hp, 560 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_warrior |
| warrior / head | Mythic Mossfang Hood · `hunt_mossfang_warrior_mythic` | mythic 1 | 5 attack, 20 hp, 640 critBp, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_warrior |
| monk / head | Mossfang Hood · `hunt_mossfang_monk` | rare 1 | 3 attack, 12 hp, 400 critBp, 2 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Mossfang |
| monk / head | Epic Mossfang Hood · `hunt_mossfang_monk_epic` | epic 1 | 4 attack, 15 hp, 480 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_monk |
| monk / head | Legendary Mossfang Hood · `hunt_mossfang_monk_legendary` | legendary 1 | 5 attack, 17 hp, 560 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_monk |
| monk / head | Mythic Mossfang Hood · `hunt_mossfang_monk_mythic` | mythic 1 | 5 attack, 20 hp, 640 critBp, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_monk |
| mage / head | Mossfang Hood · `hunt_mossfang_mage` | rare 1 | 3 attack, 12 hp, 400 critBp, 2 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Mossfang |
| mage / head | Epic Mossfang Hood · `hunt_mossfang_mage_epic` | epic 1 | 4 attack, 15 hp, 480 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_mage |
| mage / head | Legendary Mossfang Hood · `hunt_mossfang_mage_legendary` | legendary 1 | 5 attack, 17 hp, 560 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_mage |
| mage / head | Mythic Mossfang Hood · `hunt_mossfang_mage_mythic` | mythic 1 | 5 attack, 20 hp, 640 critBp, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_mage |
| ranger / head | Mossfang Hood · `hunt_mossfang_ranger` | rare 1 | 3 attack, 12 hp, 400 critBp, 2 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Hunt · Mossfang |
| ranger / head | Epic Mossfang Hood · `hunt_mossfang_ranger_epic` | epic 1 | 4 attack, 15 hp, 480 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_ranger |
| ranger / head | Legendary Mossfang Hood · `hunt_mossfang_ranger_legendary` | legendary 1 | 5 attack, 17 hp, 560 critBp, 3 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_ranger |
| ranger / head | Mythic Mossfang Hood · `hunt_mossfang_ranger_mythic` | mythic 1 | 5 attack, 20 hp, 640 critBp, 4 armor | **Briar Revenge** · 35% chance to retaliate after taking health damage for 35% attack. 2s cooldown. | Promote hunt_mossfang_ranger |
| warrior / chest | Barkbreaker Cuirass · `hunt_barkbreaker_warrior` | epic 1 | 55 hp, 14 armor, 3 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Barkbreaker |
| warrior / chest | Legendary Barkbreaker Cuirass · `hunt_barkbreaker_warrior_legendary` | legendary 1 | 66 hp, 17 armor, 4 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_warrior |
| warrior / chest | Mythic Barkbreaker Cuirass · `hunt_barkbreaker_warrior_mythic` | mythic 1 | 77 hp, 20 armor, 5 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_warrior |
| monk / chest | Barkbreaker Cuirass · `hunt_barkbreaker_monk` | epic 1 | 55 hp, 14 armor, 3 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Barkbreaker |
| monk / chest | Legendary Barkbreaker Cuirass · `hunt_barkbreaker_monk_legendary` | legendary 1 | 66 hp, 17 armor, 4 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_monk |
| monk / chest | Mythic Barkbreaker Cuirass · `hunt_barkbreaker_monk_mythic` | mythic 1 | 77 hp, 20 armor, 5 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_monk |
| mage / chest | Barkbreaker Cuirass · `hunt_barkbreaker_mage` | epic 1 | 55 hp, 14 armor, 3 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Barkbreaker |
| mage / chest | Legendary Barkbreaker Cuirass · `hunt_barkbreaker_mage_legendary` | legendary 1 | 66 hp, 17 armor, 4 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_mage |
| mage / chest | Mythic Barkbreaker Cuirass · `hunt_barkbreaker_mage_mythic` | mythic 1 | 77 hp, 20 armor, 5 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_mage |
| ranger / chest | Barkbreaker Cuirass · `hunt_barkbreaker_ranger` | epic 1 | 55 hp, 14 armor, 3 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Hunt · Barkbreaker |
| ranger / chest | Legendary Barkbreaker Cuirass · `hunt_barkbreaker_ranger_legendary` | legendary 1 | 66 hp, 17 armor, 4 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_ranger |
| ranger / chest | Mythic Barkbreaker Cuirass · `hunt_barkbreaker_ranger_mythic` | mythic 1 | 77 hp, 20 armor, 5 attack | **Silkstep** · Every fourth hit grants +15% attack speed for 3s. | Promote hunt_barkbreaker_ranger |
| warrior / boots | Ashrunner Greaves · `hunt_ashrunner_warrior` | legendary 1 | 30 hp, 10 armor, 180 attackRateMilli, 300 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Ashrunner |
| warrior / boots | Mythic Ashrunner Greaves · `hunt_ashrunner_warrior_mythic` | mythic 1 | 36 hp, 12 armor, 216 attackRateMilli, 360 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_ashrunner_warrior |
| monk / boots | Ashrunner Greaves · `hunt_ashrunner_monk` | legendary 1 | 30 hp, 10 armor, 180 attackRateMilli, 300 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Ashrunner |
| monk / boots | Mythic Ashrunner Greaves · `hunt_ashrunner_monk_mythic` | mythic 1 | 36 hp, 12 armor, 216 attackRateMilli, 360 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_ashrunner_monk |
| mage / boots | Ashrunner Greaves · `hunt_ashrunner_mage` | legendary 1 | 30 hp, 10 armor, 180 attackRateMilli, 300 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Ashrunner |
| mage / boots | Mythic Ashrunner Greaves · `hunt_ashrunner_mage_mythic` | mythic 1 | 36 hp, 12 armor, 216 attackRateMilli, 360 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_ashrunner_mage |
| ranger / boots | Ashrunner Greaves · `hunt_ashrunner_ranger` | legendary 1 | 30 hp, 10 armor, 180 attackRateMilli, 300 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Hunt · Ashrunner |
| ranger / boots | Mythic Ashrunner Greaves · `hunt_ashrunner_ranger_mythic` | mythic 1 | 36 hp, 12 armor, 216 attackRateMilli, 360 critBp | **Cinderclaw** · Every fourth attack deals 50% attack as magic damage to all living enemies. | Promote hunt_ashrunner_ranger |
| warrior / gloves | Cairn Gauntlets · `hunt_rift_cairn_warrior` | epic 1 | 5 attack, 180 attackRateMilli, 8 armor, 800 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Cairn Colossus |
| warrior / gloves | Legendary Cairn Gauntlets · `hunt_rift_cairn_warrior_legendary` | legendary 1 | 6 attack, 216 attackRateMilli, 10 armor, 960 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_warrior |
| warrior / gloves | Mythic Cairn Gauntlets · `hunt_rift_cairn_warrior_mythic` | mythic 1 | 7 attack, 252 attackRateMilli, 12 armor, 1120 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_warrior |
| monk / gloves | Cairn Gauntlets · `hunt_rift_cairn_monk` | epic 1 | 5 attack, 180 attackRateMilli, 8 armor, 800 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Cairn Colossus |
| monk / gloves | Legendary Cairn Gauntlets · `hunt_rift_cairn_monk_legendary` | legendary 1 | 6 attack, 216 attackRateMilli, 10 armor, 960 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_monk |
| monk / gloves | Mythic Cairn Gauntlets · `hunt_rift_cairn_monk_mythic` | mythic 1 | 7 attack, 252 attackRateMilli, 12 armor, 1120 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_monk |
| mage / gloves | Cairn Gauntlets · `hunt_rift_cairn_mage` | epic 1 | 5 attack, 180 attackRateMilli, 8 armor, 800 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Cairn Colossus |
| mage / gloves | Legendary Cairn Gauntlets · `hunt_rift_cairn_mage_legendary` | legendary 1 | 6 attack, 216 attackRateMilli, 10 armor, 960 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_mage |
| mage / gloves | Mythic Cairn Gauntlets · `hunt_rift_cairn_mage_mythic` | mythic 1 | 7 attack, 252 attackRateMilli, 12 armor, 1120 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_mage |
| ranger / gloves | Cairn Gauntlets · `hunt_rift_cairn_ranger` | epic 1 | 5 attack, 180 attackRateMilli, 8 armor, 800 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Rift · Cairn Colossus |
| ranger / gloves | Legendary Cairn Gauntlets · `hunt_rift_cairn_ranger_legendary` | legendary 1 | 6 attack, 216 attackRateMilli, 10 armor, 960 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_ranger |
| ranger / gloves | Mythic Cairn Gauntlets · `hunt_rift_cairn_ranger_mythic` | mythic 1 | 7 attack, 252 attackRateMilli, 12 armor, 1120 critBp | **Deep Roots** · Every fifth hit heals for 30% of attack. 2s cooldown. | Promote hunt_rift_cairn_ranger |
| warrior / head | Emberveil Crown · `hunt_rift_emberveil_warrior` | epic 1 | 30 hp, 8 armor, 300 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Emberveil Seer |
| warrior / head | Legendary Emberveil Crown · `hunt_rift_emberveil_warrior_legendary` | legendary 1 | 36 hp, 10 armor, 360 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_warrior |
| warrior / head | Mythic Emberveil Crown · `hunt_rift_emberveil_warrior_mythic` | mythic 1 | 42 hp, 12 armor, 420 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_warrior |
| monk / head | Emberveil Crown · `hunt_rift_emberveil_monk` | epic 1 | 30 hp, 8 armor, 300 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Emberveil Seer |
| monk / head | Legendary Emberveil Crown · `hunt_rift_emberveil_monk_legendary` | legendary 1 | 36 hp, 10 armor, 360 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_monk |
| monk / head | Mythic Emberveil Crown · `hunt_rift_emberveil_monk_mythic` | mythic 1 | 42 hp, 12 armor, 420 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_monk |
| mage / head | Emberveil Crown · `hunt_rift_emberveil_mage` | epic 1 | 30 hp, 8 armor, 300 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Emberveil Seer |
| mage / head | Legendary Emberveil Crown · `hunt_rift_emberveil_mage_legendary` | legendary 1 | 36 hp, 10 armor, 360 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_mage |
| mage / head | Mythic Emberveil Crown · `hunt_rift_emberveil_mage_mythic` | mythic 1 | 42 hp, 12 armor, 420 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_mage |
| ranger / head | Emberveil Crown · `hunt_rift_emberveil_ranger` | epic 1 | 30 hp, 8 armor, 300 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Rift · Emberveil Seer |
| ranger / head | Legendary Emberveil Crown · `hunt_rift_emberveil_ranger_legendary` | legendary 1 | 36 hp, 10 armor, 360 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_ranger |
| ranger / head | Mythic Emberveil Crown · `hunt_rift_emberveil_ranger_mythic` | mythic 1 | 42 hp, 12 armor, 420 critBp | **Glass Echo** · Hits have a 20% chance to echo for 40% of attack as magic damage. | Promote hunt_rift_emberveil_ranger |

## Combat paths

Counters and banks belong to one hero and clear at fight start. Only basic attacks advance hit counters. Consecutive hits reset on switching targets. Direct attacks use the normal damage, armor and critical hit rules. Ward sources share one pool up to the largest cap. Class effects resolve first, then equipment in slot order and set thresholds. One release never rolls a new basic attack. Fork rows cost one point for either choice. The separate first-Hunt point buys one utility.

### warrior · Red Blade

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Notching Cut** · Every third hit cuts again for 45% attack. | — |
| 5 | **Red Blade · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Sword Grip** · +3 Attack and +2% critical chance. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Open Wound** · Hits have a 35% chance to cause bleeding for 18% attack each second for 5s. Stacks twice. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Sever** · At two Open Wound stacks, consume both and immediately deal three times their combined tick damage. | — |
| 32 | **Notching Cut II** · Every third hit cuts again for 55% attack. Previous rank: 45% Attack. | — |
| 35 | **Notching Cut III** · Every third hit cuts again for 65% attack. Previous rank: 55% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Notching Cut IV** · Every third hit cuts again for 75% attack. Previous rank: 65% Attack. | — |
| Hunt | **Red Blade · Pursuit** · Critical hits heal 10% Attack, 4s cooldown. | **Red Blade · Shelter** · Open with 2% max HP ward. |

### warrior · Shieldwall

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Shield Riposte** · After taking health damage, strike back for 45% attack. Once every 4s. | — |
| 5 | **Shieldwall · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Brace** · +4 Armor and +15 max HP. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Shield Sweep** · Every fourth attack deals 30% attack to every surviving enemy. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Blood Price** · Ripostes and other direct hits deal 18% more damage against foes at or below 35% HP. | — |
| 32 | **Shield Riposte II** · After taking health damage, strike back for 55% attack. Once every 4s. Previous rank: 45% Attack. | — |
| 35 | **Shield Riposte III** · After taking health damage, strike back for 65% attack. Once every 4s. Previous rank: 55% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Shield Riposte IV** · After taking health damage, strike back for 75% attack. Once every 4s. Previous rank: 65% Attack. | — |
| Hunt | **Shieldwall · Pursuit** · Every fifth hit delays the next attack by 110ms, 5s cooldown. | **Shieldwall · Shelter** · Open with 2% max HP ward. |

### warrior · Ironbound

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Ironbound** · Start with 4% max HP ward. Every fourth attack restores 15% Attack as ward, capped at 6% max HP. | — |
| 5 | **Ironbound · Release** · Absorbing damage stores one charge (max 3). Spend three on your next hit for 60% Attack plus Armor, capped at 100% Attack. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hot iron** · Instead of saving three charges, consume one with 10% Attack in ward for 28% Attack plus Armor, capped at 48% Attack. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Ironbound · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Ironbound · Pursuit** · Every fourth hit heals 12% Attack, 4s cooldown. | **Ironbound · Shelter** · Open with 2% max HP ward. |

### warrior · Breaker

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Breaker** · Ignore 5% armor on direct hits. | — |
| 5 | **Breaker · Release** · Every fourth consecutive hit consumes four fractures on this foe for 80% Attack. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Keep the breach** · Replace the fourth-hit blow. From the fourth consecutive hit, direct hits on that foe ignore another 35% of remaining armor. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Breaker · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Breaker · Pursuit** · Changing targets grants 8% haste for 2s. | **Breaker · Shelter** · Open with 2% max HP ward. |

### monk · Gale Fist

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Gale Step** · Every fourth hit grants 12% attack speed for 3s. | — |
| 5 | **Gale Fist · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Light Hands** · +0.10 attacks per second. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Cross Palm** · Every second hit during Gale Step adds a palm strike for 45% attack. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Wheel Kick** · Every sixth attack hits all surviving enemies for 45% attack. | — |
| 32 | **Cross Palm II** · Every second hit during Gale Step adds a palm strike for 55% attack. Previous rank: 45% Attack. | — |
| 35 | **Cross Palm III** · Every second hit during Gale Step adds a palm strike for 65% attack. Previous rank: 55% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Cross Palm IV** · Every second hit during Gale Step adds a palm strike for 75% attack. Previous rank: 65% Attack. | — |
| Hunt | **Gale Fist · Pursuit** · Critical hits heal 10% Attack, 4s cooldown. | **Gale Fist · Shelter** · Open with 2% max HP ward. |

### monk · Stone Form

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Mending Palm** · Every third hit heals for 35% attack. Once every 4s. | — |
| 5 | **Stone Form · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Rooted Feet** · +20 max HP and +2 Armor. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Turning Palm** · After taking health damage, strike back for 35% attack. Once every 3s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Stone Breaker** · Direct strikes, including Turning Palm, ignore 25% of enemy armor. | — |
| 32 | **Mending Palm II** · Every third hit heals for 45% attack. Once every 4s. Previous rank: 35% Attack. | — |
| 35 | **Mending Palm III** · Every third hit heals for 55% attack. Once every 4s. Previous rank: 45% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Mending Palm IV** · Every third hit heals for 65% attack. Once every 4s. Previous rank: 55% Attack. | — |
| Hunt | **Stone Form · Pursuit** · Every fifth hit delays the next attack by 110ms, 5s cooldown. | **Stone Form · Shelter** · Open with 2% max HP ward. |

### monk · Dawn Palm

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Dawn Palm** · Heal 32% Attack every third hit, 2s cooldown. | — |
| 5 | **Dawn Palm · Release** · Bank half of excess healing up to 35% Attack. Spend the bank on the next surviving target after a basic hit. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Cupped hands** · Release the bank as ward instead of damage. Ward cap at least 4% max HP. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Dawn Palm · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Dawn Palm · Pursuit** · Every fourth hit heals 12% Attack, 4s cooldown. | **Dawn Palm · Shelter** · Open with 2% max HP ward. |

### monk · Hollow Bell

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Hollow Bell** · Every second hit adds a strike for 24% Attack. | — |
| 5 | **Hollow Bell · Release** · Every sixth hit releases resonance for 95% Attack. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Peal** · Replace the sixth-hit release. Every third basic hit deals 95% Attack to all foes if at least two survive. No release on a lone target. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Hollow Bell · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Hollow Bell · Pursuit** · Changing targets grants 8% haste for 2s. | **Hollow Bell · Shelter** · Open with 2% max HP ward. |

### mage · Cinderweaving

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Cinder Spark** · Hits have a 40% chance to kindle an ember for 16% attack each second for 5s. Stacks twice. | — |
| 5 | **Cinderweaving · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Bellows** · +3 Attack, strengthening spells and burn ticks. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Fire Ring** · Every fourth attack deals 36% attack as magic damage to every surviving enemy. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Flashover** · At two Cinder Spark embers, consume both and immediately deal four times their combined tick damage. | — |
| 32 | **Cinder Spark II** · Hits have a 40% chance to kindle an ember for 26% attack each second for 5s. Stacks twice. Previous rank: 16% Attack. | — |
| 35 | **Cinder Spark III** · Hits have a 40% chance to kindle an ember for 36% attack each second for 5s. Stacks twice. Previous rank: 26% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Cinder Spark IV** · Hits have a 40% chance to kindle an ember for 46% attack each second for 5s. Stacks twice. Previous rank: 36% Attack. | — |
| Hunt | **Cinderweaving · Pursuit** · Critical hits heal 10% Attack, 4s cooldown. | **Cinderweaving · Shelter** · Open with 2% max HP ward. |

### mage · Mirrorcraft

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Mirror Veil** · Start each fight with a ward worth 8% of max HP. | — |
| 5 | **Mirrorcraft · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Silver Glass** · +25 max HP, also increasing your opening ward. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Refraction** · Every third attack restores ward equal to 30% attack, up to 20% max HP. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Mirror Bolt** · Each hit has a 25% chance to echo for 70% attack as magic damage. | — |
| 32 | **Refraction II** · Every third attack restores ward equal to 40% attack, up to 20% max HP. Previous rank: 30% Attack. | — |
| 35 | **Refraction III** · Every third attack restores ward equal to 50% attack, up to 20% max HP. Previous rank: 40% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Refraction IV** · Every third attack restores ward equal to 60% attack, up to 20% max HP. Previous rank: 50% Attack. | — |
| Hunt | **Mirrorcraft · Pursuit** · Every fifth hit delays the next attack by 110ms, 5s cooldown. | **Mirrorcraft · Shelter** · Open with 2% max HP ward. |

### mage · Stormcall

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Stormcall** · 15% chance to echo for 30% Attack. | — |
| 5 | **Stormcall · Release** · Every fourth basic hit discharges 50% Attack to up to two other enemies, or 32% to an isolated target. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Lightning rod** · Focus every fourth discharge on the surviving primary foe for 65% Attack instead of chaining. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Stormcall · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Stormcall · Pursuit** · Every fourth hit heals 12% Attack, 4s cooldown. | **Stormcall · Shelter** · Open with 2% max HP ward. |

### mage · Frostscript

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Frostscript** · Every fourth hit delays the next basic attack by 0.18s, 4s cooldown. | — |
| 5 | **Frostscript · Release** · Every fifth consecutive hit consumes chill for 85% Attack. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Rime** · Replace shatter with 50% Attack and a 350ms basic attack delay every fifth consecutive hit, at most once per 4s. Against isolated foes deal 105% instead without delay. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Frostscript · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Frostscript · Pursuit** · Changing targets grants 8% haste for 2s. | **Frostscript · Shelter** · Open with 2% max HP ward. |

### ranger · Forked Bow

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Forked Shot** · Every third attack hits one other enemy for 45% attack and rolls your class poisons against it. | — |
| 5 | **Forked Bow · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Swift Draw** · +0.08 attacks per second. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Briar Arrow** · Hits have a 30% chance to poison for 20% attack each second for 4s. Forked Shot can spread it. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Ricochet** · Hits have a 25% chance to bounce for 65% attack, striking another foe if one survives. | — |
| 32 | **Forked Shot II** · Every third attack hits one other enemy for 55% attack and rolls your class poisons against it. Previous rank: 45% Attack. | — |
| 35 | **Forked Shot III** · Every third attack hits one other enemy for 65% attack and rolls your class poisons against it. Previous rank: 55% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Forked Shot IV** · Every third attack hits one other enemy for 75% attack and rolls your class poisons against it. Previous rank: 65% Attack. | — |
| Hunt | **Forked Bow · Pursuit** · Critical hits heal 10% Attack, 4s cooldown. | **Forked Bow · Shelter** · Open with 2% max HP ward. |

### ranger · Adder Fang

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Adder Bite** · Hits have a 50% chance to poison for 12% attack each second for 6s. Stacks three times. | — |
| 5 | **Adder Fang · Reprise** · Every 6 basic hits, strike for 15% Attack. | — |
| 8 | **Barbed Heads** · +3 Attack, strengthening arrows and venom. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Deep Fangs** · Direct hits ignore 22% of enemy armor. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Crossfire** · Every sixth attack strikes another enemy for 28% Attack. | **Hold ground** · Gain 3% max HP ward at battle start. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Adder Spasm** · At three Adder Bite stacks, consume them and immediately deal four times their combined tick damage. | — |
| 32 | **Adder Bite II** · Hits have a 50% chance to poison for 22% attack each second for 6s. Stacks three times. Previous rank: 12% Attack. | — |
| 35 | **Adder Bite III** · Hits have a 50% chance to poison for 32% attack each second for 6s. Stacks three times. Previous rank: 22% Attack. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Adder Bite IV** · Hits have a 50% chance to poison for 42% attack each second for 6s. Stacks three times. Previous rank: 32% Attack. | — |
| Hunt | **Adder Fang · Pursuit** · Every fifth hit delays the next attack by 110ms, 5s cooldown. | **Adder Fang · Shelter** · Open with 2% max HP ward. |

### ranger · Deadeye

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Deadeye** · Direct hits deal 10% more damage below 25% enemy HP. | — |
| 5 | **Deadeye · Release** · Every fifth consecutive hit adds a precision shot for 110% Attack. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Pinpoint** · Direct shots ignore another 15% armor. | **Last light** · Replace the fifth-hit precision shot with 80% Attack, or 220% at or below 35% enemy HP. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Deadeye · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Deadeye · Pursuit** · Every fourth hit heals 12% Attack, 4s cooldown. | **Deadeye · Shelter** · Open with 2% max HP ward. |

### ranger · Trailblazer

| Level | Skill | Alternative |
|---|---|---|
| 2 | **Trailblazer** · First hit on each surviving target adds 40% Attack. | — |
| 5 | **Trailblazer · Release** · After a kill, changing targets adds 90% Attack to the new foe. | — |
| 8 | **Steady breath** · Critical hits heal 15% Attack, 5s cooldown. | — |
| 11 | **Driving blow** · Every 5 basic hits, strike for 15% Attack. | **Field dressing** · Every fifth hit heals 18% Attack, 5s cooldown. |
| 14 | **Second beat** · Every fifth hit grants 8% haste for 2s. | — |
| 17 | **Cover** · Reduce one incoming basic hit by 8% every 8s. | — |
| 20 | **Cut short** · Deal 4% more direct damage below 25% enemy HP. | — |
| 23 | **Tailwind** · Changing targets also gives 12% haste for 2s. | **Catch breath** · Each transfer also restores 2% max HP, 5s cooldown. |
| 26 | **Trail rhythm** · Changing targets grants 5% haste for 1s. | — |
| 29 | **Turn the tide** · After health damage, counter for 30% Attack every 3s. | — |
| 32 | **Splinter** · Direct hits ignore 8% armor. | — |
| 35 | **Gather** · Every fifth hit restores 18% Attack, 4s cooldown. | **Deep cut** · Every 4 basic hits, strike for 24% Attack. |
| 38 | **Opening edge** · First strike on a surviving target adds 10% Attack. | — |
| 40 | **Trailblazer · Crescendo** · Every sixth hit deals 45% Attack to all enemies. | — |
| Hunt | **Trailblazer · Pursuit** · Changing targets grants 8% haste for 2s. | **Trailblazer · Shelter** · Open with 2% max HP ward. |

## Clan missions

Monday at 00:00 UTC. Earn 5, then 7, then 8 contribution and two Tokens for each completed tier. Routes use the greater completed tier.

| Mission | Activity | Goals | Alternate |
|---|---|---|---|
| Quartermaster | Daily orders | 3 / 8 / 16 | — |
| Trailkeeper | Adventure wins | 20 / 80 / 200 | — |
| Camp Steward | Daily duties | 1 / 3 / 5 | — |
| Beast Warden | Hunts or Rifts | 1 / 3 / 5 | Elites 2 / 6 / 12 |
| Expedition | Dungeon or raid | 1 / 2 / 3 | Adventure bosses 1 / 3 / 5 |

| Chest | Score per active member | Tokens | Gold | Scrap |
|---|---|---|---|---|
| 1 | 10 | 5 | 40 | 0 |
| 2 | 25 | 10 | 0 | 4 |
| 3 | 45 | 15 | 80 | 0 |
| 4 | 70 | 20 | 0 | 8 |

## Rotation schedules

Seasons rotate every fourteen days from 7 December 2026 UTC. Add the corresponding permanent relic for 48 Seals once per theme and ten tonic wins for 12 Seals per purchase. Each clan column covers eight Monday windows. The first cycle starts on week index 0, Monday 29 December 1969 UTC. Supplies reset weekly, collections once per ID. The archive follows the preceding theme in each cycle. No archive item grants stats.

| Vigil Seals | Rotation 1 | Rotation 2 | Rotation 3 |
|---|---|---|---|
| 12 / 20 / 32 | 120 Gold · purse | 120 Gold · purse | 120 Gold · purse |
| 16 / 24 / 36 | 12 Forge Scrap · smith | 12 Forge Scrap · smith | 12 Forge Scrap · smith |
| 64 | Lamplight Victory sparks · flare_0 | Wayfarer Victory sparks · flare_1 | Stillwater Victory sparks · flare_2 |
| 120 | Stillwater Heirloom brooch · archive_2 | Lamplight Heirloom brooch · archive_0 | Wayfarer Heirloom brooch · archive_1 |
| 160 | Lamplight Expedition outfit · outfit_0 | Wayfarer Expedition outfit · outfit_1 | Stillwater Expedition outfit · outfit_2 |
| 180 | Lamplight Camp backdrop · backdrop_0 | Wayfarer Camp backdrop · backdrop_1 | Stillwater Camp backdrop · backdrop_2 |
| 64 | Lamplight Portrait border · frame_0 | Wayfarer Portrait border · frame_1 | Stillwater Portrait border · frame_2 |
| 48 | Lamplight Herald title · title_0 | Wayfarer Herald title · title_1 | Stillwater Herald title · title_2 |
| 100 | Lamplight Camp music · music_0 | Wayfarer Camp music · music_1 | Stillwater Camp music · music_2 |
| 140 | Lamplight Lantern spirit · familiar_0 | Wayfarer Lantern spirit · familiar_1 | Stillwater Lantern spirit · familiar_2 |

| Clan Tokens | Rotation 1 | Rotation 2 | Rotation 3 | Rotation 4 |
|---|---|---|---|---|
| 6 / 10 | 100 Gold · gold | 100 Gold · gold | 100 Gold · gold | 100 Gold · gold |
| 8 / 14 | 10 Forge Scrap · scrap | 10 Forge Scrap · scrap | 10 Forge Scrap · scrap | 10 Forge Scrap · scrap |
| 12 | Pathfinder’s Tonic · tonic | Pathfinder’s Tonic · tonic | Pathfinder’s Tonic · tonic | Pathfinder’s Tonic · tonic |
| 40 | Briar Portrait border · frame_3 | Ashen Portrait border · frame_4 | Reed Portrait border · frame_5 | Iron Portrait border · frame_6 |
| 60 | Briar Herald title · title_3 | Ashen Herald title · title_4 | Reed Herald title · title_5 | Iron Herald title · title_6 |
| 80 | Briar Personal banner · banner_3 | Ashen Personal banner · banner_4 | Reed Personal banner · banner_5 | Iron Personal banner · banner_6 |
| 110 | Briar Camp backdrop · backdrop_3 | Ashen Camp backdrop · backdrop_4 | Reed Camp backdrop · backdrop_5 | Iron Camp backdrop · backdrop_6 |
| 150 | Briar Expedition outfit · outfit_3 | Ashen Expedition outfit · outfit_4 | Reed Expedition outfit · outfit_5 | Iron Expedition outfit · outfit_6 |
| 160 | Briar Lantern spirit · familiar_3 | Ashen Lantern spirit · familiar_4 | Reed Lantern spirit · familiar_5 | Iron Lantern spirit · familiar_6 |
| 100 | Iron Heirloom brooch · archive_6 | Briar Heirloom brooch · archive_3 | Ashen Heirloom brooch · archive_4 | Reed Heirloom brooch · archive_5 |
