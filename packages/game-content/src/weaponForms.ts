import type { ItemDef, WeaponForm } from "@emberbound/shared-types";

const armory: Readonly<Record<string, readonly [WeaponForm, string]>> = {
  tempo_bloodletter: ["axe", "Hand Axe"],
  bulwark_bloodletter: ["mace", "Flanged Mace"],
  bulwark_iron_vow: ["greataxe", "Great Axe"],
  precision_kingsfall: ["greatsword", "Greatsword"],
  bulwark_iron_palm_wraps: ["knuckles", "Temple Knuckles"],
  tempo_thunder_palm_wraps: ["quarterstaff", "Quarterstaff"],
  tempo_coalheart_staff: ["wand", "Ember Wand"],
  precision_stormcaller: ["ritualKnife", "Ritual Knife"],
  precision_viper_bow: ["crossbow", "Hand Crossbow"],
};

/** Refit specific existing drops, including promoted copies, in the current catalog. */
export function withWeaponForms(items: readonly ItemDef[]): ItemDef[] {
  return items.map(item => {
    const form = armory[item.promotionBase ?? item.id];
    if (!form) return item;
    const [weaponForm, label] = form;
    const tags = ["greataxe", "greatsword", "quarterstaff"].includes(weaponForm) ? [...item.tags, "TWO-HANDED"] : item.tags;
    return { ...item, name: item.name.replace(/(?:Sword|Wraps|Staff|Bow)$/, label), weaponForm, tags };
  });
}
