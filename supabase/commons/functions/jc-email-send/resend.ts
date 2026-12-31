// Jubail Commons: calling Resend, for the codes (codes.ts) and the contacts (contacts.ts). Contract docs/plans/DIG-b4-contract.md row 10.
// tests/email/ runs this same file under Node. Plain erasable TypeScript only. Never log an address, the key, or a reply's text.
// Resend's answers: resend.com/docs/api-reference/errors, /rate-limit (read 2026-12-31).
export interface Db { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export interface Deps { db: Db; fetch: FetchLike; now?: () => number; wait?: (ms: number) => Promise<unknown>; log?: (line: string) => void }
export type Why = "key" | "limit" | "domain" | "closed" | "unknown";
export interface Reply { status: number; name: string; message: string; today: number | null; after: number; body: Record<string, unknown> | null }

export const API = "https://api.resend.com";
export const TRIES = 3;
export const TIMEOUT_MS = 8000;
const WAIT_MAX_S = 10;

export const pause = (deps: Deps) => deps.wait ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));

// null = no answer
export async function call(deps: Deps, key: string, path: string, init: RequestInit = {}): Promise<Reply | null> {
  try {
    const res = await deps.fetch(API + path, { ...init, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { authorization: "Bearer " + key, "content-type": "application/json", "user-agent": "jubail-commons", ...init.headers } });
    const count = res.headers.get("x-resend-daily-quota"), after = Number(res.headers.get("retry-after"));
    let b: Record<string, unknown> | null = null;
    try { const read = await res.json(); if (read && typeof read === "object") b = read; } catch { /* the status says enough */ }
    return { status: res.status, name: typeof b?.name === "string" ? b.name : "", message: typeof b?.message === "string" ? b.message : "",
      today: count !== null && /^\d{1,6}$/.test(count) ? Number(count) : null, after: after > 0 ? Math.min(after, WAIT_MAX_S) : 0, body: b };
  } catch { return null; }
}

// Resend refuses us, not this email: null = it doesn't
export function refusal(r: { status: number; name: string; message: string }): Why | null {
  const said = r.message.toLowerCase();
  if (r.status === 400) return said.includes("api key is invalid") ? "key" : null;
  if (r.status === 401) return "key";
  if (r.status !== 403 || !r.name) return null;                       // Resend's own 403 has a name; a page from something in between isn't a refusal
  if (r.name === "suspended_api_key" || /suspended|closed|disabled/.test(said)) return "closed";
  if (["restricted_api_key", "invalid_permission"].includes(r.name) || said.includes("api key")) return "key";
  if (said.includes("contacts") && /limit|plan|quota/.test(said)) return "limit";
  if (/domain|testing emails/.test(said)) return "domain";
  return "unknown";
}

// the same call again is safe only if it carries a repeat key and the same body, or changes nothing the second time (GET, PATCH, DELETE)
const again = (r: Reply | null) => !r || r.status >= 500 || (r.status === 429 && !/_quota_exceeded$/.test(r.name)) || (r.status === 409 && ["concurrent_idempotent_requests", "resource_locked"].includes(r.name));

export async function tried(deps: Deps, go: () => Promise<Reply | null>): Promise<Reply | null> {
  const wait = pause(deps);
  let r = await go();
  for (let n = 1; n < TRIES && again(r); n++) { await wait((r?.after || n) * 1000); r = await go(); }
  return r;
}
