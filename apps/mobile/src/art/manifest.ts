import { darkwoodAssets } from "./darkwood";
import approved from "./approved.json";
import { refinedEnemyAssets } from "./refinedEnemies";
import { sceneryAssets, sceneryIds, combatSceneryAssets, windmill } from "./scenery";
import { trailAssets } from "./trailWind";
import { greenfieldsEffects } from "./greenfieldsEffects";
import { heroImpacts } from "./heroImpacts";
import { ascendedClips, elderClips, elderSigils } from "./elderFx";
import { buriedAssets } from "./buriedForge";
import { chamberAssets, indoorScenes } from "./chambers";
import { loreClips } from "./loreFx";
import { combatPulses } from "./combatPulses";
import { combatReactions } from "./combatReactions";
import { regionalEnemyAssets } from "./regionalArt";
import { realmCharges, realmGestures } from "./realmGestures";
import { worldTrophies } from "./worldTrophies";
import { SPRITES } from "../render/pixelArt";
import { validateArt, type ArtAsset, type ArtId, type EnvironmentLayer } from "./types";

export const HEROES = ["warrior", "monk", "mage", "ranger"] as const;
export const ZONES = sceneryIds;
export const VFX = ["ward", "poison", "bleed", "burn", "crit", "heal", "hit"] as const;
export const SLOT_ICONS = { weapon: "blade", head: "hood", chest: "tunic", gloves: "gloves", boots: "boots", ring: "ring" } as const;
export const ENEMIES = Object.keys(SPRITES).filter(name => !(HEROES as readonly string[]).includes(name));
export const productionAssets = [...(approved as ArtAsset[]), ...darkwoodAssets.filter(a => !a.id.startsWith("enemies/")), ...refinedEnemyAssets, ...regionalEnemyAssets(refinedEnemyAssets), ...sceneryAssets, ...combatSceneryAssets];
productionAssets.push(windmill, ...greenfieldsEffects, ...heroImpacts, elderSigils, ...elderClips, ...ascendedClips, ...buriedAssets, ...chamberAssets, ...loreClips);
productionAssets.push(...combatPulses, ...combatReactions);
productionAssets.push(...realmGestures, ...realmCharges);
productionAssets.push(...worldTrophies);
productionAssets.push(...trailAssets);
const errors = validateArt(productionAssets);
if (errors.length) throw new Error(`Invalid art manifest: ${errors.join("; ")}`);
const byId = new Map(productionAssets.map(a => [a.id, a]));
export function asset(id: ArtId): ArtAsset | undefined { return byId.get(id); }
export function actorId(name: string): ArtId {
  return `${(HEROES as readonly string[]).includes(name) ? "characters" : "enemies"}/${name}`;
}
export const environments: Record<string, readonly EnvironmentLayer[]> = Object.fromEntries(
  [...sceneryIds, "buried_forge", ...indoorScenes].map(id => [id, [{ asset: `backgrounds/${id}_combat_plate`, plane: "ground", opacity: 1 }]]),
);
