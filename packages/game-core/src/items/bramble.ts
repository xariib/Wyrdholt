import type { ContentIndex } from "../content";
import type { Profile } from "../profile/types";
import { activeBossAttempt } from "../boss/progress";
import { createInstance, findInstance, reservedInstanceIds } from "./inventory";
import { isItemLocked, setItemLock } from "./locks";
import { forgeGoldCost } from "../library/bonuses";

export const BRAMBLE_RECIPE = { version: 1, gold: 80, scrap: 3 } as const;
export type BrambleInput = { version: number; materialId: number; keepId: number; output: string };

export function brambleRecipe(p: Profile, content: ContentIndex) {
  const cls = p.character.activeClassId;
  const hunt = content.hunts.get("hunt_brambleback");
  const material = hunt?.rewards[cls];
  const output = content.items.get("tempo_ember_seal_" + cls);
  if (!hunt || !material || !output || !p.gearHistory) return null;
  const zone = content.zone(hunt.boss.unlockZoneId);
  const dev = new Set(p.forge?.devItemIds ?? []);
  const protectedIds = reservedInstanceIds(p);
  const copies = p.inventory.instances.filter(i => i.baseId === material && !dev.has(i.id));
  const options = copies.filter(i => !protectedIds.has(i.id) && !isItemLocked(p,i.id) && i.acquiredSeq === i.id &&
    Object.keys(i).every(k => ["id","baseId","isNew","acquiredSeq","provenance"].includes(k)));
  const fight = activeBossAttempt(p);
  const reserve = fight && content.hunts.has(fight.record.encounter.bossId) ? 2 : 1;
  const scrap = p.forgeScrap ?? 0;
  const gold = forgeGoldCost(p, BRAMBLE_RECIPE.gold), fee = BRAMBLE_RECIPE.scrap;
  const reason = !p.adventure.zones[zone.id]?.cleared ? "Clear " + zone.name + " first."
    : p.pending?.activeClassId ? "Finish switching class first."
    : copies.length < 2 ? "Win two matching Signets from the Brambleback Hunt."
    : !options.length ? "Keep one Signet and free a spare from locks, equipment and builds."
    : !Number.isSafeInteger(p.inventory.nextInstanceId + reserve) ? "No room for another item."
    : p.gold < gold || scrap < fee ? "Need " + gold + " Gold and " + fee + " Forge Scrap." : "";
  return { material: content.item(material), output, copies, options, reason, gold, scrap:fee };
}

/** A confirmed material ID can be spent only once. Never substitute a different copy on retry. */
export function craftBramble(p: Profile, content: ContentIndex, input: BrambleInput) {
  const offer = brambleRecipe(p,content);
  if (!offer || !input || input.version !== BRAMBLE_RECIPE.version || input.output !== offer.output.id ||
      !offer.options.some(i => i.id === input.materialId) || input.keepId === input.materialId ||
      !offer.copies.some(i => i.id === input.keepId) || !findInstance(p,input.keepId)) {
    return { ok:false as const, error:"Signets changed. Review the recipe again." };
  }
  if (offer.reason) return { ok:false as const, error:offer.reason };
  p.inventory.instances = p.inventory.instances.filter(i => i.id !== input.materialId);
  p.gold -= offer.gold;
  p.forgeScrap = (p.forgeScrap ?? 0) - offer.scrap;
  const result = createInstance(p, offer.output.id, {isNew:true, provenance:{source:"bramble-v1"}});
  setItemLock(p,result.id,true);
  return {ok:true as const,queued:false,crafted:result.id};
}
