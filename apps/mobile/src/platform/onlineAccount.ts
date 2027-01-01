import { Capacitor } from "@capacitor/core";
import { localAndroid } from "./onlineMode";

export interface OnlineAccount { origin: string; key: string; username?: string }

const storageKey = "wyrdholt.online.account.v1";
export const phoneTest = import.meta.env.VITE_WYRDHOLT_PHONE_TEST === "true";
export const keyPattern = /^[A-Za-z0-9_-]{43}$/;

export function authorityOrigin(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error("Enter a complete server address."); }
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash
    || (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("Use an HTTPS server address or a local test server.");
  }
  if (phoneTest && url.origin !== window.location.origin) throw new Error("Use the local phone test world.");
  return url.origin;
}

export function savedConnection(): OnlineAccount {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (typeof saved?.origin === "string" && (saved.key === "" || keyPattern.test(saved.key))) {
      return { origin: authorityOrigin(saved.origin), key: saved.key,
        ...(typeof saved.username === "string" ? { username: saved.username } : {}) };
    }
  } catch { /* An invalid preference cannot select an authority. */ }
  if (localAndroid) return { origin: "", key: "" };
  const configured = import.meta.env.VITE_WYRDHOLT_AUTHORITY_URL
    ?? (Capacitor.getPlatform() === "android" ? "https://wyrdholt-realms.xarib.chatgpt.site" : "");
  if (configured) {
    try { return { origin: authorityOrigin(configured), key: "" }; } catch { /* Show the unconfigured state. */ }
  }
  return { origin: "", key: "" };
}

export async function loginKey(origin: string, username: string, password: string, salt: string) {
  if (!/^[a-z0-9_-]{3,32}$/.test(username) || !/^[a-f0-9]{32}$/.test(salt)) throw new Error("Check your username and password.");
  const encoder = new TextEncoder();
  const secret = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", iterations: 600_000,
    salt: encoder.encode(["wyrdholt.login.v1", origin, username, salt].join("|")),
  }, secret, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function saveConnection(connection: OnlineAccount): boolean {
  if (localAndroid) return false;
  try { localStorage.setItem(storageKey, JSON.stringify(connection)); return true; }
  catch { return false; }
}

export async function authorityRequest<T>(account: OnlineAccount, path: string, payload?: Record<string, unknown>): Promise<T> {
  if (localAndroid) throw new Error("Online play is paused in this local test build.");
  if (phoneTest && account.origin !== window.location.origin) throw new Error("Local test world only.");
  const headers: Record<string, string> = {};
  if (account.key) headers.Authorization = "Bearer " + account.key;
  if (payload) headers["Content-Type"] = "application/json";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(account.origin + "/v1/" + path, {
      method: payload ? "POST" : "GET", headers, redirect: "error", credentials: "omit", signal: controller.signal,
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw new Error(typeof data.error === "string" ? data.error : "The game server refused this action.");
    return data as T;
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError || controller.signal.aborted) {
      throw new Error("Couldn’t reach the world server. Check your connection and try again.");
    }
    throw error;
  } finally { clearTimeout(timeout); }
}
