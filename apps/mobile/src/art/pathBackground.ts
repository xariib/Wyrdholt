import type { PathId } from "@emberbound/game-core";

const sites = {
  path: ["wandering_path"],
  stand: ["last_stand"],
  forge: ["forge_anvil", "forge_furnace", "forge_foundry"],
  vault: ["cursed_vault"],
} as const satisfies Record<PathId, readonly string[]>;

export const PATH_SCENES = Object.values(sites).flat();

/** Replays in the Build Lab and the real encounter share the same scenery. */
export function pathBackground(id: PathId, hidden?: boolean, room = 0) {
  if (hidden) return "secret_" + id;
  return sites[id][room] ?? sites[id][0];
}
