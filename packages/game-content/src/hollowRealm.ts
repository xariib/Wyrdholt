import type { ContentSnapshot, EnemyArchetypeDef, ItemDef, ZoneDef } from "@emberbound/shared-types";
import { makeItem } from "./uniqueClassGear";
import type { UniqueRecipe } from "./uniqueClassRecipes";
import { armorHit, critDelay, critHeal, delay, dot, echo, execute, finish, guard, haste, overflow,
  pierce, recover, scatter, spend, splash, strike, switchTarget, threshold, ward, weave } from "./uniqueTraits";
import { promotedGear } from "./overhaul";
import { withMechanicId } from "./mechanicTemplate";

const id = "hollow_realm";
const foes: EnemyArchetypeDef[] = [
  { id: "shardling", name: "Shardling", sprite: "shardling", hpWeight: 10, damageWeight: 10, armor: 9, attackRateMilli: 940, damageType: "physical" },
  { id: "glass_fox", name: "Glass Fox", sprite: "glass_fox", hpWeight: 12, damageWeight: 12, armor: 6, attackRateMilli: 1260, damageType: "physical" },
  { id: "mirror_echo", name: "Mirror Echo", sprite: "mirror_echo", hpWeight: 7, damageWeight: 10, armor: 3, attackRateMilli: 1320, damageType: "magic" },
  { id: "veil_knight", name: "Veil Knight", sprite: "veil_knight", hpWeight: 21, damageWeight: 16, armor: 15, attackRateMilli: 850, damageType: "physical",
    mirrorGuard: { periodMs: 6000, reductionBp: 1500, first: "physical" } },
  { id: "orren", name: "Orren, the First Binder", sprite: "orren", hpWeight: 36, damageWeight: 18, armor: 9, attackRateMilli: 780, damageType: "magic",
    mirrorGuard: { periodMs: 6000, reductionBp: 1800, first: "magic" } },
];
const shard = "shardling", fox = "glass_fox", shade = "mirror_echo", knight = "veil_knight";
const groups = [
  [shard], [fox], [shard, shade], [fox, shade], [knight],
  [shard, shard], [shade, fox], [fox, fox], [shade, shard, shade], [knight, shade],
  [fox, shard], [shade, shade], [shard, fox, shard], [fox, shade, fox], [knight, shade, shade],
  [shard, shade, shard], [fox, fox, shade], [shade, shard, fox], [fox, shade, fox], ["orren"],
];

const rewards: Record<"monk" | "mage" | "warrior" | "ranger", UniqueRecipe[]> = {
  monk: [
    ["shard", "Shard Palm Wraps", "Prism Palm", "Split attacks", [8,0,0,52,170], splash(4,64)],
    ["hush", "Hush Grips", "Hushed Fist", "Flow hits", [9,0,0,30,160], strike(3,72,"physical","flow")],
    ["opal", "Opal Brow", "Second Sight", "Study armor", [2,17,3,33,0], pierce(24)],
    ["quiet", "Quiet Hall Vest", "Breath Between", "Bank healing", [0,31,6,0,0], overflow(63,6)],
    ["ghost", "Ghost Thread Gi", "Two Steps", "Target swaps", [3,23,3,25,0], switchTarget(20,2.2)],
    ["flicker", "Flicker Cuffs", "Glass Rhythm", "Quicker combos", [4,0,0,72,95], haste(5,19,2.3)],
    ["veiled", "Veiled Bands", "Veiled Return", "Heal on crit", [4,9,0,48,120], critHeal(48,4)],
    ["silent", "Silent Stair Sandals", "Light Tread", "Quick recovery", [0,12,2,70,0], recover(45,23,3,8)],
    ["gilded", "Gilded Knot", "Bound Promise", "Flow sustain", [3,0,0,38,172], weave(4,41,5)],
    ["smoke", "Smoke Ring", "False Floor", "Last stand", [0,14,2,14,120], threshold(41,7,"ward")],
  ],
  mage: [
    ["prismthorn", "Prismthorn Staff", "Ember Mirror", "Burning targets", [9,0,0,20,180], strike(3,60,"magic","dot")],
    ["twin", "Twin Image Rod", "Return Cast", "Repeat spells", [7,15,0,36,0], echo(25,63)],
    ["archivist", "Archivist Hood", "Red Ink", "Burning hits", [2,17,3,32,0], dot("burn",22,4,3,28)],
    ["reflection", "Reflection Robe", "Silver Backing", "Restore ward", [0,31,5,12,0], ward(5,5,31,8,true)],
    ["mantle", "Mantle of Names", "Borrowed Name", "Intact wards", [4,23,2,25,0], strike(4,74,"magic","ward")],
    ["gloam", "Gloam Gloves", "Light Debt", "Spend ward", [4,0,0,64,100], spend(4,47,50)],
    ["inkstain", "Inkstain Mitts", "Written Twice", "Burn groups", [3,8,0,58,0], scatter(3,63,"magic",2)],
    ["winding", "Winding Stair Boots", "Lost Steps", "Disrupt foes", [0,12,2,72,0], delay(6,0.8,7)],
    ["sunless", "Sunless Ring", "Stolen Noon", "Speed up spells", [4,0,0,36,154], haste(6,20,2.6)],
    ["moonlit", "Moonlit Glass", "Mirrored Moon", "Keep a ward", [2,11,0,26,145], threshold(43,6,"ward")],
  ],
  warrior: [
    ["splinter", "Splinter Edge", "Broken Pane", "Convert armor", [8,0,3,35,0], armorHit(4,48,62,38)],
    ["glassmakers", "Glassmaker's Axe", "Bellows", "Finish wounded foes", [9,0,0,25,145], execute(33,18)],
    ["hollow", "Hollow Visor", "Narrow Slit", "Pierce armor", [0,20,4,0,110], pierce(29)],
    ["obsidian", "Obsidian Plate", "Black Facet", "Soften blows", [0,31,6,0,0], guard(28,8)],
    ["lattice", "Lattice Mail", "Lead Seam", "Low health recovery", [3,21,4,12,0], threshold(41,6,"heal")],
    ["hammer", "Hammer Grips", "Lead Knuckle", "Disrupt foes", [4,0,2,47,95], critDelay(0.95,6)],
    ["gauntlets", "Gauntlets of Glass", "Red Mirror", "Stack bleeding", [3,8,1,44,0], dot("bleed",22,4,3,31)],
    ["echo", "Echo Greaves", "Unbroken March", "Recover on kill", [0,12,3,52,0], finish(55,3)],
    ["keepers", "Keeper's Seal", "Locked Room", "Stacked bleeding damage", [4,0,0,36,154], strike(4,72,"physical","stacks")],
    ["red", "Red Shard Band", "Unpaid Debt", "Critical healing", [1,14,2,14,90], critHeal(47,4)],
  ],
  ranger: [
    ["bow", "Bow of Glints", "Split Image", "Hit extra targets", [8,0,0,50,152], scatter(2,56,"physical",2)],
    ["yew", "Yew of Night", "Bitter Glass", "Poisoned foes", [9,0,0,30,150], strike(3,61,"physical","dot")],
    ["jackdaw", "Jackdaw Hood", "Stolen Spark", "Target swaps", [3,12,1,24,182], switchTarget(20,2.4)],
    ["shadow", "Shadow Tunic", "Afterimage", "Survive low health", [0,30,6,0,0], threshold(42,7,"ward")],
    ["mistcloak", "Mistcloak", "Folded Mist", "Pierce armor", [3,21,3,25,0], pierce(25)],
    ["shard", "Shard Fletchers", "Needle Glass", "Stack poison", [4,0,0,78,97], dot("poison",22,4,3,30)],
    ["ghost", "Ghost Draw Gloves", "Loose Again", "Quick volleys", [3,8,0,48,118], haste(6,20,2.7)],
    ["quiet", "Quiet Flight Boots", "Dark Passage", "Recover on kill", [0,12,2,74,0], finish(52,3)],
    ["rook", "Rook Band", "Glass Talon", "Execute", [4,0,0,36,164], execute(32,18)],
    ["vesper", "Vesper Loop", "Last Light", "Critical delay", [3,8,0,24,126], critDelay(0.85,5)],
  ],
};

