import type { ContentSnapshot, EnemyArchetypeDef, ItemDef, ZoneDef } from "@emberbound/shared-types";
import { makeItem } from "./uniqueClassGear";
import type { UniqueRecipe } from "./uniqueClassRecipes";
import { armorHit, critDelay, critHeal, delay, dot, echo, execute, finish, guard, haste, heal, overflow,
  pierce, recover, scatter, spend, splash, strike, switchTarget, threshold, ward, weave } from "./uniqueTraits";
import { promotedGear } from "./overhaul";
import { withMechanicId } from "./mechanicTemplate";

const id = "sunken_kingdom";
const foes: EnemyArchetypeDef[] = [
  { id: "reef_crab", name: "Reef Crab", sprite: "reef_crab", hpWeight: 12, damageWeight: 9, armor: 14, attackRateMilli: 800, damageType: "physical" },
  { id: "shoal_ray", name: "Shoal Ray", sprite: "shoal_ray", hpWeight: 6, damageWeight: 11, armor: 2, attackRateMilli: 1420, damageType: "magic" },
  { id: "tide_lancer", name: "Tide Lancer", sprite: "tide_lancer", hpWeight: 14, damageWeight: 12, armor: 8, attackRateMilli: 1080, damageType: "physical" },
  { id: "reef_warden", name: "Reef Warden", sprite: "reef_warden", hpWeight: 20, damageWeight: 14, armor: 19, attackRateMilli: 780, damageType: "physical" },
  { id: "vaelora", name: "Vaelora, the Drowned Queen", sprite: "vaelora", hpWeight: 36, damageWeight: 18, armor: 12,
    attackRateMilli: 760, damageType: "magic", tidalSurge: { thresholdBp: 5500, telegraphMs: 3000, hitBp: 7000 } },
];
const crab = "reef_crab", ray = "shoal_ray", lance = "tide_lancer", warden = "reef_warden";
// The flood brings a school of rays. All members still share one stage budget.
const groups = [
  [crab], [lance], [ray, crab], [crab, lance], [warden],
  [crab, crab], [lance, crab], [lance, lance], [crab], [warden, crab],
  [lance], [ray, lance], [lance, crab], [crab, crab], [warden, lance],
  [crab, lance], [lance, lance], [crab, warden], [lance, crab], ["vaelora"],
];

const rewards: Record<"monk" | "mage" | "warrior" | "ranger", UniqueRecipe[]> = {
  monk: [
    ["reef", "Reefbreaker Grips", "Cracking Claw", "Break up groups", [8,0,0,52,170], splash(3,48)],
    ["jet", "Jetstream Wraps", "Crosscurrent", "Chain Flow hits", [9,0,0,30,160], strike(3,71,"physical","flow")],
    ["breath", "Diver's Circlet", "Held Breath", "Low health recovery", [2,17,3,33,0], heal(4,54,6,65)],
    ["shell", "Cowrie Vest", "Soft Shell", "Soften heavy hits", [0,31,6,0,0], guard(26,7)],
    ["foam", "Seafoam Gi", "White Water", "Faster Flow cycles", [3,23,3,25,0], haste(5,17,2.6)],
    ["fist", "Pistol Shrimp Cuffs", "Sudden Snap", "Finish wounded targets", [4,0,0,72,95], execute(32,17)],
    ["grip", "Eelhide Bands", "Electric Grasp", "Interrupt attacks", [4,9,0,48,120], delay(5,0.65,7)],
    ["sand", "Sandbar Sandals", "Vanishing Path", "Recover between foes", [0,12,2,70,0], finish(51,3)],
    ["coral", "Coral Knot", "Reef Bloom", "Store excess healing", [3,0,0,38,172], overflow(59,7)],
    ["tide", "Ebb Loop", "Retreating Wave", "Survive low health", [0,14,2,14,120], threshold(36,8,"ward")],
  ],
  mage: [
    ["conch", "Conch Staff", "Shell Chorus", "Break up groups", [9,0,0,20,180], scatter(3,64,"magic",2)],
    ["pearl", "Black Pearl Rod", "Pearl Diver", "Rebuild wards", [7,15,0,36,0], ward(5,5,29,8,true)],
    ["veil", "Jellyfish Veil", "Stinging Veil", "Burn follow-up", [2,17,3,32,0], strike(3,58,"magic","dot")],
    ["robe", "Mantle of Tides", "Tidal Mirror", "Reward intact wards", [0,31,5,12,0], strike(4,73,"magic","ward")],
    ["gown", "Sea Silk Robe", "Whirlpool", "Repeat spells", [4,23,2,25,0], echo(24,62)],
    ["ink", "Inkwell Gloves", "Squid Ink", "Delay enemy attacks", [4,0,0,64,100], critDelay(0.85,6)],
    ["brine", "Brine Mitts", "Salt Flare", "Spend ward on hits", [3,8,0,58,0], spend(4,48,53)],
    ["shoal", "Shoal Slippers", "Schooling", "Speed on target swaps", [0,12,2,72,0], switchTarget(17,2.6)],
    ["vent", "Vent Seal", "Boiling Deep", "Stack burns", [4,0,0,36,154], dot("burn",23,4,3,27)],
    ["glass", "Seaglass Ring", "Glass Current", "Heal on critical hits", [2,11,0,26,145], critHeal(45,4)],
  ],
  warrior: [
    ["hook", "Barbed Cutlass", "Fishing Hook", "Bleed wounded foes", [8,0,3,35,0], dot("bleed",24,4,3,28)],
    ["keel", "Keel Cleaver", "Split Keel", "Crack armor", [9,0,0,25,145], pierce(31)],
    ["crown", "Barnacle Helm", "Hard Colony", "Turn armor into damage", [0,20,4,0,110], armorHit(4,44,65,39)],
    ["hull", "Shipwreck Plate", "Sound Hull", "Recover in long fights", [0,31,6,0,0], heal(5,63,6)],
    ["mail", "Scalemail of the Deep", "Sea Wall", "Absorb a heavy hit", [3,21,4,12,0], guard(29,8)],
    ["grip", "Anchor Gauntlets", "Drop Anchor", "Delay attacks", [4,0,2,47,95], delay(6,0.75,7)],
    ["crab", "King Crab Claws", "Pincer Sweep", "Cleave packs", [3,8,1,44,0], splash(4,57)],
    ["step", "Ballast Boots", "Weight Shift", "Rush the next target", [0,12,3,52,0], switchTarget(21,2.1)],
    ["shark", "Sharktooth Band", "Blood in Water", "Stacked bleeding damage", [4,0,0,36,154], strike(4,70,"physical","stacks")],
    ["wheel", "Helm Ring", "Turn the Wheel", "Low health recovery", [1,14,2,14,90], threshold(39,7,"heal")],
  ],
  ranger: [
    ["sting", "Lionfish Bow", "Venom Spine", "Stack poison", [8,0,0,50,152], dot("poison",24,4,3,27)],
    ["ray", "Raywing Bow", "Skimming Shot", "Hit the back line", [9,0,0,30,150], splash(3,47)],
    ["eye", "Osprey Hood", "Fish Spotter", "Wounded targets", [3,12,1,24,182], execute(33,16)],
    ["kelp", "Kelpweave Tunic", "Hide in Kelp", "Critical recovery", [0,30,6,0,0], critHeal(46,4)],
    ["net", "Netcaster Jacket", "Snared Prey", "Delay attacks", [3,21,3,25,0], delay(5,0.55,5)],
    ["dart", "Dartfish Gloves", "School of Darts", "Rapid volleys", [4,0,0,78,97], haste(6,21,2.4)],
    ["barb", "Barbed Bracers", "Salted Wound", "Poison follow-up", [3,8,0,48,118], strike(3,59,"physical","dot")],
    ["wake", "Wakewalk Boots", "Surf Rider", "Rush at low health", [0,12,2,74,0], recover(46,22,3,8)],
    ["depth", "Fathom Signet", "Deep Draw", "Pierce armored targets", [4,0,0,36,164], pierce(28)],
    ["lagoon", "Lagoon Band", "Calm Waters", "Sustain through volleys", [3,8,0,24,126], weave(4,39,5)],
  ],
};

