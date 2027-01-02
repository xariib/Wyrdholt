import { SLOT_ORDER, type ItemDef, type ItemInstance, type SlotId } from "@emberbound/shared-types";
import { isFightActive } from "../adventure/run";
import type { ContentIndex } from "../content";
import { deriveSeed, Prng } from "../math/prng";
import type { Profile } from "../profile/types";
import { ASCENSION_SAVE_SCHEMA_VERSION, ANCIENT_SAVE_SCHEMA_VERSION } from "../rules/version";
import { canUseItem, createInstance, findInstance } from "./inventory";
import { setItemLock } from "./locks";

export const ANCIENT_SETS = ["wayfarer", "thornbound", "molten", "crimson"] as const;
export type AncientSetId = typeof ANCIENT_SETS[number];
export const ANCIENT_PRICES = { random: 10, piece: 25, weapon: 60, ring: 80, awaken: 100, aurora: 40, regalia: 40 } as const;

const weapons: Record<string, string> = {
  warrior: "oathbreaker", mage: "starweaver", ranger: "moonpiercer", monk: "hands_of_eternity",
};

export type AncientOrder = { revision: number; classId: string } & (
  | { action: "random"; set: AncientSetId }
  | { action: "piece"; set: AncientSetId; slot: SlotId }
  | { action: "weapon" }
  | { action: "ring" }
  | { action: "regalia" }
  | { action: "transform"; enabled: boolean }
  | { action: "aurora" }
  | { action: "awaken"; id: number }
  | { action: "glow"; enabled: boolean }
);

export interface AncientState {
  /** Reconstructible from the protected copies and the permanent cosmetic. */
  spent: number;
  rolls: number;
  aurora?: boolean;
  regalia?: Partial<Record<string,boolean>>;
  last?: { id: number; baseId: string };
}

/** A permanent appearance for the active class. Eligibility is checked on
 * purchase, never again when switching an earned appearance on or off. */
export function activeRegalia(p:Profile){
  const id=p.character.activeClassId;
  return p.ancient?.regalia?.[id]?id:undefined;
}
export function regaliaView(p:Profile,content:ContentIndex){
  const id=p.character.activeClassId;
  const count=SLOT_ORDER.filter(slot=>{
    const copy=findInstance(p,p.equipment[slot]??0);
    return copy&&(copy.awakened||content.items.get(copy.baseId)?.rarity==="mythic");
  }).length;
  return {id,count,price:ANCIENT_PRICES.regalia,owned:p.ancient?.regalia?.[id]!==undefined,active:activeRegalia(p)===id};
}

export function ancientPiece(set: AncientSetId, slot: SlotId, classId: string) {
  return "ancient_" + set + "_" + slot + "_" + classId;
}
export function ancientWeapon(classId: string): string {
  return "ancient_" + weapons[classId] + "_" + classId;
}
export function ancientRing(classId: string) {
  return "ancient_dawncoil_" + classId;
}

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const count = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const isSet = (x: unknown): x is AncientSetId => ANCIENT_SETS.some(set => set === x);

export function isAncientOrder(input: unknown): input is AncientOrder {
  if (!object(input) || !count(input.revision) || typeof input.classId !== "string" ||
    !Object.hasOwn(weapons, input.classId)) return false;
  const n = Object.keys(input).length;
  switch (input.action) {
    case "random": return n === 4 && isSet(input.set);
    case "piece": return n === 5 && isSet(input.set) && SLOT_ORDER.some(slot => slot === input.slot);
    case "regalia": case "weapon": case "ring": case "aurora": return n === 3;
    case "awaken": return n === 4 && count(input.id) && input.id > 0;
    case "transform": case "glow": return n === 4 && typeof input.enabled === "boolean";
    default: return false;
  }
}

export function canAwaken(p: Profile, content: ContentIndex, copy: ItemInstance): boolean {
  const owned = findInstance(p, copy.id);
  const item = content.items.get(copy.baseId);
  return !!item && !!owned && owned.baseId === copy.baseId && !owned.awakened &&
    (item.rarity === "legendary" || item.rarity === "mythic") &&
    canUseItem(item, p.character.activeClassId, owned) &&
    !(isFightActive(p) && p.equipment[item.slot] === copy.id);
}

