import type { Profile } from "../profile/types";
import { PATH_DIFFICULTIES, type PathId } from "./catalog";
import type { PathProgress } from "./paths";

/** Each bit is permanent. Append goals only, never reorder or reuse a bit. */
export const JOURNAL_GOLD = 500;
export interface JournalGoal {
  id: string;
  name: string;
  current: number;
  target: number;
  hint: string;
  bonus: string;
  earned: boolean;
  claimed: boolean;
}

export function challengeJournal(profile: Profile, id: PathId): JournalGoal[] {
  const p = profile.paths?.progress[id];
  const goals: JournalGoal[] = [];
  function add(key: string, name: string, hint: string, current: number, target = 1) {
    goals.push({ id: id + "/" + key, name, hint, current: Math.min(current, target), target,
      earned: current >= target, claimed: !!((p?.claimed ?? 0) & (1 << goals.length)), bonus: JOURNAL_GOLD + " Gold" });
  }
  function deed(key: string, name: string, hint: string) {
    add(key, name, hint, Number(!!p?.deeds.includes(key)));
  }
  PATH_DIFFICULTIES.forEach((name, i) => add("tier" + i, "Clear " + name,
    "Finish a " + name + " run. First clear also pays 5 Waystones.", Number((p?.tiers ?? 0) > i)));
  switch (id) {
    case "path":
      deed("wolf", "Hunt Briarhowl", "Take the wolf trail at the last fork.");
      deed("boar", "Hunt Flinttusk", "Take the boar trail at the last fork.");
      deed("ford", "Find the ford", "Visit Briar den or the Thicket, then cross the ford and win.");
      deed("raid", "Defeat the raiders", "Skip the altar to fight the raiding party, then win.");
      deed("sentinels", "Defeat the sentinels", "Fight instead of resting at the hearth, then win.");
      break;
    case "stand":
      for (const n of [5, 10, 20, 30, 40]) {
        add("wave" + n, "Survive wave " + n, "Reach this checkpoint on any difficulty.", p?.best ?? 0, n);
      }
      break;
    case "forge":
      deed("room0", "Win at the Anvil", "Take the weapon route and defeat Briarhowl.");
      deed("room1", "Win at the Furnace", "Take the armor route and defeat Flinttusk.");
      deed("room2", "Win at the Foundry", "Take the ring route and defeat the Elder Root.");
      add("classes", "Win with both classes", "Finish a route with each learned class.",
        p?.deeds.filter(d => !d.startsWith("room")).length ?? 0, 2);
      add("dailies", "Collect 7 daily pieces", "Win on seven different UTC days.", p?.dailies ?? 0, 7);
      break;
    case "vault":
      deed("silence", "Break Silence", "Finish the Vault with Silence active.");
      deed("swarm", "Face a Swarm", "Finish the Vault with Swarm active.");
      deed("bloodMoon", "Defy Blood Moon", "Finish the Vault under a Blood Moon.");
      add("chamber", "Clear the secret chamber", "Win with at least three curses.", p?.best ?? 0, 3);
      add("all", "Survive all six curses", "Win with every curse active.", p?.best ?? 0, 6);
      break;
  }
  for (const n of [10, 50]) add("wins" + n, "Win " + n + " times", "All difficulties and routes count.", p?.wins ?? 0, n);
  return goals;
}

export function claimJournal(profile: Profile, id: PathId) {
  const p = profile.paths?.progress[id];
  const goals = challengeJournal(profile, id);
  const due = goals.filter(g => g.earned && !g.claimed).length * JOURNAL_GOLD;
  if (!p || !due) return "No Journal rewards ready.";
  if (!Number.isSafeInteger(profile.gold + due)) return "Spend some Gold before claiming.";
  profile.gold += due;
  p.claimed = goals.reduce((bits, goal, i) => goal.earned ? bits | (1 << i) : bits, 0);
}

const secrets = {
  path: { name: "The Silk Hollow", boss: "Needle Widow", hint: "Win after crossing the hidden ford.",
    rule: "The Widow guards the final fork. Every third hit delays your next attack." },
  stand: { name: "The Black Rampart", boss: "Gaolkeeper", hint: "Survive wave 25 of the Last Stand.",
    rule: "Every tenth wave brings a Gaolkeeper. Watch for a charged third strike." },
  forge: { name: "The Crucible Pit", boss: "Ashbinder", hint: "Win in all three workshops.",
    rule: "Defeat both the guardian and Ashbinder. Its shell reduces damage while closed." },
  vault: { name: "The Mirror Cell", boss: "Red Reflection", hint: "Finish the Vault with at least three curses.",
    rule: "Bring at least four curses. In the third chamber, each third strike starts a damaging echo." },
};
export function secretOpen(id: PathId, p?: PathProgress): boolean {
  if (!p) return false;
  switch (id) {
    case "path": return p.wins > 0 && p.deeds.includes("ford");
    case "stand": return p.best >= 25;
    case "forge": return p.wins >= 3 && ["room0", "room1", "room2"].every(d => p.deeds.includes(d));
    case "vault": return p.wins > 0 && p.best >= 3;
  }
}

export function hiddenTrails(profile: Profile, id: PathId) {
  const p = profile.paths?.progress[id];
  return { ...secrets[id], unlocked: secretOpen(id, p), cleared: !!p?.hidden,
    reward: "100 Gold × difficulty tier" + (p?.hidden ? "" : " · 5 Waystones on first clear") };
}
