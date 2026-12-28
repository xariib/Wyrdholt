import type { ContentSnapshot, EnemyArchetypeDef, ItemDef, ZoneDef } from "@emberbound/shared-types";
import { makeItem } from "./uniqueClassGear";
import type { UniqueRecipe } from "./uniqueClassRecipes";
import { armorHit, critDelay, critHeal, delay, dot, echo, execute, finish, guard, haste, overflow,
  pierce, recover, scatter, spend, splash, strike, switchTarget, threshold, ward, weave } from "./uniqueTraits";
import { promotedGear } from "./overhaul";
import { withMechanicId } from "./mechanicTemplate";

const id = "worldtree";
const rat = "thorn_rat", crow = "wake_crow", squire = "briar_squire", knight = "gallows_knight";
const foes: EnemyArchetypeDef[] = [
  { id: rat, name: "Thorn Rat", sprite: rat, hpWeight: 8, damageWeight: 10, armor: 6, attackRateMilli: 1250, damageType: "physical" },
  { id: crow, name: "Wake Crow", sprite: crow, hpWeight: 9, damageWeight: 11, armor: 5, attackRateMilli: 1120, damageType: "magic" },
  { id: squire, name: "Briar Squire", sprite: squire, hpWeight: 15, damageWeight: 12, armor: 12, attackRateMilli: 920, damageType: "physical" },
  { id: knight, name: "Gallows Knight", sprite: knight, hpWeight: 23, damageWeight: 18, armor: 14, attackRateMilli: 880, damageType: "physical",
    mirrorGuard: { periodMs: 6000, reductionBp: 1500, first: "physical" } },
  { id: "aldren", name: "Aldren, the Last Guardian", sprite: "aldren", hpWeight: 36, damageWeight: 18, armor: 10, attackRateMilli: 810, damageType: "magic",
    mirrorGuard: { periodMs: 6000, reductionBp: 1800, first: "magic",
      lastRoot: { thresholdBp: 5000, telegraphMs: 3000, hitBp: 7000 } } },
];
const groups = [
  [rat], [crow], [squire], [rat,crow], [knight],
  [squire,rat], [crow,crow], [rat,crow,rat], [squire,crow], [knight,rat],
  [squire,squire], [crow,rat,crow], [squire,rat,crow], [squire,crow,crow], [knight,crow,rat],
  [squire,squire,crow], [crow,squire,rat], [squire,rat,rat], [squire,squire,squire], ["aldren"],
];

const rewards: Record<"monk" | "mage" | "warrior" | "ranger", UniqueRecipe[]> = {
  monk: [
    ["drum", "Root Drum Wraps", "Third Bell", "Flow hits", [9,0,0,36,140], strike(3,73,"physical","flow")],
    ["rush", "Thorn Knuckles", "Briar Arc", "Hit the pack", [8,0,0,56,142], splash(3,47)],
    ["wake", "Wake Cowl", "Crow Sight", "Critical delay", [2,16,3,36,0], critDelay(.85,5)],
    ["sap", "Sapcloth Vest", "Amber Well", "Bank healing", [0,32,5,0,24], overflow(61,7)],
    ["penitent", "Penitent Robe", "Nine Knots", "Last stand", [2,24,3,28,0], threshold(40,8,"ward")],
    ["beat", "Drumming Cuffs", "Rising Heart", "Quicker combos", [4,0,0,68,109], haste(6,21,2.4)],
    ["oath", "Vow Bands", "Still Pulse", "Flow sustain", [4,8,0,46,99], weave(5,46,6)],
    ["hare", "Harefoot Sandals", "Quickstep", "Quick recovery", [0,14,2,63,0], recover(44,24,3,8)],
    ["silence", "Ring of Silence", "Quiet Ember", "Heal on crit", [3,0,0,40,154], critHeal(49,4)],
    ["dawn", "First Dawn Knot", "Open Palm", "Pierce armor", [1,13,2,14,116], pierce(23)],
  ],
  mage: [
    ["candle", "Votive Staff", "Wick Fire", "Burn groups", [9,0,0,25,186], scatter(3,66,"magic",2)],
    ["hollow", "Hollow Branch", "Ringing Wood", "Repeat spells", [7,12,0,26,99], echo(24,66)],
    ["hood", "Rootspeaker Hood", "Ember Rain", "Burning hits", [2,14,3,38,0], dot("burn",23,4,3,27)],
    ["veil", "Harehide Mantle", "Still Water", "Restore ward", [0,30,6,0,20], ward(6,6,32,8,true)],
    ["crypt", "Crypt Robe", "Ash Shelter", "Keep a ward", [3,16,3,22,119], threshold(44,6,"ward")],
    ["cinders", "Cinder Grips", "Smoulder", "Burning targets", [3,0,0,75,110], strike(3,63,"magic","dot")],
    ["bells", "Tower Mitts", "Last Toll", "Spend ward", [4,8,0,40,115], spend(5,51,50)],
    ["ritual", "Ritual Shoes", "Wax Seal", "Intact wards", [0,14,2,66,0], strike(4,77,"magic","ward")],
    ["ashes", "Ashen Seal", "Gather Smoke", "Speed up spells", [4,0,0,32,158], haste(5,19,2.4)],
    ["spring", "Spring Loop", "Still Hour", "Disrupt foes", [2,10,0,30,112], delay(5,.7,7)],
  ],
  warrior: [
    ["cleaver", "Root Cleaver", "Fell Timber", "Finish wounded foes", [9,0,0,28,162], execute(31,19)],
    ["adze", "Ironwood Adze", "Hard Edge", "Convert armor", [7,0,4,34,0], armorHit(5,53,60,37)],
    ["mask", "Crown of Nails", "Reprieve", "Heal on crit", [0,18,4,0,120], critHeal(52,4)],
    ["bark", "Blackbark Plate", "Tree Rings", "Soften blows", [0,30,6,0,36], guard(27,8)],
    ["heart", "Guardian Mail", "Red Sap", "Low health recovery", [3,25,3,22,0], threshold(42,7,"heal")],
    ["knot", "Knotted Gauntlets", "Split Bark", "Pierce armor", [3,9,0,42,128], pierce(26)],
    ["claw", "Briar Claws", "Thorn Lash", "Hit the pack", [4,0,0,63,120], splash(4,62)],
    ["greaves", "Ashfall Greaves", "March On", "Recover on kill", [0,15,2,60,0], finish(53,3)],
    ["ring", "Oathkeeper Ring", "Blood Price", "Critical delay", [3,7,0,31,135], critDelay(.9,5)],
    ["oak", "Oakheart Signet", "Fresh Quarry", "Target swaps", [3,0,0,35,168], switchTarget(21,2.1)],
  ],
  ranger: [
    ["quiver", "Bough of Dusk", "Crow Flight", "Hit extra targets", [8,0,0,47,166], scatter(2,54,"physical",2)],
    ["thorn", "Barbed Yew", "Dark Resin", "Stack poison", [9,0,0,32,143], dot("poison",21,4,3,32)],
    ["hunt", "Huntsman Hood", "Blood Trail", "Execute", [3,10,1,29,174], execute(30,20)],
    ["cloak", "Burrow Cloak", "Hideaway", "Survive low health", [0,31,5,0,55], threshold(43,7,"ward")],
    ["fern", "Withered Tunic", "Elder Toxin", "Poisoned foes", [3,20,3,27,0], strike(3,64,"physical","dot")],
    ["gold", "Gilt Fletchers", "Gold Thread", "Quick volleys", [4,0,0,74,108], haste(6,22,2.4)],
    ["briar", "Bramble Gloves", "Snare", "Disrupt foes", [4,7,0,45,104], delay(6,.9,8)],
    ["track", "Pale Track Boots", "Hare Trail", "Target swaps", [0,13,2,71,0], switchTarget(22,2)],
    ["flight", "Flight Band", "Loosen", "Pierce armor", [4,0,0,31,172], pierce(24)],
    ["seed", "Seed of Night", "Returning Spring", "Recover on kill", [2,9,0,24,144], finish(50,4)],
  ],
};

