import assert from "node:assert/strict";
import { studyCatalogs } from "../study-catalogs.mjs";

export const { folder, CONTENT, candidate, original, control, variants: [unmodified] } = await studyCatalogs(
  "path", new URL("./simulation.patch", import.meta.url), ["emberbound-content/0.27.0-elder-root"],
);
assert.equal(control.hash, unmodified.hash);

// Each final node replaces precisely one rank bonus or one Crescendo.
// The IDs used by existing builds and the preceding thirteen tiers stay intact.
const finishers = {
  "Red Blade": ["Crimson Harvest", 8, "Add 3% per Bleed or Open Wound stack, up to 5. A killing cut grants 8% haste for 1.2s."],
  Shieldwall: ["Living Fortress", 10, "Block half of the next two strikes within 2s, up to 8% Attack in total. Reflect half of the damage blocked."],
  Ironbound: ["Anvil Heart", 32, "Add ward absorbed since the last swing plus Armor if charged. Bonus capped at 30% Attack."],
  Breaker: ["Earthshatter", 30, "Crack the target's remaining armor by 25% for 1.6s, starting with this blow."],
  Cinderweaving: ["Wildfire", 60, "Add 15% per Burn or Ember stack, up to 3. If ignited, arc for 25% to up to two other enemies."],
  Mirrorcraft: ["Mirror Army", 4, "Restore 20% Attack as ward. Spend up to 8% Attack of ward to add its value across two echoes. Each echo uses the listed power."],
  Stormcall: ["Tempest", 45, "Arc to up to three targets. Strike two for 50% each or an isolated target for 60%."],
  Frostscript: ["Absolute Zero", 25, "After five consecutive basics on one foe, shatter for 60% instead. Shards hit up to two others for 30%."],
  "Forked Bow": ["Briar Volley", 7, "Fire at up to three foes. Repeat once against each foe marked by your Poison or Briar Venom."],
  "Adder Fang": ["Venom Nova", 75, "Add 15% per Poison or Adder Bite stack, up to 6. The blast hits up to two others for 5% per stack."],
  Deadeye: ["Execution", 25, "After five consecutive basics, strike for 35% instead, or 95% against a foe at or below 35% HP."],
  Trailblazer: ["Wild Hunt", 45, "If you changed targets this cycle, strike for 70% instead, hit one more foe for 35% and gain 12% haste for 1.5s."],
  "Gale Fist": ["Thousand Palms", 16, "During Gale Step, three consecutive basics on one foe turn the blow into three 12% hits."],
  "Stone Form": ["Mountain Stance", 4, "Add damage prevented by armor, Guard or ward since the last release, up to 12% Attack. Heal the same bonus."],
  "Dawn Palm": ["Ascension", 28, "Add excess healing since the last release, up to 30% Attack. Your usual healing bank stays available."],
  "Hollow Bell": ["Final Resonance", 42, "Pulse across up to three enemies. Add 9% to each hit for every additional foe struck."],
};

const talentTrees = CONTENT.talentTrees.map(tree => ({ ...tree, branches: tree.branches.map(path => {
  const [name, power, detail] = finishers[path.name];
  const id = "finisher_" + name.toLowerCase().replaceAll(" ", "_");
  assert.equal(path.nodes.length, 14);
  const final = {
    id: path.nodes[13].id, name,
    description: "Every sixth basic hit, strike for " + power + "% Attack. " + detail,
    mechanic: { kind: "path_finisher", id, potencyBp: power * 100 },
  };
  return { ...path, nodes: [...path.nodes.slice(0, 13), final] };
}) }));
export const study = new candidate.ContentIndex({ ...CONTENT, contentVersion: "experiment/path-finishers", talentTrees });
