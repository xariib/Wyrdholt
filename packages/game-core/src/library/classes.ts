import type { BuildSnapshot, ClassResearchId, MechanicDef, ResearchRanks } from "@emberbound/shared-types";
export type { ClassResearchId } from "@emberbound/shared-types";

export type StudyClassId = "warrior" | "mage" | "ranger" | "monk";

// The save parser has no catalog. Pin the four current Mastery tracks' six
// unlock thresholds and test against each content track on every release.
const MASTERY_XP = { 1: 0, 5: 11010, 10: 178010, 15: 555010, 20: 2555010, 25: 7005010 } as const;
const GOLD = { 1: 1500, 5: 2000, 10: 2750, 15: 3500, 20: 5000, 25: 7500 } as const;

function study(classId: StudyClassId, mastery: keyof typeof MASTERY_XP, name: string, effect: string) {
  return { category: "Class" as const, classId, mastery, name, effect, maxLevel: 5, baseGold: GOLD[mastery] };
}

export const CLASS_PROJECTS = {
  bleedingEdge: study("warrior", 1, "Bleeding Edge", "+1% attack per Bleed stack each tick"),
  shieldDiscipline: study("warrior", 5, "Shield Discipline", "+1 percentage point of Retaliation chance"),
  temperedStance: study("warrior", 10, "Tempered Stance", "+2% Warrior armor"),
  breakerRhythm: study("warrior", 15, "Breaker Rhythm", "+2 percentage points of Execute damage"),
  riposte: study("warrior", 20, "Riposte", "+2.5% attack on Retaliation"),
  battleScars: study("warrior", 25, "Battle Scars", "+1% Warrior maximum HP"),
  emberMemory: study("mage", 1, "Ember Memory", "+1% attack per Burn stack each tick"),
  mirrorFacets: study("mage", 5, "Mirror Facets", "+1% maximum HP as starting Ward"),
  chargedStaff: study("mage", 10, "Charged Staff", "+2.5% attack on Spell Echo"),
  frostRunes: study("mage", 15, "Frost Runes", "+2.5% attack on Wildfire"),
  wardRenewal: study("mage", 20, "Ward Renewal", "+0.5% attack on each Arcane Ward refill"),
  twinCinders: study("mage", 25, "Twin Cinders", "+1 percentage point of Spell Echo chance"),
  venomReserves: study("ranger", 1, "Venom Reserves", "+0.75% attack per Poison stack each tick"),
  forkedFlight: study("ranger", 5, "Forked Flight", "+2.5% attack on Split Arrow"),
  deadeyeFocus: study("ranger", 10, "Deadeye Focus", "+0.5 percentage points of Ranger critical chance"),
  trailSigns: study("ranger", 15, "Trail Signs", "Ignore 1 more percentage point of enemy armor"),
  nockSpeed: study("ranger", 20, "Nock Speed", "+0.5% Ranger attack speed"),
  quarryMark: study("ranger", 25, "Quarry Mark", "+20% of one Poison tick on Venom Burst"),
  stoneBreathing: study("monk", 1, "Stone Breathing", "+1.25% Monk maximum HP"),
  dawnReach: study("monk", 5, "Dawn Reach", "+3% attack on Combo Strike"),
  galeSteps: study("monk", 10, "Gale Steps", "+2 percentage points of Flow State haste"),
  quietGuard: study("monk", 15, "Quiet Guard", "+2% Monk armor"),
  hollowResonance: study("monk", 20, "Hollow Resonance", "+4% attack on Flowing Combo"),
  rhythmOfRenewal: study("monk", 25, "Rhythm of Renewal", "+1% attack as healing on Restoring Rhythm"),
} as const satisfies Record<ClassResearchId, ReturnType<typeof study>>;

export const CLASS_RESEARCH = {
  warrior: ["bleedingEdge", "shieldDiscipline", "temperedStance", "breakerRhythm", "riposte", "battleScars"],
  mage: ["emberMemory", "mirrorFacets", "chargedStaff", "frostRunes", "wardRenewal", "twinCinders"],
  ranger: ["venomReserves", "forkedFlight", "deadeyeFocus", "trailSigns", "nockSpeed", "quarryMark"],
  monk: ["stoneBreathing", "dawnReach", "galeSteps", "quietGuard", "hollowResonance", "rhythmOfRenewal"],
} as const satisfies Record<StudyClassId, readonly ClassResearchId[]>;

