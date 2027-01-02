// node --import tsx tools/art/build-asset-inventory.mjs [--check]
// Stable asset paths, authored lookups and live content references. Visual ratings live in VISUAL_AUDIT.md.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT } from '@emberbound/game-content';
import { DELVE_IDS } from '@emberbound/game-core';
import { productionAssets } from '../../apps/mobile/src/art/manifest.ts';
import { zoneScenery } from '../../apps/mobile/src/art/scenery.ts';
import { gearSkin, HERO_CLASSES, isHeroClass } from '../../apps/mobile/src/art/gearSkins.ts';

const directory = 'apps/mobile/public';
const catalog = 'docs/art/ASSET_INVENTORY.json';
const assets = Map.groupBy(productionAssets, asset => asset.file);
const originals = new Set(['I0_32_native.png', 'I0_1024.png', 'A3_native.png', 'A3_2x.png', 'A3_3x.png']);
const benchmarkArt = /(?:darkwood-kit|enemies\/(?:spider|shuttlewidow)-darkwood|darkwood-combat|vfx\/iron-impact)/;
const artFiles = readdirSync(directory, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && /\.(png|svg)$/i.test(entry.name))
  .map(entry => join(entry.parentPath, entry.name).slice(directory.length + 1).replaceAll('\\', '/'))
  .sort();

