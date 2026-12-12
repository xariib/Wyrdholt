# Refined pixel characters

The previous characters had coarse flat shapes, limited facial detail and repetitive
material rendering. The new artwork gives each class an expressive face, a distinct
silhouette, shaped fabric folds and illustrated equipment. The original code-drawn
characters remain a safe fallback while images load or if a source cannot load.

## Reference direction and provenance

- [Sea of Stars](https://seaofstarsgame.co/): controlled pixel clusters, readable faces,
  selective outlines and warm/cool shade separation. The official Valere sprite was
  inspected as a visual reference; it is not included in the game's assets.
- [Children of Morta](https://store.steampowered.com/app/330020/Children_of_Morta/):
  readable fantasy silhouettes, natural proportions and clearly separated materials.

The Wyrdholt designs are original generated artwork, created with the built-in
image-generation tool. They are not ripped game sprites or claimed to be manually
drawn pixel by pixel. Full prompts and reference credits are recorded in
`docs/art/refined-pixel-prompts.json`.

The wardrobe uses a separate drawing for each slot and locates its pivot within
the artwork. The rigging references describe interchangeable attachments and
per-sprite pivots. [Spine skin attachments](https://esotericsoftware.com/spine-skins)
and [Aseprite slice pivots](https://aseprite.org/docs/slices/).

## Local sources

All project-bound images are under `apps/mobile/public/art/refined-pixel`:

- `lineup-v1.png`: the initial visual direction, including equipped examples.
- `poses-v1.png`: four starting-clothes characters and four separately illustrated
  attack poses. No equipment is baked into the bodies.
- `monk-gear-v1.png`, `warrior-gear-v1.png`, `mage-gear-v1.png`,
  `ranger-gear-v1.png`: 32 distinct equipment illustrations per class.
- The four `*-wardrobe.png` sheets add 57 native-grid illustrations per class.
  Each of the first nine rows holds a six-piece outfit. The last row holds the
  three Hunt rewards. Together the sheets provide 356 item illustrations. The
  eight additional Rift rewards add forked shoulder plates and winged ring settings to the class artwork,
  bringing the original illustrations and Rift designs to 364. Stillbell, Anvilwatch,
  Glassfire and Thornrunner reuse fitted class cuts in four new material palettes.
  [Wardrobe generation prompts](../art/wardrobe-prompts.json)

`refinedPixelSources.ts` maps each live named item to its exact atlas cell. No
rarity-based artwork selection or item-instance randomization is used. Different
copies of the same named item have the same appearance. All six slots mix freely.

## Rendering and animation

- Source cells are imported onto a deliberate native pixel grid with nearest
  sampling and opaque/transparent pixel edges. Each body is 96–104 native pixels
  tall within a 128 × 128 frame; there are two native pixels per logical pixel.
- Headpieces, garments, gloves, boots, rings and weapons use their own illustrations.
  Face and limb foreground masks preserve the character's anatomy and layering.
- Chest pieces fit the ready and strike shoulders and sit at the class's belt.
  Shoulder capes and trailing sashes draw behind the body. The front of a long
  robe widens with the stance. The Monk wears glove cuffs at the wrist when
  weapon wraps cover the knuckles.
- Each of the 58 headpiece illustrations has a measured brow contact on its class's
  ready and strike poses. The far side narrows in the three-quarter view. Hoods tuck
  back the hair, and visor openings reveal the face between the cheek guards.
  The Mage's ward passes behind the headgear. Worn rings
  expose the setting and front band above the glove or fist wrap. The Gear
  comparison shows both outfits using
  the player's other equipped pieces.
- Boots follow the ankle, instep and sole of each illustrated foot. The Mage's
  robe hem overlaps the boot shafts. Gloves align their cuff and palm with the
  forearm. Painted fingers or glove leather cover the weapon grip. Each Ranger
  bow has two measured nocks for its animated string.
- Attacks compose eight visual keys from the illustrated ready and strike bodies.
  Each class has its own weight shift, crouch, weapon rotation and recovery.
  Melee steps lift one foot during anticipation and recovery. Equipped Rangers
  and Mages brace on their idle footprints. Clothing follows the same motion.
  The renderer starts anticipation ahead of the logged hit and accounts for
  projectile travel. At high haste it finishes the current gesture through recovery.
  Recoil and falling transform the composed character together.
- The same artwork composes combat, portraits and equipment icons. The loading
  promise is shared, failed requests can retry, and hung requests time out. Large
  source images are released after native cells are prepared; caches are bounded
  and their decoded memory is counted by the texture budget.
- The simulation supplies hit times, rewards and equipment settlement boundaries.

## Checks and acceptance

The gear browser check covers 92 outfits, 1,748 complete pose frames and 6,552
individual equipment attachment frames. It checks each boot against the bare foot under it,
contact at the intended hand, forehead or chest, distinct per-slot icon silhouettes, illustrated item/class
icons in grayscale, pixel alpha, clipping, portrait/combat agreement, actual equip
UI behavior, queued changes and reload persistence. Run the README's character
animation, unarmed combat and combat layout checks against the production build.

Automated checks establish behavior and measurable rendering constraints. Visual
review at game size is also required; physical-device testing and the user's
judgment of the art remain separate from browser validation.

## Attack clarity and animation references

Reference research for this pass used [Cascadeur's AI-assisted posing workflow](https://cascadeur.com/help/category/285),
[its inbetweening documentation](https://cascadeur.com/help/category/278), and
[DeepMotion's capture guidelines](https://www.deepmotion.com/article/capture-guidelines-quick-guide).
These are 3D animation tools, used here as workflow references for readable key poses,
controlled transitions and unobstructed limbs. No mocap exports or generated motion
from either service are included. The in-game keys and effects are authored in TypeScript
over the project's existing original character artwork.

- The Warrior's sword follows the right shoulder, elbow and palm through the
  backswing, descending cut and recovery. The free hand stays at the belt.
  The Warrior steps in front of the enemy during the cut, keeping the blade
  visible across its silhouette.
- Monk: compressed guard, planted forward punch, held extension and settled recovery.
- The Mage raises the staff with the left hand. The crown stays toward the target,
  clear of the eyes. Broad focus crowns have a width limit.
  Gathering particles and bolt release use the same transformed
  grip and crown geometry as the held weapon. A tapered bolt ends in an expanding
  ring and outward fragments.
- The Ranger carries the bow forward in the left hand. During the draw, the
  right hand takes the nock to the cheek, with the arrow resting above the
  bow hand. The string recoils on release and the arm lowers with an empty bow.
- Armed melee heroes close to weapon reach; their health bars stay in fixed lanes.
  Incoming reactions wait for recovery, while health and damage effects still follow
  the authoritative event log immediately.

Generated attack frames add 12 logical pixels at the left and 22 at the right without scaling the
hero. Archived production PNGs and their original metadata remain unchanged.
The expanded geometry lives only in the composed hero texture bank.

Run `node --import tsx tools/visual/attack-readability-check.mjs` for all eight keys,
the live class weapon catalog, staff/face clearance, actual Pixi playback and the decoded
texture budget. The ignored `tools/smoke/out/attack-readability` directory contains
the frame sheet, combat release screenshot, four-character animation video and reports.

## Class weapons

| Class | Held equipment | Visible action |
| --- | --- | --- |
| Warrior | Swords, hand axe, flanged mace, great axe, greatsword | The long haft and sword have two grips. Both wrists track the wind-up, contact and recovery of the heavier swing. |
| Monk | Wraps, temple knuckles, quarterstaff | Knuckle plates follow the fists. The staff crosses both palms during a two-handed thrust. |
| Mage | Staves, ember wand, ritual knife | The spell leaves the drawn tip of the equipped focus. |
| Ranger | Bows, hand crossbow | Bows draw to the cheek. The crossbow rises from guard, aims and recoils from the bolt release. |

The original weapon drawings in `apps/mobile/src/art/armory.ts` provide both the inventory icon and the wearable layer. The native grip and release point are measured on the same drawing. The current catalog maps these cuts onto named build items in `packages/game-content/src/weaponForms.ts`. Stored instance IDs survive a release update and Forge promotions preserve the weapon family.

Class weapon references informed the selection of weapon types. [Warrior](https://worldofwarcraft.blizzard.com/en-gb/game/classes/warrior) · [Monk](https://worldofwarcraft.blizzard.com/en-gb/game/classes/monk) · [Mage](https://worldofwarcraft.blizzard.com/en-gb/game/classes/mage) · [Hunter](https://worldofwarcraft.blizzard.com/en-us/game/classes/hunter)