export function hollowRealm(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const pass = prior.zones.find(z => z.id === "sunken_kingdom")!;
  const items = [...prior.items];
  const classLootPools: Record<string, string[]> = {};
  for (const cls of Object.keys(rewards) as (keyof typeof rewards)[]) {
    classLootPools[cls] = rewards[cls].map((recipe, i) => {
      const item = makeItem(id, "vesper_moth", cls, "mythic", 40, i, recipe);
      items.push(item);
      return item.id;
    });
    for (const style of ["rend", "sweep"]) {
      const source = prior.items.find(i => i.id === "sunken_kingdom_" + style + "_" + cls)!;
      const key = id + "_" + style + "_" + cls;
      const single = style === "rend";
      const label = single ? "Glass Thorn" : "Split Light";
      const trait = single ? strike(2, 117, prior.classes.find(c => c.id === cls)!.damageType) : splash(3, 77);
      const item: ItemDef = { ...source, id: key, name: label + " " + source.name.split(" ").at(-1),
        signature: { ...source.signature!, source: id }, minEncounterLevel: 40,
        effect: { name: label, description: trait.description, mechanics: trait.mechanics.map(m => withMechanicId(m, key)) } };
      items.push(item, ...promotedGear(item));
    }
  }
  const realm: ZoneDef = { ...pass, id, order: 8, name: "The Hollow Realm", background: id, unlocks: [],
    description: "The first curse sleeps in the glass. Watch for shifting shields.",
    stages: pass.stages.map(({ floodEnemies: _tide, ...s }, index) => ({
      ...s, enemies: groups[index]!, level: Math.min(40, 36 + Math.floor(index / 4)),
      hpBudget: Math.floor(s.hpBudget * (s.role === "boss" ? 101 : 106) / 100),
      dpsBudget100: Math.floor(s.dpsBudget100 * 102 / 100),
    })),
    uniqueEncounter: { id: "vesper_moth", name: "Vesper Moth", hpBp: 15000, damageBp: 9200, sprite: "vesper_moth",
      description: "Every fifth hit delays your next attack by 0.2s.",
      behavior: { kind: "web", every: 5, delayMs: 200 }, lootPool: [], classLootPools },
  };
  return { ...prior, contentVersion, items, enemies: [...prior.enemies, ...foes],
    previousEnemyCatalog: { contentVersion: prior.contentVersion, zones: prior.zones, items: prior.items,
      lootTables: prior.lootTables, enemies: prior.enemies, previousEnemyCatalog: prior.previousEnemyCatalog },
    zones: prior.zones.flatMap(z => z === pass ? [{ ...z, unlocks: [id] }, realm] : [z]),
    lootTables: [...prior.lootTables, { ...prior.lootTables.find(t => t.id === "sunken_kingdom_elite")!, id: id + "_elite" }] };
}