function status(file, registered) {
  if (file === 'art/scenery/greenfields-combat.png') return 'legacy';
  if (file.startsWith('art/painted/')) return 'legacy';
  if (/^art\/darkwood\/(heroes|enemies)\//.test(file)) return 'legacy';
  if (file.startsWith('art/darkwood/') && registered.some(a => a.id.startsWith('characters/'))) return 'contract only';
  if (file.startsWith('art/darkwood/')) return registered.some(a => a.id.startsWith('vfx/')) ? 'active' : 'legacy';
  if (file.endsWith('-source-v1.png')) return 'build source';
  if (file.endsWith('/lineup-v1.png')) return 'experimental';
  if (/\/enemies\/(spider|shuttlewidow)-v1\.png$/.test(file)) return 'legacy';
  if (file.startsWith('art/refined-pixel/') && registered.length === 0 && !/\/portraits\/|wardrobe|gear-v1|poses-v1|darkwood-kit/.test(file)) return 'not yet verified';
  if (file.startsWith('brand/') && originals.has(file.split('/').at(-1))) return 'build source';
  if (file === 'favicon.svg') return 'legacy';
  return 'active';
}
function provenance(file) {
  if (/^art\/(?:scenery|trails)\/ironroot_pass(?:-combat)?\.png$/.test(file) ||
      /^art\/refined-pixel\/enemies\/(?:slag_beetle|coal_hound|rivet_guard|anvil_warden|iron_colossus|brass_ram)-v1\.png$/.test(file)) return 'tools/art/road-art.py';
  if (file.startsWith('art/refined-pixel/enemies/ironroot_pass_rank-')) return 'tools/art/road-art.py';
  if (/^art\/(?:scenery|trails)\/moonveil_marsh(?:-combat)?\.png$/.test(file) ||
      /^art\/refined-pixel\/enemies\/(?:reed_toad|veil_moth|fen_lancer|mire_knight|mire_queen|moon_heron)-v1\.png$/.test(file)) return 'tools/art/road-art.py';
  if (file.startsWith('art/refined-pixel/enemies/moonveil_marsh_rank-')) return 'tools/art/road-art.py';
  if (file === 'art/refined-pixel/vfx/combat-reactions.png') return 'tools/art/combat-reactions.mjs';
  if (/^art\/four-paths\/(wandering_path|last_stand|forge_(anvil|furnace|foundry)|cursed_vault)(-motion)?\.png$/.test(file))
    return 'tools/art/path-scenes.py';
  if (/^art\/refined-pixel\/enemies\/(wandering_path|last_stand|forge_(anvil|furnace|foundry)|cursed_vault)-/.test(file))
    return 'tools/art/path-guardians.py';
  if (file.startsWith('art/trails/')) return 'tools/art/trail-wind.py';
  if (file === 'art/realm-gestures/charges.png') return 'tools/art/realm-charges.mjs';
  if (file.startsWith('art/realm-gestures/')) return 'tools/art/realm-gestures.py';
  if (file === 'art/refined-pixel/vfx/combat-pulses.png') return 'tools/art/combat-pulses.mjs';
  if (file === 'art/refined-pixel/vfx/elder-ascended.png') return 'tools/art/elder-arms.mjs';
  if (/^art\/elder\/(bough|crowns|gleam)\.png$/.test(file)) return 'tools/art/ascension.py';
  if (file.startsWith('art/delves/')) return 'tools/art/forgotten.py';
  if (DELVE_IDS.some(id => file.startsWith('art/refined-pixel/enemies/' + id + '_'))) return 'tools/art/delve-actors.py';
  if (/^art\/buried-forge\/(legendary|encounters)\.png$/.test(file)) return 'tools/art/legendary.py';
  if (file.startsWith('art/buried-forge/') || /\/enemies\/(hollow_smith|cinder_mite|bellows_wight|slagbound_guard)-v1\.png$/.test(file))
    return 'tools/art/buried-forge.py';
  if (file === 'art/refined-pixel/vfx/elder-arms.png') return 'tools/art/elder-arms.mjs';
  if (file === 'art/refined-pixel/vfx/elder-sigils.png') return 'tools/art/elder-sigils.mjs';
  if (file.startsWith('art/elder/')) return 'tools/art/elder-shrine.py';
  if (file === 'art/refined-pixel/vfx/hero-impacts.png') return 'tools/art/hero-impacts.mjs';
  if (file === 'art/four-paths/crests.png') return 'tools/art/path-crests.py';
  if (file.startsWith('art/events/trophies/')) return 'tools/art/world-trophies.py';
  if (file === 'art/four-paths/ancient.png') return 'tools/art/ancient-gear.py';
  if (file === 'art/four-paths/lore.png') return 'tools/art/lore.py';
  if (file === 'art/village/sky-signs.png') return 'tools/art/sky-signs.py';
  if (file === 'art/village/familiars.png') return 'tools/art/companions.py';
  if (file === 'art/library/general-studies.png' || /^art\/village\/(market|traders)\.png$/.test(file))
    return 'tools/art/market.py';
  if (/^art\/village\/(town|district|fireflies)\.png$/.test(file)) return 'tools/art/wharf.py';
  if (file === 'art/refined-pixel/vfx/lore.png') return 'tools/art/lore-fx.mjs';
  if (/^art\/four-paths\/(sockets|needle|fjord)\.png$/.test(file)) return 'tools/art/relic-compass.py';
  if (/^art\/four-paths\/(journal|medals|trace)\.png$/.test(file)) return 'tools/art/path-journal.py';
  if (/^art\/four-paths\/secret(s|_path|_stand|_forge|_vault)\.png$/.test(file) || file === 'art/library/challenge-studies.png')
    return 'tools/art/secret-chambers.py';
  if (/^art\/four-paths\/(hearth|strike|aurora|wyrdsteel)\.png$/.test(file)) return 'tools/art/ancient-hearth.py';
  if (file.startsWith('art/four-paths/')) return 'tools/art/wandering-map.py';
  if (/^art\/library\/(codex|codex-light|elder-research)\.png$/.test(file)) return 'tools/art/synergy-codex.py';
  if (file === 'art/library/field-studies.png') return 'tools/art/field-studies.py';
  if (file.startsWith('art/bestiary/')) return 'tools/art/bestiary.py';
  if (file.startsWith('art/library/')) return 'tools/art/library.py';
  if (file === 'art/rewards/pins.png' || file === 'art/rewards/pin-light.png') return 'tools/art/crucible-pins.py';
  if (file.startsWith('art/regalia/')) return 'tools/art/regalia.py';
  if (file.startsWith('art/rewards/')) return 'tools/art/event-rewards.py';
  if (file.startsWith('art/refined-pixel/enemies/brood-')) return 'tools/art/matron-brood.mjs';
  if (file === 'art/greenfields-reference/effects.png') return 'tools/art/greenfields-effects.mjs';
  if (file.startsWith('art/greenfields-reference/')) return 'tools/art/greenfields-scenery.py';
  if (/\/enemies\/greenfields-(boar|boar_elite|root_boss)\.png$/.test(file)) return 'tools/art/greenfields-beasts.py';
  if (file.startsWith('art/bellwarden/')) return 'tools/art/draw-bellwarden.mjs';
  if (file.startsWith('art/field-guide/')) return 'tools/art/draw-field-guide.mjs';
  if (file === 'art/events/vigil-treasures.png') return 'tools/art/draw-event-treasures.py';
  if (benchmarkArt.test(file)) return 'tools/art/draw-darkwood-benchmark.py';
  if (file.includes('/worldtree')) return 'tools/art/worldtree-scene.mjs';
  if (/\/(thorn_rat|wake_crow|briar_squire|gallows_knight|aldren|golden_hare)-v1\.png$/.test(file)) return 'tools/art/draw-worldtree.mjs';
  if (file.includes('/hollow_realm')) return 'tools/art/hollow-scene.mjs';
  if (/\/(shardling|glass_fox|mirror_echo|veil_knight|orren|vesper_moth)-v1\.png$/.test(file)) return 'tools/art/draw-hollow.mjs';
  if (file.includes('/sunken_kingdom')) return 'tools/art/sunken-study.mjs';
  if (/\/(reef_crab|shoal_ray|tide_lancer|reef_warden|vaelora|pearl_nautilus)-v1\.png$/.test(file)) return 'tools/art/draw-sunken.mjs';
  if (file.endsWith('/skadiir-v1.png')) return 'tools/art/still-god.mjs';
  if (/\/frostveil_peaks|\/(firn_wolf|rime_light|icebound|pass_guard|aurora_stag)-v1\.png$/.test(file)) return 'tools/art/draw-frostveil.mjs';
  if (/art\/scenery\/.*-combat\.png$|\/enemies\/(?:wisp_fen|cinder_spire)-/.test(file)) return 'tools/art/draw-regional-art.py';
  if (file.startsWith('art/darkwood/')) return 'docs/art/darkwood-production-v1/MANIFEST.json';
  if (file.startsWith('art/painted/')) return 'docs/art/painted-character-prompts.json';
  if (file.includes('/enemies/')) return 'docs/art/refined-enemy-prompts.json';
  if (file.includes('/portraits/')) return 'tools/art/build-hero-portraits.mjs';
  if (file.includes('wardrobe')) return 'docs/art/wardrobe-prompts.json';
  if (file.startsWith('art/refined-pixel/')) return 'docs/art/refined-pixel-prompts.json';
  if (file.startsWith('art/scenery/')) return 'docs/art/region-scenery-prompts.json';
  if (file.startsWith('art/interiors/')) return 'docs/art/menu-art-prompts.json';
  return 'repository brand artwork';
}
const files = artFiles.map(file => {
  const data = readFileSync(join(directory, file));
  const registered = assets.get(file) ?? [];
  const png = file.endsWith('.png');
  const sha256 = createHash('sha256').update(data).digest('hex');
  return [file, status(file, registered), png ? [data.readUInt32BE(16), data.readUInt32BE(20)] : null,
    data.length, sha256, registered.map(a => a.id), provenance(file)];
});
for (const file of assets.keys()) assert(artFiles.includes(file), 'Missing manifest asset ' + file);
const itemRows = CONTENT.items.map(item => {
  const classes = item.classId && isHeroClass(item.classId) ? [item.classId] : item.uniqueEncounterId ? HERO_CLASSES : [];
  const artwork = Object.fromEntries(classes.map(cls => {
    const skin = gearSkin(item, cls);
    if (skin.ancientTile !== undefined) return [cls, 'art/four-paths/ancient.png#' + skin.ancientTile + ' / ' + (skin.weaponForm ?? skin.illustration)];
    return [cls, skin.weaponForm ? 'armory.ts/' + skin.weaponForm : (skin.nativeOverride ?? skin.illustration) + (skin.dyed ? ' (dye)' : '')];
  }));
  return [item.id, item.name, item.slot, item.rarity, item.icon, artwork, item.uniqueEncounterId ?? item.huntId ?? null];
}).sort((a, b) => a[0].localeCompare(b[0], 'en'));
const zones = CONTENT.zones.map(zone => ({
  id: zone.id, visible: zone.implemented && !zone.hidden, scenery: zoneScenery(zone),
  unique: zone.uniqueEncounter?.id ?? null,
}));
const enemies = CONTENT.enemies.map(enemy => [enemy.id, enemy.name, enemy.sprite,
  productionAssets.some(a => a.id === 'enemies/' + enemy.sprite) ? 'atlas' : 'procedural fallback']);
const encounterRows = [
  ['guild expedition', 'bellwarden', 'bellwarden/guardian', 'bellwarden/nave', ['gold']],
  ['guild expedition add', 'drowned_choir', 'bellwarden/choir', 'bellwarden/nave', []],
  ...CONTENT.zones.filter(zone => zone.uniqueEncounter).map(zone => ['zone unique', zone.uniqueEncounter.id,
    zone.uniqueEncounter.sprite, zone.id, zone.uniqueEncounter.classLootPools
      ? Object.values(zone.uniqueEncounter.classLootPools).flat() : zone.uniqueEncounter.lootPool]),
  ...(CONTENT.soloBosses ?? []).map(boss => ['solo boss', boss.id, boss.sprite, boss.unlockZoneId, null]),
  ...(CONTENT.hunts ?? []).map(hunt => ['hunt', hunt.boss.id, hunt.boss.sprite, hunt.boss.unlockZoneId,
    Object.values(hunt.rewards).flat()]),
];
const exactDuplicateFiles = [...Map.groupBy(files, file => file[4]).values()]
  .filter(group => group.length > 1).map(group => group.map(row => row[0]));
const sections = [
  ['schema', 1], ['contentVersion', CONTENT.contentVersion],
  ['rarityOrder', CONTENT.rarities.map(r => r.id)], ['zones', zones], ['runtimeCode', {
    heroFallback: 'apps/mobile/src/art/gearArt.ts',
    enemyFallback: 'apps/mobile/src/render/pixelArt.ts',
    enemyFinish: 'apps/mobile/src/art/enemyFinish.ts',
    enemyVariants: 'apps/mobile/src/art/monsterVariants.ts',
    heroFinish: ['apps/mobile/src/art/heroDetails.ts', 'apps/mobile/src/art/refinedPixelArt.ts', 'apps/mobile/src/art/guardCels.ts', 'apps/mobile/src/art/regalia.ts'],
    classCutDrawings: ['apps/mobile/src/art/classMantles.ts', 'apps/mobile/src/art/cocoonMitts.ts', 'apps/mobile/src/art/armory.ts', 'apps/mobile/src/art/thornbound.ts', 'apps/mobile/src/art/ancientGear.ts'],
    environmentFallback: 'apps/mobile/src/render/background.ts',
    expedition: ['apps/mobile/src/ui/components/BellwardenScene.tsx', 'apps/mobile/src/render/bellwarden.ts',
      'apps/mobile/src/ui/components/Expedition.tsx', 'apps/mobile/src/ui/components/FieldMissionBoard.tsx'],
    effects: ['apps/mobile/src/render/battleMarks.ts', 'apps/mobile/src/render/attackEffects.ts', 'apps/mobile/src/render/CombatRenderer.ts', 'apps/mobile/src/render/elderRoot.ts', 'apps/mobile/src/render/frostMantle.ts',
      'apps/mobile/src/render/finisherArt.ts', 'apps/mobile/src/render/finisherMotifs.ts', 'apps/mobile/src/render/labelLayout.ts',
      'apps/mobile/src/art/elderFx.ts', 'apps/mobile/src/render/elderArms.ts', 'apps/mobile/src/art/buriedForge.ts', 'apps/mobile/src/art/loreFx.ts',
      'apps/mobile/src/art/combatPulses.ts',
      'apps/mobile/src/art/greenfieldsEffects.ts', 'apps/mobile/src/art/heroImpacts.ts', 'apps/mobile/src/render/greenfieldsClips.ts', 'apps/mobile/src/ui/components/BattleEffects.tsx'],
    ui: ['apps/mobile/src/ui/components/GameSymbol.tsx', 'apps/mobile/src/ui/components/TabIcon.tsx', 'apps/mobile/src/ui/components/Outfit.tsx', 'apps/mobile/src/styles/pixel-finish.css', 'apps/mobile/src/styles/field-guide.css', 'apps/mobile/src/ui/components/icons.tsx', 'apps/mobile/src/art/skillArt.ts', 'apps/mobile/src/art/masteryArt.ts', 'apps/mobile/src/art/finisherGlyphs.ts', 'apps/mobile/src/art/placeholderIcons.ts',
      'apps/mobile/src/ui/screens/Crucible.tsx', 'apps/mobile/src/ui/components/EventRewards.tsx', 'apps/mobile/src/ui/components/Common.tsx', 'apps/mobile/src/ui/screens/ElderArms.tsx',
      'apps/mobile/src/ui/screens/BuildLab.tsx', 'apps/mobile/src/ui/components/LabEditor.tsx', 'apps/mobile/src/ui/screens/Library.tsx',
      'apps/mobile/src/ui/components/SynergyCodex.tsx', 'apps/mobile/src/ui/components/StudyIcon.tsx', 'apps/mobile/src/ui/components/AscensionMark.tsx',
      'apps/mobile/src/ui/screens/BuriedForge.tsx', 'apps/mobile/src/ui/components/BossTell.tsx',
      'apps/mobile/src/ui/screens/Legends.tsx', 'apps/mobile/src/ui/collection/Bestiary.tsx',
      'apps/mobile/src/ui/screens/AncientForge.tsx', 'apps/mobile/src/ui/components/SetCrest.tsx',
      'apps/mobile/src/ui/components/ChallengeJournal.tsx', 'apps/mobile/src/ui/components/LabChallenge.tsx',
      'apps/mobile/src/ui/components/LoreArt.tsx', 'apps/mobile/src/ui/screens/Runestones.tsx', 'apps/mobile/src/ui/collection/Runewords.tsx'],
    regionalAudio: 'apps/mobile/src/ui/components/regionAudio.ts',
    releaseAudio: 'apps/mobile/src/ui/components/finisherSounds.ts',
    atmosphere: ['apps/mobile/src/render/trailLight.ts', 'apps/mobile/src/render/environmentArt.ts', 'apps/mobile/src/render/sky.ts',
      'apps/mobile/src/render/worldSky.ts',
      'apps/mobile/src/art/pathBackground.ts', 'apps/mobile/src/art/chambers.ts'],
    village: ['apps/mobile/src/art/village/residents.ts', 'apps/mobile/src/art/village/ink.ts', 'apps/mobile/src/art/village/forest.ts',
      'apps/mobile/src/art/village/houses.ts', 'apps/mobile/src/art/village/scene.ts',
      'apps/mobile/src/art/village/beacon.ts', 'apps/mobile/src/ui/screens/Beacons.tsx',
      'apps/mobile/src/ui/village/TavernArt.tsx', 'apps/mobile/src/ui/village/lanternArt.ts', 'apps/mobile/src/ui/village/VillageTavern.tsx',
      'apps/mobile/src/ui/village/ShopScene.tsx', 'apps/mobile/src/ui/village/VillageMap.tsx',
      'apps/mobile/src/ui/village/VillageCompanion.tsx', 'apps/mobile/src/ui/village/Town.tsx'],
    combatAudio: 'apps/mobile/src/ui/components/AdventureAudio.tsx',
  }],
  ['fileColumns', ['publicPath', 'use', 'dimensions', 'bytes', 'sha256', 'manifestIds', 'provenance']],
  ['files', files, true], ['exactDuplicateFiles', exactDuplicateFiles, true],
  ['itemColumns', ['id', 'name', 'slot', 'rarity', 'fallbackIcon', 'illustrationByClass', 'encounterOrHunt']],
  ['items', itemRows, true], ['enemyColumns', ['id', 'name', 'sprite', 'renderer']], ['enemies', enemies, true],
  ['encounterColumns', ['kind', 'id', 'sprite', 'region', 'rewardIds']], ['encounters', encounterRows, true],
];
const json = '{\n' + sections.map(([key, value, rows]) => '  ' + JSON.stringify(key) + ': ' +
  (rows ? '[\n' + value.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]' : JSON.stringify(value))).join(',\n') + '\n}\n';
if (process.argv.includes('--check')) assert.equal(readFileSync(catalog, 'utf8').replaceAll('\r\n', '\n'), json, 'Art inventory is stale. Regenerate it with tools/art/build-asset-inventory.mjs.');
else writeFileSync(catalog, json);
console.log('Inventory: ' + files.length + ' packaged image files, ' + itemRows.length + ' items, ' + enemies.length + ' enemy definitions.');
