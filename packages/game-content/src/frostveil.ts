import type { ContentSnapshot, EnemyArchetypeDef, ItemDef, ZoneDef } from "@emberbound/shared-types";
import { makeItem } from "./uniqueClassGear";
import type { UniqueRecipe } from "./uniqueClassRecipes";
import { armorHit, critDelay, critHeal, delay, dot, echo, execute, finish, guard, haste, heal, overflow,
  pierce, recover, scatter, spend, splash, strike, switchTarget, threshold, ward, weave } from "./uniqueTraits";
import { promotedGear } from "./overhaul";
import { withMechanicId } from "./mechanicTemplate";

const id = "frostveil_peaks";
const foes: EnemyArchetypeDef[] = [
  { id: "firn_wolf", name: "Firn Wolf", sprite: "firn_wolf", hpWeight: 10, damageWeight: 12, armor: 5, attackRateMilli: 1250, damageType: "physical" },
  { id: "rime_light", name: "Rime Light", sprite: "rime_light", hpWeight: 6, damageWeight: 11, armor: 2, attackRateMilli: 1450, damageType: "magic" },
  { id: "icebound", name: "Icebound Sentinel", sprite: "icebound", hpWeight: 16, damageWeight: 10, armor: 16, attackRateMilli: 650, damageType: "physical" },
  { id: "pass_guard", name: "Pass Guard", sprite: "pass_guard", hpWeight: 21, damageWeight: 14, armor: 20, attackRateMilli: 800, damageType: "physical" },
  { id: "skadiir", name: "Skadiir, the Still God", sprite: "skadiir", hpWeight: 36, damageWeight: 18, armor: 15,
    attackRateMilli: 740, damageType: "magic", frostMantle: { thresholdBp: 6000, telegraphMs: 3000, hitBp: 6500, armor: 24 } },
];
const wolf = "firn_wolf", light = "rime_light", ice = "icebound", guardId = "pass_guard";
const groups = [
  [wolf], [light, wolf], [wolf, wolf], [ice, light], [guardId],
  [light, light, wolf], [ice, wolf], [wolf, ice, light], [ice, ice], [guardId, light, light],
  [wolf, light, wolf], [light, ice], [ice, wolf, wolf], [light, light, ice], [ice, guardId],
  [wolf, wolf, light], [ice, light, light], [wolf, guardId], [ice, light, wolf], ["skadiir"],
];

// Each class reads the same ten fragments of the aurora through its own skill kit.
const rewards: Record<"monk" | "mage" | "warrior" | "ranger", UniqueRecipe[]> = {
  monk: [
    ["drift", "Driftstep Wraps", "Slipstream", "Faster Flow cycles", [8,0,0,52,170], haste(5,18,2.4)],
    ["ice", "Icebreaker Grips", "Split the Shelf", "Armored bosses", [9,0,0,30,160], pierce(32)],
    ["breath", "White Breath Circlet", "Inhale", "Recover in long bouts", [2,17,3,33,0], heal(4,51,5,70)],
    ["lake", "Mirror Lake Vest", "Perfect Stillness", "Store excess healing", [0,31,6,0,0], overflow(61,6)],
    ["wind", "Northwind Gi", "Running Snow", "Healthy openers", [3,23,3,25,0], strike(4,61,"physical","healthy")],
    ["flurry", "Flurry Cuffs", "Whiteout", "Clear the back line", [4,0,0,72,95], splash(4,55)],
    ["vow", "Glacier Vow Bands", "Cold Pulse", "Chain Flow hits", [4,9,0,48,120], strike(3,68,"physical","flow")],
    ["trail", "Snowshoe Sandals", "Fresh Tracks", "Faster target swaps", [0,12,2,70,0], switchTarget(18,2.3)],
    ["sun", "Winter Sun Band", "Afterglow", "Critical recovery", [3,0,0,38,172], critHeal(44,4)],
    ["moon", "Winter Moon Loop", "Darkest Hour", "Low health protection", [0,14,2,14,120], threshold(38,7,"ward")],
  ],
  mage: [
    ["lens", "Aurora Prism Staff", "Refraction", "Repeat spell casts", [9,0,0,20,180], echo(26,60)],
    ["vault", "Ice Vault Rod", "Hollow Ice", "Turn ward into damage", [7,15,0,36,0], spend(5,57,51)],
    ["hood", "High Cloud Hood", "Cloudbank", "Rebuild a broken ward", [2,17,3,32,0], ward(4,5,32,8,true)],
    ["fjord", "Fjordglass Robe", "Deep Water", "Survive the first volley", [0,31,5,12,0], guard(28,7)],
    ["flare", "Bluefire Mantle", "Through the Haze", "Burn follow-up", [4,23,2,25,0], strike(3,56,"magic","dot")],
    ["hail", "Hailstone Mitts", "Hailstorm", "Break up packs", [4,0,0,64,100], scatter(3,61,"magic",2)],
    ["halo", "Halo Rune Gloves", "False Sun", "Reward intact wards", [3,8,0,58,0], strike(3,54,"magic","ward")],
    ["star", "Starfall Boots", "Quickening Sky", "Catch up at low health", [0,12,2,72,0], recover(48,21,3,8)],
    ["torch", "Pale Torch Ring", "Cold Fire", "Sustained burn", [4,0,0,36,154], dot("burn",21,4,3,28)],
    ["ice", "Ice Needle Loop", "Prism Lock", "Slow direct attacks", [2,11,0,26,145], delay(5,0.6,6)],
  ],
  warrior: [
    ["fault", "Faultline Blade", "Shifting Ice", "Convert armor into damage", [8,0,3,35,0], armorHit(4,47,63,38)],
    ["red", "Red Snow Cleaver", "Riven Edge", "Stack bleeding wounds", [9,0,0,25,145], dot("bleed",23,4,3,30)],
    ["mask", "Icefall Greathelm", "Hard Rime", "Resist heavy hits", [0,20,4,0,110], guard(27,7)],
    ["plate", "Snowfort Plate", "Hold the Pass", "Last stand recovery", [0,31,6,0,0], threshold(42,6,"heal")],
    ["mail", "Broken Floe Mail", "Crack the Floe", "Wounded targets", [3,21,4,12,0], execute(31,18)],
    ["gauntlet", "Anvil Ice Fists", "Hammerfall", "Bypass armor", [4,0,2,47,95], pierce(27)],
    ["chain", "Chainpeak Gloves", "Anchor", "Interrupt enemy rhythm", [3,8,1,44,0], delay(6,0.7,6)],
    ["greave", "Ridgewalk Greaves", "Second Wind", "Recover between enemies", [0,12,3,52,0], finish(53,3)],
    ["wolf", "Wolfjaw Signet", "The Chase", "Stacked bleed damage", [4,0,0,36,154], strike(4,67,"physical","stacks")],
    ["heart", "Thawheart Ring", "Return of Spring", "Long battles", [1,14,2,14,90], heal(5,62,6)],
  ],
  ranger: [
    ["pine", "Frostpine Bow", "Needle Rain", "Thin out packs", [8,0,0,50,152], scatter(2,59,"physical",2)],
    ["fang", "Fang of Winter", "Bitter Venom", "Stack poison", [9,0,0,30,150], dot("poison",22,4,3,29)],
    ["owl", "Snow Owl Hood", "Silent Flight", "Delay on critical hits", [3,12,1,24,182], critDelay(0.9,6)],
    ["fur", "Ghostpelt Tunic", "Hidden Path", "Survive sudden damage", [0,30,6,0,0], threshold(40,7,"ward")],
    ["hide", "Icefox Hide", "White Tail", "Rush the last target", [3,21,3,25,0], strike(3,66,"physical","finish")],
    ["quiver", "Cold Draw Bracers", "Swift Draw", "Rapid volleys", [4,0,0,78,97], haste(6,19,2.6)],
    ["flight", "Swansdown Grips", "Headwind", "Sustain through volleys", [3,8,0,48,118], weave(4,38,5)],
    ["paws", "Softpaw Boots", "Snow Leap", "Move through packs", [0,12,2,74,0], switchTarget(19,2.3)],
    ["true", "North Star Ring", "True North", "Pierce armored targets", [4,0,0,36,164], pierce(26)],
    ["trail", "Venom Trail Band", "Frostbite", "Stacked poison damage", [3,8,0,24,126], strike(4,69,"physical","stacks")],
  ],
};

