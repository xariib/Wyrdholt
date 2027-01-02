import type { Profile } from "../profile/types";
import type { PathId } from "./catalog";
import { FORGE_DEPTH } from "./forge";
import { CHALLENGE_PROJECTS, type ChallengeResearchId } from "./studies";

export interface PathDistinction {
  id: string;
  name: string;
  hint: string;
  current: number;
  target: number;
  earned: boolean;
}

const CRESTS: Record<PathId, string> = {
  path: "The Forked Bough",
  stand: "The Thorn Tower",
  forge: "The Ember Anvil",
  vault: "The Bloodglass Eye",
};

/** Cosmetic only. Every step must survive a new day, changing class and salvaging gear.
 * The paid Journal has a separate, fixed bit layout. No claims are read or written here. */
export function challengeCrest(profile: Profile, id: PathId) {
  const progress = profile.paths?.progress[id];
  const distinctions: PathDistinction[] = [];
  function add(key: string, name: string, hint: string, value: number, target = 1) {
    distinctions.push({ id: id + "/crest/" + key, name, hint, current: Math.min(value, target), target, earned: value >= target });
  }
  function deeds(key: string, name: string, hint: string, ...keys: string[]) {
    add(key, name, hint, keys.filter(d => progress?.deeds.includes(d)).length, keys.length);
  }
  function study(project: ChallengeResearchId, name: string, rank: number) {
    const { name: title, effect } = CHALLENGE_PROJECTS[project];
    add(project, name, "Research " + title + " to level " + rank + ". " + effect + " per level.",
      profile.library?.levels[project] ?? 0, rank);
  }
  const hidden = Number(!!progress?.hidden);
  switch (id) {
    case "path":
      deeds("fork", "Two hunters", "Defeat both Briarhowl and Flinttusk at the final fork across separate runs.", "wolf", "boar");
      deeds("detours", "No safe road", "Win after facing the raiders and after facing the sentinels. Separate runs count.", "raid", "sentinels");
      study("trailReading", "Tracks in moss", 1);
      add("waystones", "Seven sunrises", "Earn daily Waystones on the Wandering Path on seven different UTC days.", progress?.dailies ?? 0, 7);
      study("campcraft", "Shelter", 3);
      add("widow", "Cut the silk", "Cross the hidden ford and win to reveal the Silk Hollow. Defeat the Needle Widow there.", hidden);
      study("altarLore", "Old rites", 5);
      break;
    case "stand": {
      study("thornGuard", "Briar wall", 1);
      add("rampart", "Dark gate", "Hold through wave 25 to discover the Black Rampart.", progress?.best ?? 0, 25);
      add("watch", "Seven watches", "Earn the Last Stand daily reward on seven different UTC days. Reach a checkpoint each day.", progress?.dailies ?? 0, 7);
      study("endurance", "Long watch", 5);
      add("lastBoon", "Last bastion", "Survive wave 45, the last checkpoint that also offers a boon.", progress?.best ?? 0, 45);
      // The design ledger retains one entry per class even after a switch, duplicate drop or salvage.
      const rings = profile.gearHistory?.filter(key => key.startsWith("thornbound_ring_")).length ?? 0;
      add("rings", "Twin thorns", "Discover Thornbound Rings for two classes. Each class gets its ring at wave 50.", rings, 2);
      add("gaol", "Break the bars", "Complete the Black Rampart. A Gaolkeeper guards every tenth wave.", hidden);
      break;
    }
    case "forge": {
      study("guardianStudies", "Find the seam", 1);
      deeds("workshops", "Three hearths", "Win at the Anvil, Furnace and Foundry to open the Crucible Pit.", "room0", "room1", "room2");
      add("ashbinder", "Crack the shell", "Defeat a workshop guardian and Ashbinder in the Crucible Pit.", hidden);
      study("smelting", "Tempered", 5);
      const [sluice, rise] = profile.paths?.buried?.cleared ?? [0, 0];
      add("tin", "Tin hart", "Bring Brann home and win at all three workshops. Win five fights in the Buried Forge’s Flooded Sluice.", sluice, 5);
      add("slate", "Charcoal book", "Find the slate by winning five fights on Charcoal Rise in the Buried Forge.", rise, 5);
      add("lantern", "Two shadows", "Defeat the Hollow Smith at the end of both Buried Forge routes.", [sluice, rise].filter(n => n === FORGE_DEPTH).length, 2);
      break;
    }
    case "vault":
      deeds("frailty", "Glass bones", "Win with Frailty. It cuts your maximum HP by 20%.", "frailty");
      deeds("fury", "Red temper", "Win with Fury. Enemies deal 25% more damage.", "fury");
      deeds("ironhide", "Pierce the hide", "Win with Ironhide. Enemies gain 25 armor.", "ironhide");
      study("curseReading", "Read the seal", 1);
      add("five", "Full tithe", "Win with at least five curses in one run to reach the daily Waystone cap.", progress?.best ?? 0, 5);
      add("mirror", "Shatter glass", "Clear the Mirror Cell with at least four curses and defeat the Red Reflection.", hidden);
      study("hiddenChambers", "Beyond glass", 5);
      break;
  }
  return { name: CRESTS[id], level: distinctions.filter(d => d.earned).length, distinctions };
}
