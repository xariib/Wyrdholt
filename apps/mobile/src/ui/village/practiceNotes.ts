import type { Profile } from "@emberbound/game-core";

/** Device-only notebook. Never restore gear, simulate or apply a build from these labels. */
interface PracticeSide {
  key: string;
  label: string;
  wins: number;
  durationMs: number;
}
export interface PracticeNote {
  target: string;
  opponent: string;
  trials: 1 | 100;
  sides: PracticeSide[];
}

function storageKey(p: Profile) {
  return ["wyrdholt.practice.v1", p.createdAtWallMs, p.masterSeed, p.character.activeClassId].join("/");
}

function valid(note: PracticeNote) {
  return typeof note?.target === "string" && typeof note.opponent === "string"
    && (note.trials === 1 || note.trials === 100)
    && Array.isArray(note.sides) && note.sides.length === 2
    && note.sides[0]?.key !== note.sides[1]?.key
    && note.sides.every(s => typeof s?.key === "string" && typeof s.label === "string"
      && Number.isSafeInteger(s.durationMs) && s.durationMs >= 0
      && Number.isSafeInteger(s.wins) && s.wins >= 0 && s.wins <= note.trials);
}

export function readNotes(p: Profile): PracticeNote[] {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey(p)) ?? "[]");
    return Array.isArray(data) ? data.slice(0, 3).filter(valid) : [];
  } catch { return []; }
}

export function saveNotes(p: Profile, notes: PracticeNote[]) {
  try {
    if (!notes.every(valid) || notes.length > 3) return false;
    const key = storageKey(p);
    if (!notes.length) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(notes));
    return true;
  } catch { return false; }
}