export const CLASS_PROJECT_IDS = Object.keys(CLASS_PROJECTS) as ClassResearchId[];

export function classProject(id: string): StudyClassId | undefined {
  return Object.hasOwn(CLASS_PROJECTS, id) ? CLASS_PROJECTS[id as ClassResearchId].classId : undefined;
}

export function meetsClassGate(id: ClassResearchId, xp: number | undefined): boolean {
  const branch = CLASS_PROJECTS[id];
  return xp !== undefined && Number.isSafeInteger(xp) && xp >= MASTERY_XP[branch.mastery];
}

export function validClassStudies(ranks: ResearchRanks, build: Pick<BuildSnapshot, "classId" | "masteryXp">) {
  return CLASS_PROJECT_IDS.every(id => !ranks[id] ||
    (build.classId === CLASS_PROJECTS[id].classId && meetsClassGate(id, build.masteryXp)));
}

/** Apply once to fresh class techniques after tempering and before adding item
 * procs. No new damage source, extra hit event, cooldown or random draw. */
export function applyClassStudies(build: BuildSnapshot, mechanics: MechanicDef[],
  activeEffects: { name: string; source: "class" | "item" }[]) {
  const levels = build.research;
  const classId = build.classId as StudyClassId;
  if (!levels || !Object.hasOwn(CLASS_RESEARCH, classId)) return;
  const ids = CLASS_RESEARCH[classId];
  if (!ids.some(id => levels[id])) return;
  const tier = (id: ClassResearchId) => (classId === CLASS_PROJECTS[id].classId && meetsClassGate(id, build.masteryXp))
    ? levels[id] ?? 0 : 0;
  for (const id of ids) if (tier(id)) activeEffects.push({ name: CLASS_PROJECTS[id].name, source: "class" });
  for (const m of mechanics) {
    switch (m.kind) {
      case "on_hit_dot":
        if (m.id === "bleeding_strikes") m.potencyBp += 100 * tier("bleedingEdge");
        if (m.id === "ignition") m.potencyBp += 100 * tier("emberMemory");
        if (m.id === "poisoned_shots") m.potencyBp += 75 * tier("venomReserves");
        break;
      case "on_damaged_retaliate":
        if (m.id === "retaliation") {
          m.chanceBp = Math.min(10000, m.chanceBp + 100 * tier("shieldDiscipline"));
          m.potencyBp += 250 * tier("riposte");
        }
        break;
      case "execute":
        if (m.id === "execute") m.bonusBp += 200 * tier("breakerRhythm");
        break;
      case "ward":
        if (m.id === "arcane_ward") {
          m.startBp += 100 * tier("mirrorFacets");
          m.potencyBp += 50 * tier("wardRenewal");
        }
        break;
      case "on_hit_echo":
        if (m.id === "spell_echo") {
          m.chanceBp = Math.min(10000, m.chanceBp + 100 * tier("twinCinders"));
          m.potencyBp += 250 * tier("chargedStaff");
        }
        break;
      case "nth_attack_splash":
        if (m.id === "wildfire") m.potencyBp += 250 * tier("frostRunes");
        break;
      case "nth_attack_split":
        if (m.id === "split_arrow") m.potencyBp += 250 * tier("forkedFlight");
        break;
      case "armor_pierce":
        if (m.id === "piercing_shot") m.pierceBp = Math.min(10000, m.pierceBp + 100 * tier("trailSigns"));
        break;
      case "stack_burst":
        if (m.id === "venom_burst") m.potencyBp += 2000 * tier("quarryMark");
        break;
      case "nth_hit_extra_damage":
        if (m.id === "combo_strike") m.potencyBp += 300 * tier("dawnReach");
        if (m.id === "flowing_combo") m.potencyBp += 400 * tier("hollowResonance");
        break;
      case "nth_hit_haste":
        if (m.id === "flow_state") m.hasteBp += 200 * tier("galeSteps");
        break;
      case "nth_hit_heal":
        if (m.id === "restoring_rhythm") m.potencyBp += 100 * tier("rhythmOfRenewal");
        break;
    }
  }
  return {
    armorBp: 200 * (tier("temperedStance") + tier("quietGuard")),
    hpBp: 100 * tier("battleScars") + 125 * tier("stoneBreathing"),
    criticalBp: 50 * tier("deadeyeFocus"), hasteBp: 50 * tier("nockSpeed"),
  };
}
