import {
  FIELD_CHESTS, masteryRank, riftWindowAt, sparringTargetKey, sparringTargets,
  type ContentIndex, type FieldOrder, type Profile, type fieldMissionBoard,
} from "@emberbound/game-core";
import { playableZones } from "./adventureModel";

export type Board = ReturnType<typeof fieldMissionBoard>;

export function dailyOrders(board: Board) {
  // A delivery can advance both outstanding supply orders. Each claim still names exactly one order.
  const groups = new Map<FieldOrder["work"], FieldOrder[]>();
  for (const order of board.orders) {
    if (!order.daily) continue;
    const group = groups.get(order.work) ?? [];
    group.push(order);
    groups.set(order.work, group);
  }
  const rows = [...groups.values()].map(group => {
    const outstanding = group.filter(o => !o.claimed).sort((a, b) => a.expiresAt - b.expiresAt || a.issuedAt - b.issuedAt);
    const ready = outstanding.filter(o => o.progress === o.target);
    return { order: ready[0] ?? outstanding[0] ?? group[0]!, outstanding, count: outstanding.length, ready: ready.length };
  });
  const chest = FIELD_CHESTS[board.state.openedChests];
  const canOpen = !!chest && board.state.weekClaims >= chest.required;
  return { rows, chest, canOpen, available: rows.reduce((sum, row) => sum + row.ready, Number(canOpen)) };
}

export function deviceKey(p: Profile, kind: "goal" | "duel") {
  return ["wyrdholt", kind, p.createdAtWallMs, p.masterSeed, p.character.activeClassId].join("/");
}

export function readLocal(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch { return false; }
}

export function personalGoals(p: Profile, content: ContentIndex, pin: string | null) {
  const cls = content.classDef(p.character.activeClassId);
  const zones = playableZones(content);
  const maxRank = content.masteryTotals(cls.masteryTrackId).length;
  const tracks = [
    { id: "wins", name: "Victories", icon: "blade", value: p.stats.victories,
      targets: [10, 100, 1000, 10000, 100000, 1000000], action: "Adventure", hint: "Win Adventure battles" },
    { id: "zones", name: "Zones cleared", icon: "compass", value: zones.filter(z => p.adventure.zones[z.id]?.cleared).length,
      targets: zones.map((_, i) => i + 1), action: "Adventure", hint: "Push through the final boss" },
    { id: "mastery", name: "Mastery", icon: "mastery", value: masteryRank(content, cls.id, p.character.masteryXp[cls.id] ?? 0),
      targets: [2, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100].filter(n => n < maxRank).concat(maxRank),
      action: "Character", hint: cls.name + " rank" },
    { id: "gear", name: "Gear designs", icon: "hammer", value: p.gearHistory?.length ?? 0,
      targets: [5, 15, 30, 60, 100, 200], action: "Collection", hint: "Discover distinct designs" },
    { id: "orders", name: "Orders claimed", icon: "lantern", value: p.fieldMissions?.totalDailyClaims ?? 0,
      targets: [1, 3, 10, 30, 100, 250], action: "Today", hint: "Collect daily order rewards" },
  ] as const;
  return tracks.map(t => {
    // Lock the selected threshold until the player chooses another, even after offline gains.
    const chosen = t.targets.find(n => t.id + "/" + n === pin);
    const next = t.targets.find(n => n > t.value);
    const target = chosen ?? next ?? t.targets[t.targets.length - 1]!;
    return { ...t, target, next, pinned: chosen !== undefined, earned: t.targets.filter(n => n <= t.value).length };
  });
}

export type Goal = ReturnType<typeof personalGoals>[number];

// Keep today's opponent fixed after first viewing, even when the player pushes further.
// Local records only label practice. No item or result from storage can enter combat.
export function dailyDuel(p: Profile, content: ContentIndex, at: number, stored: string | null) {
  const day = riftWindowAt(Math.max(at, p.clock.lastSettledWallMs)).index;
  const rules = content.snapshot.sparringRules ?? [];
  const rule = rules[day % rules.length];
  const reached = sparringTargets(p, content).flatMap(t => "zoneId" in t ? [t] : []);
  if (!reached.length) return null;
  const key = day + "/" + (rule?.id ?? "normal") + "/";
  const [record, time, challengeTime] = (stored ?? "").split("|");
  const saved = reached.find(t => key + sparringTargetKey(t) === record);
  const pool = reached.slice(-10);
  const target = saved ?? pool[day % pool.length]!;
  const zone = content.zone(target.zoneId);
  const stage = zone.stages[target.stageIndex]!;
  const enemy = content.enemy(stage.enemies[0]!);
  const validTime = (n: number) => saved && Number.isSafeInteger(n) && n > 0 ? n : undefined;
  return { target, rule, zone, enemy, count: stage.enemies.length, key: key + sparringTargetKey(target),
    best: validTime(Number(time)), challengeBest: validTime(Number(challengeTime)) };
}
