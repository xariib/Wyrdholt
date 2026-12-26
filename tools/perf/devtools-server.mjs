// One local-only, disposable Chrome profile per MCP session.
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const local = fileURLToPath(new URL("../../artifacts/test-browsers/chrome-win64/chrome.exe", import.meta.url));
const out = fileURLToPath(new URL("./out/", import.meta.url));
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROMIUM_EXECUTABLE_PATH || (process.platform === "win32" && existsSync(local) ? local : null);
process.env.CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS = "1";
process.argv.push(
  "--headless", "--isolated", "--viewport=360x640",
  "--allowedUrlPattern=http://127.0.0.1:*/*",
  "--filesystemRoot=" + out,
  "--no-performance-crux", "--no-usage-statistics",
);
if (chrome) process.argv.push("--executablePath=" + chrome);
await import("chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js");
