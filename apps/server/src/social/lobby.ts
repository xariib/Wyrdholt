import type { RaidLobbyView } from "@emberbound/shared-types";
import type { GuildRaid, SocialState } from "./state";

const DAY = 86_400_000;
export const PRESENCE_MS = 15_000;

export function alreadyLed(state: SocialState, id: string, now: number) {
  const dayStart = Math.floor(now / DAY) * DAY;
  return Object.values(state.guilds).some(g => g.raids.some(raid => raid.endsAtMs > dayStart
    && raid.receipts.some(r => r.profileId === id && r.atMs >= dayStart)));
}

// A departure or timeout invalidates the whole start request. Never silently
// launch a smaller party than the one the leader saw.
export function pruneLobby(raid: GuildRaid, now: number, leaving?: string) {
  if (!raid.lobby) return;
  const online = raid.lobby.filter(p => p.seenAt + PRESENCE_MS > now && p.id !== leaving);
  if (raid.check && (raid.check.expires <= now || online.length !== raid.lobby.length)) {
    delete raid.check;
    for (const p of online) p.ready = false;
  }
  raid.lobby = online;
}

export function lobbyView(raid: GuildRaid, state: SocialState, id: string, now: number): RaidLobbyView {
  const last = raid.receipts.at(-1);
  return {
    round: raid.receipts.length,
    players: (raid.lobby ?? []).map(({ seenAt: _seen, ...player }) => player),
    ...(raid.check ? { checkId: raid.check.id } : {}),
    canLead: !alreadyLed(state, id, now),
    ...(last ? { last: { damage100: last.damage100, adds: last.adds, size: last.party.length, phase: last.phase } } : {}),
  };
}

export function publicRaid(raid: GuildRaid, state: SocialState, id: string, now: number) {
  pruneLobby(raid, now);
  return {
    id: raid.id, raidId: raid.raidId, startsAtMs: raid.startsAtMs, endsAtMs: raid.endsAtMs,
    phase: raid.phase, damage100: raid.damage100, adds: raid.adds, complete: raid.complete,
    lobby: lobbyView(raid, state, id, now),
  };
}
