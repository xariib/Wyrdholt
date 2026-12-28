# Wyrdholt art direction

**Direction for the Darkwood benchmark. Owner review gates expansion to other regions.**

Wyrdholt depicts a frontier that has learned to make tools from the things it hunts. Its materials are weathered steel, stitched linen, resin-black bark, oxidized silver and bone. The light feels cold and low, with warmth concentrated in faces, forge metal, ochre seams and a few impact pixels. The stage is a shallow side-on trail, with actors turned three-quarters toward their targets so hands, eyes and weapon grips remain readable.

Use the controlled shape clusters and warm/cool light separation in Sea of Stars as a craft reference. Study the material separation and distinct cast silhouettes in Children of Morta. Wyrdholt designs use original characters, equipment, settings, palettes and motifs. [Sea of Stars](https://seaofstarsgame.co/) · [Children of Morta](https://store.steampowered.com/app/330020/Children_of_Morta/)

## Color and light

| Role | Approved reference ramp |
| --- | --- |
| Ink and deep cloth | `#171820`, `#27232f`, `#393143`, `#514257` |
| Tempered steel | `#252c3b`, `#39435b`, `#535e7a`, `#7787a7`, `#aebccd` |
| Bone and polished edge | `#51484b`, `#948a86`, `#bcb2a2`, `#e0d5bd`, `#ffefd4` |
| Leather and oxidized brass | `#4c3730`, `#6e4d38`, `#956945`, `#b58a52`, `#d6ac65` |
| Verdigris silk | `#233d48`, `#35565e`, `#53797a`, `#78a4a0`, `#a5ccbd` |
| Moss and bark | `#263531`, `#394d42`, `#546547`, `#758253`, `#9a9e69` |
| Skin and embers | `#37242a`, `#794342`, `#c47a59`, `#e39c75`, `#f3c49e` |

The code pigment ramp in `spritePalette.ts` defines the remaining approved actor pigments. Environment planes may use additional muted steps derived from their local palette. Use two to four neighboring values per material face and keep the sharpest break at a seam, bevel or overlap. Broad light comes from above left. Allow an edge to disappear into a same-value neighbor when it reads against the stage. Reinforce dark edges at gaps and overlaps. Cluster faces, knobs and fasteners so stray single pixels carry intent.

Cloth has broad folds under tension and sparse weave at close scale. Steel has long, narrow bevel highlights and distinctly darker inward faces. Leather has a dull rolled edge and warmer wear at contact points. Bark breaks in staggered planes. Silk has tighter, straighter highlights and colder seams. Magic uses a bright core and a dark or colored material edge with clearly bounded clusters.

## Asset grids and composition

- Follow each manifest frame and anchor. The archived contract includes 64×64 hero idle, 72×72 Warrior attack, and non-square enemy frames. Current composed heroes keep that logical footprint with two native texels per unit. Their attack frames also have horizontal presentation padding. Current enemy atlas cells are packed at two texels per logical unit. Keep intentional differences between art families.
- Combat maps the logical grid to 2 CSS px. Keep image smoothing disabled and place layers on integer world points. The five combat plates are 384×416 with their own ground anchors and extra vertical art for taller encounter canvases. Use integer nearest-neighbour scaling and a crop around the landmark. The regional cards use their own 384×256 compositions.
- Preserve the original portrait and menu framing. Standalone portraits can spend more pixels on faces and cloth. Gear tiles at 44 CSS px show approximately 36 CSS px inside the border. Compare at the actual rendered dimensions and reference grids.
- Set clean value planes behind actor heads, hands, weapons, bars and numbers. Far planes recede in value and contrast, the middle plane carries one identifiable landmark, and dark foreground details stay below the action. Keep the camera and ground perspective consistent across zones.
- Greenfields uses pale harvest light, mossy stone and open space. Darkwood uses slate canopy, black root arches and silk tension lines. Ashen Mountains uses red-violet ash and iron quarry silhouettes. Wisp Fen uses blue-green water, broken boards and isolated lantern light. Cinder Spire uses dense basalt, stepped monumental silhouettes and sparse ember accents.

## Characters, equipment and creatures

| Class | Silhouette and posture | Movement identity |
| --- | --- | --- |
| Warrior | Broad shoulder line, short armored waist, braced stance, clear dominant sword hand | Wind the shoulder and lower the center of mass. Lead with the edge and settle the heel on recovery. |
| Monk | Low triangular guard, wrapped forearms, visible open gaps between elbows and hips | Load the rear hip, drive the fist quickly and retract to guard. |
| Mage | Long vertical robe, narrow shoulder line, open casting hand and an elevated focus | Keep the feet planted. Let the staff head and free hand lead, with a delayed hem response. |
| Ranger | Narrow three-quarter stance, split hem, bent back elbow and open bow curve | Brace both feet. Show draw, release and limb recoil while the arrow follows its own path. |

Use roughly five to six head heights as an anatomy guide for standing heroes. Preserve the active attachment measurements when painting or change them with the artwork and verify the full pose matrix. Equip six independent slots. Check open hoods and visors on face, coat seams at shoulder and belt, glove cuffs at the wrist, boot toe and heel at the ankle, ring at the finger, and weapon at the palm through all phases.

Rarity increases in the runtime order **Common → Uncommon → Rare → Epic → Legendary → Mythic**. Common starts with single functional forms. Uncommon improves fit and finish. Rare introduces a purposeful construction feature. Epic introduces a distinctive outline or regional craft. Legendary adds a recognizable structural motif. Mythic should look individually commissioned, with a singular silhouette and disciplined highlights. Match the lore on fixed encounter rewards. The Darkwood Widow's split silver shuttle, teal seam and copper binding recur in her Warrior drops.

Regular creatures use one diagnostic silhouette and a clear threat. Elites alter mass or posture. Bosses need distinctive body proportions and tells. An encounter-exclusive creature needs a silhouette or movement tell visible in grayscale, even beside its regular relatives. Use the same motif in the reward shape or fitting. Reused enemy rigs may take a regional cut when the silhouette or construction gives the player a more specific sense of place. Wisp Fen uses reed ribs, wet stone and lantern glass. Cinder Spire uses stepped forge hardware and ember seams. Every cut inherits the original animation geometry and timing.

## Animation and effects

On attack, spend the broadest travel between anticipation and contact. Keep a readable contact key, trail body weight through follow-through, and visibly recover. Use planted feet or a physically motivated weight shift. Hit offsets should remain local and sharp. Death should sit on the ground through the held end key. Never change log time or outcome to fit playback.

Give physical impact a small origin, short-lived directional chips and one strong edge. Criticals may add an extra split glint or shard with the same origin. Arcane, poison, ward and fire each need a shape cue and a distinct contained ramp. Raw PNG alpha is 0 or 255. Use a uniform runtime fade when needed. Preserve the base/over layers for the ward, respect reduced motion, and keep particles away from the face and HUD. The physical result remains legible at high attack speed even when gestures overlap logged hits.

## 1990s dark fantasy · December 2026

Carry the owner's darker direction across the whole game, including character creation, loading, menus, adventure, daily activities, the village and offline rewards. Use the existing Wyrdholt silhouettes and material families. The 90s influence comes from hard stepped outlines, small gilded bindings, candlelight against ink shadows and worn iron controls. Crimson marks selection and major actions. Keep a second signal such as a check, underline, or pointed edge. Preserve bone text, separate rarity hues and readable combat warnings. Leave small labels in the phone system font and reserve Cinzel for headings.

Keep portraits, characters, enemies, health, loot and hit effects independent from environmental light. The moon at the mill needs clear sky below the quest strip. Use the raven beside the lamp in shorter crops. Leave the abbey on the menu skyline out of the reward strip during combat. Keep vector navigation at 20–22 CSS px with full-size touch targets. Avoid global dimming, scanlines or upscaled bitmap interface icons.
