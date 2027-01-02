import type { ContentIndex } from "../content";
import { canUseItem, createInstance } from "../items/inventory";
import { setItemLock } from "../items/locks";
import type { Profile } from "../profile/types";

/** Called once by the Last Stand settlement, with its own reward seed. */
export function grantThornbound(profile: Profile, content: ContentIndex, seed: number, classId: string): string | undefined {
  if (classId !== profile.character.activeClassId && classId !== profile.character.alternateClassId) return;
  if (!Number.isSafeInteger(profile.inventory.nextInstanceId + 1) || !Number.isSafeInteger(profile.stats.itemsFound + 1)) return;
  const choices = content.snapshot.items.filter(item => item.pathId === "stand" && canUseItem(item, classId));
  if (!choices.length) return;
  const item = choices[(seed >>> 0) % choices.length]!;
  const firstOwned = !profile.inventory.instances.some(copy => copy.baseId === item.id);
  const copy = createInstance(profile, item.id, { isNew: true, provenance: { source: "last_stand" } });
  if (firstOwned) setItemLock(profile, copy.id, true);
  profile.stats.itemsFound++;
  return item.id;
}
