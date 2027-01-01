import type { ArtAsset, ArtId } from "./types";

export const REGIONAL_ENEMY_CUTS: Readonly<Record<string, readonly string[]>> = {
  greenfields: ["boar", "boar_elite", "root_boss"],
  wisp_fen: ["hound", "imp", "warden"],
  cinder_spire: ["hound", "golem", "warlord"],
};

/** The region selects an atlas variant while actor names and clip timing stay authoritative. */
export function regionalEnemyId(id: ArtId, region: string): ArtId {
  if (!id.startsWith("enemies/")) return id;
  const name = id.split("/")[1]!;
  return REGIONAL_ENEMY_CUTS[region]?.includes(name) ? `enemies/${region}/${id.slice("enemies/".length)}` : id;
}

export function regionalEnemyAssets(assets: readonly ArtAsset[]): ArtAsset[] {
  return Object.keys(REGIONAL_ENEMY_CUTS).flatMap(region =>
    assets.flatMap(base => {
      const id = regionalEnemyId(base.id, region);
      if (id === base.id) return [];
      const name = base.id.split("/")[1]!;
      return [{ ...base, id, file: `art/refined-pixel/enemies/${region}-${name}.png` }];
    }),
  );
}
