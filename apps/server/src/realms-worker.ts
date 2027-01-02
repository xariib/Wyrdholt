import { authorityApi, bodyLimit, parseBody } from "./api";
import { RealmsStore, type RealmsDatabase } from "./authority/d1";
import { loadLiveConfig } from "./live/config";

let config: ReturnType<typeof loadLiveConfig> | undefined;

async function readJson(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) throw new SyntaxError("JSON required");
  const reader = request.body.getReader();
  const limit = bodyLimit(new URL(request.url).pathname);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new SyntaxError("Request too large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return parseBody(bytes);
}

export default {
  async fetch(request: Request, env: { DB: RealmsDatabase }): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/") return Response.json({ name: "Wyrdholt Realms", pathsVersion: 1, libraryVersion: 1, crucibleVersion: 1, elderVersion: 1, labVersion: 1, studyVersion: 1, delveVersion: 1, worldVersion: 2, ancientVersion: 1, challengeVersion: 1, relicVersion: 1, townVersion: 1, forgottenVersion: 1, ascensionVersion: 1, temperVersion: 1, firstDaysVersion: 1, guilds: "/v1/guilds", events: "/v1/events" });
    config ??= loadLiveConfig();
    const handle = authorityApi(new RealmsStore(env.DB), config, {
      origins: [url.origin, "https://localhost", "capacitor://localhost"], allowRegistration: true,
    });
    return handle({
      method: request.method, url: request.url, origin: request.headers.get("origin"),
      authorization: request.headers.get("authorization"), readBody: () => readJson(request),
    });
  },
};
