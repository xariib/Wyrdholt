import { sha256Hex } from "@emberbound/game-core";
import { ProfileAuthority, type AuthorityStore } from "./authority/profiles";
import { liveEvents, type loadLiveConfig } from "./live/config";
import { SocialAuthority } from "./social/service";
import { CloudSaves } from "./authority/cloud";
import { zoneOrder } from "./authority/standings";
import { crucibleStandings } from "./authority/crucible";

export interface HttpOptions {
  origins: readonly string[];
  allowRegistration: boolean;
  now?: () => number;
}

export interface ApiRequest {
  method: string;
  url: string;
  origin: string | null;
  authorization: string | null;
  readBody(): Promise<Record<string, unknown>>;
}

interface ApiStore extends AuthorityStore {
  authenticate(hash: string): string | null | Promise<string | null>;
}

const invalid = (error: string) => ({ ok: false as const, error });

export function bodyLimit(path: string) {
  return path === "/v1/cloud/link" || path === "/v1/cloud/sync" ? 2_500_000 : 65_536;
}

function newAccountKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function parseBody(bytes: Uint8Array): Record<string, unknown> {
  const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new SyntaxError("JSON object required");
  return data as Record<string, unknown>;
}

export function authorityApi(store: ApiStore, config: ReturnType<typeof loadLiveConfig>, options: HttpOptions) {
  const now = options.now ?? Date.now;
  const profiles = new ProfileAuthority(config.content, store, now);
  const social = new SocialAuthority(config.content, store, now);
  const cloud = new CloudSaves(config.content, store, now);
  return async function handle(req: ApiRequest): Promise<Response> {
    const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    const respond = (status: number, value: unknown) => Response.json(value, { status, headers });
    if (req.origin) {
      if (!options.origins.includes(req.origin)) return respond(403, invalid("Origin is not allowed."));
      headers.set("Access-Control-Allow-Origin", req.origin);
      headers.set("Vary", "Origin");
      headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(req.url, "http://127.0.0.1");
    const path = url.pathname;
    try {
      if (req.method === "GET" && path === "/v1/events") {
        // Guests can discover supported clan activities without loading a profile.
        return respond(200, { ...liveEvents(config, now()), expeditionVersion: 1 });
      }
      if (req.method === "GET" && path === "/v1/leaderboard") {
        if (!url.searchParams.has("season")) {
          const start = Number(url.searchParams.get("offset"));
          const offset = Number.isSafeInteger(start) && start > 0 ? start : 0;
          const rows = await store.standings(zoneOrder(config.content), null, offset);
          const state = rows.length ? await store.readSocial() : undefined;
          const entries = rows.slice(0, 20).map(row => {
            const guild = state?.memberships[row.profileId];
            const {title,...entry}=row;
            return { ...entry, ...(title?{title}:{}), cleared: !!row.cleared, clanName: guild ? state?.guilds[guild]?.name : undefined };
          });
          return respond(200, { entries, nextOffset: rows.length > 20 ? offset + 20 : null });
        }
        const entries = await profiles.leaderboard(url.searchParams.get("season") ?? "");
        if (!entries.length) return respond(200, { entries });
        const { memberships, guilds } = await store.readSocial();
        return respond(200, { entries: entries.map(entry => {
          const guildId = memberships[entry.profileId];
          return guildId ? { ...entry, clanName: guilds[guildId]?.name } : entry;
        }) });
      }

      if (req.method === "GET" && path === "/v1/guilds") return respond(200, await social.directory(url.searchParams.get("name") ?? "", Number(url.searchParams.get("offset"))));

      if (req.method === "POST" && path === "/v1/register") {
        if (!options.allowRegistration) return respond(403, invalid("Registration is closed."));
        const input = await req.readBody();
        if (typeof input.name !== "string" || typeof input.activeClassId !== "string" || typeof input.alternateClassId !== "string") {
          return respond(400, invalid("Invalid character request."));
        }
        const token = newAccountKey();
        const identity = { accountId: crypto.randomUUID() };
        const result = await profiles.create(identity, {
          name: input.name, activeClassId: input.activeClassId, alternateClassId: input.alternateClassId,
        }, sha256Hex(token));
        return respond(result.ok ? 201 : 400, result.ok ? { ...result, token } : result);
      }

      const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.authorization ?? "")?.[1];
      if (req.method === "POST" && path === "/v1/cloud/salt") {
        return respond(200, await cloud.salt((await req.readBody()).username));
      }
      if (req.method === "POST" && path === "/v1/cloud/link") {
        if (!options.allowRegistration) return respond(403, invalid("Registration is closed."));
        if (!token) return respond(400, invalid("A login key is required."));
        const result = await cloud.link(await req.readBody(), token);
        return respond(result.ok ? 201 : 409, result);
      }
      const accountId = token ? await store.authenticate(sha256Hex(token)) : null;
      if (!accountId) return respond(401, invalid("A valid account key is required."));
      const identity = { accountId };
      if (req.method === "GET" && path === "/v1/crucible") {
        const page = await crucibleStandings(store, accountId, url.searchParams, now());
        return page ? respond(200, page) : respond(400, invalid("Invalid Crucible scope or offset."));
      }
      if (req.method === "GET" && path === "/v1/leaderboard/me") {
        const [own] = await store.standings(zoneOrder(config.content), accountId, 0);
        return respond(200, { rank: own?.rank ?? null });
      }
      if (req.method === "GET" && path === "/v1/guilds/build") {
        const result = await social.build(url.searchParams.get("id") ?? "", url.searchParams.get("member") ?? "");
        return respond(result.ok ? 200 : 404, result);
      }
      if (req.method === "GET" && path === "/v1/cloud") return respond(200, await cloud.download(accountId));
      if (req.method === "GET" && path === "/v1/profile") return respond(200, await profiles.view(identity));
      if (req.method === "GET" && path === "/v1/social") return respond(200, await social.view(identity));
      if (req.method === "GET" && path === "/v1/guilds/members") {
        const result = await social.members(url.searchParams.get("id") ?? "");
        return respond(result.ok ? 200 : 404, result);
      }
      if (req.method !== "POST") return respond(404, invalid("Unknown route."));
      const input = await req.readBody();
      const field = (key: string) => typeof input[key] === "string" ? input[key] as string : "";
      let result: { ok: boolean };
      switch (path) {
        case "/v1/presence":
          await store.pulse(accountId, now());
          return respond(200, { ok: true });
        case "/v1/cloud/sync": result = await cloud.sync(accountId, input); break;
        case "/v1/commands": result = await profiles.submit(identity, input); break;
        case "/v1/leaderboard": result = await profiles.submitLeaderboard(identity, {
          format: input.format as "wyrdholt-leaderboard-submission/1", seasonId: field("seasonId"), revision: input.revision as number,
        }); break;
        case "/v1/borrowing": result = await social.setBorrowing(identity, input.enabled as boolean); break;
        case "/v1/friends": result = await social.friend(identity, field("profileId"), input.add as boolean); break;
        case "/v1/dungeons": result = await social.dungeon(identity, field("requestId"), field("dungeonId"), input.allies); break;
        case "/v1/guilds": result = await social.createGuild(identity, field("name"), input.open === true); break;
        case "/v1/guilds/invite": result = await social.invite(identity, field("profileId")); break;
        case "/v1/guilds/join": result = await social.join(identity, field("guildId")); break;
        case "/v1/guilds/leave": result = await social.leave(identity); break;
        case "/v1/guilds/remove": result = await social.remove(identity, field("guildId"), field("profileId")); break;
        case "/v1/guilds/weekly": result = await social.weekly(identity,input); break;
        case "/v1/guilds/duty": result = typeof input.claim === "boolean" ? await social.dailyDuty(identity, input.day as number, input.claim) : invalid("Invalid guild duty."); break;
        case "/v1/guilds/training": result = await social.trainGuild(identity, input.rank as number); break;
        case "/v1/guilds/project": result = await social.completeProject(identity); break;
        case "/v1/expeditions/contribute": result = await social.expedition(identity, "contribute", input); break;
        case "/v1/expeditions/claim": result = await social.expedition(identity, "claim", input); break;
        case "/v1/raids": result = await social.openRaid(identity, field("raidId")); break;
        case "/v1/raids/lobby": result = await social.lobby(identity, field("raidId"), field("action"), input); break;
        case "/v1/raids/contribute": result = await social.lobby(identity, field("raidId"), "start", input); break;
        case "/v1/raids/claim": result = await social.claimRaid(identity, field("raidId")); break;
        default: return respond(404, invalid("Unknown route."));
      }
      return respond(result.ok ? 200 : 409, result);
    } catch (error) {
      if (error instanceof SyntaxError) return respond(400, invalid("Invalid JSON request."));
      console.error("Wyrdholt authority request failed", error instanceof Error ? error.name : "UnknownError");
      return respond(500, invalid("The game server could not complete the request."));
    }
  };
}