export function worldtree(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const pass = prior.zones.find(z => z.id === "hollow_realm")!;
  const items = [...prior.items];
  const classLootPools: Record<string, string[]> = {};
  for (const cls of Object.keys(rewards) as (keyof typeof rewards)[]) {
    classLootPools[cls] = rewards[cls].map((recipe, i) => {
      const item = makeItem(id, "golden_hare", cls, "mythic", 40, i, recipe);
      items.push(item);
      return item.id;
    });
    for (const style of ["rend", "sweep"]) {
      const source = prior.items.find(i => i.id === "hollow_realm_" + style + "_" + cls)!;
      const key = id + "_" + style + "_" + cls;
      const single = style === "rend";
      const label = single ? "Heartwood" : "Briarfall";
      const trait = single ? strike(3, 174, prior.classes.find(c => c.id === cls)!.damageType) : splash(2, 51);
      const item: ItemDef = { ...source, id: key, name: label + " " + source.name.split(" ").at(-1),
        signature: { ...source.signature!, source: id }, minEncounterLevel: 40,
        effect: { name: label, description: trait.description, mechanics: trait.mechanics.map(m => withMechanicId(m, key)) } };
      items.push(item, ...promotedGear(item));
    }
  }
  const realm: ZoneDef = { ...pass, id, order: 9, name: "Worldtree", background: id, unlocks: [],
    description: "Follow the gold thread. Free the last guardian.",
    stages: pass.stages.map((s, index) => ({
      ...s, enemies: groups[index]!, level: Math.min(40, 38 + Math.floor(index / 6)),
      hpBudget: Math.floor(s.hpBudget * (s.role === "boss" ? 101 : 105) / 100),
      dpsBudget100: Math.floor(s.dpsBudget100 * 102 / 100),
    })),
    uniqueEncounter: { id: "golden_hare", name: "Golden Hare", hpBp: 15000, damageBp: 9200, sprite: "golden_hare",
      description: "Takes 18% less damage for the first 1.5s of every 10s.",
      behavior: { kind: "shell", cycleMs: 10000, closedMs: 1500, reductionBp: 1800 }, lootPool: [], classLootPools },
  };
  return { ...prior, contentVersion, items, enemies: [...prior.enemies, ...foes],
    previousEnemyCatalog: { contentVersion: prior.contentVersion, zones: prior.zones, items: prior.items,
      lootTables: prior.lootTables, enemies: prior.enemies, previousEnemyCatalog: prior.previousEnemyCatalog },
    zones: prior.zones.flatMap(z => z === pass ? [{ ...z, unlocks: [id] }, realm] : [z]),
    lootTables: [...prior.lootTables, { ...prior.lootTables.find(t => t.id === "hollow_realm_elite")!, id: id + "_elite" }] };
}
