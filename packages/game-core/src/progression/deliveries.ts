import { fieldMissionBoard } from "./fieldMissions";
import { styleFor } from "./stock";
import { activeBossAttempt } from "../boss/progress";
import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { createInstance } from "../items/inventory";
import { setItemLock } from "../items/locks";
import { Prng } from "../math/prng";

export interface WorldDelivery { id: string; itemId?: string; scrap?: number; tonic?: number; cosmetic?: string }

export function vaultRoll(classId: string, seed: number) {
  const draw = new Prng(seed).nextInt(10000);
  return draw < 1500 ? "vault_" + classId + (draw < 750 ? "_ring" : "_boots") : undefined;
}

/** Apply the next server-issued delivery on the same journal boundary on both devices. */
export function grantDelivery(profile: Profile, content: ContentIndex, delivery: WorldDelivery) {
  if (delivery.itemId) {
    const item = content.items.get(delivery.itemId);
    const active = activeBossAttempt(profile);
    const needed = active && content.hunts.has(active.record.encounter.bossId) ? 2 : 1;
    if (!item?.dungeonId || !Number.isSafeInteger(profile.inventory.nextInstanceId + needed)) return false;
    const copy = createInstance(profile,item.id,{ isNew:true, provenance:{ source:item.dungeonId } });
    setItemLock(profile,copy.id,true);
  }
  if (delivery.scrap) {
    const next = (profile.forgeScrap ?? 0) + delivery.scrap;
    if (!Number.isSafeInteger(next)) return false;
    profile.forgeScrap = next;
  }
  if (delivery.tonic || delivery.cosmetic) {
    const state = fieldMissionBoard(profile,profile.clock.lastSettledWallMs).state;
    if (delivery.tonic) {
      if (!Number.isSafeInteger(state.boostStages+delivery.tonic)) return false;
      state.boostStages += delivery.tonic;
    }
    if (delivery.cosmetic && styleFor(delivery.cosmetic) && !state.collection?.includes(delivery.cosmetic)) (state.collection ??= []).push(delivery.cosmetic);
    profile.fieldMissions = state;
  }
  return true;
}
