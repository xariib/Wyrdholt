import type { ContentSnapshot, DamageType, FinisherId, MechanicDef, TalentDef, TalentTreeDef } from "@emberbound/shared-types";

// Keep event IDs independent of display names and existing class mechanics.
const finishers = {
  "Red Blade": ["finisher_crimson_harvest", "Crimson Harvest", 8, "Add 3% per Bleed or Open Wound stack, up to 5. A killing cut grants 8% haste for 1.2s."],
  Shieldwall: ["finisher_living_fortress", "Living Fortress", 10, "Block half of the next two strikes within 2s, up to 8% Attack in total. Reflect half of the damage blocked."],
  Ironbound: ["finisher_anvil_heart", "Anvil Heart", 32, "Add ward absorbed since the last swing plus Armor if charged. Bonus capped at 30% Attack."],
  Breaker: ["finisher_earthshatter", "Earthshatter", 30, "Crack the target's remaining armor by 25% for 1.6s, starting with this blow."],
  Cinderweaving: ["finisher_wildfire", "Wildfire", 60, "Add 15% per Burn or Ember stack, up to 3. If ignited, arc for 25% to up to two other enemies."],
  Mirrorcraft: ["finisher_mirror_army", "Mirror Army", 4, "Restore 20% Attack as ward. Spend up to 8% Attack of ward to add its value across two echoes. Each echo uses the listed power."],
  Stormcall: ["finisher_tempest", "Tempest", 45, "Arc to up to three targets. Strike two for 50% each or an isolated target for 60%."],
  Frostscript: ["finisher_absolute_zero", "Absolute Zero", 25, "After five consecutive basics on one foe, shatter for 60% instead. Shards hit up to two others for 30%."],
  "Forked Bow": ["finisher_briar_volley", "Briar Volley", 16, "Fire at up to three foes. Repeat once against each foe marked by your Poison or Briar Venom."],
  "Adder Fang": ["finisher_venom_nova", "Venom Nova", 75, "Add 15% per Poison or Adder Bite stack, up to 6. The blast hits up to two others for 5% per stack."],
  Deadeye: ["finisher_execution", "Execution", 25, "After five consecutive basics, strike for 35% instead, or 95% against a foe at or below 35% HP."],
  Trailblazer: ["finisher_wild_hunt", "Wild Hunt", 45, "If you changed targets this cycle, strike for 70% instead, hit one more foe for 35% and gain 12% haste for 1.5s."],
  "Gale Fist": ["finisher_thousand_palms", "Thousand Palms", 16, "During Gale Step, three consecutive basics on one foe turn the blow into three 12% hits."],
  "Stone Form": ["finisher_mountain_stance", "Mountain Stance", 4, "Add damage prevented by armor, Guard or ward since the last release, up to 12% Attack. Heal the same bonus."],
  "Dawn Palm": ["finisher_ascension", "Ascension", 28, "Add excess healing since the last release, up to 30% Attack. Your usual healing bank stays available."],
  "Hollow Bell": ["finisher_final_resonance", "Final Resonance", 46, "Pulse across up to three enemies. Add 9% to each hit for every additional foe struck."],
} satisfies Record<string, [id: FinisherId, name: string, power: number, detail: string]>;

type Path = keyof typeof finishers;
type Kind = "nth_hit_extra_damage" | "nth_attack_split" | "nth_attack_splash" | "opening_strike"
  | "on_damaged_retaliate" | "nth_hit_heal" | "critical_heal" | "basic_finish" | "ward" | "health_threshold"
  | "new_target_haste" | "wounded_haste" | "nth_hit_haste" | "execute" | "armor_pierce" | "on_hit_chain";
type Rule = { [K in Kind]: Omit<Extract<MechanicDef, { kind: K }>, "id" | "damageType" | "statusId"> }[Kind];
type Conditions = Omit<Extract<Rule, { kind: "nth_hit_extra_damage" }>, "kind" | "every" | "potencyBp">;
type Skill = { name: string; description: string; mechanic: Rule };

// All powers below are percentages, all times milliseconds. Use the original
// mechanic IDs so replays and Training Grounds can identify the selected node.
const skill = (name: string, description: string, mechanic: Rule): Skill => ({ name, description, mechanic });
const attack = (name: string, every: number, power: number, condition = "", extra: Conditions = {}) => skill(name,
  "Every " + every + " basics, strike for " + power + "% Attack" + condition + ".",
  { kind: "nth_hit_extra_damage", every, potencyBp: power * 100, ...extra });
