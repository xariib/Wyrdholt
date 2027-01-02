import type { ChallengeResearchId, ResearchRanks } from "@emberbound/shared-types";
import type { PathBattleInput } from "./battle";
import type { PathId } from "./catalog";
import type { PathProgress } from "./paths";
export type { ChallengeResearchId } from "@emberbound/shared-types";

function study(path: PathId, name: string, effect: string, baseGold: number) {
  return { category: "Challenge" as const, path, name, effect, baseGold, maxLevel: 5 };
}

export const CHALLENGE_PROJECTS = {
  trailReading: study("path", "Trail Reading", "+2% attack on the Wandering Path", 300),
  altarLore: study("path", "Altar Lore", "+3% attack against the final Path guardian", 500),
  campcraft: study("path", "Campcraft", "+2% maximum HP on the Wandering Path", 400),
  thornGuard: study("stand", "Thorn Guard", "+3% armor in the Last Stand", 500),
  endurance: study("stand", "Endurance", "+2% maximum HP in the Last Stand", 600),
  guardianStudies: study("forge", "Guardian Studies", "+2% attack in the Forgotten Forge", 800),
  smelting: study("forge", "Smelting", "+3% armor in the Forgotten Forge", 900),
  curseReading: study("vault", "Curse Reading", "+0.5% attack per Vault curse", 1100),
  hiddenChambers: study("vault", "Hidden Chambers", "+3% attack in the second and third Vault chambers", 1500),
} as const satisfies Record<ChallengeResearchId, ReturnType<typeof study>>;

export const CHALLENGE_IDS = Object.keys(CHALLENGE_PROJECTS) as ChallengeResearchId[];

export function challengeProject(id: string): PathId | undefined {
  return Object.hasOwn(CHALLENGE_PROJECTS, id) ? CHALLENGE_PROJECTS[id as ChallengeResearchId].path : undefined;
}

export function studiedChallenges(progress?: Partial<Record<PathId, PathProgress>>): PathId[] {
  return (["path", "stand", "forge", "vault"] as const).filter(id =>
    id === "stand" ? (progress?.stand?.best ?? 0) >= 5 : (progress?.[id]?.wins ?? 0) > 0);
}

/** Snapshot only the applicable ranks. Ordinary battles never see these. */
export function challengeRanks(path: PathId, levels?: ResearchRanks): ResearchRanks | undefined {
  if (!levels) return;
  const ranks: ResearchRanks = {};
  for (const id of CHALLENGE_IDS) {
    if (challengeProject(id) === path && levels[id]) ranks[id] = levels[id];
  }
  if (Object.keys(ranks).length) return ranks;
}

export function challengeEffects(input: PathBattleInput, ranks?: ResearchRanks) {
  const boss = input.role === "wolf" || input.role === "boar" || input.role === "widow";
  const active = CHALLENGE_IDS.filter(id => ranks?.[id] && challengeProject(id) === input.path
    && (id !== "altarLore" || boss) && (id !== "hiddenChambers" || input.stage >= 14)
    && (id !== "curseReading" || input.curses?.length));
  const rank = (id: ChallengeResearchId) => active.includes(id) ? ranks![id]! : 0;
  return {
    attackBp: 200 * (rank("trailReading") + rank("guardianStudies")) + 300 * (rank("altarLore") + rank("hiddenChambers"))
      + 50 * rank("curseReading") * (input.curses?.length ?? 0),
    hpBp: 200 * (rank("campcraft") + rank("endurance")),
    armorBp: 300 * (rank("thornGuard") + rank("smelting")),
    active: active.map(id => CHALLENGE_PROJECTS[id].name),
  };
}
