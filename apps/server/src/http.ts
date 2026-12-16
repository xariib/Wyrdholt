import { createServer } from "node:http";
import type { SqliteAuthorityStore } from "./authority/sqlite";
import type { loadLiveConfig } from "./live/config";
import { authorityApi, bodyLimit, parseBody, type HttpOptions } from "./api";

export function createAuthorityHttp(store: SqliteAuthorityStore, config: ReturnType<typeof loadLiveConfig>, options: HttpOptions) {
  const handle = authorityApi(store, config, options);
  store.archiveContent(config.content.longTermHash, config.content.snapshot);
  store.archiveContent(config.content.socialHash, config.content.snapshot);
  store.archiveContent(config.content.promotionHash, config.content.snapshot);
  for (const hash of config.content.seasonHashes.values()) store.archiveContent(hash, config.content.snapshot);

  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    const response = await handle({
      method: req.method ?? "GET", url: req.url ?? "/", origin: req.headers.origin ?? null,
      authorization: req.headers.authorization ?? null,
      async readBody() {
        if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw new SyntaxError("JSON required");
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          size += bytes.length;
          if (size > bodyLimit(req.url ?? "")) throw new SyntaxError("Request too large");
          chunks.push(bytes);
        }
        return parseBody(Buffer.concat(chunks));
      },
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
}