const focused = (name: string, every: number, power: number) => skill(name,
  "Every " + every + " consecutive basics on one surviving foe, strike for " + power + "% Attack.",
  { kind: "nth_hit_extra_damage", every, consecutive: true, potencyBp: power * 100 });
const split = (name: string, every: number, power: number, targets: number) => skill(name,
  "Every " + every + " basics, hit " + (targets === 1 ? "one other foe" : "up to two other foes") +
    " for " + power + "% Attack each.",
  { kind: "nth_attack_split", targets, every, potencyBp: power * 100, appliesDots: 0 });
const splash = (name: string, every: number, solo: number, pack: number) => skill(name,
  "Every " + every + " basics, hit each enemy for " + pack + "% Attack or one lone foe for " + solo + "%.",
  { kind: "nth_attack_splash", every, potencyBp: solo * 100, packBp: pack * 100 });
const opening = (name: string, power: number) => skill(name,
  "Add " + power + "% Attack to the first basic against each surviving target.",
  { kind: "opening_strike", potencyBp: power * 100 });
const counter = (name: string, power: number, cooldownMs: number) => skill(name,
  "After taking a hit to HP, counter for " + power + "% Attack. " + cooldownMs / 1000 + "s cooldown.",
  { kind: "on_damaged_retaliate", potencyBp: power * 100, chanceBp: 10000, cooldownMs, appliesDots: 0 });
const recover = (name: string, every: number, power: number, cooldownMs: number, { pack = false, below }: { pack?: boolean; below?: number } = {}) => skill(name,
  "Every " + every + " basics" + (below ? " at or below " + below + "% HP" : "") + ", heal " + power + "% Attack" +
    (pack ? " per living enemy, up to three" : "") + ". " + cooldownMs / 1000 + "s cooldown.",
  { kind: "nth_hit_heal", every, potencyBp: power * 100, cooldownMs, ...(pack && { perLivingEnemy: true }),
    ...(below && { requiresHpBelowBp: below * 100 }) });
const critical = (name: string, power: number, cooldownMs: number) => skill(name,
  "Critical basics heal " + power + "% Attack. " + cooldownMs / 1000 + "s cooldown.",
  { kind: "critical_heal", potencyBp: power * 100, cooldownMs });
const finish = (name: string, power: number, cooldownMs: number) => skill(name,
  "When a basic kills, heal " + power + "% Attack. " + cooldownMs / 1000 + "s cooldown.",
  { kind: "basic_finish", healBp: power * 100, cooldownMs });
const barrier = (name: string, every: number, power: number, cap: number, start = 0, empty = false) => skill(name,
  (start ? "Open with " + start + "% max HP ward. " : "") + "Every " + every + " basics" +
    (empty ? " with no ward left" : "") + ", gain " + power + "% Attack as ward. Ward cap at least " + cap + "% max HP.",
  { kind: "ward", every, startBp: start * 100, potencyBp: power * 100, capBp: cap * 100,
    ...(empty && { onlyWhenEmpty: true }) });
const threshold = (name: string, hp: number, power: number, ward = false) => skill(name,
  "Once per fight, when a hit brings you down to " + hp + "% HP or less, " +
    (ward ? "gain " + power + "% max HP as ward." : "heal " + power + "% max HP."),
  { kind: "health_threshold", thresholdBp: hp * 100, ...(ward ? { wardBp: power * 100 } : { healBp: power * 100 }) });
const transfer = (name: string, haste: number, durationMs: number, heal = 0) => skill(name,
  "Changing targets grants " + haste + "% haste for " + durationMs / 1000 + "s" +
    (heal ? " and heals " + heal + "% max HP. 3s cooldown." : "."),
  { kind: "new_target_haste", hasteBp: haste * 100, durationMs, ...(heal && { healMaxHpBp: heal * 100, cooldownMs: 3000 }) });
const rally = (name: string, hp: number, haste: number, durationMs: number) => skill(name,
  "After a hit to HP leaves you at or below " + hp + "%, gain " + haste + "% haste for " + durationMs / 1000 + "s. 6s cooldown.",
  { kind: "wounded_haste", thresholdBp: hp * 100, hasteBp: haste * 100, durationMs, cooldownMs: 6000 });
const rhythm = (name: string, every: number, haste: number, durationMs: number) => skill(name,
  "Every " + every + " basics, gain " + haste + "% haste for " + durationMs / 1000 + "s.",
  { kind: "nth_hit_haste", every, hasteBp: haste * 100, durationMs });
const execute = (name: string, hp: number, bonus: number) => skill(name,
  "Deal " + bonus + "% more direct damage to foes at or below " + hp + "% HP.",
  { kind: "execute", thresholdBp: hp * 100, bonusBp: bonus * 100 });