function missing(set: AncientSetId, classId: string, owned: Set<string>) {
  return SLOT_ORDER.map(slot => ancientPiece(set, slot, classId)).filter(id => !owned.has(id));
}
function roll(seed: number, index: number, choices: string[]) {
  return choices[new Prng(deriveSeed(seed, "ancient/1/" + index)).nextInt(choices.length)]!;
}

type Quote = { ok: true; cost: number; baseId?: string } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

/** Never expose the next random result through a quote, including failed orders. */
export function ancientQuote(p: Profile, content: ContentIndex, input: AncientOrder): Quote {
  if (!isAncientOrder(input)) return fail("Invalid Ancient Forge order.");
  if (!p.paths || !p.gearHistory) return fail("Earn Wyrdsteel in the Four Paths first.");
  if (!content.items.has(ancientRing(input.classId)) || p.contentVersion !== content.snapshot.contentVersion) {
    return fail("Finish the current encounter before using the Ancient Forge.");
  }
  if (input.classId !== p.character.activeClassId || p.pending?.activeClassId)
    return fail("Check the active class before forging.");
  if (input.revision !== p.paths.revision || !count(p.paths.revision + 1))
    return fail("Your Wyrdsteel balance changed. Review the order.");
  const cost = input.action === "glow" || input.action === "transform" ? 0 : ANCIENT_PRICES[input.action];
  let baseId: string | undefined;
  switch (input.action) {
    case "regalia": {
      const offer=regaliaView(p,content);
      if (offer.owned) return fail("You already own this transformation.");
      if (offer.count<3) return fail("Equip three Mythic or Awakened items first.");
      break;
    }
    case "transform": {
      const value=p.ancient?.regalia?.[input.classId];
      if (value===undefined || input.enabled===value) return fail("Check your transformation.");
      break;
    }
    case "glow":
      if (p.ancient?.aurora === undefined || p.ancient.aurora === input.enabled) return fail("Check your Aurora setting.");
      break;
    case "aurora":
      if (p.ancient?.aurora !== undefined) return fail("You already own Aurora.");
      break;
    case "awaken": {
      const copy = findInstance(p, input.id);
      if (!copy || !canAwaken(p, content, copy)) return fail("Choose an inactive Legendary or Mythic copy for this class.");
      baseId = copy.baseId;
      break;
    }
    default: {
      if (!count(p.inventory.nextInstanceId + 1) || !count(p.stats.itemsFound + 1)) return fail("Make room in your inventory.");
      const owned = new Set(p.inventory.instances.map(copy => copy.baseId));
      if (input.action === "random") {
        if (!missing(input.set, input.classId, owned).length) return fail("You own every piece in this set.");
      } else {
        baseId = input.action === "weapon" ? ancientWeapon(input.classId) : input.action === "ring"
          ? ancientRing(input.classId) : ancientPiece(input.set, input.slot, input.classId);
        if (!content.items.get(baseId)?.ancient || owned.has(baseId)) return fail("You already own this design.");
      }
    }
  }
  if (cost > p.paths.wyrdsteel) return fail("Not enough Wyrdsteel.");
  if (!count((p.ancient?.spent ?? 0) + cost)) return fail("Ancient Forge ledger full.");
  return { ok: true, cost, ...(baseId && { baseId }) };
}

export function playAncient(p: Profile, content: ContentIndex, input: AncientOrder, at: number) {
  const quote = ancientQuote(p, content, input);
  if (!quote.ok) return quote;
  const wallet = p.paths!;
  if (!count(at) || at < wallet.lastAt) return fail("Check the device clock.");
  const state: AncientState = p.ancient ??= { spent: 0, rolls: 0 };
  delete state.last;
  if(input.action==="regalia"||input.action==="transform"){
    (state.regalia??={})[input.classId]=input.action==="regalia"||input.enabled;
    p.schema=Math.max(p.schema,ASCENSION_SAVE_SCHEMA_VERSION);
  } else if (input.action === "aurora" || input.action === "glow") {
    state.aurora = input.action === "aurora" || input.enabled;
  } else {
    let copy: ItemInstance;
    if (input.action === "awaken") {
      copy = findInstance(p, input.id)!;
      copy.awakened = true;
    } else {
      const id = input.action === "random"
        ? roll(p.masterSeed, state.rolls++, missing(input.set, input.classId, new Set(p.inventory.instances.map(i => i.baseId))))
        : quote.baseId!;
      copy = createInstance(p, id, { isNew: true });
      copy.ancientOrder = input.action;
      p.stats.itemsFound++;
    }
    setItemLock(p, copy.id, true);
    state.last = { id: copy.id, baseId: copy.baseId };
  }
  state.spent += quote.cost;
  wallet.wyrdsteel -= quote.cost;
  wallet.revision++;
  wallet.lastAt = at;
  p.schema = Math.max(p.schema, ANCIENT_SAVE_SCHEMA_VERSION);
  return { ok: true as const, queued: false };
}

