import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import type { CommandResult } from "../commands/commands";

/** A requested rank is a purchase target. Resubmitting it equips the owned rank for free. */
export function attuneRiftArt(profile: Profile, content: ContentIndex, artId: string, rank: number, queued: boolean): CommandResult {
  const art = content.riftArts.get(artId);
  const rift = profile.rift;
  if (!art || !rift || ![profile.character.activeClassId, profile.character.alternateClassId].includes(art.classId)) {
    return { ok: false, error: "Earn Rift Shards and choose an art for a learned class." };
  }
  const owned = rift.ranks[artId] ?? 0;
  if (!Number.isSafeInteger(rank) || rank < 1 || rank > art.ranks.length || rank < owned || rank > owned + 1) {
    return { ok: false, error: "Choose the owned rank or its next upgrade." };
  }
  if (rank > owned) {
    const cost = art.ranks[rank - 1]!.cost;
    if (rift.shards < cost) return { ok: false, error: "More Rift Shards needed." };
    rift.shards -= cost;
    rift.ranks[artId] = rank;
  }
  const selection = { id: artId, rank };
  if (queued) {
    const pending = profile.pending ??= {};
    (pending.riftArts ??= {})[art.classId] = selection;
  } else {
    rift.equipped[art.classId] = selection;
    if (profile.pending?.riftArts) delete profile.pending.riftArts[art.classId];
  }
  return { ok: true, queued };
}
