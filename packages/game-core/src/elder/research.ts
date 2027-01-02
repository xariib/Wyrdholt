import type { ElderClock, ElderId } from "@emberbound/shared-types";
import type { Profile } from "../profile/types";

function study(arm: ElderId, name: string, effect: string, baseGold: number) {
  return { category: "Elder Arms" as const, arm, name, effect, baseGold, maxLevel: 5 };
}

/** The order within each row is persisted in the compact combat tuple. */
export const ELDER_PROJECTS = {
  ancientKnowledge: study("worldtree", "Ancient Knowledge", "+5 percentage points to the XP and Mastery bonus", 9000),
  extendedBloom: study("worldtree", "Extended Bloom", "+0.5s of Worldtree's Blessing", 10000),
  harvestStacks: study("worldtree", "Harvest Stacks", "+3% of the Worldtree bonus per active Rift or Starfall mark", 15000),
  riftFortune: study("treasure", "Rift Fortune", "+5 percentage points to the ordinary loot bonus", 9000),
  rareDiscovery: study("treasure", "Rare Discovery", "+0.5 percentage points to ordinary drop chance during Treasure Rift", 12000),
  portalStability: study("treasure", "Portal Stability", "+0.5s of Treasure Rift", 10000),
  celestialHarvest: study("starfall", "Celestial Harvest", "+2 percentage points to the mark's economic amplification", 15000),
  burningGround: study("starfall", "Burning Ground", "Scorch all targets for 10% attack each second for 3s", 9000),
  cosmicEcho: study("starfall", "Cosmic Echo", "+0.5s of Starfall mark", 10000),
  forkedCurrent: study("storm", "Forked Current", "+1 lightning chain hit", 12000),
  lingeringCharge: study("storm", "Lingering Charge", "+5 percentage points of lightning power on repeated targets", 7500),
  thunderhead: study("storm", "Thunderhead", "+5% attack to every lightning strike", 6000),
  umbra: study("eclipse", "Umbra", "+2.5 percentage points of direct damage amplification", 6500),
  crescentCut: study("eclipse", "Crescent Cut", "Strike for 15% attack when Eclipse Blade activates", 7500),
  duskWounds: study("eclipse", "Dusk Wounds", "+3 percentage points of amplification against foes below half HP", 8500),
  coalBed: study("inferno", "Coal Bed", "+2.5% attack to each burn tick", 6500),
  ashTrail: study("inferno", "Ash Trail", "+1s of fire or +2.5% attack per tick at full uptime", 7000),
  rekindling: study("inferno", "Rekindling", "Burn all targets for 10% attack on activation", 7500),
  barkLayers: study("guardian", "Bark Layers", "+1% maximum HP to the shield", 6000),
  livingRampart: study("guardian", "Living Rampart", "+0.5s of protection or +1% max HP to the shield at full uptime", 7000),
  sapReturn: study("guardian", "Sap Return", "Recover 0.5% maximum HP when a new shield forms", 8500),
  hoarfrost: study("winter", "Hoarfrost", "+1 percentage point of enemy damage reduction", 5500),
  brittleGuard: study("winter", "Brittle Guard", "Ignore 3% armor on direct hits during Winter's Grasp", 7000),
  deepWinter: study("winter", "Deep Winter", "+0.5s of frost or +1 point of reduction at full uptime", 6500),
  redHarvest: study("blood", "Red Harvest", "+0.5 percentage points of lifesteal", 6000),
  bloodReserve: study("blood", "Blood Reserve", "+0.5s of lifesteal or +0.5 points at full uptime", 7000),
  crimsonReach: study("blood", "Crimson Reach", "+2 percentage points of lifesteal below half HP", 8500),
  packTactics: study("pack", "Pack Tactics", "+5% attack per wolf", 5000),
  moonlitHunt: study("pack", "Moonlit Hunt", "+10% wolf damage while Eclipse Blade is active", 9000),
  lastHowl: study("pack", "Last Howl", "+5% wolf damage against a lone enemy", 7500),
} as const;

export type ElderResearchId = keyof typeof ELDER_PROJECTS;
export type ElderStudyRanks = [number, number, number];
export const ELDER_RESEARCH = {
  worldtree: ["ancientKnowledge", "extendedBloom", "harvestStacks"],
  treasure: ["riftFortune", "rareDiscovery", "portalStability"],
  starfall: ["celestialHarvest", "burningGround", "cosmicEcho"],
  storm: ["forkedCurrent", "lingeringCharge", "thunderhead"],
  eclipse: ["umbra", "crescentCut", "duskWounds"],
  inferno: ["coalBed", "ashTrail", "rekindling"],
  guardian: ["barkLayers", "livingRampart", "sapReturn"],
  winter: ["hoarfrost", "brittleGuard", "deepWinter"],
  blood: ["redHarvest", "bloodReserve", "crimsonReach"],
  pack: ["packTactics", "moonlitHunt", "lastHowl"],
} as const satisfies Record<ElderId, readonly [ElderResearchId, ElderResearchId, ElderResearchId]>;

export function elderProject(id: string): ElderId | undefined {
  return Object.hasOwn(ELDER_PROJECTS, id) ? ELDER_PROJECTS[id as ElderResearchId].arm : undefined;
}

export function elderRanks(p: Profile, id: ElderId): ElderStudyRanks {
  const levels = p.library?.levels;
  const [a, b, c] = ELDER_RESEARCH[id];
  return [levels?.[a] ?? 0, levels?.[b] ?? 0, levels?.[c] ?? 0];
}

export function validStudy(ranks: unknown): ranks is ElderStudyRanks {
  return Array.isArray(ranks) && ranks.length === 3
    && [...ranks].every(rank => Number.isSafeInteger(rank) && rank >= 0 && rank <= 5)
    && ranks.some(rank => rank > 0);
}

/** Apply once to a raw clock. Purchased cooldown, first activation, and its
 * persisted stats never change. Overflow improves power at continuous uptime. */
export function effectiveElderClock(clock: ElderClock): ElderClock {
  if (!clock.study) return clock;
  if (!validStudy(clock.study)) throw Error("Invalid Elder research ranks");
  const [a, b, c] = clock.study;
  let { powerBp, durationMs, count } = clock;
  let overflowBp = 0;
  switch (clock.id) {
    case "worldtree": powerBp += 500 * a; durationMs += 500 * b; break;
    case "treasure": powerBp += 500 * a; durationMs += 500 * c; break;
    case "starfall": durationMs += 500 * c; break;
    case "storm": count += a; powerBp += 500 * c; break;
    case "eclipse": powerBp += 250 * a; break;
    case "inferno": powerBp += 250 * a; durationMs += 1000 * b; overflowBp = 250; break;
    case "guardian": powerBp += 100 * a; durationMs += 500 * b; overflowBp = 100; break;
    case "winter": powerBp += 100 * a; durationMs += 500 * c; overflowBp = 100; break;
    case "blood": powerBp += 50 * a; durationMs += 500 * b; overflowBp = 50; break;
    case "pack": powerBp += 500 * a; break;
  }
  if (durationMs > clock.periodMs) {
    const incrementMs = clock.id === "inferno" ? 1000 : 500;
    powerBp += overflowBp * Math.floor((durationMs - clock.periodMs) / incrementMs);
    durationMs = clock.periodMs;
  }
  return { ...clock, powerBp, durationMs, count };
}
