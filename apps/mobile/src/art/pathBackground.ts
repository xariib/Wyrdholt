import type { PathId } from "@emberbound/game-core";

const sites = {
  path: ["wandering_path"],
  stand: ["last_stand"],
  forge: ["forge_anvil", "forge_furnace", "forge_foundry"],
  vault: ["cursed_vault"],
} as const satisfies Record<PathId, readonly string[]>;

export const PATH_SCENES = Object.values(sites).flat();

/** Use the route and workshop saved with the encounter. */
export function pathBackground(id: PathId, hidden?: boolean, room = 0) {
  if (hidden) return "secret_" + id;
  return sites[id][room] ?? sites[id][0];
}