// Each line gives both level 11 options, the level 26 skill and both Hunt choices.
const choices: Record<Path, [Skill, Skill, Skill, Skill, Skill]> = {
  "Red Blade": [
    attack("Deep nick", 5, 17, " against a foe carrying two or more of your damage stacks", { requiresOwnDotStacks: 2 }),
    recover("Clot", 4, 18, 4000, { below: 70 }),
    attack("Scent of blood", 6, 12, " against foes at or below 30% HP", { requiresTargetHpBelowBp: 3000 }),
    critical("Red pulse", 10, 4000), finish("Reap", 35, 2000),
  ],
  Shieldwall: [
    counter("Return fire", 15, 2500), threshold("Brace again", 40, 6),
    recover("Hold the line", 5, 8, 5000, { pack: true }),
    recover("Regroup", 4, 17, 4000, { below: 70 }), counter("Shield spike", 18, 3000),
  ],
  Ironbound: [
    attack("Hammer face", 5, 22, " while warded", { requiresWard: true }), barrier("Plate rivets", 6, 9, 3, 1),
    attack("Armor dent", 6, 5, " plus 10% of Armor, adding up to 4% Attack",
      { armorBonus: { potencyBp: 1000, attackCapBp: 400 } }),
    recover("Steady hammer", 4, 12, 4000),
    attack("Reheat", 5, 15, " while warded. Spend up to 2% Attack of ward as extra damage", { requiresWard: true, spendWardBp: 200 }),
  ],
  Breaker: [
    focused("Crack line", 4, 14), rally("Backswing", 55, 10, 2000),
    skill("Split plate", "Direct hits ignore an additional 3% armor.", { kind: "armor_pierce", pierceBp: 300 }),
    execute("Hammer through", 30, 5), threshold("Backstop", 45, 5, true),
  ],
  Cinderweaving: [
    attack("Sear", 5, 15, " against a foe carrying your damage over time", { requiresOwnDotStacks: 1 }),
    critical("Banked flame", 17, 5000), split("Leapfire", 6, 9, 1),
    critical("Kindle", 10, 4000), opening("First spark", 40),
  ],
  Mirrorcraft: [
    attack("Silver needle", 5, 12, " while warded. Spend up to 2% Attack of ward as extra damage", { requiresWard: true, spendWardBp: 200 }),
    barrier("Prism", 5, 16, 6, 1),
    attack("Twinned bolt", 6, 7, " while warded", { requiresWard: true }),
    barrier("Silver lining", 4, 14, 4, 0, true),
    skill("Glass lance", "Every third basic while warded adds a 4% Attack magic hit. Spend ward for extra damage, up to 18% Attack or 6% max HP, whichever is less.",
      { kind: "nth_hit_extra_damage", every: 3, potencyBp: 400, requiresWard: true, spendWardBp: 1800, spendMaxHpBp: 600 }),
  ],
  Stormcall: [
    split("Split current", 4, 15, 2), focused("Grounded bolt", 4, 11), transfer("Aftershock", 10, 1000),
    skill("Static field", "Every fourth basic heals 13.5% Attack per living enemy, up to three. 4s cooldown.",
      { kind: "nth_hit_heal", every: 4, potencyBp: 1350, perLivingEnemy: true, cooldownMs: 4000 }),
    skill("Ball lightning", "Basics have a 15% chance to arc for 20% Attack. Prefer another living foe.",
      { kind: "on_hit_chain", chanceBp: 1500, potencyBp: 2000 }),
  ],
  Frostscript: [
    focused("Cold snap", 5, 18), threshold("Rime shell", 55, 5, true),
    attack("Deep frost", 5, 12, " against foes at or below 35% HP", { requiresTargetHpBelowBp: 3500 }),
    opening("First frost", 35), rally("Whiteout", 30, 12, 2000),
  ],
  "Forked Bow": [
    split("Twin thorns", 4, 13, 2),
    attack("Barbed shaft", 4, 18, " against a foe carrying two or more of your damage stacks", { requiresOwnDotStacks: 2 }),
    transfer("Loose string", 8, 1500),
    recover("Gather arrows", 4, 10, 4000, { pack: true }),
    skill("Briar screen", "Open with 1% max HP ward. Every fourth basic with no ward left, gain 6.5% Attack as ward. Ward cap at least 4% max HP.",
      { kind: "ward", every: 4, potencyBp: 650, startBp: 100, capBp: 400, onlyWhenEmpty: true }),
  ],
  "Adder Fang": [
    attack("Swollen bite", 5, 22, " against a foe carrying three or more of your damage stacks", { requiresOwnDotStacks: 3 }),
    recover("Antidote", 4, 15, 5000), execute("Coiled strike", 20, 3),
    threshold("Shed skin", 50, 4), attack("Last venom", 5, 18, " against foes at or below 40% HP", { requiresTargetHpBelowBp: 4000 }),
  ],
  Deadeye: [
    focused("Unblinking", 5, 20), recover("Steady aim", 5, 15, 5000, { below: 85 }),
    opening("Set sights", 22), recover("Hold breath", 5, 15, 4000), execute("Bullseye", 20, 8),
  ],
  Trailblazer: [
    opening("Fresh tracks", 45), transfer("Scout ahead", 6, 2000, 1.5),
    transfer("Tail chase", 12, 2000), transfer("Dash", 15, 2000), transfer("Find cover", 5, 1000, 2),
  ],
  "Gale Fist": [
    attack("Slipstream", 4, 18, " during Gale Step", { requiresStatus: "gale_step" }),
    finish("Catch wind", 32, 2000), splash("Spinning kick", 8, 6, 11),
    critical("Second wind", 10, 4000), split("Crosswind", 5, 18, 2),
  ],
  "Stone Form": [
    attack("Granite knuckles", 5, 10, " plus 25% of Armor, adding up to 8% Attack",
      { armorBonus: { potencyBp: 2500, attackCapBp: 800 } }),
    threshold("Living rock", 35, 6), rally("Rockslide", 50, 5, 1500),
    threshold("Still peak", 35, 6, true), counter("Rebound", 12, 3000),
  ],
  "Dawn Palm": [
    attack("Sunbeam", 5, 18, " while above 50% HP", { requiresHeroHpAboveBp: 5000 }),
    critical("Morning dew", 18, 5000), recover("First light", 8, 6, 4000),
    recover("Golden breath", 3, 9, 3000), rhythm("Sunrise", 6, 4, 1500),
  ],
  "Hollow Bell": [
    splash("Chime", 6, 12, 20), barrier("Muffle", 6, 16, 4),
    rhythm("Echo step", 6, 3, 1000), transfer("Passing peal", 8, 2000),
    recover("Gathering song", 6, 6, 3000, { pack: true }),
  ],
};

