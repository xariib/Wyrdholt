import {
  applyCommand, FIRST_FIELD_EVENT, firstDaysWeapons, PATH_DAY, settleLibrary,
  type Command, type PathCommand, type PathId, type Profile,
} from "../../src";
import { content, newProfile, setLevel, withLegendaryLadderGear } from "../helpers";

export function command(p: Profile, cmd: Command, at: number) {
  const result = applyCommand(p, content, cmd, { contentTimeMs: at });
  if (!result.ok) throw Error(result.error);
}

export function claim(p: Profile, day: number, pick = 1): Command {
  const classId = p.character.activeClassId;
  return { type: "firstDays", input: {
    action: "claim", day, classId, revision: p.paths?.revision ?? 0,
    ...(day === 5 && { weapon: firstDaysWeapons(classId)[pick]! }),
  } };
}

type Step<T = PathCommand> = T extends PathCommand ? Omit<T,"revision"> : never;
export function finishPath(p: Profile, id: PathId, at: number) {
  function act(step: Step) {
    command(p, { type: "paths", input: { ...step, revision: p.paths?.revision ?? 0 } }, at);
  }
  act({ action: "start", id, room: 0, difficulty: 0, curses: [] });
  while (p.paths?.active) {
    const r = p.paths.active;
    if (r.defeated) throw Error("Unexpected defeat on " + id);
    if (r.fight) {
      at += 60_000;
      act({ action: "finish" });
    } else if (id === "stand") act({ action: "choose", choice: r.hp * 2 < r.maxHp ? "heal" : "attack" });
    else act({ action: "choose", choice: ["briar","oak","stream","moss","ford","hearth","boar"][r.step]! });
  }
  return at;
}

/** An existing adventurer. Set up a cleared zone, then earn Path and Library
 * prerequisites through ordinary commands before opening the campaign. */
export function veteran(cls = "warrior") {
  const p = withLegendaryLadderGear(newProfile(124, cls, cls === "mage" ? "monk" : "mage"));
  p.createdAtWallMs = FIRST_FIELD_EVENT;
  setLevel(p, 40);
  p.gold = 200000;
  Object.assign(p.adventure.zones.greenfields!, { bestStage: 20, cleared: true, completions: 2 });
  p.stats.fights = p.stats.victories = 55;
  let time = FIRST_FIELD_EVENT;
  command(p, { type: "research", input: { action: "unlock", slot: 0, revision: 0 } }, time);
  for (const id of ["weapon", "armor", "cost"] as const) {
    command(p, { type: "research", input: { action: "start", id, slot: 0, revision: p.library!.revision } }, time);
    time += PATH_DAY;
    settleLibrary(p, time);
  }
  for (const id of ["path", "path", "stand", "forge", "vault"] as const) time = finishPath(p, id, time);
  p.clock.lastSettledWallMs = time;
  return p;
}
