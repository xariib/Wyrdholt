import assert from "node:assert/strict";
import { candidate, study as first } from "../path-study/catalogs.mjs";

export { candidate, first };
export { folder, control, unmodified } from "../path-study/catalogs.mjs";
assert.equal(first.hash, "7ca41b4007e6a51a8342caa799d849af52a45e121b7c447561e46c9646f1a1b7");

// All powers below are percentages, all times milliseconds. Use the original
// mechanic IDs so replays and Training Grounds can identify the selected node.
const skill = (name, description, mechanic) => ({ name, description, mechanic });
const attack = (name, every, power, condition = "", extra = {}) => skill(name,
  "Every " + every + " basics, strike for " + power + "% Attack" + condition + ".",
  { kind: "nth_hit_extra_damage", every, potencyBp: power * 100, ...extra });
const focused = (name, every, power) => skill(name,
  "Every " + every + " consecutive basics on one surviving foe, strike for " + power + "% Attack.",
  { kind: "nth_hit_extra_damage", every, consecutive: true, potencyBp: power * 100 });
const split = (name, every, power, targets) => skill(name,
  "Every " + every + " basics, hit " + (targets === 1 ? "one other foe" : "up to two other foes") +
    " for " + power + "% Attack each.",
  { kind: "nth_attack_split", targets, every, potencyBp: power * 100, appliesDots: 0 });
const splash = (name, every, solo, pack) => skill(name,
  "Every " + every + " basics, hit each enemy for " + pack + "% Attack or one lone foe for " + solo + "%.",
  { kind: "nth_attack_splash", every, potencyBp: solo * 100, packBp: pack * 100 });
const opening = (name, power) => skill(name,
  "Add " + power + "% Attack to the first basic against each surviving target.",
  { kind: "opening_strike", potencyBp: power * 100 });
const counter = (name, power, cooldownMs) => skill(name,
  "After taking a hit to HP, counter for " + power + "% Attack. " + cooldownMs / 1000 + "s cooldown.",
  { kind: "on_damaged_retaliate", potencyBp: power * 100, chanceBp: 10000, cooldownMs, appliesDots: 0 });
const recover = (name, every, power, cooldownMs, { pack = false, below } = {}) => skill(name,
  "Every " + every + " basics" + (below ? " at or below " + below + "% HP" : "") + ", heal " + power + "% Attack" +
    (pack ? " per living enemy, up to three" : "") + ". " + cooldownMs / 1000 + "s cooldown.",
  { kind: "nth_hit_heal", every, potencyBp: power * 100, cooldownMs, ...(pack && { perLivingEnemy: true }),
    ...(below && { requiresHpBelowBp: below * 100 }) });
const critical = (name, power, cooldownMs) => skill(name,
  "Critical basics heal " + power + "% Attack. " + cooldownMs / 1000 + "s cooldown.",
  { kind: "critical_heal", potencyBp: power * 100, cooldownMs });
const finish = (name, power, cooldownMs) => skill(name,
  "When a basic kills, heal " + power + "% Attack. " + cooldownMs / 1000 + "s cooldown.",
  { kind: "basic_finish", healBp: power * 100, cooldownMs });
const barrier = (name, every, power, cap, start = 0, empty = false) => skill(name,
  (start ? "Open with " + start + "% max HP ward. " : "") + "Every " + every + " basics" +
    (empty ? " with no ward left" : "") + ", gain " + power + "% Attack as ward. Ward cap at least " + cap + "% max HP.",
  { kind: "ward", every, startBp: start * 100, potencyBp: power * 100, capBp: cap * 100,
    ...(empty && { onlyWhenEmpty: true }) });
const threshold = (name, hp, power, ward = false) => skill(name,
  "Once per fight, when a hit brings you down to " + hp + "% HP or less, " +
    (ward ? "gain " + power + "% max HP as ward." : "heal " + power + "% max HP."),
  { kind: "health_threshold", thresholdBp: hp * 100, ...(ward ? { wardBp: power * 100 } : { healBp: power * 100 }) });
const transfer = (name, haste, durationMs, heal = 0) => skill(name,
  "Changing targets grants " + haste + "% haste for " + durationMs / 1000 + "s" +
    (heal ? " and heals " + heal + "% max HP. 3s cooldown." : "."),
  { kind: "new_target_haste", hasteBp: haste * 100, durationMs, ...(heal && { healMaxHpBp: heal * 100, cooldownMs: 3000 }) });
const rally = (name, hp, haste, durationMs) => skill(name,
  "After a hit to HP leaves you at or below " + hp + "%, gain " + haste + "% haste for " + durationMs / 1000 + "s. 6s cooldown.",
  { kind: "wounded_haste", thresholdBp: hp * 100, hasteBp: haste * 100, durationMs, cooldownMs: 6000 });
const rhythm = (name, every, haste, durationMs) => skill(name,
  "Every " + every + " basics, gain " + haste + "% haste for " + durationMs / 1000 + "s.",
  { kind: "nth_hit_haste", every, hasteBp: haste * 100, durationMs });
const execute = (name, hp, bonus) => skill(name,
  "Deal " + bonus + "% more direct damage to foes at or below " + hp + "% HP.",
  { kind: "execute", thresholdBp: hp * 100, bonusBp: bonus * 100 });

// Each line gives both level 11 options, the level 26 skill and both Hunt choices.
const choices = {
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
    barrier("Silver lining", 4, 14, 4, 0, true), threshold("Last reflection", 50, 7, true),
  ],
  Stormcall: [
    split("Split current", 4, 15, 2), focused("Grounded bolt", 4, 11), transfer("Aftershock", 10, 1000),
    recover("Static field", 4, 10, 5000, { pack: true }),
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
    recover("Gather arrows", 4, 10, 4000, { pack: true }), barrier("Briar screen", 4, 20, 4, 1, true),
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

const direct = new Set(["nth_hit_extra_damage", "nth_attack_splash", "nth_attack_split",
  "opening_strike", "on_damaged_retaliate", "on_hit_chain"]);
const finalPower = { "Hollow Bell": 46, "Forked Bow": 16 };
const talentTrees = first.snapshot.talentTrees.map(tree => {
  const damageType = first.classDef(tree.classId).damageType;
  const node = (old, { name, description, mechanic }) => {
    const id = old.mechanic.id;
    return { id: old.id, name, description, mechanic: { ...mechanic, id,
      ...(direct.has(mechanic.kind) && { damageType }),
      ...(mechanic.kind === "nth_hit_haste" && { statusId: id }),
    } };
  };
  return { ...tree, branches: tree.branches.map(path => {
    const [main, alternate, next, firstHunt, secondHunt] = choices[path.name];
    const nodes = [...path.nodes];
    nodes[3] = { ...node(nodes[3], main), alternative: node(nodes[3].alternative, alternate) };
    nodes[8] = node(nodes[8], next);
    const hunt = [node(path.hunt[0], firstHunt), node(path.hunt[1], secondHunt)];
    const power = finalPower[path.name];
    if (power) {
      const last = nodes[13];
      nodes[13] = { ...last, description: last.description.replace(/\d+% Attack/, power + "% Attack"),
        mechanic: { ...last.mechanic, potencyBp: power * 100 } };
    }
    return { ...path, nodes, hunt };
  }) };
});

export const study = new candidate.ContentIndex({ ...first.snapshot, contentVersion: "experiment/path-identity", talentTrees });