/** Permanent items and their immutable acquisition IDs are the purchase record.
 * Recompute the paid total and every random draw without storing a second log. */
export function ancientProblem(p: Profile): boolean {
  const state = p.ancient;
  if (state === undefined) return p.schema === ANCIENT_SAVE_SCHEMA_VERSION ||
    p.inventory.instances.some(i => i.awakened !== undefined || i.ancientOrder !== undefined || i.baseId.startsWith("ancient_"));
  if (!state || p.schema < ANCIENT_SAVE_SCHEMA_VERSION || !p.paths || !count(state.spent) || !state.spent ||
    !count(state.rolls) || (state.aurora !== undefined && typeof state.aurora !== "boolean") ||
    Object.keys(state).some(k => !["spent", "rolls", "aurora", "last", "regalia"].includes(k))) return true;
  let spent = state.aurora === undefined ? 0 : ANCIENT_PRICES.aurora, rolls = 0;
  let purchases = Number(spent > 0);
  if(state.regalia!==undefined){
    const choices=state.regalia;
    if(p.schema<ASCENSION_SAVE_SCHEMA_VERSION||!choices||typeof choices!=="object"||Array.isArray(choices)||
      !Object.keys(choices).length||!Object.entries(choices).every(([id,on])=>
        [p.character.activeClassId,p.character.alternateClassId].includes(id)&&typeof on==="boolean"))return true;
    purchases+=Object.keys(choices).length;
    spent+=Object.keys(choices).length*ANCIENT_PRICES.regalia;
  }
  const owned = new Set<string>();
  const learned = [p.character.activeClassId, p.character.alternateClassId];
  for (const i of p.inventory.instances) {
    if (i.awakened !== undefined) {
      if (i.awakened !== true) return true;
      spent += ANCIENT_PRICES.awaken;
      purchases++;
    }
    const method = i.ancientOrder;
    if (method === undefined && !i.baseId.startsWith("ancient_")) continue;
    if (!method || !i.baseId.startsWith("ancient_") || owned.has(i.baseId) || i.boundClassId !== undefined ||
      i.id !== i.acquiredSeq) return true;
    const cls = learned.find(id => i.baseId.endsWith("_" + id));
    if (!cls || !Object.hasOwn(weapons, cls)) return true;
    if (method === "random" || method === "piece") {
      const set = ANCIENT_SETS.find(key => SLOT_ORDER.some(slot => ancientPiece(key, slot, cls) === i.baseId));
      if (!set || (method === "random" && i.baseId !== roll(p.masterSeed, rolls++, missing(set, cls, owned)))) return true;
    } else if (method === "weapon" ? ancientWeapon(cls) !== i.baseId : method !== "ring" || ancientRing(cls) !== i.baseId) return true;
    owned.add(i.baseId);
    purchases++;
    spent += ANCIENT_PRICES[method];
  }
  if (state.last !== undefined) {
    const last = state.last;
    if (!last || !count(last.id) || Object.keys(last).length !== 2) return true;
    const copy = findInstance(p, last.id);
    if (!copy || copy.baseId !== last.baseId || (!copy.ancientOrder && !copy.awakened)) return true;
  }
  return rolls !== state.rolls || spent !== state.spent || purchases > p.paths.revision;
}

export function ancientContentValid(p: Profile, content: ContentIndex): boolean {
  return !ancientProblem(p) && p.inventory.instances.every(i => {
    if (!i.awakened && !i.ancientOrder) return true;
    const item = content.items.get(i.baseId);
    return !!item && !!item.ancient === !!i.ancientOrder &&
      (!i.awakened || item.rarity === "legendary" || item.rarity === "mythic") &&
      [p.character.activeClassId, p.character.alternateClassId].some(cls => canUseItem(item, cls, i));
  });
}