export function frostveil(prior: ContentSnapshot, contentVersion: string): ContentSnapshot {
  const spire = prior.zones.find(z => z.id === "cinder_spire")!;
  const items = [...prior.items];
  const classLootPools: Record<string, string[]> = {};
  for (const cls of Object.keys(rewards) as (keyof typeof rewards)[]) {
    classLootPools[cls] = rewards[cls].map((recipe, i) => {
      const item = makeItem(id, "aurora_stag", cls, "mythic", 38, i, recipe);
      items.push(item);
      return item.id;
    });
    for (const style of ["rend", "sweep"]) {
      const source = prior.items.find(i => i.id === "cinder_spire_" + style + "_" + cls)!;
      const key = id + "_" + style + "_" + cls;
      const single = style === "rend";
      const label = single ? "Glacier Fang" : "Avalanche";
      const trait = single ? strike(2, 118, prior.classes.find(c => c.id === cls)!.damageType) : splash(3, 78);
      const item: ItemDef = { ...source, id: key, name: label + " " + source.name.split(" ").at(-1),
        signature: { ...source.signature!, source: id }, minEncounterLevel: 38,
        effect: { name: label, description: trait.description, mechanics: trait.mechanics.map(m => withMechanicId(m, key)) } };
      items.push(item, ...promotedGear(item));
    }
  }
  const peaks: ZoneDef = { ...spire, id, order: 6, name: "Frostveil Peaks", background: id, unlocks: [],
    description: "Follow the aurora to the frozen gods. Save Channel Mana for the moment Skadiir’s ice breaks.",
    stages: spire.stages.map((s, index) => ({ ...s, enemies: groups[index]!, level: 32 + Math.floor(index / 3),
      hpBudget: Math.round(s.hpBudget * (s.role === "boss" ? 103 : 125) / 100), dpsBudget100: Math.round(s.dpsBudget100 * 110 / 100) })),
    uniqueEncounter: { id: "aurora_stag", name: "Aurora Stag", hpBp: 15000, damageBp: 9200, sprite: "aurora_stag",
      description: "A star burns between its antlers. Every fourth strike winds up for one second and hits for 140% power.",
      behavior: { kind: "charge", every: 4, windupMs: 1000, hitBp: 14000 }, lootPool: [], classLootPools },
  };
  return { ...prior, contentVersion, items, enemies: [...prior.enemies, ...foes],
    previousEnemyCatalog: { contentVersion: prior.contentVersion, zones: prior.zones, items: prior.items,
      lootTables: prior.lootTables, enemies: prior.enemies, previousEnemyCatalog: prior.previousEnemyCatalog },
    zones: prior.zones.flatMap(z => z === spire ? [{ ...z, unlocks: [id] }, peaks] : [z]),
    lootTables: [...prior.lootTables, { ...prior.lootTables.find(t => t.id === "cinder_spire_elite")!, id: id + "_elite" }] };
}