function replace(original: TalentDef, skill: Skill, damageType: DamageType): TalentDef {
  const { name, description, mechanic } = skill;
  const id = original.mechanic!.id;
  const node = (rule: MechanicDef): TalentDef => ({ id: original.id, name, description, mechanic: rule });
  switch (mechanic.kind) {
    case "nth_hit_extra_damage":
    case "nth_attack_split":
    case "nth_attack_splash":
    case "opening_strike":
    case "on_damaged_retaliate":
    case "on_hit_chain":
      return node({ ...mechanic, id, damageType });
    case "nth_hit_haste":
      return node({ ...mechanic, id, statusId: id });
    default:
      return node({ ...mechanic, id });
  }
}

function updateTree(tree: TalentTreeDef, damageType: DamageType): TalentTreeDef {
  const branches = tree.branches.map(path => {
    const key = path.name as Path;
    if (!choices[key] || !finishers[key]) throw new Error("Missing skill definitions for " + path.name);
    const [main, alternate, next, firstHunt, secondHunt] = choices[key];
    const [id, name, power, detail] = finishers[key];
    const nodes = [...path.nodes];
    const fork = nodes[3]!;
    nodes[3] = { ...replace(fork, main, damageType), alternative: replace(fork.alternative!, alternate, damageType) };
    nodes[8] = replace(nodes[8]!, next, damageType);
    // Construct a fresh node to drop the previous rank bonus or splash effect.
    nodes[13] = {
      id: nodes[13]!.id, name,
      description: "Every sixth basic hit, strike for " + power + "% Attack. " + detail,
      mechanic: { kind: "path_finisher", id, potencyBp: power * 100 },
    };
    const hunt = [replace(path.hunt![0]!, firstHunt, damageType), replace(path.hunt![1]!, secondHunt, damageType)];
    return { ...path, nodes, hunt };
  });
  return { ...tree, branches };
}

/** Apply only to the 0.27 specialization tree. All historical snapshots remain untouched. */
export function withPathIdentity(source: ContentSnapshot): ContentSnapshot {
  const talentTrees = source.talentTrees!.map(tree => {
    const cls = source.classes.find(entry => entry.id === tree.classId);
    if (!cls) throw new Error("Missing class for skill tree " + tree.classId);
    return updateTree(tree, cls.damageType);
  });
  return { ...source, talentTrees };
}