export function sunkenKingdom(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const pass = prior.zones.find(z => z.id === "frostveil_peaks")!;
  const items = [...prior.items];
  const classLootPools: Record<string, string[]> = {};
  for (const cls of Object.keys(rewards) as (keyof typeof rewards)[]) {
    classLootPools[cls] = rewards[cls].map((recipe, i) => {
      const item = makeItem(id, "pearl_nautilus", cls, "mythic", 40, i, recipe);
      items.push(item);
      return item.id;
    });
    for (const style of ["rend", "sweep"]) {
      const source = prior.items.find(i => i.id === "frostveil_peaks_" + style + "_" + cls)!;
      const key = id + "_" + style + "_" + cls;
      const single = style === "rend";
      const label = single ? "Harpoon" : "Undertow";
      const trait = single ? strike(2, 116, prior.classes.find(c => c.id === cls)!.damageType) : splash(3, 79);
      const item: ItemDef = { ...source, id: key, name: label + " " + source.name.split(" ").at(-1),
        signature: { ...source.signature!, source: id }, minEncounterLevel: 40,
        effect: { name: label, description: trait.description, mechanics: trait.mechanics.map(m => withMechanicId(m, key)) } };
      items.push(item, ...promotedGear(item));
    }
  }
  const kingdom: ZoneDef = { ...pass, id, order: 7, name: "Sunken Kingdom", background: id, unlocks: [],
    description: "Hunt the drowned court. At high tide, rays join the fight.",
    stages: pass.stages.map((s, index) => {
      const enemies = groups[index]!;
      return { ...s, enemies, ...(s.role === "boss" ? {} : { floodEnemies: [...enemies, ray] }),
        level: 34 + Math.floor(index / 3), hpBudget: Math.floor(s.hpBudget * (s.role === "boss" ? 102 : 108) / 100),
        dpsBudget100: Math.floor(s.dpsBudget100 * 103 / 100) };
    }),
    uniqueEncounter: { id: "pearl_nautilus", name: "Pearl Nautilus", hpBp: 15000, damageBp: 9200, sprite: "pearl_nautilus",
      description: "Closes its shell for 2s every 10s, taking 20% less damage.",
      behavior: { kind: "shell", cycleMs: 10000, closedMs: 2000, reductionBp: 2000 }, lootPool: [], classLootPools },
  };
  return { ...prior, contentVersion, items, enemies: [...prior.enemies, ...foes],
    previousEnemyCatalog: { contentVersion: prior.contentVersion, zones: prior.zones, items: prior.items,
      lootTables: prior.lootTables, enemies: prior.enemies, previousEnemyCatalog: prior.previousEnemyCatalog },
    zones: prior.zones.flatMap(z => z === pass ? [{ ...z, unlocks: [id] }, kingdom] : [z]),
    lootTables: [...prior.lootTables, { ...prior.lootTables.find(t => t.id === "frostveil_peaks_elite")!, id: id + "_elite" }] };
}
