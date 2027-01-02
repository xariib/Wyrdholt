import type { PathId } from "@emberbound/game-core";

/** Replays in the Build Lab and the real encounter share the same scenery. */
export function pathBackground(id: PathId, hidden?: boolean) {
  return hidden ? "secret_" + id : "greenfields";
}
