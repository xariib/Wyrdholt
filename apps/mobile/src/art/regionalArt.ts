import type { ArtAsset, ArtId } from "./types";

export const REGIONAL_ENEMY_CUTS: Readonly<Record<string, readonly string[]>> = {
  ironroot_pass_rank: ["slag_beetle", "coal_hound", "rivet_guard"],
  moonveil_marsh_rank: ["reed_toad", "veil_moth", "fen_lancer"],
  greenfields: ["boar", "boar_elite", "root_boss"],
  wandering_path: ["wolf", "boar_elite"],
  last_stand: ["root_boss"],
  forge_anvil: ["wolf"],
  forge_furnace: ["boar_elite"],
  forge_foundry: ["root_boss"],
  cursed_vault: ["root_boss"],
  brood: ["spider", "wisp"],
  wisp_fen: ["hound", "imp", "warden"],
  cinder_spire: ["hound", "golem", "warlord"],
};

// The Matron's small attendants need their own silhouettes even when the egg has hatched.
export function formationArt(region: string, enemies: readonly string[]): string {
  if (region === "ironroot_pass" && enemies.length === 3) return "ironroot_pass_rank";
  if (region === "moonveil_marsh" && enemies.length === 3) return "moonveil_marsh_rank";
  const attendant = region === "darkwood" ? "spider" : region === "wisp_fen" ? "wisp" : undefined;
  return attendant && enemies.length === 3 && enemies[0] === "matron" &&
    enemies[1] === attendant && enemies[2] === attendant ? "brood" : region;
}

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
      const sockets = region === "brood" ? { ...base.attachments,
        head: { x: base.anchor.x, y: name === "spider" ? 52 : 56 },
        chest: { x: base.anchor.x, y: name === "spider" ? 72 : 82 },
      } : base.attachments;
      return [{ ...base, id, attachments: sockets, file: `art/refined-pixel/enemies/${region}-${name}.png` }];
    }),
  );
}
